import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { 
  PBI_XMLA, 
  TENANT_ID, 
  CLIENT_ID, 
  CLIENT_SECRET, 
  executeDax, 
  getAccessToken, 
  parseWorkspaceFromXmla, 
  resolveGroupId, 
  listDatasets 
} from "./powerbi.js";

// Import enhanced modules
import { DAXValidator } from './validators.js';
import { DAXTemplateEngine } from './templates.js';
import { PowerBIService } from './enhanced-powerbi.js';
import { logger, TelemetryCollector, PerformanceMonitor } from './logging.js';
import { ResourceManager } from './resources.js';
import { IntelligentPromptSystem } from './prompts.js';
import { withErrorHandling, robustErrorHandler } from './error-handling.js';

async function main() {
  const transport = new StdioServerTransport();
  const mcp = new McpServer({ 
    name: "pbi-dax-mcp-server", 
    version: "1.0.0"
  });

  // Initialize enhanced services using getInstance methods
  const telemetryCollector = TelemetryCollector.getInstance();
  const performanceMonitor = PerformanceMonitor.getInstance();
  const resourceManager = ResourceManager.getInstance();
  const promptSystem = IntelligentPromptSystem.getInstance();

  logger.info('Starting Enhanced Power BI DAX MCP Server v1.0.0');

  // Enhanced tool registration with error handling and telemetry

  // Original DAX execution tool (enhanced)
  mcp.tool(
    "powerbi_run_dax",
    "Execute a DAX query against a Power BI dataset with enhanced error handling, performance monitoring, and optimization suggestions.",
    {
      query: z.string().describe("DAX query to execute"),
      database: z.string().optional().describe("Dataset ID or name (optional if embedded in XMLA env)"),
      includeMetrics: z.boolean().optional().describe("Include performance metrics in response"),
      optimize: z.boolean().optional().describe("Apply automatic optimizations before execution")
    },
    async (args: any) => {
      return withErrorHandling('powerbi_run_dax', async () => {
        const startTime = Date.now();
        
        // Optional optimization
        let queryToExecute = args.query;
        if (args.optimize) {
          const optimizationResult = await DAXValidator.optimizeQuery(args.query);
          if (optimizationResult.optimizedQuery) {
            queryToExecute = optimizationResult.optimizedQuery;
            logger.info('Applied DAX optimizations', { 
              original: args.query.length, 
              optimized: queryToExecute.length 
            });
          }
        }

        const result = await executeDax(queryToExecute, args.database);
        const executionTime = Date.now() - startTime;
        
        // Collect telemetry
        telemetryCollector.collectQueryExecution({
          queryLength: queryToExecute.length,
          executionTimeMs: executionTime,
          rowCount: Array.isArray(result?.tables?.[0]?.rows) ? result.tables[0].rows.length : 0,
          hasError: false,
          dataset: args.database || 'default'
        });

        const response: any = {
          result: result,
          metadata: {
            executionTimeMs: executionTime,
            queryLength: queryToExecute.length,
            optimized: args.optimize && queryToExecute !== args.query
          }
        };

        if (args.includeMetrics) {
          response.metrics = performanceMonitor.getMetrics();
        }

        return {
          content: [{
            type: "text",
            text: JSON.stringify(response, null, 2),
          }],
        };
      }, { operation: 'powerbi_run_dax', parameters: args });
    }
  );

  // DAX validation tool
  mcp.tool(
    "powerbi_validate_dax",
    "Validate DAX syntax, check for common errors, and get performance optimization suggestions.",
    {
      query: z.string().describe("DAX query to validate"),
      includeOptimizations: z.boolean().optional().describe("Include optimization suggestions"),
      checkBestPractices: z.boolean().optional().describe("Check against DAX best practices")
    },
    async (args: any) => {
      return withErrorHandling('powerbi_validate_dax', async () => {
        const validationResult = await DAXValidator.validateDAX(args.query, {
          includeOptimizations: args.includeOptimizations,
          checkBestPractices: args.checkBestPractices
        });

        return {
          content: [{
            type: "text",
            text: JSON.stringify(validationResult, null, 2),
          }],
        };
      }, { operation: 'powerbi_validate_dax', parameters: args });
    }
  );

  // DAX optimization tool
  mcp.tool(
    "powerbi_optimize_dax",
    "Analyze and optimize DAX queries for better performance with detailed recommendations.",
    {
      query: z.string().describe("DAX query to optimize"),
      optimizationLevel: z.enum(['basic', 'advanced', 'aggressive']).optional().describe("Level of optimization to apply")
    },
    async (args: any) => {
      return withErrorHandling('powerbi_optimize_dax', async () => {
        const optimizationResult = await DAXValidator.optimizeQuery(
          args.query, 
          args.optimizationLevel || 'basic'
        );

        return {
          content: [{
            type: "text",
            text: JSON.stringify(optimizationResult, null, 2),
          }],
        };
      }, { operation: 'powerbi_optimize_dax', parameters: args });
    }
  );

  // Template generation tool
  mcp.tool(
    "powerbi_generate_template",
    "Generate DAX code from predefined templates for common calculations and patterns.",
    {
      templateType: z.enum([
        'year_to_date', 'previous_year', 'year_over_year_growth', 'moving_average',
        'abc_analysis', 'time_intelligence', 'custom'
      ]).describe("Type of template to generate"),
      parameters: z.record(z.any()).optional().describe("Template-specific parameters"),
      tableName: z.string().optional().describe("Target table name"),
      measureName: z.string().optional().describe("Name for the generated measure")
    },
    async (args: any) => {
      return withErrorHandling('powerbi_generate_template', async () => {
        const template = await DAXTemplateEngine.generateFromTemplate(
          args.templateType,
          args.parameters || {},
          args.tableName,
          args.measureName
        );

        return {
          content: [{
            type: "text",
            text: JSON.stringify(template, null, 2),
          }],
        };
      }, { operation: 'powerbi_generate_template', parameters: args });
    }
  );

  // Dataset schema tool
  mcp.tool(
    "powerbi_get_schema",
    "Retrieve detailed schema information for a Power BI dataset including tables, columns, and relationships.",
    {
      datasetId: z.string().describe("Dataset ID to analyze"),
      includeRelationships: z.boolean().optional().describe("Include relationship information"),
      includeMetrics: z.boolean().optional().describe("Include table metrics and statistics")
    },
    async (args: any) => {
      return withErrorHandling('powerbi_get_schema', async () => {
        const schema = await PowerBIService.getDatasetSchema(
          args.datasetId,
          args.includeRelationships,
          args.includeMetrics
        );

        return {
          content: [{
            type: "text",
            text: JSON.stringify(schema, null, 2),
          }],
        };
      }, { operation: 'powerbi_get_schema', parameters: args });
    }
  );

  // Workspace analysis tool
  mcp.tool(
    "powerbi_analyze_workspace",
    "Perform comprehensive analysis of a Power BI workspace including health checks and recommendations.",
    {
      workspaceId: z.string().optional().describe("Workspace ID (uses current if not specified)"),
      includeDataflows: z.boolean().optional().describe("Include dataflow analysis"),
      includeReports: z.boolean().optional().describe("Include report analysis")
    },
    async (args: any) => {
      return withErrorHandling('powerbi_analyze_workspace', async () => {
        const analysis = await PowerBIService.analyzeWorkspace(
          args.workspaceId,
          args.includeDataflows,
          args.includeReports
        );

        return {
          content: [{
            type: "text",
            text: JSON.stringify(analysis, null, 2),
          }],
        };
      }, { operation: 'powerbi_analyze_workspace', parameters: args });
    }
  );

  // Enhanced dataset listing tool
  mcp.tool(
    "powerbi_list_datasets",
    "List datasets with enhanced information including health status and usage metrics.",
    {
      includeDetails: z.boolean().optional().describe("Include detailed dataset information"),
      healthCheck: z.boolean().optional().describe("Include health status for each dataset")
    },
    async (args: any) => {
      return withErrorHandling('powerbi_list_datasets', async () => {
        if (!PBI_XMLA) throw new Error("POWERBI_XMLA_ENDPOINT env var is required");
        
        const token = await getAccessToken();
        const workspaceSegment = parseWorkspaceFromXmla(PBI_XMLA);
        const groupId = await resolveGroupId(token, workspaceSegment);
        
        let datasets = await listDatasets(token, groupId);
        
        if (args.includeDetails || args.healthCheck) {
          // Enhance with additional details using PowerBIService
          const enhancedDatasets = await Promise.all(
            datasets.map(async (dataset: any) => {
              if (args.healthCheck) {
                try {
                  const health = await PowerBIService.checkDatasetHealth(dataset.id);
                  dataset.health = health;
                } catch (error) {
                  dataset.health = { status: 'unknown', error: (error as Error).message };
                }
              }
              return dataset;
            })
          );
          datasets = enhancedDatasets;
        }

        return { 
          content: [{ 
            type: "text", 
            text: JSON.stringify(datasets, null, 2) 
          }] 
        };
      }, { operation: 'powerbi_list_datasets', parameters: args });
    }
  );

  // System health check tool (enhanced)
  mcp.tool(
    "powerbi_health", 
    "Comprehensive system health check including configuration, connectivity, and performance metrics.",
    {
      includeMetrics: z.boolean().optional().describe("Include performance metrics"),
      testConnectivity: z.boolean().optional().describe("Test Power BI connectivity")
    },
    async (args: any) => {
      return withErrorHandling('powerbi_health', async () => {
        const healthData: any = {
          configuration: {
            hasXmla: Boolean(PBI_XMLA),
            tenant: TENANT_ID,
            hasClientId: Boolean(CLIENT_ID),
            hasClientSecret: Boolean(CLIENT_SECRET),
          },
          server: {
            version: "1.0.0",
            startTime: new Date().toISOString(),
            capabilities: {
              validation: true,
              templates: true,
              optimization: true,
              schema_analysis: true,
              intelligent_prompts: true,
              error_recovery: true
            }
          }
        };

        if (args.includeMetrics) {
          healthData.metrics = performanceMonitor.getMetrics();
          healthData.telemetry = telemetryCollector.getStatistics();
        }

        if (args.testConnectivity && PBI_XMLA) {
          try {
            const token = await getAccessToken();
            healthData.connectivity = {
              powerbi: 'connected',
              lastTest: new Date().toISOString()
            };
          } catch (error) {
            healthData.connectivity = {
              powerbi: 'failed',
              error: (error as Error).message,
              lastTest: new Date().toISOString()
            };
          }
        }

        return { 
          content: [{ 
            type: "text", 
            text: JSON.stringify(healthData, null, 2) 
          }] 
        };
      }, { operation: 'powerbi_health', parameters: args });
    }
  );

  // Register resources
  mcp.resource(
    "powerbi://docs/{type}",
    "Access Power BI documentation and examples",
    async (uri) => {
      const type = uri.path.split('/').pop();
      const resource = await resourceManager.getResource(`docs/${type}`, {});
      
      return {
        contents: [{
          type: "text",
          text: resource.content
        }]
      };
    }
  );

  mcp.resource(
    "powerbi://templates/{category}",
    "Access DAX templates by category",
    async (uri) => {
      const category = uri.path.split('/').pop();
      const resource = await resourceManager.getResource(`templates/${category}`, {});
      
      return {
        contents: [{
          type: "text",
          text: resource.content
        }]
      };
    }
  );

  mcp.resource(
    "powerbi://examples/{topic}",
    "Access DAX examples and best practices",
    async (uri) => {
      const topic = uri.path.split('/').pop();
      const resource = await resourceManager.getResource(`examples/${topic}`, {});
      
      return {
        contents: [{
          type: "text",
          text: resource.content
        }]
      };
    }
  );

  // Register intelligent prompts
  mcp.prompt(
    "analyze_dax",
    "Analyze a DAX query and provide insights about its structure, performance, and potential improvements",
    [
      { name: "query", description: "DAX query to analyze", required: true },
      { name: "context", description: "Additional context about the query purpose", required: false }
    ],
    async (args) => {
      const analysis = await promptSystem.analyzeDaxQuery(
        args.query as string,
        args.context as string
      );
      
      return {
        messages: [{
          role: "assistant",
          content: {
            type: "text",
            text: analysis
          }
        }]
      };
    }
  );

  mcp.prompt(
    "generate_dax_solution",
    "Generate a DAX solution based on business requirements and context",
    [
      { name: "requirements", description: "Business requirements for the DAX calculation", required: true },
      { name: "tables", description: "Available tables and columns", required: false },
      { name: "context", description: "Additional context about the data model", required: false }
    ],
    async (args) => {
      const solution = await promptSystem.generateDaxSolution(
        args.requirements as string,
        args.tables as string,
        args.context as string
      );
      
      return {
        messages: [{
          role: "assistant",
          content: {
            type: "text",
            text: solution
          }
        }]
      };
    }
  );

  mcp.prompt(
    "debug_dax_error",
    "Help debug a DAX error with specific suggestions and fixes",
    [
      { name: "error", description: "DAX error message", required: true },
      { name: "query", description: "DAX query that caused the error", required: true },
      { name: "schema", description: "Dataset schema information", required: false }
    ],
    async (args) => {
      const debugging = await promptSystem.debugDaxError(
        args.error as string,
        args.query as string,
        args.schema as string
      );
      
      return {
        messages: [{
          role: "assistant",
          content: {
            type: "text",
            text: debugging
          }
        }]
      };
    }
  );

  mcp.prompt(
    "optimize_dax_performance",
    "Get suggestions for optimizing DAX query performance",
    [
      { name: "query", description: "DAX query to optimize", required: true },
      { name: "performance_issues", description: "Observed performance issues", required: false },
      { name: "data_volume", description: "Information about data volume", required: false }
    ],
    async (args) => {
      const optimization = await promptSystem.optimizeDaxPerformance(
        args.query as string,
        args.performance_issues as string,
        args.data_volume as string
      );
      
      return {
        messages: [{
          role: "assistant",
          content: {
            type: "text",
            text: optimization
          }
        }]
      };
    }
  );

  mcp.prompt(
    "explain_dax_concept",
    "Explain DAX concepts, functions, or patterns with examples",
    [
      { name: "concept", description: "DAX concept to explain", required: true },
      { name: "level", description: "Explanation level (beginner, intermediate, advanced)", required: false },
      { name: "use_case", description: "Specific use case or context", required: false }
    ],
    async (args) => {
      const explanation = await promptSystem.explainDaxConcept(
        args.concept as string,
        args.level as string,
        args.use_case as string
      );
      
      return {
        messages: [{
          role: "assistant",
          content: {
            type: "text",
            text: explanation
          }
        }]
      };
    }
  );

  // Error handling setup
  mcp.onerror = (error) => {
    logger.error('MCP Server Error', { error: error.message, stack: error.stack });
    
    // Try to provide helpful error information
    const formattedError = robustErrorHandler.formatErrorForUser(
      error instanceof Error ? error : new Error(String(error))
    );
    
    console.error(formattedError);
  };

  // Connect and start server
  await mcp.connect(transport);
  
  logger.info('Enhanced Power BI DAX MCP Server started successfully', {
    tools: 8,
    resources: 3,
    prompts: 5,
    version: '1.0.0'
  });
}

// Global error handling
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection', { reason, promise });
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', { error: error.message, stack: error.stack });
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

main().catch((err) => {
  logger.error('Server startup failed', { error: err.message, stack: err.stack });
  console.error('Server startup failed:', err);
  process.exit(1);
});
