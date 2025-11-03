/**
 * Advanced Caching System for Crystal Language Server
 * Provides multi-tier caching with intelligent invalidation
 */

import { EventEmitter } from 'events';
import { PerformanceMonitor } from './performance-monitor';

/**
 * Cache entry
 */
export interface CacheEntry<T> {
  key: string;
  value: T;
  timestamp: number;
  accessCount: number;
  lastAccessed: number;
  size: number;
  ttl?: number;
  metadata?: any;
}

/**
 * Cache statistics
 */
export interface CacheStats {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  evictions: number;
  hitRate: number;
  totalSize: number;
  entryCount: number;
  averageAccessTime: number;
  oldestEntry: number;
  newestEntry: number;
}

/**
 * Cache options
 */
export interface CacheOptions {
  maxSize?: number;
  maxEntries?: number;
  ttl?: number; // Default TTL in milliseconds
  cleanupInterval?: number;
  enableStats?: boolean;
  enableCompression?: boolean;
  evictionPolicy?: 'lru' | 'lfu' | 'fifo' | 'ttl';
  enablePersistency?: boolean;
  persistPath?: string;
}

/**
 * Default cache options
 */
const DEFAULT_CACHE_OPTIONS: Required<CacheOptions> = {
  maxSize: 50 * 1024 * 1024, // 50MB
  maxEntries: 10000,
  ttl: 5 * 60 * 1000, // 5 minutes
  cleanupInterval: 60 * 1000, // 1 minute
  enableStats: true,
  enableCompression: false,
  evictionPolicy: 'lru',
  enablePersistency: false,
  persistPath: './cache'
};

/**
 * Advanced Cache Implementation
 */
export class AdvancedCache<T> extends EventEmitter {
  private options: Required<CacheOptions>;
  private cache = new Map<string, CacheEntry<T>>();
  private stats: CacheStats;
  private cleanupInterval: NodeJS.Timeout | null = null;
  private performanceMonitor: PerformanceMonitor;

  constructor(
    performanceMonitor: PerformanceMonitor,
    options: CacheOptions = {}
  ) {
    super();
    this.performanceMonitor = performanceMonitor;
    this.options = { ...DEFAULT_CACHE_OPTIONS, ...options };

    this.stats = this.initializeStats();

    if (this.options.cleanupInterval > 0) {
      this.startCleanupInterval();
    }

    // Load from persistency if enabled
    if (this.options.enablePersistency) {
      this.loadFromPersistency();
    }
  }

  /**
   * Get value from cache
   */
  async get(key: string): Promise<T | null> {
    const startTime = Date.now();

    try {
      const entry = this.cache.get(key);

      if (!entry) {
        this.recordMiss();
        this.performanceMonitor.recordCacheMiss(`cache_get_${key}`);
        return null;
      }

      // Check TTL
      if (this.isExpired(entry)) {
        this.cache.delete(key);
        this.recordMiss();
        this.performanceMonitor.recordCacheMiss(`cache_get_${key}`);
        return null;
      }

      // Update access information
      entry.accessCount++;
      entry.lastAccessed = Date.now();

      this.recordHit();
      this.performanceMonitor.recordCacheHit(`cache_get_${key}`);

      const duration = Date.now() - startTime;
      this.updateAccessTime(duration);

      this.emit('cacheHit', { key, entry, duration });

      return entry.value;
    } catch (error) {
      this.performanceMonitor.recordError(error as Error, 'cache_get');
      return null;
    }
  }

  /**
   * Set value in cache
   */
  async set(
    key: string,
    value: T,
    options: { ttl?: number; metadata?: any } = {}
  ): Promise<void> {
    try {
      const size = this.calculateSize(value);
      const ttl = options.ttl || this.options.ttl;

      // Check if we need to evict entries
      await this.ensureCapacity(size);

      const entry: CacheEntry<T> = {
        key,
        value,
        timestamp: Date.now(),
        accessCount: 1,
        lastAccessed: Date.now(),
        size,
        ttl: ttl > 0 ? Date.now() + ttl : undefined,
        metadata: options.metadata
      };

      this.cache.set(key, entry);
      this.recordSet();
      this.updateStats();

      this.emit('cacheSet', { key, entry });

      // Persist if enabled
      if (this.options.enablePersistency) {
        await this.persistEntry(entry);
      }
    } catch (error) {
      this.performanceMonitor.recordError(error as Error, 'cache_set');
    }
  }

  /**
   * Delete entry from cache
   */
  async delete(key: string): Promise<boolean> {
    try {
      const deleted = this.cache.delete(key);

      if (deleted) {
        this.recordDelete();
        this.updateStats();
        this.emit('cacheDelete', { key });

        // Remove from persistency if enabled
        if (this.options.enablePersistency) {
          await this.removePersistedEntry(key);
        }
      }

      return deleted;
    } catch (error) {
      this.performanceMonitor.recordError(error as Error, 'cache_delete');
      return false;
    }
  }

