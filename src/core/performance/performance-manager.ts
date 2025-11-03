/**
 * Performance Manager - Central Performance Management System
 * Integrates all performance optimization components
 */

import { EventEmitter } from 'events';
import { PerformanceMonitor, PerformanceAlert } from './performance-monitor';
import { CacheManager, AdvancedCache } from './cache-system';
import { IncrementalAnalysisSystem } from './incremental-analysis';
import { MemoryUsageOptimizer, MemoryPressure } from './memory-optimizer';
import { LazyLoadingSystem, LoadingPriority } from './lazy-loading';
import { AsyncProcessingSystem, TaskType, TaskPriority } from './async-processing';

/**
 * Performance manager configuration
 */
export interface PerformanceManagerConfig {
  enableMonitoring?: boolean;
  enableCaching?: boolean;
  enableIncrementalAnalysis?: boolean;
  enableMemoryOptimization?: boolean;
  enableLazyLoading?: boolean;
  enableAsyncProcessing?: boolean;
  autoOptimization?: boolean;
  optimizationThreshold?: number;
  alerting?: boolean;
  metricsRetention?: number;
}

/**
 * Default performance manager configuration
 */
const DEFAULT_PERFORMANCE_MANAGER_CONFIG: Required<PerformanceManagerConfig> = {
  enableMonitoring: true,
  enableCaching: true,
  enableIncrementalAnalysis: true,
  enableMemoryOptimization: true,
  enableLazyLoading: true,
  enableAsyncProcessing: true,
  autoOptimization: true,
  optimizationThreshold: 0.8, // 80% threshold for auto-optimization
  alerting: true,
  metricsRetention: 24 * 60 * 60 * 1000 // 24 hours
};

/**
 * System health status
 */
export enum SystemHealth {
  HEALTHY = 'healthy',
  WARNING = 'warning',
  CRITICAL = 'critical'
}

/**
 * Crystal Performance Manager
 */
export class PerformanceManager extends EventEmitter {
  private config: Required<PerformanceManagerConfig>;
  private performanceMonitor: PerformanceMonitor;
  private cacheManager: CacheManager;
  private incrementalAnalysis: IncrementalAnalysisSystem;
  private memoryOptimizer: MemoryUsageOptimizer;
  private lazyLoading: LazyLoadingSystem;
  private asyncProcessing: AsyncProcessingSystem;

  constructor(config: PerformanceManagerConfig = {}) {
    super();
    this.config = { ...DEFAULT_PERFORMANCE_MANAGER_CONFIG, ...config };

    this.initializeComponents();
    this.setupEventListeners();
    this.startAutoOptimization();
  }

