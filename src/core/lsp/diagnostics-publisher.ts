/**
 * Debounced Diagnostic Publisher for Crystal Language Server
 * Manages debounced publishing of diagnostics to prevent overwhelming the client
 */

import {
  PublishDiagnosticsParams,
  Diagnostic as LSPDiagnostic
} from '../../types/lsp';
import {
  Diagnostic,
  CrystalDocument,
  AnalysisStatus
} from '../../types/crystal';
import { Connection } from 'vscode-languageserver';
import { LSPDiagnosticHandler } from './diagnostics';

export interface DebounceOptions {
  delay?: number;
  maxDelay?: number;
  immediate?: boolean;
  leading?: boolean;
  trailing?: boolean;
}

export interface DiagnosticBatch {
  uri: string;
  diagnostics: Diagnostic[];
  timestamp: number;
  version?: number;
  priority: 'high' | 'normal' | 'low';
  source: string;
}

export interface PublishQueue {
  high: DiagnosticBatch[];
  normal: DiagnosticBatch[];
  low: DiagnosticBatch[];
}

export interface PublisherStats {
  totalPublished: number;
  totalBatches: number;
  averagePublishTime: number;
  droppedBatches: number;
  activeTimers: number;
  queueSizes: {
    high: number;
    normal: number;
    low: number;
  };
}

export class DebouncedDiagnosticPublisher {
  private connection: Connection;
  private diagnosticHandler: LSPDiagnosticHandler;
  private options: Required<DebounceOptions>;
  private publishTimers = new Map<string, NodeJS.Timeout>();
  private pendingBatches = new Map<string, DiagnosticBatch>();
  private publishQueue: PublishQueue = { high: [], normal: [], low: [] };
  private isProcessingQueue = false;

  // Statistics
  private stats = {
    totalPublished: 0,
    totalBatches: 0,
    totalTime: 0,
    droppedBatches: 0
  };

  constructor(
    connection: Connection,
    diagnosticHandler: LSPDiagnosticHandler,
    options: DebounceOptions = {}
  ) {
    this.connection = connection;
    this.diagnosticHandler = diagnosticHandler;
    this.options = {
      delay: options.delay || 300,
      maxDelay: options.maxDelay || 2000,
      immediate: options.immediate || false,
      leading: options.leading || false,
      trailing: options.trailing !== false
    };
  }

  /**
   * Publish diagnostics with debouncing
   */
  publishDiagnostics(
    uri: string,
    diagnostics: Diagnostic[],
    version?: number,
    priority: DiagnosticBatch['priority'] = 'normal',
    source: string = 'Crystal Language Server'
  ): void {
    // Cancel existing timer for this URI
    this.cancelTimer(uri);

    // Create new batch
    const batch: DiagnosticBatch = {
      uri,
      diagnostics,
      timestamp: Date.now(),
      version,
      priority,
      source
    };

    // Store the batch
    this.pendingBatches.set(uri, batch);

    // Handle immediate publishing
    if (this.options.immediate && priority === 'high') {
      this.publishBatch(batch);
      return;
    }

    // Leading edge publishing
    if (this.options.leading) {
      this.publishBatch(batch);
    }

    // Schedule debounced publishing
    this.schedulePublish(uri, batch);
  }

  /**
   * Publish diagnostics immediately without debouncing
   */
  publishImmediately(
    uri: string,
    diagnostics: Diagnostic[],
    version?: number,
    source: string = 'Crystal Language Server'
  ): void {
    this.cancelTimer(uri);

    const batch: DiagnosticBatch = {
      uri,
      diagnostics,
      timestamp: Date.now(),
      version,
      priority: 'high',
      source
    };

    this.publishBatch(batch);
  }

  /**
   * Force publish all pending diagnostics
   */
  flushAll(): void {
    // Cancel all timers
    for (const uri of this.publishTimers.keys()) {
      this.cancelTimer(uri);
    }

    // Publish all pending batches
    for (const batch of this.pendingBatches.values()) {
      this.publishBatch(batch);
    }

    // Process queue
    this.processQueue();
  }

  /**
   * Clear diagnostics for a URI
   */
  clearDiagnostics(uri: string): void {
    this.cancelTimer(uri);
    this.pendingBatches.delete(uri);

    // Publish empty diagnostics immediately
    this.diagnosticHandler.clearDiagnostics(uri);
  }

  /**
   * Check if diagnostics are pending for a URI
   */
  hasPendingDiagnostics(uri: string): boolean {
    return this.pendingBatches.has(uri) || this.publishTimers.has(uri);
  }

  /**
   * Get pending diagnostics for a URI
   */
  getPendingDiagnostics(uri: string): DiagnosticBatch | undefined {
    return this.pendingBatches.get(uri);
  }

