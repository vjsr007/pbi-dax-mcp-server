// Intelligent prompt system for DAX assistance

import { DAXTemplateEngine } from './templates.js';
import { DAXValidator } from './validators.js';
import { PowerBIService } from './enhanced-powerbi.js';
import { logger } from './logging.js';

export interface PromptInfo {
  name: string;
  description: string;
  arguments?: Array<{
    name: string;
    description: string;
    required?: boolean;
  }>;
}

export interface PromptResult {
  content: string;
  reasoning?: string;
  suggestions?: string[];
  examples?: string[];
}

export class IntelligentPromptSystem {
  private static instance: IntelligentPromptSystem;
  
  private constructor() {}

  static getInstance(): IntelligentPromptSystem {
    if (!IntelligentPromptSystem.instance) {
      IntelligentPromptSystem.instance = new IntelligentPromptSystem();
    }
    return IntelligentPromptSystem.instance;
  }

  getAvailablePrompts(): PromptInfo[] {
    return [
      {
        name: "analyze_dax_query",
        description: "Analyze a DAX query for performance, best practices, and potential improvements",
        arguments: [
          {
            name: "dax_query",
            description: "The DAX query to analyze",
            required: true
          },
          {
            name: "context",
            description: "Additional context about the data model or business requirements"
          }
        ]
      },
      {
        name: "generate_dax_solution",
        description: "Generate a DAX solution based on business requirements",
        arguments: [
          {
            name: "requirement",
            description: "Business requirement or calculation description",
            required: true
          },
          {
            name: "dataset_info",
            description: "Information about available tables and columns"
          },
          {
            name: "complexity_level",
            description: "Preferred complexity level: beginner, intermediate, advanced"
          }
        ]
      },
      {
        name: "explain_dax_concept",
        description: "Explain DAX concepts, functions, or patterns",
        arguments: [
          {
            name: "concept",
            description: "The DAX concept, function, or pattern to explain",
            required: true
          },
          {
            name: "detail_level",
            description: "Level of detail: basic, detailed, expert"
          }
        ]
      },
      {
        name: "suggest_optimization",
        description: "Suggest optimizations for slow-performing DAX queries",
        arguments: [
          {
            name: "dax_query",
            description: "The DAX query that needs optimization",
            required: true
          },
          {
            name: "performance_metrics",
            description: "Current performance metrics (execution time, memory usage, etc.)"
          }
        ]
      },
      {
        name: "debug_dax_error",
        description: "Help debug and fix DAX errors",
        arguments: [
          {
            name: "dax_query",
            description: "The DAX query with errors",
            required: true
          },
          {
            name: "error_message",
            description: "The error message received",
            required: true
          }
        ]
      },
      {
        name: "compare_dax_approaches",
        description: "Compare different DAX approaches for the same calculation",
        arguments: [
          {
            name: "requirement",
            description: "The calculation requirement",
            required: true
          },
          {
            name: "approach1",
            description: "First DAX approach"
          },
          {
            name: "approach2",
            description: "Second DAX approach"
          }
        ]
      },
      {
        name: "suggest_time_intelligence",
        description: "Suggest time intelligence patterns for date-based calculations",
        arguments: [
          {
            name: "calculation_type",
            description: "Type of time calculation needed (YTD, QTD, MTD, growth, etc.)",
            required: true
          },
          {
            name: "base_measure",
            description: "The base measure for time calculations"
          }
        ]
      },
      {
        name: "model_best_practices",
        description: "Provide data model recommendations for better DAX performance",
        arguments: [
          {
            name: "model_description",
            description: "Description of the current data model",
            required: true
          },
          {
            name: "performance_issues",
            description: "Any specific performance issues encountered"
          }
        ]
      }
    ];
  }

