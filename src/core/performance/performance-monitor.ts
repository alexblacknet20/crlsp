/**
 * Performance Monitor for Crystal Language Server
 * Provides comprehensive performance monitoring and metrics collection
 */

import { EventEmitter } from 'events';

/**
 * Performance metrics
 */
export interface PerformanceMetrics {
  // Request metrics
  requestCount: number;
  totalRequestTime: number;
  averageRequestTime: number;
  slowestRequest: number;
  fastestRequest: number;

  // Memory metrics
  memoryUsage: {
    heapUsed: number;
    heapTotal: number;
    external: number;
    rss: number;
  };

  // CPU metrics
  cpuUsage: {
    user: number;
    system: number;
  };

  // Document metrics
  activeDocuments: number;
  totalDocuments: number;
  documentAnalysisTime: number;

  // Cache metrics
  cacheHits: number;
  cacheMisses: number;
  cacheHitRate: number;

  // Error metrics
  errorCount: number;
  errorRate: number;

  // Timestamps
  lastUpdated: number;
  uptime: number;
}

/**
 * Performance event
 */
export interface PerformanceEvent {
  type: 'request_start' | 'request_end' | 'error' | 'memory' | 'cache' | 'document';
  timestamp: number;
  duration?: number;
  operation?: string;
  details?: any;
}

/**
 * Performance alert
 */
export interface PerformanceAlert {
  type: 'high_latency' | 'memory_usage' | 'error_rate' | 'cache_efficiency';
  severity: 'warning' | 'error' | 'critical';
  message: string;
  threshold: number;
  currentValue: number;
  timestamp: number;
}

/**
 * Performance monitor configuration
 */
export interface PerformanceMonitorConfig {
  enableMetrics?: boolean;
  enableAlerts?: boolean;
  metricsInterval?: number;
  alertThresholds?: {
    requestLatency?: number;
    memoryUsage?: number;
    errorRate?: number;
    cacheHitRate?: number;
  };
  retentionPeriod?: number;
  maxEvents?: number;
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: Required<PerformanceMonitorConfig> = {
  enableMetrics: true,
  enableAlerts: true,
  metricsInterval: 10000, // 10 seconds
  alertThresholds: {
    requestLatency: 1000, // 1 second
    memoryUsage: 0.8, // 80% of heap
    errorRate: 0.05, // 5%
    cacheHitRate: 0.7 // 70%
  },
  retentionPeriod: 24 * 60 * 60 * 1000, // 24 hours
  maxEvents: 10000
};

/**
 * Crystal Performance Monitor
 */
export class PerformanceMonitor extends EventEmitter {
  private config: Required<PerformanceMonitorConfig>;
  private metrics: PerformanceMetrics;
  private events: PerformanceEvent[] = [];
  private alerts: PerformanceAlert[] = [];
  private startTime: number;
  private lastMetricsUpdate: number;
  private metricsInterval: NodeJS.Timeout | null = null;
  private activeRequests = new Map<string, number>();

  constructor(config: PerformanceMonitorConfig = {}) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.startTime = Date.now();
    this.lastMetricsUpdate = this.startTime;

    this.metrics = this.initializeMetrics();
    this.startMetricsCollection();
  }

  /**
   * Start monitoring a request
   */
  startRequest(requestId: string, operation: string): void {
    if (!this.config.enableMetrics) return;

    this.activeRequests.set(requestId, Date.now());

    const event: PerformanceEvent = {
      type: 'request_start',
      timestamp: Date.now(),
      operation
    };

    this.addEvent(event);
  }

  /**
   * End monitoring a request
   */
  endRequest(requestId: string, success: boolean = true): void {
    if (!this.config.enableMetrics) return;

    const startTime = this.activeRequests.get(requestId);
    if (!startTime) return;

    const duration = Date.now() - startTime;
    this.activeRequests.delete(requestId);

    // Update metrics
    this.metrics.requestCount++;
    this.metrics.totalRequestTime += duration;
    this.metrics.averageRequestTime = this.metrics.totalRequestTime / this.metrics.requestCount;
    this.metrics.slowestRequest = Math.max(this.metrics.slowestRequest, duration);
    this.metrics.fastestRequest = this.metrics.fastestRequest === 0 ? duration : Math.min(this.metrics.fastestRequest, duration);

    if (!success) {
      this.metrics.errorCount++;
      this.metrics.errorRate = this.metrics.errorCount / this.metrics.requestCount;
    }

    const event: PerformanceEvent = {
      type: 'request_end',
      timestamp: Date.now(),
      duration,
      operation: this.getOperationFromId(requestId)
    };

    this.addEvent(event);

    // Check for performance alerts
    this.checkPerformanceAlerts();

    this.emit('requestCompleted', { requestId, duration, success });
  }

