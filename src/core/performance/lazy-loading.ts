/**
 * Lazy Loading System for Crystal Language Server
 * Provides intelligent lazy loading of resources and modules
 */

import { EventEmitter } from 'events';
import { PerformanceMonitor } from './performance-monitor';
import { CacheManager } from './cache-system';

/**
 * Lazy loading strategy
 */
export enum LazyLoadingStrategy {
  ON_DEMAND = 'on_demand',
  PREDICTIVE = 'predictive',
  PROGRESSIVE = 'progressive',
  HYBRID = 'hybrid'
}

/**
 * Loading priority
 */
export enum LoadingPriority {
  LOW = 0,
  NORMAL = 1,
  HIGH = 2,
  CRITICAL = 3
}

/**
 * Resource metadata
 */
export interface ResourceMetadata {
  name: string;
  type: 'module' | 'file' | 'data' | 'service' | 'cache';
  size: number;
  dependencies: string[];
  loadTime: number;
  lastAccessed: number;
  accessCount: number;
  priority: LoadingPriority;
  preload: boolean;
  essential: boolean;
}

/**
 * Loading state
 */
export enum LoadingState {
  NOT_LOADED = 'not_loaded',
  LOADING = 'loading',
  LOADED = 'loaded',
  ERROR = 'error',
  UNLOADING = 'unloading'
}

/**
 * Lazy loadable resource
 */
export interface LazyResource<T> {
  metadata: ResourceMetadata;
  state: LoadingState;
  data: T | null;
  error: Error | null;
  loadPromise: Promise<T> | null;
  lastUsed: number;
  accessFrequency: number;
}

/**
 * Lazy loading configuration
 */
export interface LazyLoadingConfig {
  strategy?: LazyLoadingStrategy;
  enablePreloading?: boolean;
  enablePredictiveLoading?: boolean;
  preloadThreshold?: number; // Access frequency threshold
  maxConcurrentLoads?: number;
  loadTimeout?: number;
  enableResourcePooling?: boolean;
  maxResourceAge?: number; // In milliseconds
  enableDependencyTracking?: boolean;
  enableMemoryMonitoring?: boolean;
  unloadIdleResources?: boolean;
  idleThreshold?: number; // In milliseconds
}

/**
 * Default lazy loading configuration
 */
const DEFAULT_LAZY_LOADING_CONFIG: Required<LazyLoadingConfig> = {
  strategy: LazyLoadingStrategy.HYBRID,
  enablePreloading: true,
  enablePredictiveLoading: true,
  preloadThreshold: 0.8, // 80% access frequency
  maxConcurrentLoads: 5,
  loadTimeout: 30000, // 30 seconds
  enableResourcePooling: true,
  maxResourceAge: 30 * 60 * 1000, // 30 minutes
  enableDependencyTracking: true,
  enableMemoryMonitoring: true,
  unloadIdleResources: true,
  idleThreshold: 10 * 60 * 1000 // 10 minutes
};

/**
 * Crystal Lazy Loading System
 */
export class LazyLoadingSystem extends EventEmitter {
  private config: Required<LazyLoadingConfig>;
  private performanceMonitor: PerformanceMonitor;
  private cacheManager: CacheManager;
  private resources = new Map<string, LazyResource<any>>();
  private loadingQueue: string[] = [];
  private activeLoads = new Set<string>();
  private dependencyGraph = new Map<string, Set<string>>();
  private loadStrategies = new Map<LazyLoadingStrategy, (resource: string) => Promise<void>>();
  private cleanupInterval: NodeJS.Timeout | null = null;
  private resourceLoaders = new Map<string, () => Promise<any>>();

  constructor(
    performanceMonitor: PerformanceMonitor,
    cacheManager: CacheManager,
    config: LazyLoadingConfig = {}
  ) {
    super();
    this.config = { ...DEFAULT_LAZY_LOADING_CONFIG, ...config };
    this.performanceMonitor = performanceMonitor;
    this.cacheManager = cacheManager;

    this.initializeLoadStrategies();
    this.startCleanupInterval();
  }