  async executePrompt(promptName: string, args: Record<string, string>): Promise<PromptResult> {
    logger.info(`Executing prompt: ${promptName}`, { args });

    try {
      switch (promptName) {
        case "analyze_dax_query":
          return await this.analyzeDaxQuery(args);
        
        case "generate_dax_solution":
          return await this.generateDaxSolution(args);
        
        case "explain_dax_concept":
          return await this.explainDaxConcept(args);
        
        case "suggest_optimization":
          return await this.suggestOptimization(args);
        
        case "debug_dax_error":
          return await this.debugDaxError(args);
        
        case "compare_dax_approaches":
          return await this.compareDaxApproaches(args);
        
        case "suggest_time_intelligence":
          return await this.suggestTimeIntelligence(args);
        
        case "model_best_practices":
          return await this.modelBestPractices(args);
        
        default:
          throw new Error(`Unknown prompt: ${promptName}`);
      }
    } catch (error) {
      logger.error(`Error executing prompt ${promptName}`, { error: (error as Error).message, args });
      throw error;
    }
  }

  private async analyzeDaxQuery(args: Record<string, string>): Promise<PromptResult> {
    const daxQuery = args.dax_query;
    if (!daxQuery) {
      throw new Error("dax_query argument is required");
    }

    const validation = DAXValidator.validateDAX(daxQuery);
    const suggestions: string[] = [];
    
    let content = `# DAX Query Analysis\n\n`;
    content += `## Query\n\`\`\`dax\n${daxQuery}\n\`\`\`\n\n`;
    
    // Validation results
    content += `## Validation Results\n`;
    content += `- **Valid**: ${validation.isValid ? '✅ Yes' : '❌ No'}\n`;
    content += `- **Complexity**: ${validation.complexity}\n`;
    content += `- **Estimated Performance**: ${validation.estimatedPerformance}\n\n`;
    
    // Errors
    if (validation.errors.length > 0) {
      content += `## Errors\n`;
      for (const error of validation.errors) {
        content += `- **${error.severity}**: ${error.message}\n`;
        suggestions.push(`Fix ${error.severity.toLowerCase()}: ${error.message}`);
      }
      content += '\n';
    }
    
    // Warnings
    if (validation.warnings.length > 0) {
      content += `## Performance Warnings\n`;
      for (const warning of validation.warnings) {
        content += `- **${warning.type}**: ${warning.message}\n`;
        if (warning.suggestion) {
          content += `  - *Suggestion*: ${warning.suggestion}\n`;
          suggestions.push(warning.suggestion);
        }
      }
      content += '\n';
    }
    
    // Suggestions
    if (validation.suggestions.length > 0) {
      content += `## Improvement Suggestions\n`;
      for (const suggestion of validation.suggestions) {
        content += `- **${suggestion.category}** (${suggestion.impact} impact): ${suggestion.message}\n`;
        suggestions.push(suggestion.message);
      }
    }

    return {
      content,
      reasoning: "Analysis based on DAX validation rules, performance patterns, and best practices",
      suggestions
    };
  }

