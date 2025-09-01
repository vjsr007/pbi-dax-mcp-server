#!/usr/bin/env node
import { executeDax, getAccessToken, parseWorkspaceFromXmla, resolveGroupId, listDatasets, PBI_XMLA } from "./powerbi.js";

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  if (!cmd || ["help", "-h", "--help"].includes(cmd)) {
    console.log("Usage:\n  node dist/cli.js list\n  node dist/cli.js query <DAX> <datasetIdOrName>\n");
    process.exit(0);
  }

  if (cmd === "list") {
    if (!PBI_XMLA) throw new Error("POWERBI_XMLA_ENDPOINT is required");
    const token = await getAccessToken();
    const ws = parseWorkspaceFromXmla(PBI_XMLA);
    const groupId = await resolveGroupId(token, ws);
    const items = await listDatasets(token, groupId);
    console.log(JSON.stringify(items, null, 2));
    return;
  }

  if (cmd === "query") {
    const dax = rest[0];
    const db = rest[1];
    if (!dax || !db) throw new Error("Provide DAX and datasetId/name");
    const result = await executeDax(dax, db);
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  throw new Error(`Unknown command: ${cmd}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
