// Logging and telemetry system

import { QueryExecutionMetrics } from './types.js';

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3
}

export interface LogEntry {
  timestamp: Date;
  level: LogLevel;
  message: string;
  metadata?: Record<string, any>;
  correlationId?: string;
  userId?: string;
  sessionId?: string;
}

export interface TelemetryEvent {
  eventType: string;
  timestamp: Date;
  properties?: Record<string, any>;
  metrics?: Record<string, number>;
  correlationId?: string;
  userId?: string;
  sessionId?: string;
}

export class Logger {
  private static instance: Logger;
  private logs: LogEntry[] = [];
  private maxLogEntries = 1000;
  private currentLevel = LogLevel.INFO;
  private sessionId = this.generateId();

  private constructor() {}

  static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  setLevel(level: LogLevel): void {
    this.currentLevel = level;
  }

  private generateId(): string {
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
  }

  private log(level: LogLevel, message: string, metadata?: Record<string, any>, correlationId?: string): void {
    if (level < this.currentLevel) return;

    const entry: LogEntry = {
      timestamp: new Date(),
      level,
      message,
      metadata,
      correlationId,
      sessionId: this.sessionId
    };

    this.logs.push(entry);
    
    // Keep only recent logs
    if (this.logs.length > this.maxLogEntries) {
      this.logs = this.logs.slice(-this.maxLogEntries);
    }

    // Output to stdout in development
    const isDevelopment = (globalThis as any).process?.env?.NODE_ENV === 'development';
    if (isDevelopment) {
      const levelName = LogLevel[level];
      const timestamp = entry.timestamp.toISOString();
      const output = metadata 
        ? `[${timestamp}] ${levelName}: ${message} ${JSON.stringify(metadata)}\n`
        : `[${timestamp}] ${levelName}: ${message}\n`;
      
      // Use globalThis to access process if available
      if ((globalThis as any).process?.stdout?.write) {
        (globalThis as any).process.stdout.write(output);
      }
    }
  }

  debug(message: string, metadata?: Record<string, any>, correlationId?: string): void {
    this.log(LogLevel.DEBUG, message, metadata, correlationId);
  }

  info(message: string, metadata?: Record<string, any>, correlationId?: string): void {
    this.log(LogLevel.INFO, message, metadata, correlationId);
  }

  warn(message: string, metadata?: Record<string, any>, correlationId?: string): void {
    this.log(LogLevel.WARN, message, metadata, correlationId);
  }

  error(message: string, metadata?: Record<string, any>, correlationId?: string): void {
    this.log(LogLevel.ERROR, message, metadata, correlationId);
  }

  getLogs(level?: LogLevel, limit?: number): LogEntry[] {
    let filteredLogs = this.logs;
    
    if (level !== undefined) {
      filteredLogs = this.logs.filter(log => log.level >= level);
    }
    
    if (limit) {
      filteredLogs = filteredLogs.slice(-limit);
    }
    
    return filteredLogs;
  }

  clearLogs(): void {
    this.logs = [];
  }

  getLogStats(): { total: number; byLevel: Record<string, number> } {
    const byLevel: Record<string, number> = {
      DEBUG: 0,
      INFO: 0,
      WARN: 0,
      ERROR: 0
    };

    for (const log of this.logs) {
      byLevel[LogLevel[log.level]]++;
    }

    return {
      total: this.logs.length,
      byLevel
    };
  }
}

export class TelemetryCollector {
  private static instance: TelemetryCollector;
  private events: TelemetryEvent[] = [];
  private maxEvents = 500;
  private sessionId = this.generateId();
  private queryMetrics: QueryExecutionMetrics[] = [];

  private constructor() {}

  static getInstance(): TelemetryCollector {
    if (!TelemetryCollector.instance) {
      TelemetryCollector.instance = new TelemetryCollector();
    }
    return TelemetryCollector.instance;
  }

  private generateId(): string {
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
  }

  trackEvent(eventType: string, properties?: Record<string, any>, metrics?: Record<string, number>, correlationId?: string): void {
    const event: TelemetryEvent = {
      eventType,
      timestamp: new Date(),
      properties,
      metrics,
      correlationId,
      sessionId: this.sessionId
    };

    this.events.push(event);
    
    // Keep only recent events
    if (this.events.length > this.maxEvents) {
      this.events = this.events.slice(-this.maxEvents);
    }
  }

  trackQueryExecution(metrics: QueryExecutionMetrics): void {
    this.queryMetrics.push(metrics);
    
    // Keep only recent metrics
    if (this.queryMetrics.length > 100) {
      this.queryMetrics = this.queryMetrics.slice(-100);
    }

    // Track as telemetry event
    this.trackEvent('DAX_Query_Executed', {
      success: metrics.success,
      datasetId: metrics.datasetId,
      querySize: metrics.querySize,
      errorMessage: metrics.errorMessage
    }, {
      duration: metrics.duration || 0,
      rowsReturned: metrics.rowsReturned || 0
    }, metrics.queryId);
  }

  getEvents(eventType?: string, limit?: number): TelemetryEvent[] {
    let filteredEvents = this.events;
    
    if (eventType) {
      filteredEvents = this.events.filter(event => event.eventType === eventType);
    }
    
    if (limit) {
      filteredEvents = filteredEvents.slice(-limit);
    }
    
    return filteredEvents;
  }

  getQueryMetrics(datasetId?: string): QueryExecutionMetrics[] {
    if (datasetId) {
      return this.queryMetrics.filter(metric => metric.datasetId === datasetId);
    }
    return this.queryMetrics;
  }