  /**
   * Register a lazy loadable resource
   */
  registerResource<T>(
    name: string,
    loader: () => Promise<T>,
    metadata: Partial<ResourceMetadata> = {}
  ): void {
    const resource: LazyResource<T> = {
      metadata: {
        name,
        type: 'module',
        size: 0,
        dependencies: [],
        loadTime: 0,
        lastAccessed: Date.now(),
        accessCount: 0,
        priority: LoadingPriority.NORMAL,
        preload: false,
        essential: false,
        ...metadata
      },
      state: LoadingState.NOT_LOADED,
      data: null,
      error: null,
      loadPromise: null,
      lastUsed: Date.now(),
      accessFrequency: 0
    };

    this.resources.set(name, resource);
    this.resourceLoaders.set(name, loader);

    // Track dependencies
    if (this.config.enableDependencyTracking && resource.metadata.dependencies.length > 0) {
      for (const dep of resource.metadata.dependencies) {
        if (!this.dependencyGraph.has(dep)) {
          this.dependencyGraph.set(dep, new Set());
        }
        this.dependencyGraph.get(dep)!.add(name);
      }
    }

    this.emit('resourceRegistered', { name, metadata: resource.metadata });
  }

  /**
   * Load a resource on demand
   */
  async loadResource<T>(name: string, priority: LoadingPriority = LoadingPriority.NORMAL): Promise<T> {
    const resource = this.resources.get(name);
    if (!resource) {
      throw new Error(`Resource "${name}" not found`);
    }

    // Update access metadata
    resource.lastUsed = Date.now();
    resource.accessCount++;
    this.calculateAccessFrequency(resource);

    // If already loaded, return immediately
    if (resource.state === LoadingState.LOADED && resource.data !== null) {
      this.emit('resourceAccessed', { name, fromCache: true });
      return resource.data;
    }

    // If currently loading, wait for existing load
    if (resource.state === LoadingState.LOADING && resource.loadPromise) {
      this.emit('resourceAccessed', { name, fromCache: false, waiting: true });
      return resource.loadPromise as Promise<T>;
    }

    // Check if we need to queue the load
    if (this.activeLoads.size >= this.config.maxConcurrentLoads) {
      this.addToLoadingQueue(name, priority);
      this.emit('resourceQueued', { name, priority });
      return this.waitForLoad(name);
    }

    // Start loading
    return this.startLoading(name);
  }

  /**
   * Preload resources based on priority and usage patterns
   */
  async preloadResources(): Promise<string[]> {
    const preloaded: string[] = [];

    try {
      // Get candidates for preloading
      const candidates = this.getPreloadCandidates();

      for (const candidate of candidates) {
        try {
          await this.loadResource(candidate.name, LoadingPriority.LOW);
          preloaded.push(candidate.name);
          this.emit('resourcePreloaded', { name: candidate.name });
        } catch (error) {
          this.performanceMonitor.recordError(error as Error, 'preload_resource');
        }
      }

      this.emit('preloadCompleted', { count: preloaded.length, resources: preloaded });
      return preloaded;
    } catch (error) {
      this.performanceMonitor.recordError(error as Error, 'preload_resources');
      return preloaded;
    }
  }

  /**
   * Unload a resource to free memory
   */
  async unloadResource(name: string): Promise<boolean> {
    const resource = this.resources.get(name);
    if (!resource) {
      return false;
    }

    if (resource.state === LoadingState.LOADED && !resource.metadata.essential) {
      resource.state = LoadingState.UNLOADING;

      try {
        // Clear data
        resource.data = null;
        resource.loadPromise = null;
        resource.state = LoadingState.NOT_LOADED;

        // Remove from cache if present
        const cacheKey = this.generateCacheKey(name);
        await this.cacheManager.getCache('lazy_resources').delete(cacheKey);

        this.emit('resourceUnloaded', { name });
        return true;
      } catch (error) {
        resource.state = LoadingState.ERROR;
        resource.error = error as Error;
        this.performanceMonitor.recordError(error as Error, 'unload_resource');
        return false;
      }
    }

    return false;
  }

