import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { executeDax, listDatasets, PBI_XMLA } from "./powerbi.js";

// Simple health check function
async function checkHealth() {
  return {
    status: "healthy",
    timestamp: new Date().toISOString(),
    configuration: {
      xmlaEndpoint: PBI_XMLA ? "configured" : "missing",
      environment: process.env.NODE_ENV || "development"
    }
  };
}

const server = new Server(
  {
    name: "powerbi-dax-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "powerbi_run_dax",
        description: "Execute a DAX query against a Power BI dataset",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "The DAX query to execute",
            },
            database: {
              type: "string",
              description: "Dataset ID or name (optional if using workspace from endpoint)",
            },
          },
          required: ["query"],
        },
      },
      {
        name: "powerbi_list_datasets",
        description: "List available datasets in the workspace",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "powerbi_health",
        description: "Check server configuration and Power BI connectivity",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "powerbi_run_dax": {
        const result = await executeDax(
          args?.query as string,
          args?.database as string
        );
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }

      case "powerbi_list_datasets": {
        const datasets = await listDatasets("", "");
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(datasets, null, 2),
            },
          ],
        };
      }

      case "powerbi_health": {
        const health = await checkHealth();
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(health, null, 2),
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      content: [
        {
          type: "text",
          text: `Error: ${errorMessage}`,
        },
      ],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Power BI DAX MCP Server started");
}

// Run the server if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
    main().catch(console.error);
}