// Robust error handling system with recovery and suggestions

import { logger, errorTracker } from './logging.js';

// Helper function for delays using Promise
const delayMs = (ms: number): Promise<void> => {
  return new Promise(resolve => {
    const timer = (globalThis as any).setTimeout(() => {
      resolve();
    }, ms);
    // Cleanup reference to prevent memory leaks
    if (timer && typeof timer === 'object' && 'unref' in timer) {
      timer.unref();
    }
  });
};

export interface ErrorContext {
  operation: string;
  parameters?: Record<string, any>;
  correlationId?: string;
  userId?: string;
  timestamp: Date;
}

export interface ErrorRecoveryStrategy {
  name: string;
  description: string;
  canRecover: (error: Error, context: ErrorContext) => boolean;
  recover: (error: Error, context: ErrorContext) => Promise<any>;
  priority: number; // Lower number = higher priority
}

export interface ErrorSuggestion {
  category: 'Configuration' | 'Syntax' | 'Data' | 'Permission' | 'Network' | 'Performance';
  message: string;
  action?: string;
  priority: 'High' | 'Medium' | 'Low';
}

export class PowerBIError extends Error {
  public readonly code: string;
  public readonly category: string;
  public readonly suggestions: ErrorSuggestion[];
  public readonly context?: ErrorContext;
  public readonly isRecoverable: boolean;

  constructor(
    message: string, 
    code: string, 
    category: string, 
    suggestions: ErrorSuggestion[] = [],
    context?: ErrorContext,
    isRecoverable = false
  ) {
    super(message);
    this.name = 'PowerBIError';
    this.code = code;
    this.category = category;
    this.suggestions = suggestions;
    this.context = context;
    this.isRecoverable = isRecoverable;
  }
}

export class RobustErrorHandler {
  private static instance: RobustErrorHandler;
  private recoveryStrategies: ErrorRecoveryStrategy[] = [];
  private errorPatterns: Array<{
    pattern: RegExp;
    errorCode: string;
    category: string;
    suggestions: ErrorSuggestion[];
    isRecoverable: boolean;
  }> = [];

  private constructor() {
    this.initializeErrorPatterns();
    this.initializeRecoveryStrategies();
  }

  static getInstance(): RobustErrorHandler {
    if (!RobustErrorHandler.instance) {
      RobustErrorHandler.instance = new RobustErrorHandler();
    }
    return RobustErrorHandler.instance;
  }

  private initializeErrorPatterns(): void {
    this.errorPatterns = [
      {
        pattern: /POWERBI_XMLA_ENDPOINT.*required/i,
        errorCode: 'CONFIG_001',
        category: 'Configuration',
        suggestions: [
          {
            category: 'Configuration',
            message: 'Set the POWERBI_XMLA_ENDPOINT environment variable',
            action: 'export POWERBI_XMLA_ENDPOINT="powerbi://api.powerbi.com/v1.0/myorg/YourWorkspace"',
            priority: 'High'
          }
        ],
        isRecoverable: false
      },
      {
        pattern: /Failed to acquire.*token/i,
        errorCode: 'AUTH_001',
        category: 'Authentication',
        suggestions: [
          {
            category: 'Configuration',
            message: 'Check your Azure authentication credentials',
            action: 'Run "az login" or set AZURE_CLIENT_ID and AZURE_CLIENT_SECRET',
            priority: 'High'
          },
          {
            category: 'Permission',
            message: 'Ensure your account has Power BI access',
            priority: 'Medium'
          }
        ],
        isRecoverable: true
      },
      {
        pattern: /Dataset.*not found/i,
        errorCode: 'DATA_001',
        category: 'Data',
        suggestions: [
          {
            category: 'Data',
            message: 'Verify the dataset name or ID is correct',
            action: 'Use powerbi_list_datasets to see available datasets',
            priority: 'High'
          },
          {
            category: 'Permission',
            message: 'Check if you have access to the dataset',
            priority: 'Medium'
          }
        ],
        isRecoverable: true
      },
      {
        pattern: /syntax error|unexpected token/i,
        errorCode: 'DAX_001',
        category: 'Syntax',
        suggestions: [
          {
            category: 'Syntax',
            message: 'Check DAX syntax for missing parentheses, commas, or quotes',
            action: 'Use powerbi_validate_dax to check syntax before execution',
            priority: 'High'
          },
          {
            category: 'Syntax',
            message: 'Verify function names are spelled correctly',
            priority: 'Medium'
          }
        ],
        isRecoverable: false
      },
      {
        pattern: /column.*not found/i,
        errorCode: 'DAX_002',
        category: 'Data',
        suggestions: [
          {
            category: 'Data',
            message: 'Check column name spelling and table reference',
            action: 'Use powerbi_get_schema to see available columns',
            priority: 'High'
          },
          {
            category: 'Syntax',
            message: 'Ensure proper table[column] syntax',
            priority: 'Medium'
          }
        ],
        isRecoverable: false
      },
      {
        pattern: /circular dependency/i,
        errorCode: 'DAX_003',
        category: 'Syntax',
        suggestions: [
          {
            category: 'Syntax',
            message: 'Remove circular references in measure definitions',
            priority: 'High'
          },
          {
            category: 'Data',
            message: 'Check for indirect circular dependencies through other measures',
            priority: 'Medium'
          }
        ],
        isRecoverable: false
      },
      {
        pattern: /timeout|timed out/i,
        errorCode: 'PERF_001',
        category: 'Performance',
        suggestions: [
          {
            category: 'Performance',
            message: 'Query execution timed out - consider optimization',
            action: 'Use powerbi_optimize_query for suggestions',
            priority: 'High'
          },
          {
            category: 'Performance',
            message: 'Add filters to reduce data volume',
            priority: 'Medium'
          }
        ],
        isRecoverable: true
      },
      {
        pattern: /network|connection|fetch/i,
        errorCode: 'NET_001',
        category: 'Network',
        suggestions: [
          {
            category: 'Network',
            message: 'Check internet connectivity to Power BI service',
            priority: 'High'
          },
          {
            category: 'Network',
            message: 'Verify firewall settings allow Power BI API access',
            priority: 'Medium'
          }
        ],
        isRecoverable: true
      },
      {
        pattern: /forbidden|unauthorized|403|401/i,
        errorCode: 'PERM_001',
        category: 'Permission',
        suggestions: [
          {
            category: 'Permission',
            message: 'Check your permissions to access the Power BI resource',
            priority: 'High'
          },
          {
            category: 'Configuration',
            message: 'Verify your authentication configuration',
            priority: 'Medium'
          }
        ],
        isRecoverable: false
      }
    ];
  }