  private async generateDaxSolution(args: Record<string, string>): Promise<PromptResult> {
    const requirement = args.requirement;
    if (!requirement) {
      throw new Error("requirement argument is required");
    }

    const complexityLevel = args.complexity_level || 'intermediate';
    
    // Find relevant templates
    const suggestedTemplates = DAXTemplateEngine.suggestTemplatesForQuery(requirement);
    
    let content = `# DAX Solution for: ${requirement}\n\n`;
    
    if (suggestedTemplates.length > 0) {
      content += `## Recommended Approach\n\n`;
      const bestTemplate = suggestedTemplates[0];
      content += `### ${bestTemplate.name}\n`;
      content += `${bestTemplate.description}\n\n`;
      content += `**Category**: ${bestTemplate.category}\n`;
      content += `**Complexity**: ${bestTemplate.complexity}\n\n`;
      content += `### Template\n\`\`\`dax\n${bestTemplate.template}\n\`\`\`\n\n`;
      
      if (bestTemplate.parameters) {
        content += `### Required Parameters\n`;
        for (const param of bestTemplate.parameters) {
          const required = param.required ? ' (Required)' : ' (Optional)';
          content += `- **${param.name}**${required}: ${param.description}\n`;
        }
        content += '\n';
      }
      
      if (bestTemplate.examples && bestTemplate.examples.length > 0) {
        content += `### Example\n`;
        const example = bestTemplate.examples[0];
        content += `${example.description}\n\n`;
        content += `\`\`\`dax\n${example.dax}\n\`\`\`\n\n`;
      }
    } else {
      content += `## General Guidance\n\n`;
      content += `For the requirement "${requirement}", consider these approaches:\n\n`;
      content += `1. **Identify the data sources**: Determine which tables and columns contain the required data\n`;
      content += `2. **Choose the right function**: Select appropriate DAX functions based on the calculation type\n`;
      content += `3. **Consider filters**: Determine if any filters need to be applied\n`;
      content += `4. **Handle time intelligence**: If date-related, use time intelligence functions\n`;
      content += `5. **Optimize for performance**: Use variables and efficient patterns\n\n`;
    }
    
    // Additional suggestions based on keywords
    const suggestions: string[] = [];
    const requirementLower = requirement.toLowerCase();
    
    if (requirementLower.includes('total') || requirementLower.includes('sum')) {
      suggestions.push("Consider using SUM() for simple aggregations or SUMX() for row-by-row calculations");
    }
    
    if (requirementLower.includes('average') || requirementLower.includes('mean')) {
      suggestions.push("Use AVERAGE() for simple averages or AVERAGEX() for complex calculations");
    }
    
    if (requirementLower.includes('count')) {
      suggestions.push("Use COUNT(), COUNTA(), COUNTROWS(), or COUNTX() depending on the counting logic");
    }
    
    if (requirementLower.includes('ytd') || requirementLower.includes('year to date')) {
      suggestions.push("Use TOTALYTD() or CALCULATE with DATESYTD() for year-to-date calculations");
    }
    
    if (requirementLower.includes('growth') || requirementLower.includes('change')) {
      suggestions.push("Use time intelligence functions like SAMEPERIODLASTYEAR() for period comparisons");
    }

    return {
      content,
      reasoning: `Solution generated based on requirement analysis and template matching. Complexity level: ${complexityLevel}`,
      suggestions
    };
  }

  private async explainDaxConcept(args: Record<string, string>): Promise<PromptResult> {
    const concept = args.concept;
    if (!concept) {
      throw new Error("concept argument is required");
    }

    const detailLevel = args.detail_level || 'detailed';
    
    // Get explanation based on concept
    const explanation = this.getConceptExplanation(concept.toUpperCase(), detailLevel);
    
    return {
      content: explanation.content,
      reasoning: explanation.reasoning,
      suggestions: explanation.suggestions,
      examples: explanation.examples
    };
  }

