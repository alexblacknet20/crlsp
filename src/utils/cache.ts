/**
 * Content-Based Cache System for Crystal Language Server
 * Provides efficient caching with content-based invalidation
 */

import { CrystalDocument, CrystalAST, CrystalType, CrystalSymbol, Range } from '../types/crystal';

export interface CacheEntry<T = any> {
  key: string;
  value: T;
  contentHash: string;
  timestamp: number;
  accessCount: number;
  lastAccessed: number;
  ttl?: number;
  size: number;
}

export interface CacheOptions {
  maxSize?: number;
  maxEntries?: number;
  defaultTTL?: number;
  enableMetrics?: boolean;
  cleanupInterval?: number;
}

export interface CacheMetrics {
  hits: number;
  misses: number;
  evictions: number;
  totalSize: number;
  entryCount: number;
  hitRate: number;
  averageAccessCount: number;
}

export interface CacheStats {
  entries: number;
  totalSize: number;
  hitRate: number;
  memoryUsage: number;
  oldestEntry: number;
  newestEntry: number;
}

export class ContentBasedCache<T = any> {
  private cache = new Map<string, CacheEntry<T>>();
  private metrics: CacheMetrics = {
    hits: 0,
    misses: 0,
    evictions: 0,
    totalSize: 0,
    entryCount: 0,
    hitRate: 0,
    averageAccessCount: 0
  };
  private options: Required<CacheOptions>;
  private cleanupTimer?: NodeJS.Timeout;

  constructor(options: CacheOptions = {}) {
    this.options = {
      maxSize: options.maxSize || 50 * 1024 * 1024, // 50MB
      maxEntries: options.maxEntries || 10000,
      defaultTTL: options.defaultTTL || 30 * 60 * 1000, // 30 minutes
      enableMetrics: options.enableMetrics || true,
      cleanupInterval: options.cleanupInterval || 5 * 60 * 1000 // 5 minutes
    };

    if (this.options.cleanupInterval > 0) {
      this.startCleanupTimer();
    }
  }

  /**
   * Get value from cache by key and content hash
   */
  get(key: string, contentHash: string): T | undefined {
    const entry = this.cache.get(key);

    if (!entry) {
      this.updateMetrics('miss');
      return undefined;
    }

    // Check content hash match
    if (entry.contentHash !== contentHash) {
      this.cache.delete(key);
      this.updateMetrics('miss');
      return undefined;
    }

    // Check TTL expiration
    if (this.isExpired(entry)) {
      this.cache.delete(key);
      this.updateMetrics('miss');
      return undefined;
    }

    // Update access statistics
    entry.accessCount++;
    entry.lastAccessed = Date.now();
    this.updateMetrics('hit');

    return entry.value;
  }

  /**
   * Set value in cache with content hash
   */
  set(key: string, value: T, contentHash: string, ttl?: number): void {
    const size = this.calculateSize(value);
    const timestamp = Date.now();

    // Check if we need to make space
    if (this.shouldEvict(size)) {
      this.evictEntries(size);
    }

    const entry: CacheEntry<T> = {
      key,
      value,
      contentHash,
      timestamp,
      accessCount: 1,
      lastAccessed: timestamp,
      ttl: ttl || this.options.defaultTTL,
      size
    };

    this.cache.set(key, entry);
    this.updateTotalSize();
  }

  /**
   * Check if key exists and matches content hash
   */
  has(key: string, contentHash: string): boolean {
    const entry = this.cache.get(key);
    return entry !== undefined &&
           entry.contentHash === contentHash &&
           !this.isExpired(entry);
  }

  /**
   * Delete entry by key
   */
  delete(key: string): boolean {
    const deleted = this.cache.delete(key);
    if (deleted) {
      this.updateTotalSize();
    }
    return deleted;
  }

  /**
   * Clear all cache entries
   */
  clear(): void {
    this.cache.clear();
    this.resetMetrics();
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const entries = Array.from(this.cache.values());
    const now = Date.now();

    if (entries.length === 0) {
      return {
        entries: 0,
        totalSize: 0,
        hitRate: 0,
        memoryUsage: 0,
        oldestEntry: 0,
        newestEntry: 0
      };
    }

    const totalSize = entries.reduce((sum, entry) => sum + entry.size, 0);
    const timestamps = entries.map(e => e.timestamp);
    const oldestEntry = Math.min(...timestamps);
    const newestEntry = Math.max(...timestamps);

    return {
      entries: entries.length,
      totalSize,
      hitRate: this.calculateHitRate(),
      memoryUsage: totalSize,
      oldestEntry,
      newestEntry
    };
  }