  /**
   * Get system health status
   */
  getSystemHealth(): {
    status: SystemHealth;
    score: number;
    issues: string[];
    recommendations: string[];
    components: {
      monitoring: any;
      caching: any;
      memory: any;
      async: any;
    };
  } {
    const summary = this.performanceMonitor.getSummary();
    const memoryStats = this.memoryOptimizer.getMemoryStats();
    const asyncStats = this.asyncProcessing.getStats();
    const cacheStats = this.cacheManager.getAllStats();

    let status = SystemHealth.HEALTHY;
    let score = 100;
    const issues: string[] = [];
    const recommendations: string[] = [];

    // Check memory health
    if (memoryStats.heapUsed / memoryStats.heapTotal > 0.9) {
      status = SystemHealth.CRITICAL;
      score -= 30;
      issues.push('Critical memory usage');
      recommendations.push('Run aggressive memory optimization');
    } else if (memoryStats.heapUsed / memoryStats.heapTotal > 0.8) {
      status = SystemHealth.WARNING;
      score -= 15;
      issues.push('High memory usage');
      recommendations.push('Run memory optimization');
    }

    // Check error rate
    if (summary.metrics.errorRate > 0.1) {
      status = SystemHealth.CRITICAL;
      score -= 25;
      issues.push('High error rate');
      recommendations.push('Investigate and fix errors');
    } else if (summary.metrics.errorRate > 0.05) {
      status = SystemHealth.WARNING;
      score -= 10;
      issues.push('Elevated error rate');
      recommendations.push('Monitor errors closely');
    }

    // Check cache efficiency
    let totalCacheHitRate = 0;
    let cacheCount = 0;
    for (const stats of cacheStats.values()) {
      totalCacheHitRate += stats.hitRate;
      cacheCount++;
    }
    const avgCacheHitRate = cacheCount > 0 ? totalCacheHitRate / cacheCount : 0;

    if (avgCacheHitRate < 0.5) {
      status = SystemHealth.WARNING;
      score -= 10;
      issues.push('Low cache hit rate');
      recommendations.push('Optimize cache strategy');
    }

    // Check async processing
    if (asyncStats.errorRate > 0.1) {
      status = SystemHealth.CRITICAL;
      score -= 20;
      issues.push('High async task failure rate');
      recommendations.push('Check async task implementations');
    }

    if (asyncStats.queueDepth > 50) {
      status = SystemHealth.WARNING;
      score -= 5;
      issues.push('High task queue depth');
      recommendations.push('Increase concurrency or optimize tasks');
    }

    return {
      status,
      score: Math.max(0, score),
      issues,
      recommendations,
      components: {
        monitoring: summary.metrics,
        caching: {
          hitRate: avgCacheHitRate,
          totalCaches: cacheCount
        },
        memory: memoryStats,
        async: asyncStats
      }
    };
  }

  /**
   * Get comprehensive performance report
   */
  async getPerformanceReport(): Promise<{
    timestamp: number;
    health: any;
    metrics: any;
    alerts: any;
    optimization: any;
    recommendations: string[];
  }> {
    const health = this.getSystemHealth();
    const metrics = this.performanceMonitor.getMetrics();
    const alerts = this.performanceMonitor.getAlerts();
    const optimization = await this.runOptimizationAnalysis();

    return {
      timestamp: Date.now(),
      health,
      metrics,
      alerts,
      optimization,
      recommendations: health.recommendations
    };
  }

  /**
   * Run comprehensive optimization
   */
  async runOptimization(): Promise<{
    memoryOptimized: boolean;
    cachesCleaned: boolean;
    asyncTasksOptimized: boolean;
    totalImprovement: number;
    duration: number;
  }> {
    const startTime = Date.now();
    let memoryOptimized = false;
    let cachesCleaned = false;
    let asyncTasksOptimized = false;
    let totalImprovement = 0;

    try {
      // Memory optimization
      const memoryBefore = this.memoryOptimizer.getMemoryStats();
      await this.memoryOptimizer.optimizeMemory();
      const memoryAfter = this.memoryOptimizer.getMemoryStats();
      const memoryImprovement = memoryBefore.heapUsed - memoryAfter.heapUsed;

      if (memoryImprovement > 0) {
        memoryOptimized = true;
        totalImprovement += memoryImprovement;
      }

      // Cache cleanup
      await this.cacheManager.cleanupAll();
      cachesCleaned = true;

      // Async processing optimization
      if (this.asyncProcessing.getStats().queueDepth > 20) {
        this.asyncProcessing.clearQueue();
        asyncTasksOptimized = true;
      }

      this.emit('optimizationCompleted', {
        memoryOptimized,
        cachesCleaned,
        asyncTasksOptimized,
        totalImprovement,
        duration: Date.now() - startTime
      });

      return {
        memoryOptimized,
        cachesCleaned,
        asyncTasksOptimized,
        totalImprovement,
        duration: Date.now() - startTime
      };
    } catch (error) {
      this.emit('optimizationError', error);
      throw error;
    }
  }