  getPerformanceStats(): {
    totalQueries: number;
    successfulQueries: number;
    failedQueries: number;
    averageDuration: number;
    averageRowsReturned: number;
    slowQueries: QueryExecutionMetrics[];
  } {
    const totalQueries = this.queryMetrics.length;
    const successfulQueries = this.queryMetrics.filter(m => m.success).length;
    const failedQueries = totalQueries - successfulQueries;
    
    const durations = this.queryMetrics
      .filter(m => m.duration !== undefined)
      .map(m => m.duration!);
    
    const rowCounts = this.queryMetrics
      .filter(m => m.rowsReturned !== undefined)
      .map(m => m.rowsReturned!);
    
    const averageDuration = durations.length > 0 
      ? durations.reduce((a, b) => a + b, 0) / durations.length 
      : 0;
    
    const averageRowsReturned = rowCounts.length > 0
      ? rowCounts.reduce((a, b) => a + b, 0) / rowCounts.length
      : 0;
    
    const slowQueries = this.queryMetrics
      .filter(m => m.duration && m.duration > 5000)
      .sort((a, b) => (b.duration || 0) - (a.duration || 0))
      .slice(0, 10);

    return {
      totalQueries,
      successfulQueries,
      failedQueries,
      averageDuration,
      averageRowsReturned,
      slowQueries
    };
  }

  getUsageStats(): Record<string, number> {
    const eventCounts: Record<string, number> = {};
    
    for (const event of this.events) {
      eventCounts[event.eventType] = (eventCounts[event.eventType] || 0) + 1;
    }
    
    return eventCounts;
  }

  clearEvents(): void {
    this.events = [];
  }

  clearQueryMetrics(): void {
    this.queryMetrics = [];
  }

  exportTelemetry(): {
    sessionId: string;
    events: TelemetryEvent[];
    queryMetrics: QueryExecutionMetrics[];
    exportTime: Date;
  } {
    return {
      sessionId: this.sessionId,
      events: this.events,
      queryMetrics: this.queryMetrics,
      exportTime: new Date()
    };
  }
}

// Performance monitoring utilities
export class PerformanceMonitor {
  private static activeTimers = new Map<string, number>();

  static startTimer(id: string): void {
    this.activeTimers.set(id, Date.now());
  }

  static endTimer(id: string): number {
    const startTime = this.activeTimers.get(id);
    if (!startTime) {
      throw new Error(`Timer with id '${id}' was not started`);
    }
    
    const duration = Date.now() - startTime;
    this.activeTimers.delete(id);
    return duration;
  }

  static async measureAsync<T>(id: string, fn: () => Promise<T>): Promise<{ result: T; duration: number }> {
    this.startTimer(id);
    try {
      const result = await fn();
      const duration = this.endTimer(id);
      return { result, duration };
    } catch (error) {
      this.endTimer(id);
      throw error;
    }
  }

  static measure<T>(id: string, fn: () => T): { result: T; duration: number } {
    this.startTimer(id);
    try {
      const result = fn();
      const duration = this.endTimer(id);
      return { result, duration };
    } catch (error) {
      this.endTimer(id);
      throw error;
    }
  }

  static getActiveTimers(): string[] {
    return Array.from(this.activeTimers.keys());
  }
}

// Error tracking
export class ErrorTracker {
  private static instance: ErrorTracker;
  private errors: Array<{
    timestamp: Date;
    error: Error;
    context?: Record<string, any>;
    correlationId?: string;
  }> = [];
  private maxErrors = 100;

  private constructor() {}

  static getInstance(): ErrorTracker {
    if (!ErrorTracker.instance) {
      ErrorTracker.instance = new ErrorTracker();
    }
    return ErrorTracker.instance;
  }

  trackError(error: Error, context?: Record<string, any>, correlationId?: string): void {
    this.errors.push({
      timestamp: new Date(),
      error,
      context,
      correlationId
    });

    // Keep only recent errors
    if (this.errors.length > this.maxErrors) {
      this.errors = this.errors.slice(-this.maxErrors);
    }

    // Log the error
    const logger = Logger.getInstance();
    logger.error(error.message, { 
      stack: error.stack, 
      ...context 
    }, correlationId);

    // Track as telemetry
    const telemetry = TelemetryCollector.getInstance();
    telemetry.trackEvent('Error_Occurred', {
      errorMessage: error.message,
      errorType: error.constructor.name,
      ...context
    }, undefined, correlationId);
  }

  getErrors(limit?: number): Array<{
    timestamp: Date;
    error: Error;
    context?: Record<string, any>;
    correlationId?: string;
  }> {
    if (limit) {
      return this.errors.slice(-limit);
    }
    return this.errors;
  }

  getErrorStats(): {
    total: number;
    byType: Record<string, number>;
    recent: number;
  } {
    const byType: Record<string, number> = {};
    const oneHourAgo = Date.now() - (60 * 60 * 1000);
    let recent = 0;

    for (const errorEntry of this.errors) {
      const errorType = errorEntry.error.constructor.name;
      byType[errorType] = (byType[errorType] || 0) + 1;
      
      if (errorEntry.timestamp.getTime() > oneHourAgo) {
        recent++;
      }
    }

    return {
      total: this.errors.length,
      byType,
      recent
    };
  }

  clearErrors(): void {
    this.errors = [];
  }
}

// Export singleton instances
export const logger = Logger.getInstance();
export const telemetry = TelemetryCollector.getInstance();
export const errorTracker = ErrorTracker.getInstance();