  /**
   * Get detailed metrics
   */
  getMetrics(): CacheMetrics {
    return { ...this.metrics };
  }

  /**
   * Reset metrics
   */
  resetMetrics(): void {
    this.metrics = {
      hits: 0,
      misses: 0,
      evictions: 0,
      totalSize: this.calculateTotalSize(),
      entryCount: this.cache.size,
      hitRate: 0,
      averageAccessCount: 0
    };
  }

  /**
   * Clean up expired entries
   */
  cleanup(): number {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, entry] of this.cache) {
      if (this.isExpired(entry)) {
        this.cache.delete(key);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      this.updateTotalSize();
    }

    return cleaned;
  }

  /**
   * Get entries that haven't been accessed recently
   */
  getStaleEntries(maxAge: number = 10 * 60 * 1000): Array<{ key: string; lastAccessed: number; size: number }> {
    const now = Date.now();
    const stale: Array<{ key: string; lastAccessed: number; size: number }> = [];

    for (const [key, entry] of this.cache) {
      if (now - entry.lastAccessed > maxAge) {
        stale.push({
          key,
          lastAccessed: entry.lastAccessed,
          size: entry.size
        });
      }
    }

    return stale.sort((a, b) => a.lastAccessed - b.lastAccessed);
  }

  /**
   * Destroy cache and cleanup resources
   */
  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
    this.clear();
  }

  /**
   * Private helper methods
   */

  private isExpired(entry: CacheEntry<T>): boolean {
    if (!entry.ttl) return false;
    return Date.now() - entry.timestamp > entry.ttl;
  }

  private shouldEvict(newEntrySize: number): boolean {
    const currentSize = this.calculateTotalSize();
    return currentSize + newEntrySize > this.options.maxSize ||
           this.cache.size >= this.options.maxEntries;
  }

  private evictEntries(requiredSpace: number): void {
    const entries = Array.from(this.cache.entries())
      .sort(([, a], [, b]) => {
        // Sort by LRU with consideration for access frequency
        const aScore = a.lastAccessed * Math.log(a.accessCount);
        const bScore = b.lastAccessed * Math.log(b.accessCount);
        return aScore - bScore;
      });

    let freedSpace = 0;
    const entriesToRemove = Math.ceil(this.options.maxEntries * 0.2); // Remove 20% at most

    for (let i = 0; i < Math.min(entries.length, entriesToRemove) && freedSpace < requiredSpace; i++) {
      const [key, entry] = entries[i];
      this.cache.delete(key);
      freedSpace += entry.size;
      this.metrics.evictions++;
    }

    this.updateTotalSize();
  }

  private calculateSize(value: T): number {
    if (value === null || value === undefined) {
      return 0;
    }

    if (typeof value === 'string') {
      return value.length * 2; // Approximate size in bytes
    }

    if (typeof value === 'number') {
      return 8;
    }

    if (typeof value === 'boolean') {
      return 4;
    }

    if (value instanceof Array) {
      return value.reduce((sum, item) => sum + this.calculateSize(item), 0) + 24; // Array overhead
    }

    if (typeof value === 'object') {
      // For complex objects, use a heuristic based on JSON serialization
      try {
        return JSON.stringify(value).length * 2;
      } catch {
        return 1024; // Fallback size estimate
      }
    }

    return 64; // Default size estimate
  }

  private calculateTotalSize(): number {
    let total = 0;
    for (const entry of this.cache.values()) {
      total += entry.size;
    }
    return total;
  }

  private updateTotalSize(): void {
    this.metrics.totalSize = this.calculateTotalSize();
    this.metrics.entryCount = this.cache.size;
  }

  private updateMetrics(type: 'hit' | 'miss'): void {
    if (!this.options.enableMetrics) return;

    if (type === 'hit') {
      this.metrics.hits++;
    } else {
      this.metrics.misses++;
    }

    this.metrics.hitRate = this.calculateHitRate();
    this.updateAverageAccessCount();
  }

  private calculateHitRate(): number {
    const total = this.metrics.hits + this.metrics.misses;
    return total > 0 ? this.metrics.hits / total : 0;
  }

  private updateAverageAccessCount(): void {
    if (this.cache.size === 0) {
      this.metrics.averageAccessCount = 0;
      return;
    }

    const totalAccess = Array.from(this.cache.values())
      .reduce((sum, entry) => sum + entry.accessCount, 0);

    this.metrics.averageAccessCount = totalAccess / this.cache.size;
  }

  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      const cleaned = this.cleanup();
      if (cleaned > 0) {
        console.log(`[Cache] Cleaned up ${cleaned} expired entries`);
      }
    }, this.options.cleanupInterval);
  }
}

