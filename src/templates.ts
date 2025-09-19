// DAX template system for code generation and suggestions

import { DAXTemplate, TemplateParameter, TemplateExample } from './types.js';

export class DAXTemplateEngine {
  private static readonly TEMPLATES: DAXTemplate[] = [
    {
      id: 'ytd_calculation',
      name: 'Year-to-Date Calculation',
      description: 'Calculate year-to-date values for any measure',
      category: 'Time Intelligence',
      complexity: 'Intermediate',
      template: `{{measureName}} YTD = 
VAR YTDResult = 
CALCULATE(
    {{baseMeasure}},
    DATESYTD({{dateColumn}})
)
RETURN YTDResult`,
      parameters: [
        {
          name: 'measureName',
          description: 'Name for the new YTD measure',
          type: 'Value',
          required: true
        },
        {
          name: 'baseMeasure',
          description: 'The base measure to calculate YTD for',
          type: 'Measure',
          required: true
        },
        {
          name: 'dateColumn',
          description: 'Date column from date table',
          type: 'Column',
          required: true
        }
      ],
      examples: [
        {
          description: 'Sales YTD calculation',
          dax: `Sales YTD = 
VAR YTDResult = 
CALCULATE(
    [Total Sales],
    DATESYTD('Date'[Date])
)
RETURN YTDResult`,
          result: 'Returns year-to-date sales from January 1st to current date'
        }
      ],
      tags: ['time-intelligence', 'ytd', 'dates', 'calculation']
    },
    {
      id: 'previous_period_comparison',
      name: 'Previous Period Comparison',
      description: 'Compare current period with previous period',
      category: 'Time Intelligence',
      complexity: 'Advanced',
      template: `{{measureName}} vs Previous {{period}} = 
VAR CurrentPeriod = {{baseMeasure}}
VAR PreviousPeriod = 
CALCULATE(
    {{baseMeasure}},
    {{timeIntelligenceFunction}}({{dateColumn}}, {{periodOffset}})
)
VAR Difference = CurrentPeriod - PreviousPeriod
VAR PercentageChange = 
IF(
    PreviousPeriod <> 0,
    DIVIDE(Difference, PreviousPeriod),
    BLANK()
)
RETURN 
IF(
    {{returnType}} = "Absolute",
    Difference,
    PercentageChange
)`,
      parameters: [
        {
          name: 'measureName',
          description: 'Name for the comparison measure',
          type: 'Value',
          required: true
        },
        {
          name: 'baseMeasure',
          description: 'The measure to compare',
          type: 'Measure',
          required: true
        },
        {
          name: 'period',
          description: 'Period type (Month, Quarter, Year)',
          type: 'Value',
          required: true,
          defaultValue: 'Month'
        },
        {
          name: 'dateColumn',
          description: 'Date column reference',
          type: 'Column',
          required: true
        },
        {
          name: 'timeIntelligenceFunction',
          description: 'DAX time intelligence function',
          type: 'Value',
          required: true,
          defaultValue: 'DATEADD'
        },
        {
          name: 'periodOffset',
          description: 'Number of periods to go back',
          type: 'Value',
          required: true,
          defaultValue: '-1'
        },
        {
          name: 'returnType',
          description: 'Return absolute difference or percentage',
          type: 'Value',
          required: true,
          defaultValue: 'Percentage'
        }
      ],
      examples: [
        {
          description: 'Monthly sales comparison',
          dax: `Sales vs Previous Month = 
VAR CurrentPeriod = [Total Sales]
VAR PreviousPeriod = 
CALCULATE(
    [Total Sales],
    DATEADD('Date'[Date], -1, MONTH)
)
VAR Difference = CurrentPeriod - PreviousPeriod
VAR PercentageChange = 
IF(
    PreviousPeriod <> 0,
    DIVIDE(Difference, PreviousPeriod),
    BLANK()
)
RETURN PercentageChange`
        }
      ],
      tags: ['time-intelligence', 'comparison', 'previous-period', 'growth']
    },
    {
      id: 'running_total',
      name: 'Running Total',
      description: 'Calculate cumulative sum over time',
      category: 'Aggregation',
      complexity: 'Intermediate',
      template: `{{measureName}} Running Total = 
CALCULATE(
    {{baseMeasure}},
    FILTER(
        ALL({{dateTable}}),
        {{dateColumn}} <= MAX({{dateColumn}})
    )
)`,
      parameters: [
        {
          name: 'measureName',
          description: 'Name for the running total measure',
          type: 'Value',
          required: true
        },
        {
          name: 'baseMeasure',
          description: 'The measure to calculate running total for',
          type: 'Measure',
          required: true
        },
        {
          name: 'dateTable',
          description: 'Date table name',
          type: 'Table',
          required: true
        },
        {
          name: 'dateColumn',
          description: 'Date column for ordering',
          type: 'Column',
          required: true
        }
      ],
      examples: [
        {
          description: 'Sales running total',
          dax: `Sales Running Total = 
CALCULATE(
    [Total Sales],
    FILTER(
        ALL('Date'),
        'Date'[Date] <= MAX('Date'[Date])
    )
)`
        }
      ],
      tags: ['running-total', 'cumulative', 'aggregation']
    },
    {
      id: 'top_n_customers',
      name: 'Top N Analysis',
      description: 'Find top N items by a measure',
      category: 'Filtering',
      complexity: 'Advanced',
      template: `Top {{n}} {{entity}} by {{measureName}} = 
VAR TopEntities = 
TOPN(
    {{n}},
    VALUES({{entityTable}}[{{entityColumn}}]),
    {{baseMeasure}},
    DESC
)
VAR IsInTopN = 
IF(
    {{entityTable}}[{{entityColumn}}] IN TopEntities,
    {{baseMeasure}},
    BLANK()
)
RETURN IsInTopN`,
      parameters: [
        {
          name: 'n',
          description: 'Number of top items to show',
          type: 'Value',
          required: true,
          defaultValue: '10'
        },
        {
          name: 'entity',
          description: 'Entity name (e.g., Customers, Products)',
          type: 'Value',
          required: true
        },
        {
          name: 'measureName',
          description: 'Measure name for ranking',
          type: 'Value',
          required: true
        },
        {
          name: 'entityTable',
          description: 'Table containing the entities',
          type: 'Table',
          required: true
        },
        {
          name: 'entityColumn',
          description: 'Column with entity names/IDs',
          type: 'Column',
          required: true
        },
        {
          name: 'baseMeasure',
          description: 'Measure to rank by',
          type: 'Measure',
          required: true
        }
      ],
      examples: [
        {
          description: 'Top 10 customers by sales',
          dax: `Top 10 Customers by Sales = 
VAR TopCustomers = 
TOPN(
    10,
    VALUES(Customer[CustomerName]),
    [Total Sales],
    DESC
)
VAR IsInTopN = 
IF(
    Customer[CustomerName] IN TopCustomers,
    [Total Sales],
    BLANK()
)
RETURN IsInTopN`
        }
      ],
      tags: ['top-n', 'ranking', 'filtering', 'analysis']
    },
    {
      id: 'abc_analysis',
      name: 'ABC Analysis (Pareto)',
      description: 'Categorize items using ABC analysis based on cumulative percentage',
      category: 'Statistical',
      complexity: 'Advanced',
      template: `{{entity}} ABC Category = 
VAR EntityValue = {{baseMeasure}}
VAR TotalValue = 
CALCULATE(
    {{baseMeasure}},
    ALL({{entityTable}})
)
VAR CurrentEntityRank = 
RANKX(
    ALL({{entityTable}}),
    {{baseMeasure}},
    ,
    DESC
)
VAR CumulativeValue = 
SUMX(
    FILTER(
        ALL({{entityTable}}),
        RANKX(
            ALL({{entityTable}}),
            {{baseMeasure}},
            ,
            DESC
        ) <= CurrentEntityRank
    ),
    {{baseMeasure}}
)
VAR CumulativePercentage = DIVIDE(CumulativeValue, TotalValue)
VAR ABCCategory = 
SWITCH(
    TRUE(),
    CumulativePercentage <= 0.8, "A",
    CumulativePercentage <= 0.95, "B",
    "C"
)
RETURN ABCCategory`,
      parameters: [
        {
          name: 'entity',
          description: 'Entity name (e.g., Product, Customer)',
          type: 'Value',
          required: true
        },
        {
          name: 'entityTable',
          description: 'Table containing the entities',
          type: 'Table',
          required: true
        },
        {
          name: 'baseMeasure',
          description: 'Measure to analyze (e.g., Sales, Profit)',
          type: 'Measure',
          required: true
        }
      ],
      examples: [
        {
          description: 'Product ABC analysis by sales',
          dax: `Product ABC Category = 
VAR ProductSales = [Total Sales]
VAR TotalSales = 
CALCULATE(
    [Total Sales],
    ALL(Product)
)
VAR CurrentProductRank = 
RANKX(
    ALL(Product),
    [Total Sales],
    ,
    DESC
)
VAR CumulativeValue = 
SUMX(
    FILTER(
        ALL(Product),
        RANKX(
            ALL(Product),
            [Total Sales],
            ,
            DESC
        ) <= CurrentProductRank
    ),
    [Total Sales]
)
VAR CumulativePercentage = DIVIDE(CumulativeValue, TotalSales)
VAR ABCCategory = 
SWITCH(
    TRUE(),
    CumulativePercentage <= 0.8, "A",
    CumulativePercentage <= 0.95, "B",
    "C"
)
RETURN ABCCategory`
        }
      ],
      tags: ['abc-analysis', 'pareto', 'categorization', 'ranking']
    },
    {
      id: 'dynamic_segmentation',
      name: 'Dynamic Customer Segmentation',
      description: 'Segment customers based on RFM (Recency, Frequency, Monetary) analysis',
      category: 'Statistical',
      complexity: 'Advanced',
      template: `{{entity}} {{segmentType}} Score = 
VAR {{segmentType}}Value = {{segmentMeasure}}
VAR {{segmentType}}Quartiles = 
ADDCOLUMNS(
    SUMMARIZE(
        ALL({{entityTable}}),
        {{entityTable}}[{{entityColumn}}]
    ),
    "{{segmentType}}", {{segmentMeasure}}
)
VAR Q1 = PERCENTILE.INC({{segmentType}}Quartiles[{{segmentType}}], 0.25)
VAR Q2 = PERCENTILE.INC({{segmentType}}Quartiles[{{segmentType}}], 0.5)
VAR Q3 = PERCENTILE.INC({{segmentType}}Quartiles[{{segmentType}}], 0.75)
VAR Score = 
SWITCH(
    TRUE(),
    {{segmentType}}Value >= Q3, 4,
    {{segmentType}}Value >= Q2, 3,
    {{segmentType}}Value >= Q1, 2,
    1
)
RETURN Score`,
      parameters: [
        {
          name: 'entity',
          description: 'Entity name (usually Customer)',
          type: 'Value',
          required: true,
          defaultValue: 'Customer'
        },
        {
          name: 'segmentType',
          description: 'Segment type (Recency, Frequency, Monetary)',
          type: 'Value',
          required: true
        },
        {
          name: 'entityTable',
          description: 'Table containing the entities',
          type: 'Table',
          required: true
        },
        {
          name: 'entityColumn',
          description: 'Column with entity IDs',
          type: 'Column',
          required: true
        },
        {
          name: 'segmentMeasure',
          description: 'Measure for segmentation',
          type: 'Measure',
          required: true
        }
      ],
      examples: [
        {
          description: 'Customer monetary score',
          dax: `Customer Monetary Score = 
VAR MonetaryValue = [Total Sales]
VAR MonetaryQuartiles = 
ADDCOLUMNS(
    SUMMARIZE(
        ALL(Customer),
        Customer[CustomerID]
    ),
    "Monetary", [Total Sales]
)
VAR Q1 = PERCENTILE.INC(MonetaryQuartiles[Monetary], 0.25)
VAR Q2 = PERCENTILE.INC(MonetaryQuartiles[Monetary], 0.5)
VAR Q3 = PERCENTILE.INC(MonetaryQuartiles[Monetary], 0.75)
VAR Score = 
SWITCH(
    TRUE(),
    MonetaryValue >= Q3, 4,
    MonetaryValue >= Q2, 3,
    MonetaryValue >= Q1, 2,
    1
)
RETURN Score`
        }
      ],
      tags: ['segmentation', 'rfm', 'customer-analysis', 'scoring']
    }
  ];

