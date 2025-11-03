/**
 * Memory Usage Optimizer for Crystal Language Server
 * Provides intelligent memory management and optimization
 */

import { EventEmitter } from 'events';
import { PerformanceMonitor } from './performance-monitor';
import { CacheManager } from './cache-system';

/**
 * Memory usage statistics
 */
export interface MemoryStats {
  heapUsed: number;
  heapTotal: number;
  external: number;
  rss: number;
  arrayBuffers: number;
  buffers: number;
  percentage: number;
  timestamp: number;
  trend: 'increasing' | 'decreasing' | 'stable';
}

/**
 * Memory optimization configuration
 */
export interface MemoryOptimizationConfig {
  enableGarbageCollection?: boolean;
  gcThreshold?: number; // Percentage of heap usage
  aggressiveGCThreshold?: number;
  enableMemoryPressureMonitoring?: boolean;
  memoryLimit?: number; // In bytes
  enableWeakReferences?: boolean;
  cacheCleanupInterval?: number;
  enableObjectPooling?: boolean;
  maxMemoryGrowth?: number; // Percentage growth allowed
}

/**
 * Memory optimization action
 */
export interface MemoryOptimizationAction {
  type: 'gc' | 'cache_cleanup' | 'object_pool_cleanup' | 'aggressive_cleanup';
  timestamp: number;
  memoryBefore: MemoryStats;
  memoryAfter?: MemoryStats;
  freedMemory?: number;
  duration: number;
  success: boolean;
  message?: string;
}

/**
 * Memory pressure level
 */
export enum MemoryPressure {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

/**
 * Default memory optimization configuration
 */
const DEFAULT_MEMORY_CONFIG: Required<MemoryOptimizationConfig> = {
  enableGarbageCollection: true,
  gcThreshold: 0.8, // 80% of heap
  aggressiveGCThreshold: 0.9, // 90% of heap
  enableMemoryPressureMonitoring: true,
  memoryLimit: 1024 * 1024 * 1024, // 1GB
  enableWeakReferences: false,
  cacheCleanupInterval: 30000, // 30 seconds
  enableObjectPooling: true,
  maxMemoryGrowth: 0.5 // 50% growth allowed
};

/**
 * Crystal Memory Usage Optimizer
 */
export class MemoryUsageOptimizer extends EventEmitter {
  private config: Required<MemoryOptimizationConfig>;
  private performanceMonitor: PerformanceMonitor;
  private cacheManager: CacheManager;
  private memoryHistory: MemoryStats[] = [];
  private optimizationHistory: MemoryOptimizationAction[] = [];
  private currentMemoryStats: MemoryStats | null = null;
  private memoryPressure: MemoryPressure = MemoryPressure.LOW;
  private cleanupInterval: NodeJS.Timeout | null = null;
  private objectPools = new Map<string, any[]>();
  private memoryBaseline: number = 0;

  constructor(
    performanceMonitor: PerformanceMonitor,
    cacheManager: CacheManager,
    config: MemoryOptimizationConfig = {}
  ) {
    super();
    this.config = { ...DEFAULT_MEMORY_CONFIG, ...config };
    this.performanceMonitor = performanceMonitor;
    this.cacheManager = cacheManager;

    this.initializeMemoryMonitoring();
  }

  /**
   * Get current memory statistics
   */
  getMemoryStats(): MemoryStats {
    const stats = this.collectMemoryStats();
    this.currentMemoryStats = stats;

    // Update memory pressure
    this.updateMemoryPressure(stats);

    // Store in history
    this.addToHistory(stats);

    return stats;
  }

  /**
   * Get memory usage trend
   */
  getMemoryTrend(): {
    trend: 'increasing' | 'decreasing' | 'stable';
    growthRate: number;
    predictedUsage: number;
    timeToLimit: number | null;
  } {
    if (this.memoryHistory.length < 2) {
      return {
        trend: 'stable',
        growthRate: 0,
        predictedUsage: 0,
        timeToLimit: null
      };
    }

    const recent = this.memoryHistory.slice(-10); // Last 10 measurements
    const oldest = recent[0];
    const newest = recent[recent.length - 1];

    const timeDiff = newest.timestamp - oldest.timestamp;
    const memoryDiff = newest.heapUsed - oldest.heapUsed;
    const growthRate = timeDiff > 0 ? memoryDiff / timeDiff : 0;

    let trend: 'increasing' | 'decreasing' | 'stable' = 'stable';
    if (Math.abs(growthRate) > 1024 * 1024) { // 1MB threshold
      trend = growthRate > 0 ? 'increasing' : 'decreasing';
    }

    const predictedUsage = newest.heapUsed + (growthRate * 60000); // Predict 1 minute ahead
    const timeToLimit = growthRate > 0 ?
      (this.config.memoryLimit - newest.heapUsed) / growthRate : null;

    return { trend, growthRate, predictedUsage, timeToLimit };
  }

