import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { PBI_XMLA, TENANT_ID, CLIENT_ID, CLIENT_SECRET, executeDax, getAccessToken, parseWorkspaceFromXmla, resolveGroupId, listDatasets } from "./powerbi.js";

async function main() {
  const transport = new StdioServerTransport();
  const mcp = new McpServer({ name: "pbi-dax-mcp-server", version: "0.1.0" });

  // Register tools
  mcp.tool(
    "powerbi_run_dax",
    "Run a DAX query against a Power BI dataset via REST executeQueries. Needs POWERBI_XMLA_ENDPOINT and AAD creds.",
    {
      query: z.string().describe("DAX query to execute"),
      database: z.string().optional().describe("Dataset ID or name (optional if embedded in XMLA env)"),
    },
    async (args) => {
      const result = await executeDax(args.query, args.database);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    }
  );

  mcp.tool(
    "powerbi_list_datasets",
    "List datasets visible in the workspace indicated by POWERBI_XMLA_ENDPOINT.",
    {},
    async () => {
      if (!PBI_XMLA) throw new Error("POWERBI_XMLA_ENDPOINT env var is required");
      const token = await getAccessToken();
      const workspaceSegment = parseWorkspaceFromXmla(PBI_XMLA);
      const groupId = await resolveGroupId(token, workspaceSegment);
      const items = await listDatasets(token, groupId);
      return { content: [{ type: "text", text: JSON.stringify(items, null, 2) }] };
    }
  );

  mcp.tool("powerbi_health", "Checks server/env configuration visibility.", async () => {
    const visible = {
      hasXmla: Boolean(PBI_XMLA),
      tenant: TENANT_ID,
      hasClientId: Boolean(CLIENT_ID),
      hasClientSecret: Boolean(CLIENT_SECRET),
    };
    return { content: [{ type: "text", text: JSON.stringify(visible, null, 2) }] };
  });

  await mcp.connect(transport);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
