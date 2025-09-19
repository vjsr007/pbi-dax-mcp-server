// Enhanced types for the Power BI DAX MCP Server

export interface DatasetInfo {
  id: string;
  name: string;
  description?: string;
  configuredBy?: string;
  isRefreshable?: boolean;
  targetStorageMode?: string;
  createReportEmbedURL?: string;
  qnaEmbedURL?: string;
  upstreamDatasets?: DatasetUpstream[];
  users?: DatasetUser[];
  tables?: TableInfo[];
  relationships?: RelationshipInfo[];
  measures?: MeasureInfo[];
  calculations?: CalculationInfo[];
}

export interface TableInfo {
  name: string;
  description?: string;
  isHidden?: boolean;
  source?: string;
  columns?: ColumnInfo[];
  measures?: MeasureInfo[];
  hierarchies?: HierarchyInfo[];
}

export interface ColumnInfo {
  name: string;
  description?: string;
  dataType: string;
  isHidden?: boolean;
  isKey?: boolean;
  sortByColumn?: string;
  summarizeBy?: string;
  formatString?: string;
}

export interface MeasureInfo {
  name: string;
  description?: string;
  expression: string;
  formatString?: string;
  isHidden?: boolean;
  displayFolder?: string;
}

export interface RelationshipInfo {
  name?: string;
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
  crossFilteringBehavior?: string;
  isActive?: boolean;
  securityFilteringBehavior?: string;
}

export interface HierarchyInfo {
  name: string;
  description?: string;
  displayFolder?: string;
  isHidden?: boolean;
  levels?: HierarchyLevel[];
}

export interface HierarchyLevel {
  name: string;
  column: string;
  ordinal: number;
}

export interface CalculationInfo {
  name: string;
  description?: string;
  expression: string;
  calculationType: 'Column' | 'Measure' | 'Table';
  displayFolder?: string;
  isHidden?: boolean;
}

export interface DatasetUpstream {
  datasetId: string;
  name?: string;
}

export interface DatasetUser {
  emailAddress: string;
  datasetUserAccessRight: string;
  identifier: string;
}

export interface QueryExecutionMetrics {
  queryId: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  rowsReturned?: number;
  querySize: number;
  success: boolean;
  errorMessage?: string;
  daxQuery: string;
  datasetId: string;
  workspaceId?: string;
}

export interface DAXValidationResult {
  isValid: boolean;
  errors: DAXError[];
  warnings: DAXWarning[];
  suggestions: DAXSuggestion[];
  complexity: 'Low' | 'Medium' | 'High';
  estimatedPerformance: 'Fast' | 'Medium' | 'Slow';
}

export interface DAXError {
  message: string;
  line?: number;
  column?: number;
  severity: 'Error' | 'Warning' | 'Info';
  code?: string;
}

export interface DAXWarning {
  message: string;
  line?: number;
  column?: number;
  type: 'Performance' | 'Best Practice' | 'Syntax';
  suggestion?: string;
}

export interface DAXSuggestion {
  message: string;
  originalExpression?: string;
  suggestedExpression?: string;
  category: 'Performance' | 'Readability' | 'Best Practice';
  impact: 'High' | 'Medium' | 'Low';
}

export interface WorkspaceInfo {
  id: string;
  name: string;
  description?: string;
  type: 'Personal' | 'Group';
  state: 'Active' | 'Orphaned' | 'Deleted';
  isReadOnly?: boolean;
  isOnDedicatedCapacity?: boolean;
  capacityId?: string;
  defaultDatasetStorageFormat?: string;
  datasets?: DatasetInfo[];
  reports?: ReportInfo[];
  dashboards?: DashboardInfo[];
}

export interface ReportInfo {
  id: string;
  name: string;
  description?: string;
  datasetId?: string;
  embedUrl?: string;
  createdBy?: string;
  createdDateTime?: string;
  modifiedBy?: string;
  modifiedDateTime?: string;
}

export interface DashboardInfo {
  id: string;
  displayName: string;
  description?: string;
  embedUrl?: string;
  isReadOnly?: boolean;
}

export interface DAXTemplate {
  id: string;
  name: string;
  description: string;
  category: 'Time Intelligence' | 'Calculations' | 'Filtering' | 'Aggregation' | 'Text' | 'Date' | 'Lookup' | 'Statistical';
  complexity: 'Beginner' | 'Intermediate' | 'Advanced';
  template: string;
  parameters?: TemplateParameter[];
  examples?: TemplateExample[];
  tags?: string[];
}

export interface TemplateParameter {
  name: string;
  description: string;
  type: 'Table' | 'Column' | 'Measure' | 'Value' | 'Date';
  required: boolean;
  defaultValue?: string;
}

export interface TemplateExample {
  description: string;
  dax: string;
  result?: string;
}

export interface PerformanceAnalysis {
  queryId: string;
  executionTime: number;
  cpuTime?: number;
  memoryUsage?: number;
  storageEngineQueries?: number;
  formulaEngineQueries?: number;
  bottlenecks: PerformanceBottleneck[];
  recommendations: PerformanceRecommendation[];
  score: number; // 0-100
}

export interface PerformanceBottleneck {
  type: 'Storage Engine' | 'Formula Engine' | 'Network' | 'Memory' | 'CPU';
  description: string;
  impact: 'High' | 'Medium' | 'Low';
  affectedTables?: string[];
  affectedColumns?: string[];
}

export interface PerformanceRecommendation {
  category: 'Query Optimization' | 'Model Design' | 'DAX Rewrite' | 'Data Model';
  description: string;
  originalDax?: string;
  optimizedDax?: string;
  estimatedImprovement?: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
}

export interface ServerConfiguration {
  version: string;
  capabilities: string[];
  limits: {
    maxQuerySize: number;
    maxRowsReturned: number;
    queryTimeout: number;
  };
  features: {
    daxValidation: boolean;
    performanceAnalysis: boolean;
    schemaIntrospection: boolean;
    templateGeneration: boolean;
  };
}
