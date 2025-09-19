// Resource system for serving dynamic content

import { PowerBIService } from './enhanced-powerbi.js';
import { DAXTemplateEngine } from './templates.js';
import { logger } from './logging.js';

export interface ResourceInfo {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

export class ResourceManager {
  private static instance: ResourceManager;
  
  private constructor() {}

  static getInstance(): ResourceManager {
    if (!ResourceManager.instance) {
      ResourceManager.instance = new ResourceManager();
    }
    return ResourceManager.instance;
  }

  async listResources(): Promise<ResourceInfo[]> {
    const resources: ResourceInfo[] = [
      {
        uri: "powerbi://workspace/info",
        name: "Workspace Information",
        description: "Current workspace details including datasets, reports, and dashboards",
        mimeType: "application/json"
      },
      {
        uri: "powerbi://datasets/list",
        name: "Dataset List",
        description: "List of all available datasets in the workspace",
        mimeType: "application/json"
      },
      {
        uri: "powerbi://templates/dax",
        name: "DAX Templates",
        description: "Collection of DAX code templates and examples",
        mimeType: "application/json"
      },
      {
        uri: "powerbi://templates/categories",
        name: "Template Categories",
        description: "Available template categories for DAX patterns",
        mimeType: "application/json"
      },
      {
        uri: "powerbi://documentation/functions",
        name: "DAX Functions Reference",
        description: "Comprehensive list of DAX functions with descriptions",
        mimeType: "application/json"
      },
      {
        uri: "powerbi://performance/best-practices",
        name: "Performance Best Practices",
        description: "Guidelines for writing efficient DAX queries",
        mimeType: "text/markdown"
      },
      {
        uri: "powerbi://examples/queries",
        name: "Example Queries",
        description: "Collection of common DAX query patterns",
        mimeType: "application/json"
      },
      {
        uri: "powerbi://schema/current",
        name: "Current Dataset Schema",
        description: "Schema information for the currently selected dataset",
        mimeType: "application/json"
      },
      {
        uri: "powerbi://telemetry/stats",
        name: "Usage Statistics",
        description: "Performance and usage metrics for the current session",
        mimeType: "application/json"
      },
      {
        uri: "powerbi://help/getting-started",
        name: "Getting Started Guide",
        description: "Quick start guide for using the DAX MCP Server",
        mimeType: "text/markdown"
      }
    ];

    // Add dynamic dataset-specific resources
    try {
      const datasets = await PowerBIService.getDatasets();
      for (const dataset of datasets.slice(0, 10)) { // Limit to prevent too many resources
        resources.push({
          uri: `powerbi://dataset/${dataset.id}/schema`,
          name: `${dataset.name} Schema`,
          description: `Schema information for dataset: ${dataset.name}`,
          mimeType: "application/json"
        });
        
        resources.push({
          uri: `powerbi://dataset/${dataset.id}/refresh-history`,
          name: `${dataset.name} Refresh History`,
          description: `Refresh history for dataset: ${dataset.name}`,
          mimeType: "application/json"
        });
      }
    } catch (error) {
      logger.warn("Failed to get datasets for resource list", { error: (error as Error).message });
    }

    return resources;
  }

  async getResource(uri: string): Promise<{ content: any; mimeType: string }> {
    logger.info(`Fetching resource: ${uri}`);

    try {
      // Parse the URI - simple string parsing since URL constructor may not be available
      const parts = uri.replace('powerbi://', '').split('/');
      const pathSegments = parts.filter(Boolean);

      switch (pathSegments[0]) {
        case 'workspace':
          return await this.getWorkspaceResource(pathSegments.slice(1));
        
        case 'datasets':
          return await this.getDatasetsResource(pathSegments.slice(1));
        
        case 'dataset':
          return await this.getDatasetResource(pathSegments.slice(1));
        
        case 'templates':
          return await this.getTemplatesResource(pathSegments.slice(1));
        
        case 'documentation':
          return await this.getDocumentationResource(pathSegments.slice(1));
        
        case 'performance':
          return await this.getPerformanceResource(pathSegments.slice(1));
        
        case 'examples':
          return await this.getExamplesResource(pathSegments.slice(1));
        
        case 'schema':
          return await this.getSchemaResource(pathSegments.slice(1));
        
        case 'telemetry':
          return await this.getTelemetryResource(pathSegments.slice(1));
        
        case 'help':
          return await this.getHelpResource(pathSegments.slice(1));
        
        default:
          throw new Error(`Unknown resource type: ${pathSegments[0]}`);
      }
    } catch (error) {
      logger.error(`Failed to fetch resource: ${uri}`, { error: (error as Error).message });
      throw error;
    }
  }