  /**
   * Record cache hit
   */
  recordCacheHit(operation: string): void {
    if (!this.config.enableMetrics) return;

    this.metrics.cacheHits++;
    this.updateCacheHitRate();

    const event: PerformanceEvent = {
      type: 'cache',
      timestamp: Date.now(),
      operation,
      details: { hit: true }
    };

    this.addEvent(event);
  }

  /**
   * Record cache miss
   */
  recordCacheMiss(operation: string): void {
    if (!this.config.enableMetrics) return;

    this.metrics.cacheMisses++;
    this.updateCacheHitRate();

    const event: PerformanceEvent = {
      type: 'cache',
      timestamp: Date.now(),
      operation,
      details: { hit: false }
    };

    this.addEvent(event);
  }

  /**
   * Record document analysis
   */
  recordDocumentAnalysis(uri: string, duration: number): void {
    if (!this.config.enableMetrics) return;

    this.metrics.documentAnalysisTime += duration;

    const event: PerformanceEvent = {
      type: 'document',
      timestamp: Date.now(),
      duration,
      operation: 'document_analysis',
      details: { uri }
    };

    this.addEvent(event);
  }

  /**
   * Record error
   */
  recordError(error: Error, operation?: string): void {
    if (!this.config.enableMetrics) return;

    this.metrics.errorCount++;
    if (this.metrics.requestCount > 0) {
      this.metrics.errorRate = this.metrics.errorCount / this.metrics.requestCount;
    }

    const event: PerformanceEvent = {
      type: 'error',
      timestamp: Date.now(),
      operation,
      details: {
        message: error.message,
        stack: error.stack,
        name: error.name
      }
    };

    this.addEvent(event);
    this.emit('error', { error, operation });
  }

  /**
   * Update document count
   */
  updateDocumentCount(active: number, total: number): void {
    if (!this.config.enableMetrics) return;

    this.metrics.activeDocuments = active;
    this.metrics.totalDocuments = total;
  }

  /**
   * Get current metrics
   */
  getMetrics(): PerformanceMetrics {
    this.updateMemoryMetrics();
    this.updateCpuMetrics();
    this.metrics.lastUpdated = Date.now();
    this.metrics.uptime = Date.now() - this.startTime;

    return { ...this.metrics };
  }

  /**
   * Get performance alerts
   */
  getAlerts(): PerformanceAlert[] {
    // Clean up old alerts
    const cutoff = Date.now() - this.config.retentionPeriod;
    return this.alerts.filter(alert => alert.timestamp > cutoff);
  }

  /**
   * Get recent events
   */
  getEvents(limit: number = 100): PerformanceEvent[] {
    return this.events.slice(-limit);
  }

  /**
   * Get performance summary
   */
  getSummary(): {
    health: 'healthy' | 'warning' | 'critical';
    metrics: PerformanceMetrics;
    alerts: PerformanceAlert[];
    recommendations: string[];
  } {
    const metrics = this.getMetrics();
    const alerts = this.getAlerts();

    let health: 'healthy' | 'warning' | 'critical' = 'healthy';
    const recommendations: string[] = [];

    // Check health indicators
    if (metrics.averageRequestTime > this.config.alertThresholds.requestLatency) {
      health = health === 'healthy' ? 'warning' : 'critical';
      recommendations.push('Consider optimizing request processing or increasing resources');
    }

    if (metrics.memoryUsage.heapUsed / metrics.memoryUsage.heapTotal > this.config.alertThresholds.memoryUsage) {
      health = health === 'healthy' ? 'warning' : 'critical';
      recommendations.push('Memory usage is high, consider optimizing memory usage or increasing heap size');
    }

    if (metrics.errorRate > this.config.alertThresholds.errorRate) {
      health = 'critical';
      recommendations.push('High error rate detected, investigate and fix errors');
    }

    if (metrics.cacheHitRate < this.config.alertThresholds.cacheHitRate) {
      health = health === 'healthy' ? 'warning' : 'critical';
      recommendations.push('Cache hit rate is low, consider optimizing cache strategy');
    }

    return {
      health,
      metrics,
      alerts,
      recommendations
    };
  }

  /**
   * Reset metrics
   */
  resetMetrics(): void {
    this.metrics = this.initializeMetrics();
    this.events = [];
    this.alerts = [];
    this.startTime = Date.now();
    this.lastMetricsUpdate = this.startTime;

    this.emit('metricsReset');
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<PerformanceMonitorConfig>): void {
    this.config = { ...this.config, ...newConfig };

    if (this.metricsInterval) {
      clearInterval(this.metricsInterval);
    }
    this.startMetricsCollection();

    this.emit('configUpdated', this.config);
  }

  /**
   * Dispose performance monitor
   */
  dispose(): void {
    if (this.metricsInterval) {
      clearInterval(this.metricsInterval);
      this.metricsInterval = null;
    }

    this.removeAllListeners();
  }