  /**
   * Perform memory optimization
   */
  async optimizeMemory(aggressive: boolean = false): Promise<MemoryOptimizationAction[]> {
    const actions: MemoryOptimizationAction[] = [];
    const memoryBefore = this.getMemoryStats();

    this.performanceMonitor.startRequest('memory_optimization', aggressive ? 'aggressive' : 'normal');

    try {
      // Cache cleanup
      if (this.cacheManager) {
        const cacheAction = await this.performCacheCleanup();
        actions.push(cacheAction);
      }

      // Object pool cleanup
      if (this.config.enableObjectPooling) {
        const poolAction = await this.performObjectPoolCleanup();
        actions.push(poolAction);
      }

      // Garbage collection
      if (this.config.enableGarbageCollection) {
        const gcAction = await this.performGarbageCollection(aggressive);
        actions.push(gcAction);
      }

      // Aggressive cleanup if requested
      if (aggressive) {
        const aggressiveAction = await this.performAggressiveCleanup();
        actions.push(aggressiveAction);
      }

      const memoryAfter = this.getMemoryStats();
      const totalFreed = memoryBefore.heapUsed - memoryAfter.heapUsed;

      this.emit('memoryOptimized', {
        before: memoryBefore,
        after: memoryAfter,
        freed: totalFreed,
        actions: actions.length,
        aggressive
      });

      return actions;
    } catch (error) {
      this.performanceMonitor.recordError(error as Error, 'memory_optimization');
      return actions;
    } finally {
      this.performanceMonitor.endRequest('memory_optimization', true);
    }
  }

  /**
   * Check memory pressure and take action if needed
   */
  async checkMemoryPressure(): Promise<void> {
    const stats = this.getMemoryStats();
    const previousPressure = this.memoryPressure;

    this.updateMemoryPressure(stats);

    if (this.memoryPressure !== previousPressure) {
      this.emit('memoryPressureChanged', {
        from: previousPressure,
        to: this.memoryPressure,
        stats
      });
    }

    // Take action based on memory pressure
    switch (this.memoryPressure) {
      case MemoryPressure.HIGH:
        await this.optimizeMemory(false);
        break;
      case MemoryPressure.CRITICAL:
        await this.optimizeMemory(true);
        break;
    }
  }

  /**
   * Get or create object from pool
   */
  getFromPool<T>(poolName: string, factory: () => T): T {
    if (!this.config.enableObjectPooling) {
      return factory();
    }

    const pool = this.objectPools.get(poolName);
    if (pool && pool.length > 0) {
      return pool.pop()!;
    }

    return factory();
  }

  /**
   * Return object to pool
   */
  returnToPool<T>(poolName: string, object: T): void {
    if (!this.config.enableObjectPooling) {
      return;
    }

    const pool = this.objectPools.get(poolName) || [];
    pool.push(object);
    this.objectPools.set(poolName, pool);

    // Limit pool size
    const maxPoolSize = 100;
    if (pool.length > maxPoolSize) {
      pool.splice(0, pool.length - maxPoolSize);
    }
  }

  /**
   * Clear object pools
   */
  clearObjectPools(): void {
    for (const poolName of this.objectPools.keys()) {
      this.objectPools.set(poolName, []);
    }

    this.emit('objectPoolsCleared');
  }

  /**
   * Get memory optimization statistics
   */
  getOptimizationStats(): {
    totalOptimizations: number;
    successfulOptimizations: number;
    averageMemoryFreed: number;
    totalMemoryFreed: number;
    lastOptimization: number | null;
    memoryPressure: MemoryPressure;
    objectPools: { [name: string]: number };
  } {
    const successfulActions = this.optimizationHistory.filter(a => a.success);
    const totalFreed = successfulActions.reduce((sum, a) => sum + (a.freedMemory || 0), 0);
    const averageFreed = successfulActions.length > 0 ? totalFreed / successfulActions.length : 0;

    const objectPools: { [name: string]: number } = {};
    for (const [name, pool] of this.objectPools) {
      objectPools[name] = pool.length;
    }

    return {
      totalOptimizations: this.optimizationHistory.length,
      successfulOptimizations: successfulActions.length,
      averageMemoryFreed: averageFreed,
      totalMemoryFreed: totalFreed,
      lastOptimization: this.optimizationHistory.length > 0 ?
        this.optimizationHistory[this.optimizationHistory.length - 1].timestamp : null,
      memoryPressure: this.memoryPressure,
      objectPools
    };
  }