  private async getWorkspaceResource(pathSegments: string[]): Promise<{ content: any; mimeType: string }> {
    if (pathSegments[0] === 'info') {
      const workspaceInfo = await PowerBIService.getWorkspaceInfo();
      return { content: workspaceInfo, mimeType: 'application/json' };
    }
    throw new Error(`Unknown workspace resource: ${pathSegments.join('/')}`);
  }

  private async getDatasetsResource(pathSegments: string[]): Promise<{ content: any; mimeType: string }> {
    if (pathSegments[0] === 'list') {
      const datasets = await PowerBIService.getDatasets();
      return { content: datasets, mimeType: 'application/json' };
    }
    throw new Error(`Unknown datasets resource: ${pathSegments.join('/')}`);
  }

  private async getDatasetResource(pathSegments: string[]): Promise<{ content: any; mimeType: string }> {
    const datasetId = pathSegments[0];
    const action = pathSegments[1];

    if (!datasetId) {
      throw new Error('Dataset ID is required');
    }

    switch (action) {
      case 'schema':
        const schema = await PowerBIService.getDatasetSchema(datasetId);
        return { content: schema, mimeType: 'application/json' };
      
      case 'refresh-history':
        const history = await PowerBIService.getDatasetRefreshHistory(datasetId);
        return { content: history, mimeType: 'application/json' };
      
      default:
        throw new Error(`Unknown dataset action: ${action}`);
    }
  }

  private async getTemplatesResource(pathSegments: string[]): Promise<{ content: any; mimeType: string }> {
    const resourceType = pathSegments[0];

    switch (resourceType) {
      case 'dax':
        const templates = DAXTemplateEngine.getAllTemplates();
        return { content: templates, mimeType: 'application/json' };
      
      case 'categories':
        const categories = DAXTemplateEngine.getTemplateCategories();
        return { content: categories, mimeType: 'application/json' };
      
      default:
        throw new Error(`Unknown templates resource: ${resourceType}`);
    }
  }

  private async getDocumentationResource(pathSegments: string[]): Promise<{ content: any; mimeType: string }> {
    const docType = pathSegments[0];

    if (docType === 'functions') {
      const functions = this.getDaxFunctionsReference();
      return { content: functions, mimeType: 'application/json' };
    }

    throw new Error(`Unknown documentation resource: ${docType}`);
  }

  private async getPerformanceResource(pathSegments: string[]): Promise<{ content: any; mimeType: string }> {
    const perfType = pathSegments[0];

    if (perfType === 'best-practices') {
      const bestPractices = this.getPerformanceBestPractices();
      return { content: bestPractices, mimeType: 'text/markdown' };
    }

    throw new Error(`Unknown performance resource: ${perfType}`);
  }

  private async getExamplesResource(pathSegments: string[]): Promise<{ content: any; mimeType: string }> {
    const exampleType = pathSegments[0];

    if (exampleType === 'queries') {
      const examples = this.getExampleQueries();
      return { content: examples, mimeType: 'application/json' };
    }

    throw new Error(`Unknown examples resource: ${exampleType}`);
  }