  /**
   * Clear all cache entries
   */
  async clear(): Promise<void> {
    try {
      const count = this.cache.size;
      this.cache.clear();
      this.resetStats();

      this.emit('cacheClear', { count });

      // Clear persistency if enabled
      if (this.options.enablePersistency) {
        await this.clearPersistency();
      }
    } catch (error) {
      this.performanceMonitor.recordError(error as Error, 'cache_clear');
    }
  }

  /**
   * Check if key exists in cache
   */
  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry || this.isExpired(entry)) {
      return false;
    }
    return true;
  }

  /**
   * Get multiple keys
   */
  async getMultiple(keys: string[]): Promise<Map<string, T>> {
    const results = new Map<string, T>();

    for (const key of keys) {
      const value = await this.get(key);
      if (value !== null) {
        results.set(key, value);
      }
    }

    return results;
  }

  /**
   * Set multiple entries
   */
  async setMultiple(entries: Map<string, T>, options: { ttl?: number; metadata?: any } = {}): Promise<void> {
    for (const [key, value] of entries) {
      await this.set(key, value, options);
    }
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    this.updateStats();
    return { ...this.stats };
  }

  /**
   * Get cache entries
   */
  getEntries(limit?: number): CacheEntry<T>[] {
    const entries = Array.from(this.cache.values());

    // Sort by last accessed (most recent first)
    entries.sort((a, b) => b.lastAccessed - a.lastAccessed);

    return limit ? entries.slice(0, limit) : entries;
  }

  /**
   * Get entries by pattern
   */
  getEntriesByPattern(pattern: RegExp, limit?: number): CacheEntry<T>[] {
    const entries = Array.from(this.cache.values())
      .filter(entry => pattern.test(entry.key));

    entries.sort((a, b) => b.lastAccessed - a.lastAccessed);

    return limit ? entries.slice(0, limit) : entries;
  }

  /**
   * Manually trigger cleanup
   */
  async cleanup(): Promise<number> {
    const initialSize = this.cache.size;

    // Remove expired entries
    for (const [key, entry] of this.cache.entries()) {
      if (this.isExpired(entry)) {
        this.cache.delete(key);
      }
    }

    // Evict entries if over capacity
    await this.ensureCapacity(0);

    const cleanedCount = initialSize - this.cache.size;
    this.updateStats();

    if (cleanedCount > 0) {
      this.emit('cacheCleanup', { cleanedCount, remainingCount: this.cache.size });
    }

    return cleanedCount;
  }

  /**
   * Preload entries
   */
  async preload(entries: Map<string, T>, options: { ttl?: number; metadata?: any } = {}): Promise<void> {
    await this.setMultiple(entries, options);
    this.emit('cachePreloaded', { count: entries.size });
  }

  /**
   * Dispose cache
   */
  async dispose(): Promise<void> {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }

    // Final cleanup and persistency
    await this.cleanup();

    if (this.options.enablePersistency) {
      await this.persistAll();
    }

    this.removeAllListeners();
  }

  /**
   * Private helper methods
   */

  private initializeStats(): CacheStats {
    return {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      evictions: 0,
      hitRate: 0,
      totalSize: 0,
      entryCount: 0,
      averageAccessTime: 0,
      oldestEntry: 0,
      newestEntry: 0
    };
  }

  private resetStats(): void {
    this.stats = this.initializeStats();
  }

  private recordHit(): void {
    this.stats.hits++;
    this.updateHitRate();
  }

  private recordMiss(): void {
    this.stats.misses++;
    this.updateHitRate();
  }

  private recordSet(): void {
    this.stats.sets++;
  }

  private recordDelete(): void {
    this.stats.deletes++;
  }

  private recordEviction(): void {
    this.stats.evictions++;
  }

  private updateHitRate(): void {
    const total = this.stats.hits + this.stats.misses;
    this.stats.hitRate = total > 0 ? this.stats.hits / total : 0;
  }

  private updateAccessTime(duration: number): void {
    if (this.stats.averageAccessTime === 0) {
      this.stats.averageAccessTime = duration;
    } else {
      this.stats.averageAccessTime = (this.stats.averageAccessTime + duration) / 2;
    }
  }

  private updateStats(): void {
    this.stats.entryCount = this.cache.size;
    this.stats.totalSize = Array.from(this.cache.values())
      .reduce((total, entry) => total + entry.size, 0);

    const entries = Array.from(this.cache.values());
    if (entries.length > 0) {
      const timestamps = entries.map(e => e.timestamp);
      this.stats.oldestEntry = Math.min(...timestamps);
      this.stats.newestEntry = Math.max(...timestamps);
    } else {
      this.stats.oldestEntry = 0;
      this.stats.newestEntry = 0;
    }
  }

  private isExpired(entry: CacheEntry<T>): boolean {
    return entry.ttl !== undefined && Date.now() > entry.ttl;
  }

  private calculateSize(value: T): number {
    try {
      // Rough estimation of size in bytes
      const serialized = JSON.stringify(value);
      return Buffer.byteLength(serialized, 'utf8');
    } catch {
      return 1024; // Default to 1KB if serialization fails
    }
  }

  private async ensureCapacity(newEntrySize: number): Promise<void> {
    const currentSize = this.stats.totalSize + newEntrySize;
    const currentEntries = this.stats.entryCount + 1;

    // Check size limit
    while (currentSize > this.options.maxSize || currentEntries > this.options.maxEntries) {
      if (this.cache.size === 0) break;

      const evictedKey = await this.selectEvictionCandidate();
      if (evictedKey) {
        this.cache.delete(evictedKey);
        this.recordEviction();
      } else {
        break;
      }
    }
  }

  private async selectEvictionCandidate(): Promise<string | null> {
    if (this.cache.size === 0) return null;

    switch (this.options.evictionPolicy) {
      case 'lru':
        return this.selectLRU();
      case 'lfu':
        return this.selectLFU();
      case 'fifo':
        return this.selectFIFO();
      case 'ttl':
        return this.selectByTTL();
      default:
        return this.selectLRU();
    }
  }

  private selectLRU(): string | null {
    let oldestKey: string | null = null;
    let oldestTime = Date.now();

    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccessed < oldestTime) {
        oldestTime = entry.lastAccessed;
        oldestKey = key;
      }
    }

    return oldestKey;
  }

  private selectLFU(): string | null {
    let leastUsedKey: string | null = null;
    let leastAccessCount = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.accessCount < leastAccessCount) {
        leastAccessCount = entry.accessCount;
        leastUsedKey = key;
      }
    }

    return leastUsedKey;
  }

  private selectFIFO(): string | null {
    let oldestKey: string | null = null;
    let oldestTimestamp = Date.now();

    for (const [key, entry] of this.cache.entries()) {
      if (entry.timestamp < oldestTimestamp) {
        oldestTimestamp = entry.timestamp;
        oldestKey = key;
      }
    }

    return oldestKey;
  }

  private selectByTTL(): string | null {
    let shortestTTLKey: string | null = null;
    let shortestTTL = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.ttl !== undefined) {
        const ttl = entry.ttl - Date.now();
        if (ttl < shortestTTL) {
          shortestTTL = ttl;
          shortestTTLKey = key;
        }
      }
    }

    return shortestTTLKey;
  }

  private startCleanupInterval(): void {
    this.cleanupInterval = setInterval(async () => {
      await this.cleanup();
    }, this.options.cleanupInterval);
  }

  // Persistency methods (simplified implementations)
  private async loadFromPersistency(): Promise<void> {
    // Placeholder for loading cache from persistent storage
  }

  private async persistEntry(entry: CacheEntry<T>): Promise<void> {
    // Placeholder for persisting individual cache entry
  }

  private async removePersistedEntry(key: string): Promise<void> {
    // Placeholder for removing persisted entry
  }

  private async clearPersistency(): Promise<void> {
    // Placeholder for clearing persistent cache
  }

  private async persistAll(): Promise<void> {
    // Placeholder for persisting all cache entries
  }
}