  private async suggestOptimization(args: Record<string, string>): Promise<PromptResult> {
    const daxQuery = args.dax_query;
    if (!daxQuery) {
      throw new Error("dax_query argument is required");
    }

    const validation = DAXValidator.validateDAX(daxQuery);
    
    let content = `# Optimization Suggestions\n\n`;
    content += `## Current Query\n\`\`\`dax\n${daxQuery}\n\`\`\`\n\n`;
    content += `**Estimated Performance**: ${validation.estimatedPerformance}\n\n`;
    
    const suggestions: string[] = [];
    
    // Performance-based suggestions
    if (validation.estimatedPerformance === 'Slow') {
      content += `## Priority Optimizations\n\n`;
      
      // Check for common performance issues
      if (daxQuery.includes('FILTER(ALL(')) {
        content += `### Replace FILTER(ALL()) Pattern\n`;
        content += `The FILTER(ALL()) pattern can be expensive. Consider using:\n`;
        content += `- CALCULATETABLE() for table filters\n`;
        content += `- REMOVEFILTERS() to clear filters\n`;
        content += `- More specific filter conditions\n\n`;
        suggestions.push("Replace FILTER(ALL()) with more efficient alternatives");
      }
      
      if (daxQuery.includes('COUNTROWS(FILTER(')) {
        content += `### Optimize Row Counting\n`;
        content += `Instead of COUNTROWS(FILTER()), consider:\n`;
        content += `\`\`\`dax\nCALCULATE(COUNTROWS(TableName), FilterCondition)\n\`\`\`\n`;
        content += `or\n`;
        content += `\`\`\`dax\nCOUNTX(TableName, Expression)\n\`\`\`\n\n`;
        suggestions.push("Use CALCULATE(COUNTROWS()) instead of COUNTROWS(FILTER())");
      }
      
      if (!daxQuery.includes('VAR') && daxQuery.length > 100) {
        content += `### Use Variables\n`;
        content += `Break down complex calculations using VAR to avoid recalculation:\n`;
        content += `\`\`\`dax\nVAR BaseValue = SUM(Table[Column])\nVAR Calculation = BaseValue * 0.1\nRETURN Calculation\n\`\`\`\n\n`;
        suggestions.push("Use VAR statements to store intermediate calculations");
      }
    }
    
    // Add general optimization tips
    content += `## General Optimization Tips\n\n`;
    content += `1. **Use Variables**: Store intermediate results to avoid recalculation\n`;
    content += `2. **Optimize Filters**: Place most selective filters first\n`;
    content += `3. **Avoid Iterator Functions**: When simple aggregation functions work\n`;
    content += `4. **Use KEEPFILTERS**: To preserve existing filter context\n`;
    content += `5. **Consider Model Changes**: Sometimes model optimization is better than DAX optimization\n`;

    return {
      content,
      reasoning: "Optimization suggestions based on DAX performance patterns and best practices",
      suggestions
    };
  }

  private async debugDaxError(args: Record<string, string>): Promise<PromptResult> {
    const daxQuery = args.dax_query;
    const errorMessage = args.error_message;
    
    if (!daxQuery || !errorMessage) {
      throw new Error("Both dax_query and error_message arguments are required");
    }

    let content = `# DAX Error Debug\n\n`;
    content += `## Query with Error\n\`\`\`dax\n${daxQuery}\n\`\`\`\n\n`;
    content += `## Error Message\n\`\`\`\n${errorMessage}\n\`\`\`\n\n`;
    
    const suggestions: string[] = [];
    
    // Analyze common error patterns
    content += `## Diagnosis\n\n`;
    
    const errorLower = errorMessage.toLowerCase();
    
    if (errorLower.includes('syntax error') || errorLower.includes('unexpected token')) {
      content += `### Syntax Error\n`;
      content += `This appears to be a syntax error. Common causes:\n`;
      content += `- Missing or extra parentheses\n`;
      content += `- Missing or extra commas\n`;
      content += `- Incorrect function names\n`;
      content += `- Missing quotes around text values\n\n`;
      suggestions.push("Check for syntax errors: parentheses, commas, quotes");
    }
    
    if (errorLower.includes('column') && errorLower.includes('not found')) {
      content += `### Column Not Found\n`;
      content += `A referenced column doesn't exist. Check:\n`;
      content += `- Column name spelling\n`;
      content += `- Table name prefix\n`;
      content += `- Column visibility (not hidden)\n`;
      content += `- Proper table relationships\n\n`;
      suggestions.push("Verify column names and table relationships");
    }
    
    if (errorLower.includes('circular dependency')) {
      content += `### Circular Dependency\n`;
      content += `A measure is referencing itself directly or indirectly. Review:\n`;
      content += `- Direct self-references\n`;
      content += `- Indirect circular references through other measures\n`;
      content += `- Calculation groups if applicable\n\n`;
      suggestions.push("Remove circular dependencies in measure definitions");
    }
    
    if (errorLower.includes('type mismatch') || errorLower.includes('cannot convert')) {
      content += `### Type Mismatch\n`;
      content += `Data types are incompatible. Consider:\n`;
      content += `- Using VALUE() to convert text to numbers\n`;
      content += `- Using FORMAT() to convert numbers to text\n`;
      content += `- Using DATE() functions for date conversions\n`;
      content += `- Checking data types in the model\n\n`;
      suggestions.push("Check and convert data types as needed");
    }
    
    // Provide fix suggestions
    content += `## Suggested Fixes\n\n`;
    const validation = DAXValidator.validateDAX(daxQuery);
    
    if (validation.errors.length > 0) {
      content += `### Validation Errors Found\n`;
      for (const error of validation.errors) {
        content += `- ${error.message}\n`;
        suggestions.push(`Fix: ${error.message}`);
      }
    } else {
      content += `No obvious syntax errors detected. The issue may be:\n`;
      content += `- Runtime error related to data\n`;
      content += `- Model relationship issue\n`;
      content += `- Security or permission issue\n`;
      content += `- Context-dependent calculation problem\n`;
    }

    return {
      content,
      reasoning: "Debug analysis based on error message patterns and DAX validation",
      suggestions
    };
  }

