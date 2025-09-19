// DAX validation and analysis utilities

import { DAXValidationResult, DAXError, DAXWarning, DAXSuggestion, PerformanceAnalysis, PerformanceBottleneck, PerformanceRecommendation } from './types.js';

export class DAXValidator {
  private static readonly DAX_FUNCTIONS = [
    'CALCULATE', 'SUM', 'SUMX', 'COUNT', 'COUNTX', 'COUNTROWS', 'AVERAGE', 'AVERAGEX',
    'MIN', 'MAX', 'MINX', 'MAXX', 'FILTER', 'ALL', 'ALLSELECTED', 'VALUES', 'DISTINCT',
    'RELATED', 'RELATEDTABLE', 'LOOKUPVALUE', 'EARLIER', 'EARLIEST', 'IF', 'SWITCH',
    'YEAR', 'MONTH', 'DAY', 'TODAY', 'NOW', 'DATE', 'TIME', 'DATEVALUE', 'TIMEVALUE',
    'DATEDIFF', 'DATEADD', 'EOMONTH', 'WEEKDAY', 'WEEKNUM', 'QUARTER', 'HOUR', 'MINUTE', 'SECOND',
    'TOTALYTD', 'TOTALQTD', 'TOTALMTD', 'DATESBETWEEN', 'DATESINPERIOD', 'DATESMTD', 'DATESQTD', 'DATESYTD',
    'SAMEPERIODLASTYEAR', 'PARALLELPERIOD', 'PREVIOUSMONTH', 'PREVIOUSQUARTER', 'PREVIOUSYEAR',
    'BLANK', 'ISBLANK', 'ISERROR', 'ISNUMBER', 'ISTEXT', 'HASONEVALUE', 'HASONEFILTER',
    'CONCATENATE', 'LEFT', 'RIGHT', 'MID', 'LEN', 'TRIM', 'UPPER', 'LOWER', 'FIND', 'SEARCH',
    'SUBSTITUTE', 'REPLACE', 'FORMAT', 'VALUE', 'EXACT', 'UNICHAR', 'UNICODE',
    'AND', 'OR', 'NOT', 'TRUE', 'FALSE', 'DIVIDE', 'MOD', 'ROUND', 'ROUNDUP', 'ROUNDDOWN',
    'ABS', 'SIGN', 'SQRT', 'POWER', 'EXP', 'LN', 'LOG', 'LOG10', 'PI', 'RAND', 'RANDBETWEEN',
    'FLOOR', 'CEILING', 'TRUNC', 'INT', 'RANKX', 'TOPN', 'SAMPLE', 'ROW', 'SELECTCOLUMNS',
    'ADDCOLUMNS', 'SUMMARIZE', 'SUMMARIZECOLUMNS', 'GROUPBY', 'CROSSJOIN', 'UNION', 'INTERSECT',
    'EXCEPT', 'NATURALINNERJOIN', 'NATURALLEFTOUTERJOIN', 'GENERATE', 'GENERATEALL'
  ];