  private initializeRecoveryStrategies(): void {
    this.recoveryStrategies = [
      {
        name: 'RetryWithBackoff',
        description: 'Retry operation with exponential backoff for transient errors',
        priority: 1,
        canRecover: (error: Error, context: ErrorContext) => {
          const message = error.message.toLowerCase();
          return message.includes('timeout') || 
                 message.includes('network') || 
                 message.includes('connection') ||
                 message.includes('503') ||
                 message.includes('502');
        },
        recover: async (error: Error, context: ErrorContext) => {
          const maxRetries = 3;
          const baseDelay = 1000; // 1 second
          
          for (let attempt = 1; attempt <= maxRetries; attempt++) {
            const delay = baseDelay * Math.pow(2, attempt - 1);
            logger.info(`Retry attempt ${attempt}/${maxRetries} after ${delay}ms`, {
              operation: context.operation,
              error: error.message,
              correlationId: context.correlationId
            });
            
            await delayMs(delay);
            
            try {
              // The actual retry logic would be implemented by the calling code
              // This just signals that a retry should be attempted
              return { shouldRetry: true, attempt };
            } catch (retryError) {
              if (attempt === maxRetries) {
                throw new PowerBIError(
                  `Operation failed after ${maxRetries} retries: ${error.message}`,
                  'RETRY_EXHAUSTED',
                  'Network',
                  [{
                    category: 'Network',
                    message: 'All retry attempts failed - check network connectivity',
                    priority: 'High'
                  }],
                  context
                );
              }
            }
          }
        }
      },
      {
        name: 'FallbackToUserAuth',
        description: 'Fallback to user authentication when service principal fails',
        priority: 2,
        canRecover: (error: Error, context: ErrorContext) => {
          return error.message.toLowerCase().includes('client credentials') ||
                 error.message.toLowerCase().includes('client_secret');
        },
        recover: async (error: Error, context: ErrorContext) => {
          logger.info('Attempting fallback to user authentication', {
            operation: context.operation,
            correlationId: context.correlationId
          });
          
          return {
            shouldFallback: true,
            fallbackMethod: 'user_auth',
            suggestion: 'Service principal authentication failed, falling back to user authentication'
          };
        }
      },
      {
        name: 'SuggestDatasetAlternatives',
        description: 'Suggest alternative datasets when requested dataset is not found',
        priority: 3,
        canRecover: (error: Error, context: ErrorContext) => {
          return error.message.toLowerCase().includes('dataset') &&
                 error.message.toLowerCase().includes('not found');
        },
        recover: async (error: Error, context: ErrorContext) => {
          logger.info('Suggesting dataset alternatives', {
            operation: context.operation,
            correlationId: context.correlationId
          });
          
          return {
            shouldSuggestAlternatives: true,
            suggestion: 'Dataset not found. Use powerbi_list_datasets to see available options',
            action: 'powerbi_list_datasets'
          };
        }
      },
      {
        name: 'DAXSyntaxCorrection',
        description: 'Suggest common DAX syntax corrections',
        priority: 4,
        canRecover: (error: Error, context: ErrorContext) => {
          const message = error.message.toLowerCase();
          return message.includes('syntax') || 
                 message.includes('unexpected token') ||
                 message.includes('column') && message.includes('not found');
        },
        recover: async (error: Error, context: ErrorContext) => {
          const suggestions: string[] = [];
          const message = error.message.toLowerCase();
          
          if (message.includes('parenthes')) {
            suggestions.push('Check for matching parentheses in your DAX expression');
          }
          
          if (message.includes('column') && message.includes('not found')) {
            suggestions.push('Verify column name spelling and use Table[Column] syntax');
          }
          
          if (message.includes('function')) {
            suggestions.push('Check function name spelling - DAX functions are case-sensitive');
          }
          
          return {
            shouldSuggestSyntaxFix: true,
            suggestions,
            action: 'powerbi_validate_dax'
          };
        }
      }
    ];
  }