  private async compareDaxApproaches(args: Record<string, string>): Promise<PromptResult> {
    const requirement = args.requirement;
    if (!requirement) {
      throw new Error("requirement argument is required");
    }

    const approach1 = args.approach1;
    const approach2 = args.approach2;

    let content = `# DAX Approach Comparison\n\n`;
    content += `## Requirement\n${requirement}\n\n`;

    if (approach1 && approach2) {
      // Compare two provided approaches
      content += `## Approach 1\n\`\`\`dax\n${approach1}\n\`\`\`\n\n`;
      content += `## Approach 2\n\`\`\`dax\n${approach2}\n\`\`\`\n\n`;
      
      const validation1 = DAXValidator.validateDAX(approach1);
      const validation2 = DAXValidator.validateDAX(approach2);
      
      content += `## Comparison\n\n`;
      content += `| Aspect | Approach 1 | Approach 2 |\n`;
      content += `|--------|------------|------------|\n`;
      content += `| Validity | ${validation1.isValid ? '✅' : '❌'} | ${validation2.isValid ? '✅' : '❌'} |\n`;
      content += `| Complexity | ${validation1.complexity} | ${validation2.complexity} |\n`;
      content += `| Performance | ${validation1.estimatedPerformance} | ${validation2.estimatedPerformance} |\n`;
      content += `| Errors | ${validation1.errors.length} | ${validation2.errors.length} |\n`;
      content += `| Warnings | ${validation1.warnings.length} | ${validation2.warnings.length} |\n\n`;
      
      // Recommend better approach
      if (validation1.isValid && !validation2.isValid) {
        content += `### Recommendation: Approach 1\n`;
        content += `Approach 1 is valid while Approach 2 has errors.\n\n`;
      } else if (!validation1.isValid && validation2.isValid) {
        content += `### Recommendation: Approach 2\n`;
        content += `Approach 2 is valid while Approach 1 has errors.\n\n`;
      } else if (validation1.isValid && validation2.isValid) {
        const score1 = this.calculateApproachScore(validation1);
        const score2 = this.calculateApproachScore(validation2);
        
        if (score1 > score2) {
          content += `### Recommendation: Approach 1\n`;
          content += `Better performance and fewer issues.\n\n`;
        } else if (score2 > score1) {
          content += `### Recommendation: Approach 2\n`;
          content += `Better performance and fewer issues.\n\n`;
        } else {
          content += `### Both approaches are similar\n`;
          content += `Choose based on readability and maintainability preferences.\n\n`;
        }
      }
    } else {
      // Suggest multiple approaches for the requirement
      const templates = DAXTemplateEngine.suggestTemplatesForQuery(requirement);
      
      if (templates.length >= 2) {
        content += `## Suggested Approaches\n\n`;
        
        for (let i = 0; i < Math.min(3, templates.length); i++) {
          const template = templates[i];
          content += `### Approach ${i + 1}: ${template.name}\n`;
          content += `**Category**: ${template.category}\n`;
          content += `**Complexity**: ${template.complexity}\n`;
          content += `${template.description}\n\n`;
          content += `\`\`\`dax\n${template.template}\n\`\`\`\n\n`;
        }
      } else {
        content += `## Limited approaches available\n`;
        content += `For this requirement, consider these general patterns:\n\n`;
        content += `1. **Direct aggregation**: Using SUM, COUNT, AVERAGE, etc.\n`;
        content += `2. **Filtered aggregation**: Using CALCULATE with filters\n`;
        content += `3. **Iterator functions**: Using SUMX, COUNTX, etc.\n`;
        content += `4. **Time intelligence**: Using TOTALYTD, SAMEPERIODLASTYEAR, etc.\n\n`;
      }
    }

    return {
      content,
      reasoning: "Comparison based on DAX validation metrics and best practice analysis"
    };
  }

