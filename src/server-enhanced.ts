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

// Import enhanced modules with static methods
import { DAXValidator } from './validators.js';
import { DAXTemplateEngine } from './templates.js';
import { PowerBIService } from './enhanced-powerbi.js';
import { logger } from './logging.js';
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
  const resourceManager = ResourceManager.getInstance();
  const promptSystem = IntelligentPromptSystem.getInstance();

  logger.info('Starting Enhanced Power BI DAX MCP Server v1.0.0');

  // Enhanced tool registration with error handling

  // Original DAX execution tool (enhanced)
  mcp.tool(
    "powerbi_run_dax",
    "Execute a DAX query against a Power BI dataset with enhanced error handling and optimization suggestions.",
    {
      query: z.string().describe("DAX query to execute"),
      database: z.string().optional().describe("Dataset ID or name (optional if embedded in XMLA env)"),
      validate: z.boolean().optional().describe("Validate DAX before execution"),
    },
    async (args: any) => {
      return withErrorHandling('powerbi_run_dax', async () => {
        const startTime = Date.now();
        
        // Optional validation
        if (args.validate) {
          const validationResult = await DAXValidator.validateDAX(args.query);
          if (validationResult.hasErrors) {
            logger.warn('DAX validation warnings found', { 
              errors: validationResult.errors?.length,
              warnings: validationResult.warnings?.length
            });
          }
        }

        const result = await executeDax(args.query, args.database);
        const executionTime = Date.now() - startTime;
        
        logger.info('DAX query executed', {
          queryLength: args.query.length,
          executionTime,
          database: args.database || 'default'
        });

        const response: any = {
          result: result,
          metadata: {
            executionTimeMs: executionTime,
            queryLength: args.query.length,
            validated: args.validate || false
          }
        };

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
    "Validate DAX syntax and check for common errors with detailed feedback.",
    {
      query: z.string().describe("DAX query to validate")
    },
    async (args: any) => {
      return withErrorHandling('powerbi_validate_dax', async () => {
        const validationResult = await DAXValidator.validateDAX(args.query);

        return {
          content: [{
            type: "text",
            text: JSON.stringify(validationResult, null, 2),
          }],
        };
      }, { operation: 'powerbi_validate_dax', parameters: args });
    }
  );

  // Template generation tool
  mcp.tool(
    "powerbi_generate_template",
    "Generate DAX code from predefined templates for common calculations and patterns.",
    {
      templateType: z.enum([
        'year_to_date', 'previous_year', 'year_over_year_growth', 'moving_average',
        'abc_analysis', 'time_intelligence'
      ]).describe("Type of template to generate"),
      tableName: z.string().optional().describe("Target table name"),
      measureName: z.string().optional().describe("Name for the generated measure")
    },
    async (args: any) => {
      return withErrorHandling('powerbi_generate_template', async () => {
        const template = await DAXTemplateEngine.generateTemplate(
          args.templateType,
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
    "Retrieve detailed schema information for a Power BI dataset including tables and columns.",
    {
      datasetId: z.string().describe("Dataset ID to analyze")
    },
    async (args: any) => {
      return withErrorHandling('powerbi_get_schema', async () => {
        const schema = await PowerBIService.getDatasetSchema(args.datasetId);

        return {
          content: [{
            type: "text",
            text: JSON.stringify(schema, null, 2),
          }],
        };
      }, { operation: 'powerbi_get_schema', parameters: args });
    }
  );

  // Enhanced dataset listing tool
  mcp.tool(
    "powerbi_list_datasets",
    "List datasets with enhanced information.",
    {
      includeDetails: z.boolean().optional().describe("Include detailed dataset information")
    },
    async (args: any) => {
      return withErrorHandling('powerbi_list_datasets', async () => {
        if (!PBI_XMLA) throw new Error("POWERBI_XMLA_ENDPOINT env var is required");
        
        const token = await getAccessToken();
        const workspaceSegment = parseWorkspaceFromXmla(PBI_XMLA);
        const groupId = await resolveGroupId(token, workspaceSegment);
        
        const datasets = await listDatasets(token, groupId);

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
    "Comprehensive system health check including configuration and connectivity.",
    {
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
              schema_analysis: true,
              intelligent_prompts: true,
              error_recovery: true
            }
          }
        };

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

  // Template listing tool
  mcp.tool(
    "powerbi_list_templates",
    "List available DAX templates with descriptions and usage examples.",
    {},
    async () => {
      return withErrorHandling('powerbi_list_templates', async () => {
        const templates = await DAXTemplateEngine.listTemplates();

        return {
          content: [{
            type: "text",
            text: JSON.stringify(templates, null, 2),
          }],
        };
      }, { operation: 'powerbi_list_templates' });
    }
  );

  // Register basic resources
  mcp.resource(
    "powerbi://docs/{type}",
    "Access Power BI documentation and examples",
    async (uri: any) => {
      const type = uri.path.split('/').pop();
      const resource = await resourceManager.getResource(`docs/${type}`);
      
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
    async (uri: any) => {
      const category = uri.path.split('/').pop();
      const resource = await resourceManager.getResource(`templates/${category}`);
      
      return {
        contents: [{
          type: "text",
          text: resource.content
        }]
      };
    }
  );

  // Register intelligent prompts (simplified)
  mcp.prompt(
    "analyze_dax",
    "Analyze a DAX query and provide insights about its structure and potential improvements",
    [
      { name: "query", description: "DAX query to analyze", required: true }
    ],
    async (args: any) => {
      const analysis = await promptSystem.analyzeDaxQuery(args.query as string);
      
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
    "Generate a DAX solution based on business requirements",
    [
      { name: "requirements", description: "Business requirements for the DAX calculation", required: true }
    ],
    async (args: any) => {
      const solution = await promptSystem.generateDaxSolution(args.requirements as string);
      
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
    "explain_dax_concept",
    "Explain DAX concepts, functions, or patterns with examples",
    [
      { name: "concept", description: "DAX concept to explain", required: true }
    ],
    async (args: any) => {
      const explanation = await promptSystem.explainDaxConcept(args.concept as string);
      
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
    tools: 7,
    resources: 2,
    prompts: 3,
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