  async handleError(error: Error, context: ErrorContext): Promise<{
    processedError: PowerBIError;
    recoveryResult?: any;
    shouldRetry?: boolean;
  }> {
    const correlationId = context.correlationId || this.generateCorrelationId();
    const enhancedContext = { ...context, correlationId };
    
    // Track the error
    errorTracker.trackError(error, enhancedContext, correlationId);
    
    // Analyze the error and create a structured PowerBI error
    const powerBIError = this.analyzeError(error, enhancedContext);
    
    // Attempt recovery if the error is recoverable
    let recoveryResult: any = null;
    let shouldRetry = false;
    
    if (powerBIError.isRecoverable) {
      const recovery = await this.attemptRecovery(error, enhancedContext);
      if (recovery) {
        recoveryResult = recovery;
        shouldRetry = recovery.shouldRetry || false;
      }
    }
    
    logger.error(`Error in ${context.operation}`, {
      errorCode: powerBIError.code,
      category: powerBIError.category,
      suggestions: powerBIError.suggestions.length,
      isRecoverable: powerBIError.isRecoverable,
      recoveryAttempted: !!recoveryResult,
      correlationId
    });
    
    return {
      processedError: powerBIError,
      recoveryResult,
      shouldRetry
    };
  }

  private analyzeError(error: Error, context: ErrorContext): PowerBIError {
    // Find matching error pattern
    for (const pattern of this.errorPatterns) {
      if (pattern.pattern.test(error.message)) {
        return new PowerBIError(
          error.message,
          pattern.errorCode,
          pattern.category,
          pattern.suggestions,
          context,
          pattern.isRecoverable
        );
      }
    }
    
    // Default error analysis
    const category = this.categorizeGenericError(error);
    const suggestions = this.generateGenericSuggestions(error, category);
    
    return new PowerBIError(
      error.message,
      'GENERIC_ERROR',
      category,
      suggestions,
      context,
      category === 'Network' || category === 'Performance'
    );
  }

  private categorizeGenericError(error: Error): string {
    const message = error.message.toLowerCase();
    
    if (message.includes('fetch') || message.includes('network') || message.includes('connection')) {
      return 'Network';
    }
    
    if (message.includes('timeout') || message.includes('slow')) {
      return 'Performance';
    }
    
    if (message.includes('permission') || message.includes('forbidden') || message.includes('unauthorized')) {
      return 'Permission';
    }
    
    if (message.includes('config') || message.includes('environment')) {
      return 'Configuration';
    }
    
    if (message.includes('syntax') || message.includes('dax')) {
      return 'Syntax';
    }
    
    return 'Unknown';
  }