  /**
   * Get all pending URIs
   */
  getPendingURIs(): string[] {
    return Array.from(this.pendingBatches.keys());
  }

  /**
   * Get publisher statistics
   */
  getStats(): PublisherStats {
    return {
      totalPublished: this.stats.totalPublished,
      totalBatches: this.stats.totalBatches,
      averagePublishTime: this.stats.totalBatches > 0 ? this.stats.totalTime / this.stats.totalBatches : 0,
      droppedBatches: this.stats.droppedBatches,
      activeTimers: this.publishTimers.size,
      queueSizes: {
        high: this.publishQueue.high.length,
        normal: this.publishQueue.normal.length,
        low: this.publishQueue.low.length
      }
    };
  }

  /**
   * Update debounce options
   */
  updateOptions(options: Partial<DebounceOptions>): void {
    this.options = { ...this.options, ...options };
  }

  /**
   * Destroy the publisher and clean up resources
   */
  destroy(): void {
    // Cancel all timers
    for (const timer of this.publishTimers.values()) {
      clearTimeout(timer);
    }
    this.publishTimers.clear();

    // Clear all pending data
    this.pendingBatches.clear();
    this.publishQueue.high = [];
    this.publishQueue.normal = [];
    this.publishQueue.low = [];
  }

  /**
   * Private methods
   */

  private schedulePublish(uri: string, batch: DiagnosticBatch): void {
    if (!this.options.trailing) {
      return;
    }

    const delay = Math.min(
      this.options.delay,
      this.options.maxDelay
    );

    const timer = setTimeout(() => {
      this.publishBatch(batch);
      this.publishTimers.delete(uri);
    }, delay);

    this.publishTimers.set(uri, timer);
  }

  private cancelTimer(uri: string): void {
    const timer = this.publishTimers.get(uri);
    if (timer) {
      clearTimeout(timer);
      this.publishTimers.delete(uri);
    }
  }

  private publishBatch(batch: DiagnosticBatch): void {
    const startTime = Date.now();

    try {
      // Convert diagnostics to LSP format
      const lspDiagnostics = this.diagnosticHandler.convertToLSPDiagnostics(
        batch.diagnostics,
        undefined // document not needed for conversion
      );

      // Create publish parameters
      const params: PublishDiagnosticsParams = {
        uri: batch.uri,
        diagnostics: lspDiagnostics,
        version: batch.version
      };

      // Send to client
      this.connection.sendNotification('textDocument/publishDiagnostics', params);

      // Update statistics
      const publishTime = Date.now() - startTime;
      this.stats.totalPublished++;
      this.stats.totalBatches++;
      this.stats.totalTime += publishTime;

      // Remove from pending
      this.pendingBatches.delete(batch.uri);

      console.log(
        `[DiagnosticPublisher] Published ${lspDiagnostics.length} diagnostics for ${batch.uri} ` +
        `(priority: ${batch.priority}, time: ${publishTime}ms)`
      );

    } catch (error) {
      console.error(`[DiagnosticPublisher] Error publishing diagnostics for ${batch.uri}:`, error);
      this.stats.droppedBatches++;
    }
  }

  private processQueue(): void {
    if (this.isProcessingQueue) {
      return;
    }

    this.isProcessingQueue = true;

    // Process high priority first
    const batches: DiagnosticBatch[] = [
      ...this.publishQueue.high,
      ...this.publishQueue.normal,
      ...this.publishQueue.low
    ];

    // Clear queue
    this.publishQueue.high = [];
    this.publishQueue.normal = [];
    this.publishQueue.low = [];

    // Publish batches with small delays to prevent overwhelming the client
    batches.forEach((batch, index) => {
      setTimeout(() => {
        this.publishBatch(batch);
      }, index * 50); // 50ms delay between batches
    });

    // Mark processing as complete after all batches are scheduled
    setTimeout(() => {
      this.isProcessingQueue = false;
    }, batches.length * 50);
  }

  private addToQueue(batch: DiagnosticBatch): void {
    this.publishQueue[batch.priority].push(batch);

    // Limit queue size to prevent memory issues
    const maxQueueSize = 100;
    if (this.publishQueue.low.length > maxQueueSize) {
      const dropped = this.publishQueue.low.splice(0, this.publishQueue.low.length - maxQueueSize);
      this.stats.droppedBatches += dropped.length;
    }
  }
}

/**
 * Diagnostic batcher for combining diagnostics from multiple sources
 */
export class DiagnosticBatcher {
  private batches = new Map<string, Map<string, DiagnosticBatch>>();