  /**
   * Get performance statistics
   */
  getPerformanceStats(): {
    overview: any;
    detailed: {
      monitoring: any;
      caching: any;
      memory: any;
      lazyLoading: any;
      asyncProcessing: any;
      incrementalAnalysis: any;
    };
  } {
    return {
      overview: this.getSystemHealth(),
      detailed: {
        monitoring: this.performanceMonitor.getMetrics(),
        caching: this.cacheManager.getAllStats(),
        memory: this.memoryOptimizer.getMemoryStats(),
        lazyLoading: this.lazyLoading.getLoadingStats(),
        asyncProcessing: this.asyncProcessing.getStats(),
        incrementalAnalysis: this.incrementalAnalysis.getAnalysisStats()
      }
    };
  }

  /**
   * Register a performance-critical resource for lazy loading
   */
  registerLazyResource<T>(
    name: string,
    loader: () => Promise<T>,
    options: {
      priority?: LoadingPriority;
      preload?: boolean;
      dependencies?: string[];
    } = {}
  ): void {
    this.lazyLoading.registerResource(name, loader, {
      type: 'service',
      priority: options.priority || LoadingPriority.NORMAL,
      preload: options.preload || false,
      dependencies: options.dependencies || []
    });
  }

  /**
   * Load a lazy resource
   */
  async loadLazyResource<T>(name: string): Promise<T> {
    return await this.lazyLoading.loadResource<T>(name);
  }

  /**
   * Submit an async task
   */
  async submitTask<T>(task: {
    type: TaskType;
    priority?: TaskPriority;
    data: any;
    execute: () => Promise<T>;
    timeout?: number;
  }): Promise<string> {
    return await this.asyncProcessing.submitTask(task);
  }

  /**
   * Execute a task and wait for completion
   */
  async executeTask<T>(task: {
    type: TaskType;
    priority?: TaskPriority;
    data: any;
    execute: () => Promise<T>;
    timeout?: number;
  }): Promise<T> {
    return await this.asyncProcessing.executeTask(task);
  }

  /**
   * Get cache instance
   */
  getCache<T>(name: string, options?: any): AdvancedCache<T> {
    return this.cacheManager.getCache<T>(name, options);
  }

  /**
   * Configure performance settings
   */
  configure(newConfig: Partial<PerformanceManagerConfig>): void {
    this.config = { ...this.config, ...newConfig };

    // Update component configurations
    if (newConfig.autoOptimization !== undefined) {
      this.updateAutoOptimization();
    }

    this.emit('configurationUpdated', this.config);
  }

  /**
   * Reset all performance statistics
   */
  resetStats(): void {
    this.performanceMonitor.resetMetrics();
    this.memoryOptimizer.resetStats();

    this.emit('statsReset');
  }

  /**
   * Dispose performance manager
   */
  async dispose(): Promise<void> {
    this.stopAutoOptimization();

    await this.asyncProcessing.dispose();
    await this.lazyLoading.dispose();
    await this.incrementalAnalysis.dispose();
    await this.memoryOptimizer.dispose();
    await this.cacheManager.dispose();
    this.performanceMonitor.dispose();

    this.removeAllListeners();
  }

  /**
   * Private helper methods
   */

  private initializeComponents(): void {
    this.performanceMonitor = new PerformanceMonitor({
      enableMetrics: this.config.enableMonitoring,
      enableAlerts: this.config.alerting
    });

    this.cacheManager = new CacheManager(this.performanceMonitor);

    this.incrementalAnalysis = new IncrementalAnalysisSystem(
      this.performanceMonitor,
      this.cacheManager,
      {
        enableIncrementalParsing: this.config.enableIncrementalAnalysis
      }
    );

    this.memoryOptimizer = new MemoryUsageOptimizer(
      this.performanceMonitor,
      this.cacheManager,
      {
        enableMemoryPressureMonitoring: this.config.enableMemoryOptimization
      }
    );

    this.lazyLoading = new LazyLoadingSystem(
      this.performanceMonitor,
      this.cacheManager,
      {
        enablePreloading: this.config.enableLazyLoading
      }
    );

    this.asyncProcessing = new AsyncProcessingSystem(
      this.performanceMonitor,
      this.cacheManager,
      {
        enableMetrics: this.config.enableAsyncProcessing
      }
    );
  }