  /**
   * Reset memory optimization statistics
   */
  resetStats(): void {
    this.memoryHistory = [];
    this.optimizationHistory = [];
    this.memoryBaseline = this.currentMemoryStats?.heapUsed || 0;

    this.emit('statsReset');
  }

  /**
   * Dispose memory optimizer
   */
  dispose(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }

    this.clearObjectPools();
    this.removeAllListeners();
  }

  /**
   * Private helper methods
   */

  private initializeMemoryMonitoring(): void {
    // Set baseline memory usage
    this.memoryBaseline = this.collectMemoryStats().heapUsed;

    // Start periodic memory monitoring
    if (this.config.enableMemoryPressureMonitoring) {
      this.cleanupInterval = setInterval(() => {
        this.checkMemoryPressure();
      }, this.config.cacheCleanupInterval);
    }

    // Monitor process events if available
    if (typeof process !== 'undefined') {
      process.on('warning', (warning) => {
        if (warning.name === 'MaxListenersExceededWarning') {
          this.emit('memoryWarning', {
            type: 'listener_leak',
            message: warning.message
          });
        }
      });
    }
  }

  private collectMemoryStats(): MemoryStats {
    const memoryUsage = typeof process !== 'undefined' && process.memoryUsage ?
      process.memoryUsage() :
      { heapUsed: 0, heapTotal: 0, external: 0, rss: 0, arrayBuffers: 0 };

    const percentage = memoryUsage.heapTotal > 0 ?
      memoryUsage.heapUsed / memoryUsage.heapTotal : 0;

    let trend: 'increasing' | 'decreasing' | 'stable' = 'stable';
    if (this.memoryHistory.length > 0) {
      const last = this.memoryHistory[this.memoryHistory.length - 1];
      const diff = memoryUsage.heapUsed - last.heapUsed;
      if (Math.abs(diff) > 10 * 1024 * 1024) { // 10MB threshold
        trend = diff > 0 ? 'increasing' : 'decreasing';
      }
    }

    return {
      heapUsed: memoryUsage.heapUsed,
      heapTotal: memoryUsage.heapTotal,
      external: memoryUsage.external,
      rss: memoryUsage.rss,
      arrayBuffers: (memoryUsage as any).arrayBuffers || 0,
      buffers: (memoryUsage as any).buffers || 0,
      percentage,
      timestamp: Date.now(),
      trend
    };
  }

  private updateMemoryPressure(stats: MemoryStats): void {
    const usage = stats.heapUsed / this.config.memoryLimit;

    if (usage > 0.95) {
      this.memoryPressure = MemoryPressure.CRITICAL;
    } else if (usage > 0.85) {
      this.memoryPressure = MemoryPressure.HIGH;
    } else if (usage > 0.7) {
      this.memoryPressure = MemoryPressure.MEDIUM;
    } else {
      this.memoryPressure = MemoryPressure.LOW;
    }
  }

  private addToHistory(stats: MemoryStats): void {
    this.memoryHistory.push(stats);

    // Keep only recent history (last 100 measurements)
    if (this.memoryHistory.length > 100) {
      this.memoryHistory = this.memoryHistory.slice(-100);
    }
  }