  static getAllTemplates(): DAXTemplate[] {
    return this.TEMPLATES;
  }

  static getTemplatesByCategory(category: DAXTemplate['category']): DAXTemplate[] {
    return this.TEMPLATES.filter(template => template.category === category);
  }

  static getTemplatesByComplexity(complexity: DAXTemplate['complexity']): DAXTemplate[] {
    return this.TEMPLATES.filter(template => template.complexity === complexity);
  }

  static searchTemplates(query: string): DAXTemplate[] {
    const searchTerm = query.toLowerCase();
    return this.TEMPLATES.filter(template => 
      template.name.toLowerCase().includes(searchTerm) ||
      template.description.toLowerCase().includes(searchTerm) ||
      template.tags?.some(tag => tag.toLowerCase().includes(searchTerm))
    );
  }

  static generateDAX(templateId: string, parameters: Record<string, string>): string {
    const template = this.TEMPLATES.find(t => t.id === templateId);
    if (!template) {
      throw new Error(`Template with ID '${templateId}' not found`);
    }

    // Validate required parameters
    const requiredParams = template.parameters?.filter(p => p.required) || [];
    for (const param of requiredParams) {
      if (!parameters[param.name]) {
        throw new Error(`Required parameter '${param.name}' is missing`);
      }
    }

    // Replace placeholders in template
    let dax = template.template;
    for (const [key, value] of Object.entries(parameters)) {
      const placeholder = new RegExp(`{{${key}}}`, 'g');
      dax = dax.replace(placeholder, value);
    }

    // Fill in default values for missing optional parameters
    const allParams = template.parameters || [];
    for (const param of allParams) {
      if (!param.required && param.defaultValue && !parameters[param.name]) {
        const placeholder = new RegExp(`{{${param.name}}}`, 'g');
        dax = dax.replace(placeholder, param.defaultValue);
      }
    }

    return dax;
  }