  private setupEventListeners(): void {
    // Performance monitor events
    this.performanceMonitor.on('alert', (alert: PerformanceAlert) => {
      this.handlePerformanceAlert(alert);
    });

    this.performanceMonitor.on('metricsCollected', (metrics) => {
      this.emit('metricsUpdated', metrics);
    });

    // Memory optimizer events
    this.memoryOptimizer.on('memoryPressureChanged', (event) => {
      this.handleMemoryPressureChange(event);
    });

    // Async processing events
    this.asyncProcessing.on('taskFailed', (event) => {
      this.handleTaskFailure(event);
    });

    // Lazy loading events
    this.lazyLoading.on('resourceLoadError', (event) => {
      this.handleResourceLoadError(event);
    });
  }

  private startAutoOptimization(): void {
    if (!this.config.autoOptimization) return;

    setInterval(async () => {
      const health = this.getSystemHealth();

      if (health.score < this.config.optimizationThreshold * 100) {
        try {
          await this.runOptimization();
        } catch (error) {
          this.emit('autoOptimizationError', error);
        }
      }
    }, 60000); // Check every minute
  }

  private stopAutoOptimization(): void {
    // Auto-optimization will be stopped when the manager is disposed
  }

  private updateAutoOptimization(): void {
    // Update auto-optimization settings
    // This would restart the auto-optimization with new settings
  }

  private handlePerformanceAlert(alert: PerformanceAlert): void {
    this.emit('performanceAlert', alert);

    // Handle critical alerts automatically
    if (alert.severity === 'critical') {
      switch (alert.type) {
        case 'memory_usage':
          this.memoryOptimizer.optimizeMemory(true);
          break;
        case 'high_latency':
          this.asyncProcessing.clearQueue();
          break;
        case 'error_rate':
          this.emit('criticalErrorRate', alert);
          break;
      }
    }
  }

  private handleMemoryPressureChange(event: {
    from: MemoryPressure;
    to: MemoryPressure;
    stats: any;
  }): void {
    this.emit('memoryPressureChanged', event);

    if (event.to === MemoryPressure.CRITICAL) {
      this.memoryOptimizer.optimizeMemory(true);
    }
  }

  private handleTaskFailure(event: {
    task: any;
    error: Error;
    duration: number;
    retries: number;
  }): void {
    this.emit('taskFailure', event);

    // Log task failures for analysis
    this.performanceMonitor.recordError(event.error, `task_${event.task.type}`);
  }

  private handleResourceLoadError(event: {
    name: string;
    error: Error;
  }): void {
    this.emit('resourceLoadError', event);
    this.performanceMonitor.recordError(event.error, `lazy_load_${event.name}`);
  }

  private async runOptimizationAnalysis(): Promise<{
    memoryPressure: MemoryPressure;
    cacheEfficiency: number;
    taskQueueDepth: number;
    errorRate: number;
    recommendations: string[];
  }> {
    const health = this.getSystemHealth();
    const memoryStats = this.memoryOptimizer.getMemoryStats();
    const asyncStats = this.asyncProcessing.getStats();

    const memoryPressure = memoryStats.heapUsed / memoryStats.heapTotal > 0.9 ?
      MemoryPressure.CRITICAL :
      memoryStats.heapUsed / memoryStats.heapTotal > 0.8 ?
        MemoryPressure.HIGH :
        MemoryPressure.LOW;

    let cacheEfficiency = 0;
    const cacheStats = this.cacheManager.getAllStats();
    for (const stats of cacheStats.values()) {
      cacheEfficiency += stats.hitRate;
    }
    cacheEfficiency = cacheStats.size > 0 ? cacheEfficiency / cacheStats.size : 0;

    return {
      memoryPressure,
      cacheEfficiency,
      taskQueueDepth: asyncStats.queueDepth,
      errorRate: health.components.monitoring.errorRate,
      recommendations: health.recommendations
    };
  }
}