  private async suggestTimeIntelligence(args: Record<string, string>): Promise<PromptResult> {
    const calculationType = args.calculation_type;
    if (!calculationType) {
      throw new Error("calculation_type argument is required");
    }

    const baseMeasure = args.base_measure || '[Your Measure]';
    
    let content = `# Time Intelligence Suggestion\n\n`;
    content += `## Calculation Type: ${calculationType}\n\n`;
    
    const calcLower = calculationType.toLowerCase();
    const suggestions: string[] = [];
    
    if (calcLower.includes('ytd') || calcLower.includes('year to date')) {
      content += `### Year-to-Date (YTD) Calculation\n\n`;
      content += `\`\`\`dax\n${baseMeasure} YTD = \nCALCULATE(\n    ${baseMeasure},\n    DATESYTD('Date'[Date])\n)\n\`\`\`\n\n`;
      content += `Alternative using TOTALYTD:\n`;
      content += `\`\`\`dax\n${baseMeasure} YTD = TOTALYTD(${baseMeasure}, 'Date'[Date])\n\`\`\`\n\n`;
      suggestions.push("Use DATESYTD() or TOTALYTD() for year-to-date calculations");
    }
    
    if (calcLower.includes('qtd') || calcLower.includes('quarter to date')) {
      content += `### Quarter-to-Date (QTD) Calculation\n\n`;
      content += `\`\`\`dax\n${baseMeasure} QTD = \nCALCULATE(\n    ${baseMeasure},\n    DATESQTD('Date'[Date])\n)\n\`\`\`\n\n`;
      suggestions.push("Use DATESQTD() for quarter-to-date calculations");
    }
    
    if (calcLower.includes('mtd') || calcLower.includes('month to date')) {
      content += `### Month-to-Date (MTD) Calculation\n\n`;
      content += `\`\`\`dax\n${baseMeasure} MTD = \nCALCULATE(\n    ${baseMeasure},\n    DATESMTD('Date'[Date])\n)\n\`\`\`\n\n`;
      suggestions.push("Use DATESMTD() for month-to-date calculations");
    }
    
    if (calcLower.includes('growth') || calcLower.includes('change') || calcLower.includes('vs')) {
      content += `### Period Comparison\n\n`;
      content += `#### Year-over-Year Growth\n`;
      content += `\`\`\`dax\n${baseMeasure} YoY Growth = \nVAR CurrentPeriod = ${baseMeasure}\nVAR PreviousYear = \nCALCULATE(\n    ${baseMeasure},\n    SAMEPERIODLASTYEAR('Date'[Date])\n)\nRETURN \nDIVIDE(CurrentPeriod - PreviousYear, PreviousYear)\n\`\`\`\n\n`;
      
      content += `#### Month-over-Month Growth\n`;
      content += `\`\`\`dax\n${baseMeasure} MoM Growth = \nVAR CurrentPeriod = ${baseMeasure}\nVAR PreviousMonth = \nCALCULATE(\n    ${baseMeasure},\n    DATEADD('Date'[Date], -1, MONTH)\n)\nRETURN \nDIVIDE(CurrentPeriod - PreviousMonth, PreviousMonth)\n\`\`\`\n\n`;
      suggestions.push("Use SAMEPERIODLASTYEAR() for year-over-year comparisons");
      suggestions.push("Use DATEADD() for month-over-month comparisons");
    }
    
    // Add general time intelligence tips
    content += `## Time Intelligence Best Practices\n\n`;
    content += `1. **Date Table Requirements**:\n`;
    content += `   - Continuous date range\n`;
    content += `   - Mark as date table in model\n`;
    content += `   - No missing dates\n\n`;
    content += `2. **Relationships**:\n`;
    content += `   - One-to-many from Date table to fact tables\n`;
    content += `   - Use date column (not datetime)\n\n`;
    content += `3. **Performance Tips**:\n`;
    content += `   - Use built-in time intelligence functions when possible\n`;
    content += `   - Cache complex time calculations in variables\n`;
    content += `   - Consider calculation groups for multiple time comparisons\n`;

    return {
      content,
      reasoning: "Time intelligence suggestions based on common patterns and DAX best practices",
      suggestions
    };
  }