  private async getSchemaResource(pathSegments: string[]): Promise<{ content: any; mimeType: string }> {
    const schemaType = pathSegments[0];

    if (schemaType === 'current') {
      // Return schema for the first available dataset
      const datasets = await PowerBIService.getDatasets();
      if (datasets.length > 0) {
        const schema = await PowerBIService.getDatasetSchema(datasets[0].id);
        return { content: schema, mimeType: 'application/json' };
      } else {
        return { content: { message: 'No datasets available' }, mimeType: 'application/json' };
      }
    }

    throw new Error(`Unknown schema resource: ${schemaType}`);
  }

  private async getTelemetryResource(pathSegments: string[]): Promise<{ content: any; mimeType: string }> {
    const telemetryType = pathSegments[0];

    if (telemetryType === 'stats') {
      // This will be implemented when we integrate the telemetry system
      const stats = {
        message: 'Telemetry system ready',
        timestamp: new Date().toISOString()
      };
      return { content: stats, mimeType: 'application/json' };
    }

    throw new Error(`Unknown telemetry resource: ${telemetryType}`);
  }

  private async getHelpResource(pathSegments: string[]): Promise<{ content: any; mimeType: string }> {
    const helpType = pathSegments[0];

    if (helpType === 'getting-started') {
      const guide = this.getGettingStartedGuide();
      return { content: guide, mimeType: 'text/markdown' };
    }

    throw new Error(`Unknown help resource: ${helpType}`);
  }

  private getDaxFunctionsReference(): any[] {
    return [
      {
        name: "CALCULATE",
        category: "Filter",
        description: "Evaluates an expression in a modified filter context",
        syntax: "CALCULATE(<expression>[, <filter1>][, <filter2>]...)",
        examples: [
          "CALCULATE(SUM(Sales[Amount]), Product[Category] = \"Electronics\")",
          "CALCULATE([Total Sales], YEAR(Date[Date]) = 2023)"
        ]
      },
      {
        name: "SUM",
        category: "Aggregation",
        description: "Returns the sum of all the numbers in a column",
        syntax: "SUM(<column>)",
        examples: [
          "SUM(Sales[Amount])",
          "SUM(Product[Price])"
        ]
      },
      {
        name: "SUMX",
        category: "Iterator",
        description: "Returns the sum of an expression evaluated for each row in a table",
        syntax: "SUMX(<table>, <expression>)",
        examples: [
          "SUMX(Sales, Sales[Quantity] * Sales[Price])",
          "SUMX(FILTER(Product, Product[Category] = \"Electronics\"), Product[Price])"
        ]
      },
      {
        name: "FILTER",
        category: "Filter",
        description: "Returns a table that represents a subset of another table or expression",
        syntax: "FILTER(<table>, <filter>)",
        examples: [
          "FILTER(Product, Product[Price] > 100)",
          "FILTER(Sales, Sales[Date] >= DATE(2023, 1, 1))"
        ]
      },
      {
        name: "ALL",
        category: "Filter",
        description: "Returns all the rows in a table, or all the values in a column, ignoring any filters",
        syntax: "ALL([<table> | <column>[, <column>...]])",
        examples: [
          "ALL(Product)",
          "ALL(Product[Category])",
          "CALCULATE(SUM(Sales[Amount]), ALL(Product[Category]))"
        ]
      }
    ];
  }

  private getPerformanceBestPractices(): string {
    return `# DAX Performance Best Practices

## General Guidelines

### 1. Use Variables (VAR)
- Store intermediate calculations in variables to avoid recalculation
- Improves readability and performance

\`\`\`dax
// Good
VAR TotalSales = SUM(Sales[Amount])
VAR TotalCost = SUM(Sales[Cost])
RETURN TotalSales - TotalCost

// Avoid
SUM(Sales[Amount]) - SUM(Sales[Cost])
\`\`\`

### 2. Prefer SUMX over SUM when needed
- Use SUM for simple aggregations
- Use SUMX for row-by-row calculations

### 3. Avoid Expensive Functions
- Be careful with FILTER(ALL(...))
- Consider KEEPFILTERS instead of nested CALCULATE
- Use SELECTEDVALUE instead of VALUES when expecting single value

### 4. Optimize Filter Context
- Place most selective filters first
- Use KEEPFILTERS to preserve existing filters
- Avoid unnecessary ALL() functions

### 5. Model Design Matters
- Proper relationships reduce need for complex DAX
- Star schema performs better than snowflake
- Hide unnecessary columns and tables

## Time Intelligence Tips

- Use dedicated Date table
- Mark Date table in model
- Prefer built-in time intelligence functions
- Cache expensive time calculations in variables

## Memory and Performance

- Limit result set size with TOP or filters
- Use measures instead of calculated columns when possible
- Avoid text functions in intensive calculations
- Consider aggregation tables for large datasets`;
  }