/**
 * Specialized cache for AST results
 */
export class ASTCache extends ContentBasedCache<CrystalAST> {
  constructor(options?: CacheOptions) {
    super({
      maxSize: 10 * 1024 * 1024, // 10MB for ASTs
      maxEntries: 1000,
      defaultTTL: 60 * 60 * 1000, // 1 hour
      ...options
    });
  }
}

/**
 * Specialized cache for type inference results
 */
export class TypeCache extends ContentBasedCache<CrystalType> {
  constructor(options?: CacheOptions) {
    super({
      maxSize: 5 * 1024 * 1024, // 5MB for types
      maxEntries: 5000,
      defaultTTL: 30 * 60 * 1000, // 30 minutes
      ...options
    });
  }
}

/**
 * Specialized cache for symbol resolution
 */
export class SymbolCache extends ContentBasedCache<CrystalSymbol> {
  constructor(options?: CacheOptions) {
    super({
      maxSize: 2 * 1024 * 1024, // 2MB for symbols
      maxEntries: 10000,
      defaultTTL: 15 * 60 * 1000, // 15 minutes
      ...options
    });
  }
}

/**
 * Cache manager for coordinating different cache types
 */
export class CacheManager {
  private astCache: ASTCache;
  private typeCache: TypeCache;
  private symbolCache: SymbolCache;
  private documentCache: ContentBasedCache<CrystalDocument>;

  constructor(options?: { ast?: CacheOptions; type?: CacheOptions; symbol?: CacheOptions; document?: CacheOptions }) {
    this.astCache = new ASTCache(options?.ast);
    this.typeCache = new TypeCache(options?.type);
    this.symbolCache = new SymbolCache(options?.symbol);
    this.documentCache = new ContentBasedCache<CrystalDocument>(options?.document);
  }

  getAST(key: string, contentHash: string): CrystalAST | undefined {
    return this.astCache.get(key, contentHash);
  }

  setAST(key: string, ast: CrystalAST, contentHash: string): void {
    this.astCache.set(key, ast, contentHash);
  }

  getType(key: string, contentHash: string): CrystalType | undefined {
    return this.typeCache.get(key, contentHash);
  }

  setType(key: string, type: CrystalType, contentHash: string): void {
    this.typeCache.set(key, type, contentHash);
  }

  getSymbol(key: string, contentHash: string): CrystalSymbol | undefined {
    return this.symbolCache.get(key, contentHash);
  }

  setSymbol(key: string, symbol: CrystalSymbol, contentHash: string): void {
    this.symbolCache.set(key, symbol, contentHash);
  }

  getDocument(key: string, contentHash: string): CrystalDocument | undefined {
    return this.documentCache.get(key, contentHash);
  }

  setDocument(key: string, document: CrystalDocument, contentHash: string): void {
    this.documentCache.set(key, document, contentHash);
  }

  clearAll(): void {
    this.astCache.clear();
    this.typeCache.clear();
    this.symbolCache.clear();
    this.documentCache.clear();
  }

  getAllStats(): {
    ast: CacheStats;
    type: CacheStats;
    symbol: CacheStats;
    document: CacheStats;
  } {
    return {
      ast: this.astCache.getStats(),
      type: this.typeCache.getStats(),
      symbol: this.symbolCache.getStats(),
      document: this.documentCache.getStats()
    };
  }

  destroy(): void {
    this.astCache.destroy();
    this.typeCache.destroy();
    this.symbolCache.destroy();
    this.documentCache.destroy();
  }
}

/**
 * Global cache manager instance
 */
export const globalCache = new CacheManager();