  private async modelBestPractices(args: Record<string, string>): Promise<PromptResult> {
    const modelDescription = args.model_description;
    if (!modelDescription) {
      throw new Error("model_description argument is required");
    }

    const performanceIssues = args.performance_issues || '';
    
    let content = `# Data Model Best Practices\n\n`;
    content += `## Current Model\n${modelDescription}\n\n`;
    
    if (performanceIssues) {
      content += `## Performance Issues\n${performanceIssues}\n\n`;
    }
    
    content += `## General Recommendations\n\n`;
    
    // Analyze description for common issues
    const descLower = modelDescription.toLowerCase();
    const suggestions: string[] = [];
    
    if (descLower.includes('many-to-many') || descLower.includes('m:m')) {
      content += `### Many-to-Many Relationships\n`;
      content += `- Avoid when possible - can impact performance\n`;
      content += `- Consider bridge tables or fact table modifications\n`;
      content += `- Be careful with bidirectional filtering\n`;
      content += `- Use USERELATIONSHIP() when multiple relationships exist\n\n`;
      suggestions.push("Review many-to-many relationships for performance impact");
    }
    
    if (descLower.includes('snowflake')) {
      content += `### Snowflake Schema\n`;
      content += `- Consider flattening to star schema for better performance\n`;
      content += `- Reduce number of relationship hops\n`;
      content += `- Denormalize dimension tables when appropriate\n\n`;
      suggestions.push("Consider converting snowflake to star schema");
    }
    
    if (descLower.includes('calculated column')) {
      content += `### Calculated Columns\n`;
      content += `- Use measures instead when possible\n`;
      content += `- Calculated columns consume memory\n`;
      content += `- Consider computed columns in data source\n`;
      content += `- Use for static calculations only\n\n`;
      suggestions.push("Review calculated columns - consider measures instead");
    }
    
    // Add general best practices
    content += `## Universal Best Practices\n\n`;
    content += `### 1. Star Schema Design\n`;
    content += `- Fact tables in center\n`;
    content += `- Dimension tables around facts\n`;
    content += `- Minimize relationship chains\n\n`;
    
    content += `### 2. Data Types\n`;
    content += `- Use appropriate data types (Integer vs Decimal)\n`;
    content += `- Avoid text when numeric types work\n`;
    content += `- Use Date/DateTime properly\n\n`;
    
    content += `### 3. Relationships\n`;
    content += `- One-to-many preferred\n`;
    content += `- Single direction filtering when possible\n`;
    content += `- Ensure referential integrity\n\n`;
    
    content += `### 4. Columns and Tables\n`;
    content += `- Hide unused columns\n`;
    content += `- Remove unnecessary tables\n`;
    content += `- Use meaningful names\n`;
    content += `- Add descriptions\n\n`;
    
    content += `### 5. Measures vs Calculated Columns\n`;
    content += `- Prefer measures for aggregations\n`;
    content += `- Use calculated columns for grouping/filtering\n`;
    content += `- Consider performance implications\n\n`;
    
    content += `### 6. Memory Optimization\n`;
    content += `- Remove high-cardinality text columns\n`;
    content += `- Use surrogate keys\n`;
    content += `- Enable compression\n`;
    content += `- Consider aggregation tables\n`;

    return {
      content,
      reasoning: "Model recommendations based on Power BI best practices and performance optimization",
      suggestions
    };
  }