  private getExampleQueries(): any[] {
    return [
      {
        name: "Total Sales",
        description: "Calculate total sales amount",
        category: "Basic Aggregation",
        dax: "Total Sales = SUM(Sales[Amount])",
        complexity: "Beginner"
      },
      {
        name: "Sales Growth %",
        description: "Calculate year-over-year sales growth percentage",
        category: "Time Intelligence",
        dax: `Sales Growth % = 
VAR CurrentYear = SUM(Sales[Amount])
VAR PreviousYear = CALCULATE(
    SUM(Sales[Amount]),
    SAMEPERIODLASTYEAR(Date[Date])
)
RETURN 
DIVIDE(CurrentYear - PreviousYear, PreviousYear)`,
        complexity: "Intermediate"
      },
      {
        name: "Top 10 Products",
        description: "Show only top 10 products by sales",
        category: "Ranking",
        dax: `Top 10 Products Sales = 
VAR TopProducts = 
TOPN(10, VALUES(Product[ProductName]), [Total Sales], DESC)
RETURN
IF(Product[ProductName] IN TopProducts, [Total Sales], BLANK())`,
        complexity: "Advanced"
      },
      {
        name: "Running Total",
        description: "Calculate running total of sales",
        category: "Cumulative",
        dax: `Running Total = 
CALCULATE(
    [Total Sales],
    FILTER(
        ALL(Date[Date]),
        Date[Date] <= MAX(Date[Date])
    )
)`,
        complexity: "Intermediate"
      }
    ];
  }

  private getGettingStartedGuide(): string {
    return `# Power BI DAX MCP Server - Getting Started

## Overview
This MCP server provides advanced DAX query capabilities for Power BI datasets through various tools and resources.

## Available Tools

### Core Tools
- **powerbi_run_dax**: Execute DAX queries against datasets
- **powerbi_list_datasets**: List available datasets in workspace
- **powerbi_health**: Check server configuration
- **powerbi_validate_dax**: Validate DAX syntax and performance
- **powerbi_get_schema**: Get dataset schema information
- **powerbi_suggest_templates**: Get DAX template suggestions

### Analysis Tools
- **powerbi_analyze_performance**: Analyze query performance
- **powerbi_optimize_query**: Get optimization suggestions
- **powerbi_generate_dax**: Generate DAX from templates

## Quick Start

1. **Set Environment Variables**:
   - POWERBI_XMLA_ENDPOINT
   - AZURE_TENANT_ID
   - AZURE_CLIENT_ID (optional)
   - AZURE_CLIENT_SECRET (optional)

2. **Check Health**:
   Use the health tool to verify configuration

3. **List Datasets**:
   Get available datasets in your workspace

4. **Run Your First Query**:
   Execute a simple DAX query like "EVALUATE ROW(\\"Hello\\", \\"World\\")"

## Resources Available

- Workspace information
- Dataset schemas
- DAX templates and examples
- Performance best practices
- Function reference
- Usage statistics

## Tips for Success

- Start with simple queries
- Use the validation tool before running complex DAX
- Leverage templates for common patterns
- Monitor performance metrics
- Follow DAX best practices

## Support

For issues or questions, check the error logs and telemetry resources for diagnostic information.`;
  }
}

export const resourceManager = ResourceManager.getInstance();
