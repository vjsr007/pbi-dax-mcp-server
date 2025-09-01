# Power BI DAX MCP Server

Minimal MCP server to run DAX queries against Power BI datasets via the executeQueries API.

## Setup

Set env vars:
- POWERBI_XMLA_ENDPOINT: powerbi://api.powerbi.com/v1.0/myorg/<workspaceNameOrId>
- AZURE_TENANT_ID: your tenant id (or common)
- AZURE_CLIENT_ID: app registration client id
- AZURE_CLIENT_SECRET: app registration secret

Auth behavior:
- If AZURE_CLIENT_ID and AZURE_CLIENT_SECRET are set, the server uses a service principal (client credentials).
- Otherwise, it falls back to user/Windows auth via DefaultAzureCredential. Sign in with `az login` (or VS Code/Azure PowerShell) so a user token is available.

Optional per-call param `database` (dataset id or name). If omitted, we try to infer workspace from POWERBI_XMLA_ENDPOINT, but still require dataset via `database`.

## Install

```
npm i
npm run build
```

## Run (stdio for MCP)

```
npm start
```

## Tools
- powerbi.health: quick env check
- powerbi.run_dax: run a DAX query

Input for run_dax:
```
{
  "query": "EVALUATE ROW(\"Now\", NOW())",
  "database": "<datasetId or name>"
}
```

## Copilot integration
Add to your Copilot MCP config (example):
```
{
  "mcpServers": {
    "pbi-dax": {
      "command": "node",
      "args": ["dist/server.js"],
      "env": {
        "POWERBI_XMLA_ENDPOINT": "powerbi://api.powerbi.com/v1.0/myorg/<workspace>",
  "AZURE_TENANT_ID": "<tenantId>"
      },
      "enabled": true
    }
  }
}
```