  private async performCacheCleanup(): Promise<MemoryOptimizationAction> {
    const startTime = Date.now();
    const memoryBefore = this.currentMemoryStats || this.getMemoryStats();

    try {
      await this.cacheManager.cleanupAll();

      const memoryAfter = this.getMemoryStats();
      const freedMemory = memoryBefore.heapUsed - memoryAfter.heapUsed;
      const duration = Date.now() - startTime;

      const action: MemoryOptimizationAction = {
        type: 'cache_cleanup',
        timestamp: startTime,
        memoryBefore,
        memoryAfter,
        freedMemory,
        duration,
        success: true,
        message: `Cache cleanup freed ${this.formatBytes(freedMemory)}`
      };

      this.optimizationHistory.push(action);
      this.emit('cacheCleanup', action);

      return action;
    } catch (error) {
      const duration = Date.now() - startTime;
      const action: MemoryOptimizationAction = {
        type: 'cache_cleanup',
        timestamp: startTime,
        memoryBefore,
        duration,
        success: false,
        message: `Cache cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };

      this.optimizationHistory.push(action);
      return action;
    }
  }

  private async performObjectPoolCleanup(): Promise<MemoryOptimizationAction> {
    const startTime = Date.now();
    const memoryBefore = this.currentMemoryStats || this.getMemoryStats();

    try {
      const totalPooled = Array.from(this.objectPools.values())
        .reduce((sum, pool) => sum + pool.length, 0);

      this.clearObjectPools();

      const memoryAfter = this.getMemoryStats();
      const freedMemory = memoryBefore.heapUsed - memoryAfter.heapUsed;
      const duration = Date.now() - startTime;

      const action: MemoryOptimizationAction = {
        type: 'object_pool_cleanup',
        timestamp: startTime,
        memoryBefore,
        memoryAfter,
        freedMemory,
        duration,
        success: true,
        message: `Object pool cleanup cleared ${totalPooled} objects, freed ${this.formatBytes(freedMemory)}`
      };

      this.optimizationHistory.push(action);
      this.emit('objectPoolCleanup', action);

      return action;
    } catch (error) {
      const duration = Date.now() - startTime;
      const action: MemoryOptimizationAction = {
        type: 'object_pool_cleanup',
        timestamp: startTime,
        memoryBefore,
        duration,
        success: false,
        message: `Object pool cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };

      this.optimizationHistory.push(action);
      return action;
    }
  }

  private async performGarbageCollection(aggressive: boolean): Promise<MemoryOptimizationAction> {
    const startTime = Date.now();
    const memoryBefore = this.currentMemoryStats || this.getMemoryStats();

    try {
      // Force garbage collection if available
      if (typeof global !== 'undefined' && (global as any).gc) {
        if (aggressive) {
          (global as any).gc();
          (global as any).gc(); // Call twice for aggressive cleanup
        } else {
          (global as any).gc();
        }
      }

      const memoryAfter = this.getMemoryStats();
      const freedMemory = memoryBefore.heapUsed - memoryAfter.heapUsed;
      const duration = Date.now() - startTime;

      const action: MemoryOptimizationAction = {
        type: 'gc',
        timestamp: startTime,
        memoryBefore,
        memoryAfter,
        freedMemory,
        duration,
        success: true,
        message: `${aggressive ? 'Aggressive' : 'Normal'} garbage collection freed ${this.formatBytes(freedMemory)}`
      };

      this.optimizationHistory.push(action);
      this.emit('garbageCollection', action);

      return action;
    } catch (error) {
      const duration = Date.now() - startTime;
      const action: MemoryOptimizationAction = {
        type: 'gc',
        timestamp: startTime,
        memoryBefore,
        duration,
        success: false,
        message: `Garbage collection failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };

      this.optimizationHistory.push(action);
      return action;
    }
  }

  private async performAggressiveCleanup(): Promise<MemoryOptimizationAction> {
    const startTime = Date.now();
    const memoryBefore = this.currentMemoryStats || this.getMemoryStats();

    try {
      // Perform multiple cleanup cycles
      await this.performCacheCleanup();
      await this.performObjectPoolCleanup();

      if (this.cacheManager) {
        await this.cacheManager.clearAll();
      }

      // Multiple garbage collections
      if (typeof global !== 'undefined' && (global as any).gc) {
        for (let i = 0; i < 3; i++) {
          (global as any).gc();
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }

      const memoryAfter = this.getMemoryStats();
      const freedMemory = memoryBefore.heapUsed - memoryAfter.heapUsed;
      const duration = Date.now() - startTime;

      const action: MemoryOptimizationAction = {
        type: 'aggressive_cleanup',
        timestamp: startTime,
        memoryBefore,
        memoryAfter,
        freedMemory,
        duration,
        success: true,
        message: `Aggressive cleanup freed ${this.formatBytes(freedMemory)}`
      };

      this.optimizationHistory.push(action);
      this.emit('aggressiveCleanup', action);

      return action;
    } catch (error) {
      const duration = Date.now() - startTime;
      const action: MemoryOptimizationAction = {
        type: 'aggressive_cleanup',
        timestamp: startTime,
        memoryBefore,
        duration,
        success: false,
        message: `Aggressive cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };

      this.optimizationHistory.push(action);
      return action;
    }
  }

  private formatBytes(bytes: number): string {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;

    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }

    return `${size.toFixed(2)} ${units[unitIndex]}`;
  }
}