  /**
   * Private helper methods
   */

  private initializeMetrics(): PerformanceMetrics {
    return {
      requestCount: 0,
      totalRequestTime: 0,
      averageRequestTime: 0,
      slowestRequest: 0,
      fastestRequest: 0,
      memoryUsage: {
        heapUsed: 0,
        heapTotal: 0,
        external: 0,
        rss: 0
      },
      cpuUsage: {
        user: 0,
        system: 0
      },
      activeDocuments: 0,
      totalDocuments: 0,
      documentAnalysisTime: 0,
      cacheHits: 0,
      cacheMisses: 0,
      cacheHitRate: 0,
      errorCount: 0,
      errorRate: 0,
      lastUpdated: Date.now(),
      uptime: 0
    };
  }

  private startMetricsCollection(): void {
    if (!this.config.enableMetrics) return;

    this.metricsInterval = setInterval(() => {
      this.collectMetrics();
    }, this.config.metricsInterval);
  }

  private collectMetrics(): void {
    this.updateMemoryMetrics();
    this.updateCpuMetrics();
    this.lastMetricsUpdate = Date.now();

    this.emit('metricsCollected', this.metrics);
  }

  private updateMemoryMetrics(): void {
    if (typeof process !== 'undefined' && process.memoryUsage) {
      const memUsage = process.memoryUsage();
      this.metrics.memoryUsage = {
        heapUsed: memUsage.heapUsed,
        heapTotal: memUsage.heapTotal,
        external: memUsage.external,
        rss: memUsage.rss
      };
    }
  }

  private updateCpuMetrics(): void {
    if (typeof process !== 'undefined' && process.cpuUsage) {
      const cpuUsage = process.cpuUsage();
      this.metrics.cpuUsage = {
        user: cpuUsage.user,
        system: cpuUsage.system
      };
    }
  }

  private updateCacheHitRate(): void {
    const total = this.metrics.cacheHits + this.metrics.cacheMisses;
    if (total > 0) {
      this.metrics.cacheHitRate = this.metrics.cacheHits / total;
    }
  }

  private addEvent(event: PerformanceEvent): void {
    this.events.push(event);

    // Keep only recent events
    if (this.events.length > this.config.maxEvents) {
      this.events = this.events.slice(-this.config.maxEvents);
    }

    this.emit('event', event);
  }

  private checkPerformanceAlerts(): void {
    if (!this.config.enableAlerts) return;

    // Check request latency
    if (this.metrics.averageRequestTime > this.config.alertThresholds.requestLatency) {
      this.createAlert('high_latency', 'warning',
        `Average request time (${this.metrics.averageRequestTime.toFixed(2)}ms) exceeds threshold`,
        this.config.alertThresholds.requestLatency,
        this.metrics.averageRequestTime);
    }

    // Check memory usage
    const memoryUsageRatio = this.metrics.memoryUsage.heapUsed / this.metrics.memoryUsage.heapTotal;
    if (memoryUsageRatio > this.config.alertThresholds.memoryUsage) {
      this.createAlert('memory_usage', 'critical',
        `Memory usage (${(memoryUsageRatio * 100).toFixed(1)}%) exceeds threshold`,
        this.config.alertThresholds.memoryUsage,
        memoryUsageRatio);
    }

    // Check error rate
    if (this.metrics.errorRate > this.config.alertThresholds.errorRate) {
      this.createAlert('error_rate', 'critical',
        `Error rate (${(this.metrics.errorRate * 100).toFixed(1)}%) exceeds threshold`,
        this.config.alertThresholds.errorRate,
        this.metrics.errorRate);
    }

    // Check cache hit rate
    if (this.metrics.cacheHitRate < this.config.alertThresholds.cacheHitRate &&
        (this.metrics.cacheHits + this.metrics.cacheMisses) > 10) {
      this.createAlert('cache_efficiency', 'warning',
        `Cache hit rate (${(this.metrics.cacheHitRate * 100).toFixed(1)}%) below threshold`,
        this.config.alertThresholds.cacheHitRate,
        this.metrics.cacheHitRate);
    }
  }

  private createAlert(
    type: PerformanceAlert['type'],
    severity: PerformanceAlert['severity'],
    message: string,
    threshold: number,
    currentValue: number
  ): void {
    const alert: PerformanceAlert = {
      type,
      severity,
      message,
      threshold,
      currentValue,
      timestamp: Date.now()
    };

    this.alerts.push(alert);

    // Clean up old alerts
    const cutoff = Date.now() - this.config.retentionPeriod;
    this.alerts = this.alerts.filter(a => a.timestamp > cutoff);

    this.emit('alert', alert);
  }

  private getOperationFromId(requestId: string): string {
    // Extract operation from request ID if possible
    const parts = requestId.split('-');
    return parts[parts.length - 1] || 'unknown';
  }
}