  /**
   * Check if a resource is loaded
   */
  isResourceLoaded(name: string): boolean {
    const resource = this.resources.get(name);
    return resource?.state === LoadingState.LOADED && resource.data !== null;
  }

  /**
   * Get resource metadata
   */
  getResourceMetadata(name: string): ResourceMetadata | null {
    const resource = this.resources.get(name);
    return resource ? { ...resource.metadata } : null;
  }

  /**
   * Get all resources with their states
   */
  getAllResources(): Map<string, LazyResource<any>> {
    return new Map(this.resources);
  }

  /**
   * Get loading statistics
   */
  getLoadingStats(): {
    totalResources: number;
    loadedResources: number;
    loadingResources: number;
    errorResources: number;
    queuedResources: number;
    averageLoadTime: number;
    cacheHitRate: number;
    memoryUsage: number;
  } {
    let loadedCount = 0;
    let loadingCount = 0;
    let errorCount = 0;
    let totalLoadTime = 0;
    let loadTimeCount = 0;

    for (const resource of this.resources.values()) {
      switch (resource.state) {
        case LoadingState.LOADED:
          loadedCount++;
          break;
        case LoadingState.LOADING:
          loadingCount++;
          break;
        case LoadingState.ERROR:
          errorCount++;
          break;
      }

      if (resource.metadata.loadTime > 0) {
        totalLoadTime += resource.metadata.loadTime;
        loadTimeCount++;
      }
    }

    const cache = this.cacheManager.getCache('lazy_resources');
    const cacheStats = cache.getStats();

    return {
      totalResources: this.resources.size,
      loadedResources: loadedCount,
      loadingResources: loadingCount,
      errorResources: errorCount,
      queuedResources: this.loadingQueue.length,
      averageLoadTime: loadTimeCount > 0 ? totalLoadTime / loadTimeCount : 0,
      cacheHitRate: cacheStats.hitRate,
      memoryUsage: this.calculateMemoryUsage()
    };
  }

  /**
   * Predictively load resources based on usage patterns
   */
  async predictAndLoad(): Promise<string[]> {
    if (!this.config.enablePredictiveLoading) {
      return [];
    }

    const predictions = this.analyzeUsagePatterns();
    const loaded: string[] = [];

    for (const prediction of predictions) {
      if (!this.isResourceLoaded(prediction.resource)) {
        try {
          await this.loadResource(prediction.resource, LoadingPriority.LOW);
          loaded.push(prediction.resource);
        } catch (error) {
          this.performanceMonitor.recordError(error as Error, 'predictive_load');
        }
      }
    }

    this.emit('predictiveLoadCompleted', { predictions, loaded });
    return loaded;
  }

  /**
   * Dispose lazy loading system
   */
  async dispose(): Promise<void> {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }

    // Unload all non-essential resources
    for (const [name] of this.resources) {
      await this.unloadResource(name);
    }

    this.resources.clear();
    this.resourceLoaders.clear();
    this.dependencyGraph.clear();
    this.loadingQueue = [];
    this.activeLoads.clear();

