// Enhanced Power BI operations with schema introspection

import { fetch } from "undici";
import { getAccessToken, resolveGroupId, parseWorkspaceFromXmla, PBI_XMLA } from "./powerbi.js";
import { DatasetInfo, TableInfo, ColumnInfo, MeasureInfo, RelationshipInfo, WorkspaceInfo, ReportInfo, DashboardInfo } from './types.js';

export class PowerBIService {
  private static cache = new Map<string, any>();
  private static cacheTimeout = 5 * 60 * 1000; // 5 minutes

  private static async getCachedOrFetch<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.data;
    }

    const data = await fetcher();
    this.cache.set(key, { data, timestamp: Date.now() });
    return data;
  }

  static async getWorkspaceInfo(workspaceId?: string): Promise<WorkspaceInfo> {
    const token = await getAccessToken();
    
    if (!workspaceId) {
      if (!PBI_XMLA) throw new Error("POWERBI_XMLA_ENDPOINT env var is required");
      const workspaceSegment = parseWorkspaceFromXmla(PBI_XMLA);
      workspaceId = await resolveGroupId(token, workspaceSegment);
    }

    if (!workspaceId) {
      throw new Error("Could not determine workspace ID");
    }

    const cacheKey = `workspace_${workspaceId}`;
    return this.getCachedOrFetch(cacheKey, async () => {
      const url = `https://api.powerbi.com/v1.0/myorg/groups/${encodeURIComponent(workspaceId)}`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      
      if (!res.ok) {
        throw new Error(`Failed to get workspace info: ${res.status} ${res.statusText}`);
      }
      
      const workspaceData = await res.json() as any;
      
      // Get additional details
      const [datasets, reports, dashboards] = await Promise.all([
        this.getDatasets(workspaceId),
        this.getReports(workspaceId),
        this.getDashboards(workspaceId)
      ]);

      return {
        id: workspaceData.id,
        name: workspaceData.name,
        description: workspaceData.description,
        type: workspaceData.type || 'Group',
        state: workspaceData.state || 'Active',
        isReadOnly: workspaceData.isReadOnly,
        isOnDedicatedCapacity: workspaceData.isOnDedicatedCapacity,
        capacityId: workspaceData.capacityId,
        datasets,
        reports,
        dashboards
      };
    });
  }

  static async getDatasets(workspaceId?: string): Promise<DatasetInfo[]> {
    const token = await getAccessToken();
    
    if (!workspaceId) {
      if (!PBI_XMLA) throw new Error("POWERBI_XMLA_ENDPOINT env var is required");
      const workspaceSegment = parseWorkspaceFromXmla(PBI_XMLA);
      workspaceId = await resolveGroupId(token, workspaceSegment);
    }

    const cacheKey = `datasets_${workspaceId || 'myorg'}`;
    return this.getCachedOrFetch(cacheKey, async () => {
      const base = workspaceId 
        ? `https://api.powerbi.com/v1.0/myorg/groups/${encodeURIComponent(workspaceId)}`
        : `https://api.powerbi.com/v1.0/myorg`;
      
      const res = await fetch(`${base}/datasets?%24top=1000`, { 
        headers: { Authorization: `Bearer ${token}` } 
      });
      
      if (!res.ok) {
        throw new Error(`Failed to get datasets: ${res.status} ${res.statusText}`);
      }
      
      const data = await res.json() as { value: any[] };
      
      // Get detailed info for each dataset
      const datasetsWithDetails = await Promise.all(
        data.value.map(async (dataset) => {
          try {
            const details = await this.getDatasetSchema(dataset.id, workspaceId);
            return {
              id: dataset.id,
              name: dataset.name,
              description: dataset.description,
              configuredBy: dataset.configuredBy,
              isRefreshable: dataset.isRefreshable,
              targetStorageMode: dataset.targetStorageMode,
              createReportEmbedURL: dataset.createReportEmbedURL,
              qnaEmbedURL: dataset.qnaEmbedURL,
              ...details
            };
          } catch (error) {
            // Return basic info if detailed schema fails
            return {
              id: dataset.id,
              name: dataset.name,
              description: dataset.description,
              configuredBy: dataset.configuredBy,
              isRefreshable: dataset.isRefreshable,
              targetStorageMode: dataset.targetStorageMode
            };
          }
        })
      );

      return datasetsWithDetails;
    });
  }

  static async getDatasetSchema(datasetId: string, workspaceId?: string): Promise<Partial<DatasetInfo>> {
    const token = await getAccessToken();
    const cacheKey = `schema_${datasetId}`;
    
    return this.getCachedOrFetch(cacheKey, async () => {
      try {
        // Use XMLA endpoint to get schema information
        const xmlaQuery = `
          SELECT 
            [CATALOG_NAME],
            [TABLE_NAME], 
            [COLUMN_NAME],
            [DATA_TYPE],
            [IS_NULLABLE],
            [COLUMN_TYPE]
          FROM $SYSTEM.DBSCHEMA_COLUMNS
          WHERE [TABLE_TYPE] = 'TABLE'
          ORDER BY [TABLE_NAME], [ORDINAL_POSITION]
        `;
        
        const result = await this.executeXMLAQuery(datasetId, xmlaQuery, workspaceId);
        
        if (result?.results?.[0]?.tables?.[0]?.rows) {
          const rows = result.results[0].tables[0].rows;
          const tablesMap = new Map<string, TableInfo>();
          
          for (const row of rows) {
            const tableName = row[1]?.toString() || '';
            const columnName = row[2]?.toString() || '';
            const dataType = row[3]?.toString() || '';
            const isNullable = row[4];
            const columnType = row[5]?.toString() || '';
            
            if (!tablesMap.has(tableName)) {
              tablesMap.set(tableName, {
                name: tableName,
                columns: []
              });
            }
            
            const table = tablesMap.get(tableName)!;
            table.columns = table.columns || [];
            table.columns.push({
              name: columnName,
              dataType: dataType,
              isHidden: columnType === 'HIDDEN'
            });
          }
          
          return {
            tables: Array.from(tablesMap.values())
          };
        }
      } catch (error) {
        // Failed to get XMLA schema - continue with fallback
      }
      
      // Fallback to REST API
      try {
        const base = workspaceId 
          ? `https://api.powerbi.com/v1.0/myorg/groups/${encodeURIComponent(workspaceId)}`
          : `https://api.powerbi.com/v1.0/myorg`;
        
        const res = await fetch(`${base}/datasets/${encodeURIComponent(datasetId)}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        if (res.ok) {
          const datasetInfo = await res.json();
          return {
            description: datasetInfo.description,
            targetStorageMode: datasetInfo.targetStorageMode
          };
        }
      } catch (error) {
        // Failed to get REST API info - return empty object
      }
      
      return {};
    });
  }

  static async getReports(workspaceId?: string): Promise<ReportInfo[]> {
    const token = await getAccessToken();
    
    const base = workspaceId 
      ? `https://api.powerbi.com/v1.0/myorg/groups/${encodeURIComponent(workspaceId)}`
      : `https://api.powerbi.com/v1.0/myorg`;
    
    const res = await fetch(`${base}/reports?%24top=1000`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    if (!res.ok) {
      throw new Error(`Failed to get reports: ${res.status} ${res.statusText}`);
    }
    
    const data = await res.json() as { value: any[] };
    
    return data.value.map(report => ({
      id: report.id,
      name: report.name,
      description: report.description,
      datasetId: report.datasetId,
      embedUrl: report.embedUrl,
      createdBy: report.createdBy,
      createdDateTime: report.createdDateTime,
      modifiedBy: report.modifiedBy,
      modifiedDateTime: report.modifiedDateTime
    }));
  }

  static async getDashboards(workspaceId?: string): Promise<DashboardInfo[]> {
    const token = await getAccessToken();
    
    const base = workspaceId 
      ? `https://api.powerbi.com/v1.0/myorg/groups/${encodeURIComponent(workspaceId)}`
      : `https://api.powerbi.com/v1.0/myorg`;
    
    const res = await fetch(`${base}/dashboards?%24top=1000`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    if (!res.ok) {
      throw new Error(`Failed to get dashboards: ${res.status} ${res.statusText}`);
    }
    
    const data = await res.json() as { value: any[] };
    
    return data.value.map(dashboard => ({
      id: dashboard.id,
      displayName: dashboard.displayName,
      description: dashboard.description,
      embedUrl: dashboard.embedUrl,
      isReadOnly: dashboard.isReadOnly
    }));
  }

  static async executeXMLAQuery(datasetId: string, query: string, workspaceId?: string): Promise<any> {
    const token = await getAccessToken();
    
    const base = workspaceId 
      ? `https://api.powerbi.com/v1.0/myorg/groups/${encodeURIComponent(workspaceId)}`
      : `https://api.powerbi.com/v1.0/myorg`;
    
    const url = `${base}/datasets/${encodeURIComponent(datasetId)}/executeQueries`;
    const body = { 
      queries: [{ query }], 
      serializerSettings: { includeNulls: true } 
    };

    const res = await fetch(url, {
      method: "POST",
      headers: { 
        Authorization: `Bearer ${token}`, 
        "Content-Type": "application/json" 
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`XMLA query failed: ${res.status} ${res.statusText} - ${text}`);
    }

    return res.json();
  }

  static async getDatasetRefreshHistory(datasetId: string, workspaceId?: string): Promise<any[]> {
    const token = await getAccessToken();
    
    const base = workspaceId 
      ? `https://api.powerbi.com/v1.0/myorg/groups/${encodeURIComponent(workspaceId)}`
      : `https://api.powerbi.com/v1.0/myorg`;
    
    const res = await fetch(`${base}/datasets/${encodeURIComponent(datasetId)}/refreshes?%24top=10`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    if (!res.ok) {
      throw new Error(`Failed to get refresh history: ${res.status} ${res.statusText}`);
    }
    
    const data = await res.json() as { value: any[] };
    return data.value;
  }

  static async triggerDatasetRefresh(datasetId: string, workspaceId?: string): Promise<void> {
    const token = await getAccessToken();
    
    const base = workspaceId 
      ? `https://api.powerbi.com/v1.0/myorg/groups/${encodeURIComponent(workspaceId)}`
      : `https://api.powerbi.com/v1.0/myorg`;
    
    const res = await fetch(`${base}/datasets/${encodeURIComponent(datasetId)}/refreshes`, {
      method: 'POST',
      headers: { 
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        type: 'Full',
        commitMode: 'transactional',
        maxParallelism: 2,
        retryCount: 1
      })
    });
    
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Failed to trigger refresh: ${res.status} ${res.statusText} - ${text}`);
    }
  }

  static async getCapacityInfo(): Promise<any[]> {
    const token = await getAccessToken();
    
    const res = await fetch('https://api.powerbi.com/v1.0/myorg/capacities', {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    if (!res.ok) {
      throw new Error(`Failed to get capacity info: ${res.status} ${res.statusText}`);
    }
    
    const data = await res.json() as { value: any[] };
    return data.value;
  }

  static async getDataflowInfo(workspaceId?: string): Promise<any[]> {
    const token = await getAccessToken();
    
    const base = workspaceId 
      ? `https://api.powerbi.com/v1.0/myorg/groups/${encodeURIComponent(workspaceId)}`
      : `https://api.powerbi.com/v1.0/myorg`;
    
    const res = await fetch(`${base}/dataflows`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    if (!res.ok) {
      throw new Error(`Failed to get dataflows: ${res.status} ${res.statusText}`);
    }
    
    const data = await res.json() as { value: any[] };
    return data.value;
  }

  static clearCache(): void {
    this.cache.clear();
  }

  static getCacheStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys())
    };
  }
}
