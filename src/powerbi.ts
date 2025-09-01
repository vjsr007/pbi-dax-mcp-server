import { ConfidentialClientApplication } from "@azure/msal-node";
import { DefaultAzureCredential } from "@azure/identity";
import { fetch } from "undici";

// Env vars
export const PBI_XMLA = process.env.POWERBI_XMLA_ENDPOINT || process.env.PBI_XMLA || process.env.POWERBI_CONNECTION_STRING;
export const TENANT_ID = process.env.AZURE_TENANT_ID || "common";
export const CLIENT_ID = process.env.AZURE_CLIENT_ID;
export const CLIENT_SECRET = process.env.AZURE_CLIENT_SECRET;

export type DatasetRef = { id: string; name: string };

export async function getAccessToken(): Promise<string> {
  const scopes = ["https://analysis.windows.net/powerbi/api/.default"] as const;

  if (CLIENT_ID && CLIENT_SECRET) {
    const authority = `https://login.microsoftonline.com/${TENANT_ID}`;
    const cca = new ConfidentialClientApplication({ auth: { clientId: CLIENT_ID, clientSecret: CLIENT_SECRET, authority } });
    const result = await cca.acquireTokenByClientCredential({ scopes: [...scopes] });
    if (!result?.accessToken) throw new Error("Failed to acquire access token via service principal");
    return result.accessToken;
  }

  const dac = new DefaultAzureCredential();
  const token = await dac.getToken(scopes[0]);
  if (!token?.token) throw new Error("Failed to acquire user token. Run 'az login' or set AZURE_CLIENT_ID/SECRET.");
  return token.token;
}

export function parseWorkspaceFromXmla(xmla: string): string | undefined {
  try {
    const url = new URL(xmla.replace(/^powerbi:\/\//i, "https://"));
    const parts = url.pathname.split("/").filter(Boolean);
    const myorgIdx = parts.findIndex((p: string) => p.toLowerCase() === "myorg");
    if (myorgIdx >= 0 && parts.length > myorgIdx + 1) return parts[myorgIdx + 1];
  } catch {
    // ignore
  }
  return undefined;
}

export function looksLikeGuid(s: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}

export async function resolveGroupId(token: string, workspaceSegment?: string): Promise<string | undefined> {
  if (!workspaceSegment) return undefined;
  if (looksLikeGuid(workspaceSegment)) return workspaceSegment;
  const res = await fetch("https://api.powerbi.com/v1.0/myorg/groups?%24top=5000", { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Failed to list groups: ${res.status} ${res.statusText}`);
  const data = (await res.json()) as { value?: Array<{ id: string; name: string }>; };
  const match = data.value?.find((g) => g.name?.toLowerCase() === workspaceSegment.toLowerCase());
  return match?.id;
}

export async function listDatasets(token: string, groupId?: string): Promise<DatasetRef[]> {
  const base = groupId
    ? `https://api.powerbi.com/v1.0/myorg/groups/${encodeURIComponent(groupId)}`
    : `https://api.powerbi.com/v1.0/myorg`;
  const res = await fetch(`${base}/datasets?%24top=5000`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Failed to list datasets: ${res.status} ${res.statusText}`);
  const data = (await res.json()) as { value?: Array<{ id: string; name: string }>; };
  return (data.value || []).map(({ id, name }) => ({ id, name }));
}

export async function resolveDatasetId(token: string, database?: string, groupId?: string): Promise<string> {
  if (database && looksLikeGuid(database)) return database;
  const all = await listDatasets(token, groupId);
  if (database) {
    const match = all.find((d) => d.name?.toLowerCase() === database.toLowerCase());
    if (match?.id) return match.id;
    throw new Error(`Dataset named '${database}' not found${groupId ? " in workspace" : ""}.`);
  }
  if (all.length === 1) return all[0].id;
  throw new Error(`Dataset not specified. ${all.length ? `Candidates: ${all.map(d=>`${d.name} (${d.id})`).join(", ")}` : "No datasets found."}`);
}

export async function executeDax(query: string, database?: string): Promise<any> {
  if (!PBI_XMLA) throw new Error("POWERBI_XMLA_ENDPOINT env var is required");
  const token = await getAccessToken();
  const workspaceSegment = parseWorkspaceFromXmla(PBI_XMLA);
  const groupId = await resolveGroupId(token, workspaceSegment);
  const datasetId = await resolveDatasetId(token, database, groupId);

  const url = `https://api.powerbi.com/v1.0/myorg/datasets/${encodeURIComponent(datasetId)}/executeQueries`;
  const body = { queries: [{ query }], serializerSettings: { includeNulls: true } };

  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Power BI executeQueries failed: ${res.status} ${res.statusText} - ${text}`);
  }
  return res.json();
}