  static getTemplateCategories(): string[] {
    return [...new Set(this.TEMPLATES.map(t => t.category))];
  }

  static suggestTemplatesForQuery(query: string): DAXTemplate[] {
    const queryLower = query.toLowerCase();
    const suggestions: { template: DAXTemplate; score: number }[] = [];

    for (const template of this.TEMPLATES) {
      let score = 0;

      // Check for keyword matches
      if (queryLower.includes('ytd') || queryLower.includes('year to date')) {
        if (template.id === 'ytd_calculation') score += 10;
      }
      
      if (queryLower.includes('previous') || queryLower.includes('compare') || queryLower.includes('vs')) {
        if (template.id === 'previous_period_comparison') score += 10;
      }
      
      if (queryLower.includes('running') || queryLower.includes('cumulative')) {
        if (template.id === 'running_total') score += 10;
      }
      
      if (queryLower.includes('top') || queryLower.includes('rank')) {
        if (template.id === 'top_n_customers') score += 10;
      }
      
      if (queryLower.includes('abc') || queryLower.includes('pareto')) {
        if (template.id === 'abc_analysis') score += 10;
      }
      
      if (queryLower.includes('segment') || queryLower.includes('rfm')) {
        if (template.id === 'dynamic_segmentation') score += 10;
      }

      // Check tags
      for (const tag of template.tags || []) {
        if (queryLower.includes(tag.replace('-', ' '))) {
          score += 5;
        }
      }

      // Check description
      if (template.description.toLowerCase().includes(queryLower)) {
        score += 3;
      }

      if (score > 0) {
        suggestions.push({ template, score });
      }
    }

    return suggestions
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(s => s.template);
  }

  static generateMeasureDocumentation(measureName: string, daxExpression: string): string {
    const template = this.TEMPLATES.find(t => daxExpression.includes(t.name.replace(/\s+/g, '')));
    
    let documentation = `# ${measureName}\n\n`;
    documentation += `## DAX Expression\n\`\`\`dax\n${daxExpression}\n\`\`\`\n\n`;
    
    if (template) {
      documentation += `## Description\n${template.description}\n\n`;
      documentation += `## Category\n${template.category}\n\n`;
      documentation += `## Complexity\n${template.complexity}\n\n`;
      if (template.tags) {
        documentation += `## Tags\n${template.tags.join(', ')}\n\n`;
      }
    }
    
    return documentation;
  }
}