    this.removeAllListeners();
  }

  /**
   * Private helper methods
   */

  private initializeLoadStrategies(): void {
    this.loadStrategies.set(LazyLoadingStrategy.ON_DEMAND, this.loadOnDemand.bind(this));
    this.loadStrategies.set(LazyLoadingStrategy.PREDICTIVE, this.loadPredictive.bind(this));
    this.loadStrategies.set(LazyLoadingStrategy.PROGRESSIVE, this.loadProgressive.bind(this));
    this.loadStrategies.set(LazyLoadingStrategy.HYBRID, this.loadHybrid.bind(this));
  }

  private startCleanupInterval(): void {
    if (this.config.unloadIdleResources) {
      this.cleanupInterval = setInterval(() => {
        this.cleanupIdleResources();
      }, this.config.idleThreshold / 2); // Check twice as often as threshold
    }
  }

  private async startLoading<T>(name: string): Promise<T> {
    const resource = this.resources.get(name);
    if (!resource) {
      throw new Error(`Resource "${name}" not found`);
    }

    this.activeLoads.add(name);
    resource.state = LoadingState.LOADING;

    const startTime = Date.now();
    this.performanceMonitor.startRequest(`load_${name}`, 'lazy_load');

    try {
      // Load dependencies first if tracking is enabled
      if (this.config.enableDependencyTracking && resource.metadata.dependencies.length > 0) {
        await this.loadDependencies(resource.metadata.dependencies);
      }

      // Execute the appropriate loading strategy
      const strategy = this.loadStrategies.get(this.config.strategy);
      if (strategy) {
        await strategy(name);
      } else {
        await this.loadOnDemand(name);
      }

      // Update metadata
      resource.metadata.loadTime = Date.now() - startTime;
      resource.metadata.lastAccessed = Date.now();

      this.emit('resourceLoaded', { name, loadTime: resource.metadata.loadTime });
      this.performanceMonitor.endRequest(`load_${name}`, true);

      return resource.data as T;
    } catch (error) {
      resource.state = LoadingState.ERROR;
      resource.error = error as Error;
      this.performanceMonitor.recordError(error as Error, 'load_resource');
      this.performanceMonitor.endRequest(`load_${name}`, false);
      this.emit('resourceLoadError', { name, error });
      throw error;
    } finally {
      this.activeLoads.delete(name);
      this.processLoadingQueue();
    }
  }

  private async loadOnDemand(name: string): Promise<void> {
    const loader = this.resourceLoaders.get(name);
    if (!loader) {
      throw new Error(`No loader found for resource "${name}"`);
    }

    const resource = this.resources.get(name)!;
    resource.loadPromise = loader();

    const data = await Promise.race([
      resource.loadPromise,
      this.createLoadTimeout(name)
    ]);

    resource.data = data;
    resource.state = LoadingState.LOADED;

    // Cache the loaded resource
    if (this.config.enableResourcePooling) {
      const cacheKey = this.generateCacheKey(name);
      await this.cacheManager.getCache('lazy_resources').set(cacheKey, data);
    }
  }

  private async loadPredictive(name: string): Promise<void> {
    // Similar to on-demand but with predictive preloading
    await this.loadOnDemand(name);

    // Trigger predictive loading of related resources
    const related = this.findRelatedResources(name);
    for (const relatedName of related.slice(0, 2)) { // Limit to 2 related resources
      if (!this.isResourceLoaded(relatedName)) {
        this.loadResource(relatedName, LoadingPriority.LOW).catch(() => {
          // Ignore errors in predictive loading
        });
      }
    }
  }

  private async loadProgressive(name: string): Promise<void> {
    // Load basic version first, then enhance progressively
    await this.loadOnDemand(name);

    // In a real implementation, this would load progressively enhanced versions
  }

  private async loadHybrid(name: string): Promise<void> {
    // Combine multiple strategies based on context
    const resource = this.resources.get(name)!;

    if (resource.metadata.priority === LoadingPriority.CRITICAL) {
      await this.loadOnDemand(name);
    } else if (resource.metadata.preload) {
      await this.loadPredictive(name);
    } else {
      await this.loadOnDemand(name);
    }
  }

  private async loadDependencies(dependencies: string[]): Promise<void> {
    for (const dep of dependencies) {
      if (this.resources.has(dep) && !this.isResourceLoaded(dep)) {
        await this.loadResource(dep, LoadingPriority.HIGH);
      }
    }
  }

  private addToLoadingQueue(name: string, priority: LoadingPriority): void {
    // Insert based on priority
    let insertIndex = this.loadingQueue.length;
    for (let i = 0; i < this.loadingQueue.length; i++) {
      const queuedResource = this.resources.get(this.loadingQueue[i]);
      if (queuedResource && queuedResource.metadata.priority < priority) {
        insertIndex = i;
        break;
      }
    }

    this.loadingQueue.splice(insertIndex, 0, name);
  }

  private processLoadingQueue(): void {
    while (this.loadingQueue.length > 0 && this.activeLoads.size < this.config.maxConcurrentLoads) {
      const nextResource = this.loadingQueue.shift();
      if (nextResource) {
        this.startLoading(nextResource).catch(() => {
          // Ignore errors in queued loads
        });
      }
    }
  }

  private async waitForLoad<T>(name: string): Promise<T> {
    const resource = this.resources.get(name);
    if (!resource) {
      throw new Error(`Resource "${name}" not found`);
    }

    // Wait for the load to complete
    if (resource.loadPromise) {
      return resource.loadPromise as Promise<T>;
    }

    // If no load promise, wait for state change
    return new Promise((resolve, reject) => {
      const checkInterval = setInterval(() => {
        const currentResource = this.resources.get(name);
        if (!currentResource) {
          clearInterval(checkInterval);
          reject(new Error(`Resource "${name}" was removed`));
          return;
        }

        if (currentResource.state === LoadingState.LOADED && currentResource.data !== null) {
          clearInterval(checkInterval);
          resolve(currentResource.data);
        } else if (currentResource.state === LoadingState.ERROR) {
          clearInterval(checkInterval);
          reject(currentResource.error);
        }
      }, 100);
    });
  }

  private getPreloadCandidates(): LazyResource<any>[] {
    const candidates: LazyResource<any>[] = [];

    for (const resource of this.resources.values()) {
      if (resource.state === LoadingState.NOT_LOADED &&
          resource.metadata.preload &&
          resource.accessFrequency >= this.config.preloadThreshold) {
        candidates.push(resource);
      }
    }

    // Sort by priority and access frequency
    candidates.sort((a, b) => {
      if (a.metadata.priority !== b.metadata.priority) {
        return b.metadata.priority - a.metadata.priority;
      }
      return b.accessFrequency - a.accessFrequency;
    });

    return candidates;
  }

  private calculateAccessFrequency(resource: LazyResource<any>): void {
    const timeSinceLastAccess = Date.now() - resource.lastUsed;
    const timeWindow = 60 * 60 * 1000; // 1 hour window

    resource.accessFrequency = Math.min(1.0, resource.accessCount / (timeWindow / timeSinceLastAccess));
  }

  private findRelatedResources(name: string): string[] {
    const related: string[] = [];
    const dependencies = this.dependencyGraph.get(name);

    if (dependencies) {
      related.push(...dependencies);
    }

    // Find resources that depend on this one
    for (const [resource, deps] of this.dependencyGraph) {
      if (deps.has(name)) {
        related.push(resource);
      }
    }

    return related;
  }

  private analyzeUsagePatterns(): Array<{ resource: string; confidence: number }> {
    const patterns: Array<{ resource: string; confidence: number }> = [];

    for (const [name, resource] of this.resources) {
      if (resource.state === LoadingState.NOT_LOADED) {
        // Simple confidence calculation based on access frequency and recency
        const recencyFactor = Math.max(0, 1 - (Date.now() - resource.lastUsed) / (24 * 60 * 60 * 1000)); // 24 hours
        const confidence = resource.accessFrequency * recencyFactor;

        if (confidence > 0.3) { // Threshold for predictive loading
          patterns.push({ resource: name, confidence });
        }
      }
    }

    // Sort by confidence
    patterns.sort((a, b) => b.confidence - a.confidence);

    return patterns;
  }

  private async cleanupIdleResources(): Promise<void> {
    const now = Date.now();
    const idleThreshold = this.config.idleThreshold;

    for (const [name, resource] of this.resources) {
      if (resource.state === LoadingState.LOADED &&
          !resource.metadata.essential &&
          now - resource.lastUsed > idleThreshold) {
        await this.unloadResource(name);
      }
    }

    this.emit('cleanupCompleted');
  }

  private createLoadTimeout(name: string): Promise<never> {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Load timeout for resource "${name}"`));
      }, this.config.loadTimeout);
    });
  }

  private generateCacheKey(name: string): string {
    return `lazy_resource:${name}`;
  }

  private calculateMemoryUsage(): number {
    let totalSize = 0;

    for (const resource of this.resources.values()) {
      if (resource.state === LoadingState.LOADED) {
        totalSize += resource.metadata.size;
      }
    }

    return totalSize;
  }
}