/**
 * Cache Manager - manages multiple cache instances
 */
export class CacheManager extends EventEmitter {
  private caches = new Map<string, AdvancedCache<any>>();
  private performanceMonitor: PerformanceMonitor;

  constructor(performanceMonitor: PerformanceMonitor) {
    super();
    this.performanceMonitor = performanceMonitor;
  }

  /**
   * Create or get cache instance
   */
  getCache<T>(name: string, options?: CacheOptions): AdvancedCache<T> {
    if (!this.caches.has(name)) {
      const cache = new AdvancedCache<T>(this.performanceMonitor, options);
      this.caches.set(name, cache);

      cache.on('cacheHit', (event) => this.emit('cacheHit', { cache: name, ...event }));
      cache.on('cacheMiss', (event) => this.emit('cacheMiss', { cache: name, ...event }));
      cache.on('cacheSet', (event) => this.emit('cacheSet', { cache: name, ...event }));
      cache.on('cacheDelete', (event) => this.emit('cacheDelete', { cache: name, ...event }));
      cache.on('cacheCleanup', (event) => this.emit('cacheCleanup', { cache: name, ...event }));
    }

    return this.caches.get(name) as AdvancedCache<T>;
  }

  /**
   * Get all cache statistics
   */
  getAllStats(): Map<string, CacheStats> {
    const stats = new Map<string, CacheStats>();

    for (const [name, cache] of this.caches) {
      stats.set(name, cache.getStats());
    }

    return stats;
  }

  /**
   * Cleanup all caches
   */
  async cleanupAll(): Promise<void> {
    for (const cache of this.caches.values()) {
      await cache.cleanup();
    }
  }

  /**
   * Clear all caches
   */
  async clearAll(): Promise<void> {
    for (const cache of this.caches.values()) {
      await cache.clear();
    }
  }

  /**
   * Dispose all caches
   */
  async dispose(): Promise<void> {
    for (const cache of this.caches.values()) {
      await cache.dispose();
    }
    this.caches.clear();
    this.removeAllListeners();
  }
}