  private calculateApproachScore(validation: any): number {
    let score = 100;
    
    // Deduct for errors and warnings
    score -= validation.errors.length * 20;
    score -= validation.warnings.length * 10;
    score -= validation.suggestions.length * 5;
    
    // Adjust for complexity
    if (validation.complexity === 'High') score -= 15;
    else if (validation.complexity === 'Low') score += 5;
    
    // Adjust for performance
    if (validation.estimatedPerformance === 'Slow') score -= 25;
    else if (validation.estimatedPerformance === 'Fast') score += 10;
    
    return Math.max(0, score);
  }

  private getConceptExplanation(concept: string, detailLevel: string): { 
    content: string; 
    reasoning: string; 
    suggestions?: string[]; 
    examples?: string[] 
  } {
    const explanations: Record<string, any> = {
      'CALCULATE': {
        basic: `# CALCULATE Function\n\nCALCULATE is one of the most important DAX functions. It evaluates an expression in a modified filter context.\n\n**Syntax**: \`CALCULATE(<expression>, <filter1>, <filter2>, ...)\`\n\n**Purpose**: Apply filters to change the context in which a calculation is performed.`,
        detailed: `# CALCULATE Function - Detailed\n\nCALCULATE is the cornerstone of DAX, allowing you to modify the filter context for calculations.\n\n## How It Works\n1. Takes the current filter context\n2. Applies additional filters you specify\n3. Evaluates the expression in this new context\n\n## Syntax\n\`\`\`dax\nCALCULATE(<expression>, <filter1>, <filter2>, ...)\n\`\`\`\n\n## Common Use Cases\n- Applying specific filters\n- Creating time intelligence calculations\n- Overriding existing filters\n- Creating measures that ignore certain filters\n\n## Key Behaviors\n- Filters are additive by default\n- Can override existing filters\n- Automatically converts row context to filter context`,
        examples: [
          'CALCULATE(SUM(Sales[Amount]), Product[Category] = "Electronics")',
          'CALCULATE([Total Sales], ALL(Product[Color]))',
          'CALCULATE(COUNT(Customer[ID]), Customer[Country] = "USA")'
        ]
      },
      'FILTER': {
        basic: `# FILTER Function\n\nFILTER returns a subset of a table based on specified conditions.\n\n**Syntax**: \`FILTER(<table>, <condition>)\`\n\n**Purpose**: Create filtered tables for further calculations.`,
        detailed: `# FILTER Function - Detailed\n\nFILTER is a table function that returns rows meeting specified criteria.\n\n## How It Works\n1. Iterates through each row of the table\n2. Evaluates the condition for each row\n3. Returns only rows where condition is TRUE\n\n## Syntax\n\`\`\`dax\nFILTER(<table>, <condition>)\n\`\`\`\n\n## Performance Considerations\n- Can be expensive on large tables\n- Consider using CALCULATE instead when possible\n- Avoid FILTER(ALL(...)) patterns\n\n## Best Practices\n- Use with iterator functions like SUMX\n- Combine with VALUES() for unique values\n- Be specific with filter conditions`,
        examples: [
          'FILTER(Product, Product[Price] > 100)',
          'SUMX(FILTER(Sales, Sales[Quantity] > 10), Sales[Amount])',
          'FILTER(VALUES(Customer[Country]), COUNTROWS(RELATEDTABLE(Sales)) > 0)'
        ]
      }
    };

    const explanation = explanations[concept];
    if (!explanation) {
      return {
        content: `# ${concept}\n\nDetailed explanation for ${concept} is not available. This may be a specialized function or concept.\n\nFor comprehensive DAX function reference, consider checking Microsoft's official documentation.`,
        reasoning: "Generic response for unknown concept"
      };
    }

    const content = explanation[detailLevel] || explanation.basic;
    
    return {
      content,
      reasoning: `Explanation provided at ${detailLevel} level based on DAX function documentation`,
      examples: explanation.examples
    };
  }
}

export const intelligentPrompts = IntelligentPromptSystem.getInstance();