  /**
   * Add diagnostics to a batch
   */
  addDiagnostics(
    uri: string,
    source: string,
    diagnostics: Diagnostic[],
    version?: number
  ): void {
    if (!this.batches.has(uri)) {
      this.batches.set(uri, new Map());
    }

    const sourceBatches = this.batches.get(uri)!;
    const existingBatch = sourceBatches.get(source);

    if (existingBatch) {
      // Merge with existing batch
      existingBatch.diagnostics.push(...diagnostics);
      existingBatch.timestamp = Date.now();
      if (version !== undefined) {
        existingBatch.version = version;
      }
    } else {
      // Create new batch
      const batch: DiagnosticBatch = {
        uri,
        diagnostics: [...diagnostics],
        timestamp: Date.now(),
        version,
        priority: 'normal',
        source
      };

      sourceBatches.set(source, batch);
    }
  }

  /**
   * Get all diagnostics for a URI
   */
  getBatches(uri: string): DiagnosticBatch[] {
    const sourceBatches = this.batches.get(uri);
    return sourceBatches ? Array.from(sourceBatches.values()) : [];
  }

  /**
   * Get all diagnostics for a URI from all sources
   */
  getAllDiagnostics(uri: string): Diagnostic[] {
    const batches = this.getBatches(uri);
    return batches.flatMap(batch => batch.diagnostics);
  }

  /**
   * Clear all batches for a URI
   */
  clearBatches(uri: string): void {
    this.batches.delete(uri);
  }

  /**
   * Clear batches for a specific source
   */
  clearSourceBatches(uri: string, source: string): void {
    const sourceBatches = this.batches.get(uri);
    if (sourceBatches) {
      sourceBatches.delete(source);
      if (sourceBatches.size === 0) {
        this.batches.delete(uri);
      }
    }
  }

  /**
   * Clear all batches
   */
  clearAll(): void {
    this.batches.clear();
  }

  /**
   * Get statistics
   */
  getStats(): {
    totalURIs: number;
    totalBatches: number;
    totalDiagnostics: number;
    sourcesByURI: Record<string, string[]>;
  } {
    const sourcesByURI: Record<string, string[]> = {};
    let totalDiagnostics = 0;
    let totalBatches = 0;

    for (const [uri, sourceBatches] of this.batches) {
      const sources = Array.from(sourceBatches.keys());
      sourcesByURI[uri] = sources;

      for (const batch of sourceBatches.values()) {
        totalBatches++;
        totalDiagnostics += batch.diagnostics.length;
      }
    }

    return {
      totalURIs: this.batches.size,
      totalBatches,
      totalDiagnostics,
      sourcesByURI
    };
  }
}

/**
 * Diagnostic coordinator that combines batching and debouncing
 */
export class DiagnosticCoordinator {
  private publisher: DebouncedDiagnosticPublisher;
  private batcher: DiagnosticBatcher;

  constructor(connection: Connection, diagnosticHandler: LSPDiagnosticHandler, options?: DebounceOptions) {
    this.publisher = new DebouncedDiagnosticPublisher(connection, diagnosticHandler, options);
    this.batcher = new DiagnosticBatcher();
  }

  /**
   * Add diagnostics from a source
   */
  addDiagnostics(
    uri: string,
    source: string,
    diagnostics: Diagnostic[],
    version?: number,
    priority?: DiagnosticBatch['priority']
  ): void {
    // Add to batcher
    this.batcher.addDiagnostics(uri, source, diagnostics, version);

    // Get combined diagnostics and publish
    const allDiagnostics = this.batcher.getAllDiagnostics(uri);
    this.publisher.publishDiagnostics(uri, allDiagnostics, version, priority, source);
  }

  /**
   * Clear diagnostics for a URI
   */
  clearDiagnostics(uri: string): void {
    this.batcher.clearBatches(uri);
    this.publisher.clearDiagnostics(uri);
  }

  /**
   * Clear diagnostics for a specific source
   */
  clearSourceDiagnostics(uri: string, source: string): void {
    this.batcher.clearSourceBatches(uri, source);

    // Re-publish remaining diagnostics
    const remainingDiagnostics = this.batcher.getAllDiagnostics(uri);
    this.publisher.publishDiagnostics(uri, remainingDiagnostics);
  }

  /**
   * Force publish all pending diagnostics
   */
  flush(): void {
    this.publisher.flushAll();
  }

  /**
   * Get combined statistics
   */
  getStats(): {
    publisher: PublisherStats;
    batcher: ReturnType<DiagnosticBatcher['getStats']>;
  } {
    return {
      publisher: this.publisher.getStats(),
      batcher: this.batcher.getStats()
    };
  }

  /**
   * Update options
   */
  updateOptions(options: Partial<DebounceOptions>): void {
    this.publisher.updateOptions(options);
  }

  /**
   * Destroy coordinator
   */
  destroy(): void {
    this.publisher.destroy();
    this.batcher.clearAll();
  }
}