  private static readonly PERFORMANCE_ISSUES = [
    { pattern: /CALCULATE\s*\(\s*SUM\s*\(/gi, message: 'Consider using SUMX for better performance with large datasets', severity: 'Warning' as const },
    { pattern: /FILTER\s*\(\s*ALL\s*\(/gi, message: 'FILTER(ALL(...)) can be expensive, consider using CALCULATETABLE', severity: 'Warning' as const },
    { pattern: /COUNTROWS\s*\(\s*FILTER\s*\(/gi, message: 'Consider using COUNTX or CALCULATE(COUNT(...)) instead', severity: 'Warning' as const },
    { pattern: /SUMPRODUCT/gi, message: 'SUMPRODUCT is not a DAX function, use SUMX instead', severity: 'Error' as const },
    { pattern: /VLOOKUP/gi, message: 'VLOOKUP is not a DAX function, use LOOKUPVALUE or RELATED instead', severity: 'Error' as const },
    { pattern: /RELATED\s*\(\s*[^)]+\)\s*\*\s*RELATED\s*\(/gi, message: 'Multiple RELATED functions can be expensive, consider denormalizing', severity: 'Warning' as const }
  ];

  static validateDAX(daxExpression: string): DAXValidationResult {
    const errors: DAXError[] = [];
    const warnings: DAXWarning[] = [];
    const suggestions: DAXSuggestion[] = [];

    // Basic syntax validation
    const syntaxErrors = this.checkSyntax(daxExpression);
    errors.push(...syntaxErrors);

    // Performance analysis
    const performanceWarnings = this.analyzePerformance(daxExpression);
    warnings.push(...performanceWarnings);

    // Best practices suggestions
    const bestPracticeSuggestions = this.analyzeBestPractices(daxExpression);
    suggestions.push(...bestPracticeSuggestions);

    // Complexity assessment
    const complexity = this.assessComplexity(daxExpression);
    const estimatedPerformance = this.estimatePerformance(daxExpression);

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      suggestions,
      complexity,
      estimatedPerformance
    };
  }

  private static checkSyntax(dax: string): DAXError[] {
    const errors: DAXError[] = [];
    
    // Check for balanced parentheses
    let parenCount = 0;
    let bracketCount = 0;
    
    for (let i = 0; i < dax.length; i++) {
      const char = dax[i];
      if (char === '(') parenCount++;
      else if (char === ')') parenCount--;
      else if (char === '[') bracketCount++;
      else if (char === ']') bracketCount--;
      
      if (parenCount < 0) {
        errors.push({
          message: 'Unmatched closing parenthesis',
          column: i,
          severity: 'Error',
          code: 'SYNTAX_001'
        });
      }
      if (bracketCount < 0) {
        errors.push({
          message: 'Unmatched closing bracket',
          column: i,
          severity: 'Error',
          code: 'SYNTAX_002'
        });
      }
    }
    
    if (parenCount > 0) {
      errors.push({
        message: 'Unclosed parenthesis',
        severity: 'Error',
        code: 'SYNTAX_003'
      });
    }
    
    if (bracketCount > 0) {
      errors.push({
        message: 'Unclosed bracket',
        severity: 'Error',
        code: 'SYNTAX_004'
      });
    }

    // Check for common Excel functions
    const excelFunctions = ['VLOOKUP', 'HLOOKUP', 'INDEX', 'MATCH', 'SUMPRODUCT', 'COUNTIF', 'SUMIF'];
    for (const func of excelFunctions) {
      const regex = new RegExp(`\\b${func}\\b`, 'gi');
      if (regex.test(dax)) {
        errors.push({
          message: `${func} is not a valid DAX function`,
          severity: 'Error',
          code: 'FUNC_001'
        });
      }
    }

    return errors;
  }

  private static analyzePerformance(dax: string): DAXWarning[] {
    const warnings: DAXWarning[] = [];
    
    for (const issue of this.PERFORMANCE_ISSUES) {
      if (issue.pattern.test(dax)) {
        warnings.push({
          message: issue.message,
          type: 'Performance',
          suggestion: this.getPerformanceSuggestion(issue.pattern, dax)
        });
      }
    }

    // Check for nested CALCULATE functions
    const calculateMatches = dax.match(/CALCULATE/gi);
    if (calculateMatches && calculateMatches.length > 3) {
      warnings.push({
        message: 'Multiple nested CALCULATE functions detected - consider refactoring',
        type: 'Performance',
        suggestion: 'Break down complex calculations into separate measures'
      });
    }

    return warnings;
  }

  private static analyzeBestPractices(dax: string): DAXSuggestion[] {
    const suggestions: DAXSuggestion[] = [];

    // Variable usage
    if (!dax.includes('VAR') && dax.length > 100) {
      suggestions.push({
        message: 'Consider using variables (VAR) to improve readability and performance',
        category: 'Best Practice',
        impact: 'Medium'
      });
    }

    // Table reference without column
    const tableRefPattern = /\b[A-Za-z_][A-Za-z0-9_]*\s*\[/g;
    const matches = dax.match(tableRefPattern);
    if (matches && matches.length > 0) {
      suggestions.push({
        message: 'Always specify table name when referencing columns: Table[Column]',
        category: 'Best Practice',
        impact: 'High'
      });
    }

    // FORMAT function for display
    if (dax.includes('CONCATENATE') && !dax.includes('FORMAT')) {
      suggestions.push({
        message: 'Consider using FORMAT function for better number and date formatting',
        category: 'Readability',
        impact: 'Low'
      });
    }

    return suggestions;
  }

  private static assessComplexity(dax: string): 'Low' | 'Medium' | 'High' {
    let complexity = 0;
    
    // Count function calls
    const functionMatches = dax.match(/\b[A-Z]+\s*\(/g);
    complexity += (functionMatches?.length || 0) * 1;
    
    // Count nested levels
    let maxNesting = 0;
    let currentNesting = 0;
    for (const char of dax) {
      if (char === '(') {
        currentNesting++;
        maxNesting = Math.max(maxNesting, currentNesting);
      } else if (char === ')') {
        currentNesting--;
      }
    }
    complexity += maxNesting * 2;
    
    // Count variables
    const varMatches = dax.match(/\bVAR\b/g);
    complexity += (varMatches?.length || 0) * 1;
    
    if (complexity < 10) return 'Low';
    if (complexity < 25) return 'Medium';
    return 'High';
  }

  private static estimatePerformance(dax: string): 'Fast' | 'Medium' | 'Slow' {
    let score = 0;
    
    // Performance detractors
    if (dax.includes('FILTER(ALL(')) score += 3;
    if (dax.includes('COUNTROWS(FILTER(')) score += 2;
    if (dax.includes('SUMX(ALL(')) score += 2;
    if ((dax.match(/RELATED/g) || []).length > 2) score += 2;
    if (dax.includes('CALCULATE(CALCULATE(')) score += 3;
    
    // Performance boosters
    if (dax.includes('VAR')) score -= 1;
    if (dax.includes('KEEPFILTERS')) score -= 1;
    
    if (score <= 1) return 'Fast';
    if (score <= 4) return 'Medium';
    return 'Slow';
  }

  private static getPerformanceSuggestion(pattern: RegExp, dax: string): string {
    if (pattern.source.includes('CALCULATE.*SUM')) {
      return 'Use SUMX for row-by-row calculations or simple SUM for aggregations';
    }
    if (pattern.source.includes('FILTER.*ALL')) {
      return 'Use CALCULATETABLE or REMOVEFILTERS for better performance';
    }
    if (pattern.source.includes('COUNTROWS.*FILTER')) {
      return 'Use CALCULATE(COUNT(...)) or COUNTX for better performance';
    }
    return 'Review the DAX pattern for potential optimization';
  }

  static analyzeQueryPerformance(executionTime: number, rowsReturned: number, querySize: number): PerformanceAnalysis {
    const bottlenecks: PerformanceBottleneck[] = [];
    const recommendations: PerformanceRecommendation[] = [];
    
    // Analyze execution time
    if (executionTime > 5000) { // 5 seconds
      bottlenecks.push({
        type: 'Formula Engine',
        description: 'Query execution time is high',
        impact: 'High'
      });
      
      recommendations.push({
        category: 'Query Optimization',
        description: 'Consider simplifying the DAX expression or adding filters',
        difficulty: 'Medium'
      });
    }
    
    // Analyze result size
    if (rowsReturned > 100000) {
      bottlenecks.push({
        type: 'Network',
        description: 'Large result set may cause network delays',
        impact: 'Medium'
      });
      
      recommendations.push({
        category: 'Query Optimization',
        description: 'Add TOP clause or additional filters to limit result size',
        difficulty: 'Easy'
      });
    }
    
    // Calculate performance score
    let score = 100;
    if (executionTime > 1000) score -= 20;
    if (executionTime > 5000) score -= 30;
    if (rowsReturned > 50000) score -= 15;
    if (querySize > 1000) score -= 10;
    
    score = Math.max(0, score);
    
    return {
      queryId: `perf_${Date.now()}`,
      executionTime,
      bottlenecks,
      recommendations,
      score
    };
  }
}