  private generateGenericSuggestions(error: Error, category: string): ErrorSuggestion[] {
    const suggestions: ErrorSuggestion[] = [];
    
    switch (category) {
      case 'Network':
        suggestions.push({
          category: 'Network',
          message: 'Check your internet connection and try again',
          priority: 'High'
        });
        break;
        
      case 'Performance':
        suggestions.push({
          category: 'Performance',
          message: 'Consider optimizing your query or reducing data volume',
          action: 'Use powerbi_optimize_query for suggestions',
          priority: 'Medium'
        });
        break;
        
      case 'Permission':
        suggestions.push({
          category: 'Permission',
          message: 'Verify your access permissions to the Power BI resource',
          priority: 'High'
        });
        break;
        
      case 'Configuration':
        suggestions.push({
          category: 'Configuration',
          message: 'Check your environment variables and configuration',
          action: 'Use powerbi_health to verify configuration',
          priority: 'High'
        });
        break;
        
      case 'Syntax':
        suggestions.push({
          category: 'Syntax',
          message: 'Review your DAX syntax for errors',
          action: 'Use powerbi_validate_dax to check syntax',
          priority: 'High'
        });
        break;
        
      default:
        suggestions.push({
          category: 'Data',
          message: 'Review the error message and check your input parameters',
          priority: 'Medium'
        });
        break;
    }
    
    return suggestions;
  }

  private async attemptRecovery(error: Error, context: ErrorContext): Promise<any> {
    // Sort recovery strategies by priority
    const applicableStrategies = this.recoveryStrategies
      .filter(strategy => strategy.canRecover(error, context))
      .sort((a, b) => a.priority - b.priority);
    
    for (const strategy of applicableStrategies) {
      try {
        logger.info(`Attempting recovery with strategy: ${strategy.name}`, {
          operation: context.operation,
          correlationId: context.correlationId
        });
        
        const result = await strategy.recover(error, context);
        
        if (result) {
          logger.info(`Recovery strategy ${strategy.name} succeeded`, {
            operation: context.operation,
            correlationId: context.correlationId,
            result
          });
          
          return result;
        }
      } catch (recoveryError) {
        logger.warn(`Recovery strategy ${strategy.name} failed`, {
          operation: context.operation,
          error: (recoveryError as Error).message,
          correlationId: context.correlationId
        });
      }
    }
    
    return null;
  }

  private generateCorrelationId(): string {
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
  }

  // Helper method to format error for user display
  formatErrorForUser(powerBIError: PowerBIError): string {
    let formatted = `❌ **Error**: ${powerBIError.message}\n\n`;
    
    if (powerBIError.code !== 'GENERIC_ERROR') {
      formatted += `**Error Code**: ${powerBIError.code}\n`;
    }
    
    formatted += `**Category**: ${powerBIError.category}\n\n`;
    
    if (powerBIError.suggestions.length > 0) {
      formatted += `## 💡 Suggestions\n\n`;
      
      for (const suggestion of powerBIError.suggestions) {
        const priority = suggestion.priority === 'High' ? '🔴' : 
                        suggestion.priority === 'Medium' ? '🟡' : '🟢';
        
        formatted += `${priority} **${suggestion.category}**: ${suggestion.message}\n`;
        
        if (suggestion.action) {
          formatted += `   *Action*: \`${suggestion.action}\`\n`;
        }
        
        formatted += '\n';
      }
    }
    
    if (powerBIError.isRecoverable) {
      formatted += `ℹ️ This error may be recoverable. The system will attempt automatic recovery.\n\n`;
    }
    
    if (powerBIError.context?.correlationId) {
      formatted += `**Correlation ID**: ${powerBIError.context.correlationId}\n`;
    }
    
    return formatted;
  }

  // Method to add custom error patterns
  addErrorPattern(
    pattern: RegExp, 
    errorCode: string, 
    category: string, 
    suggestions: ErrorSuggestion[], 
    isRecoverable = false
  ): void {
    this.errorPatterns.push({
      pattern,
      errorCode,
      category,
      suggestions,
      isRecoverable
    });
  }

  // Method to add custom recovery strategies
  addRecoveryStrategy(strategy: ErrorRecoveryStrategy): void {
    this.recoveryStrategies.push(strategy);
    this.recoveryStrategies.sort((a, b) => a.priority - b.priority);
  }
}

// Utility function for wrapping operations with error handling
export async function withErrorHandling<T>(
  operation: string,
  fn: () => Promise<T>,
  context: Partial<ErrorContext> = {}
): Promise<T> {
  const errorHandler = RobustErrorHandler.getInstance();
  const fullContext: ErrorContext = {
    operation,
    timestamp: new Date(),
    ...context
  };
  
  try {
    return await fn();
  } catch (error) {
    const { processedError, recoveryResult, shouldRetry } = await errorHandler.handleError(
      error as Error, 
      fullContext
    );
    
    if (shouldRetry && recoveryResult?.shouldRetry) {
      // Caller should handle retry logic
      throw new Error(`RETRY_REQUESTED: ${processedError.message}`);
    }
    
    throw processedError;
  }
}

export const robustErrorHandler = RobustErrorHandler.getInstance();
