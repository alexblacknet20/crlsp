/**
 * Async Processing System for Crystal Language Server
 * Provides intelligent asynchronous task processing and queue management
 */

import { EventEmitter } from 'events';
import { PerformanceMonitor } from './performance-monitor';
import { CacheManager } from './cache-system';

/**
 * Task priority
 */
export enum TaskPriority {
  LOW = 0,
  NORMAL = 1,
  HIGH = 2,
  CRITICAL = 3
}

/**
 * Task status
 */
export enum TaskStatus {
  QUEUED = 'queued',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

/**
 * Task type
 */
export enum TaskType {
  ANALYSIS = 'analysis',
  COMPLETION = 'completion',
  NAVIGATION = 'navigation',
  REFACTORING = 'refactoring',
  FORMATTING = 'formatting',
  DIAGNOSTICS = 'diagnostics',
  CACHE_UPDATE = 'cache_update',
  CLEANUP = 'cleanup'
}

/**
 * Async task definition
 */
export interface AsyncTask<T = any> {
  id: string;
  type: TaskType;
  priority: TaskPriority;
  data: any;
  execute: () => Promise<T>;
  timeout?: number;
  retries?: number;
  dependencies?: string[];
  metadata?: any;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
}

/**
 * Task result
 */
export interface TaskResult<T = any> {
  task: AsyncTask<T>;
  status: TaskStatus;
  result?: T;
  error?: Error;
  duration: number;
  retries: number;
}

/**
 * Processing queue statistics
 */
export interface QueueStats {
  totalTasks: number;
  queuedTasks: number;
  runningTasks: number;
  completedTasks: number;
  failedTasks: number;
  cancelledTasks: number;
  averageProcessingTime: number;
  queueDepth: number;
  throughputPerSecond: number;
  errorRate: number;
}

/**
 * Async processing configuration
 */
export interface AsyncProcessingConfig {
  maxConcurrentTasks?: number;
  maxQueueSize?: number;
  defaultTimeout?: number;
  maxRetries?: number;
  enablePriorityQueue?: boolean;
  enableTaskDeduplication?: boolean;
  enableResultCaching?: boolean;
  resultCacheTTL?: number;
  enableDeadlockDetection?: boolean;
  deadlockTimeout?: number;
  enableMetrics?: boolean;
  metricsInterval?: number;
}

/**
 * Default async processing configuration
 */
const DEFAULT_ASYNC_PROCESSING_CONFIG: Required<AsyncProcessingConfig> = {
  maxConcurrentTasks: 10,
  maxQueueSize: 1000,
  defaultTimeout: 30000, // 30 seconds
  maxRetries: 3,
  enablePriorityQueue: true,
  enableTaskDeduplication: true,
  enableResultCaching: true,
  resultCacheTTL: 5 * 60 * 1000, // 5 minutes
  enableDeadlockDetection: true,
  deadlockTimeout: 60000, // 1 minute
  enableMetrics: true,
  metricsInterval: 5000 // 5 seconds
};

/**
 * Crystal Async Processing System
 */
export class AsyncProcessingSystem extends EventEmitter {
  private config: Required<AsyncProcessingConfig>;
  private performanceMonitor: PerformanceMonitor;
  private cacheManager: CacheManager;
  private taskQueue: AsyncTask[] = [];
  private runningTasks = new Map<string, AsyncTask>();
  private completedTasks = new Map<string, TaskResult>();
  private taskResults = new Map<string, TaskResult>();
  private resultCache: any; // AdvancedCache<TaskResult>
  private workers: Promise<void>[] = [];
  private isProcessing = false;
  private metricsInterval: NodeJS.Timeout | null = null;
  private stats: QueueStats;
  private taskDependencyGraph = new Map<string, Set<string>>();

  constructor(
    performanceMonitor: PerformanceMonitor,
    cacheManager: CacheManager,
    config: AsyncProcessingConfig = {}
  ) {
    super();
    this.config = { ...DEFAULT_ASYNC_PROCESSING_CONFIG, ...config };
    this.performanceMonitor = performanceMonitor;
    this.cacheManager = cacheManager;

    this.initializeStats();
    this.initializeResultCache();
    this.startProcessing();
    this.startMetricsCollection();
  }

  /**
   * Submit a task for asynchronous processing
   */
  async submitTask<T>(task: Omit<AsyncTask<T>, 'id' | 'createdAt'>): Promise<string> {
    const fullTask: AsyncTask<T> = {
      ...task,
      id: this.generateTaskId(),
      createdAt: Date.now(),
      timeout: task.timeout || this.config.defaultTimeout,
      retries: task.retries || this.config.maxRetries
    };

    // Check for task deduplication
    if (this.config.enableTaskDeduplication) {
      const existingTask = this.findDuplicateTask(fullTask);
      if (existingTask) {
        this.emit('taskDeduplicated', { originalTask: existingTask, newTask: fullTask });
        return existingTask.id;
      }
    }

    // Check result cache
    if (this.config.enableResultCaching) {
      const cachedResult = await this.getCachedResult(fullTask);
      if (cachedResult) {
        this.taskResults.set(fullTask.id, cachedResult);
        this.emit('taskResultFromCache', { task: fullTask, result: cachedResult });
        return fullTask.id;
      }
    }

    // Check queue capacity
    if (this.taskQueue.length >= this.config.maxQueueSize) {
      throw new Error(`Task queue is full (${this.config.maxQueueSize} tasks)`);
    }

    // Add to queue
    this.addToQueue(fullTask);

    // Start processing if not already running
    this.ensureProcessing();

    this.emit('taskSubmitted', { task: fullTask });
    return fullTask.id;
  }

  /**
   * Submit a task and wait for its completion
   */
  async executeTask<T>(task: Omit<AsyncTask<T>, 'id' | 'createdAt'>): Promise<T> {
    const taskId = await this.submitTask(task);
    return await this.waitForTask<T>(taskId);
  }

  /**
   * Wait for a task to complete
   */
  async waitForTask<T>(taskId: string): Promise<T> {
    return new Promise((resolve, reject) => {
      const checkInterval = setInterval(() => {
        const result = this.taskResults.get(taskId);
        if (result) {
          clearInterval(checkInterval);

          if (result.status === TaskStatus.COMPLETED) {
            resolve(result.result as T);
          } else if (result.status === TaskStatus.FAILED) {
            reject(result.error);
          } else if (result.status === TaskStatus.CANCELLED) {
            reject(new Error('Task was cancelled'));
          }
        }
      }, 100);

      // Add timeout check
      const timeout = setTimeout(() => {
        clearInterval(checkInterval);
        reject(new Error(`Task ${taskId} timeout`));
      }, this.config.defaultTimeout * 2);
    });
  }

  /**
   * Cancel a task
   */
  async cancelTask(taskId: string): Promise<boolean> {
    // Remove from queue if queued
    const queueIndex = this.taskQueue.findIndex(t => t.id === taskId);
    if (queueIndex !== -1) {
      const task = this.taskQueue.splice(queueIndex, 1)[0];
      this.markTaskCancelled(task);
      return true;
    }

    // Cancel if running
    const runningTask = this.runningTasks.get(taskId);
    if (runningTask) {
      // Note: In a real implementation, you'd need to implement actual cancellation logic
      this.markTaskCancelled(runningTask);
      return true;
    }

    return false;
  }

  /**
   * Get task status
   */
  getTaskStatus(taskId: string): TaskStatus | null {
    const result = this.taskResults.get(taskId);
    if (result) {
      return result.status;
    }

    if (this.runningTasks.has(taskId)) {
      return TaskStatus.RUNNING;
    }

    if (this.taskQueue.some(t => t.id === taskId)) {
      return TaskStatus.QUEUED;
    }

    return null;
  }

  /**
   * Get task result
   */
  getTaskResult<T>(taskId: string): TaskResult<T> | null {
    return this.taskResults.get(taskId) as TaskResult<T> | null;
  }

  /**
   * Get processing statistics
   */
  getStats(): QueueStats {
    this.updateStats();
    return { ...this.stats };
  }

  /**
   * Get queue information
   */
  getQueueInfo(): {
    totalQueued: number;
    tasksByType: { [type in TaskType]?: number };
    tasksByPriority: { [priority in TaskPriority]?: number };
    oldestTask: number;
    newestTask: number;
  } {
    const tasksByType: { [type in TaskType]?: number } = {};
    const tasksByPriority: { [priority in TaskPriority]?: number } = {};
    let oldestTask = Date.now();
    let newestTask = 0;

    for (const task of this.taskQueue) {
      tasksByType[task.type] = (tasksByType[task.type] || 0) + 1;
      tasksByPriority[task.priority] = (tasksByPriority[task.priority] || 0) + 1;
      oldestTask = Math.min(oldestTask, task.createdAt);
      newestTask = Math.max(newestTask, task.createdAt);
    }

    return {
      totalQueued: this.taskQueue.length,
      tasksByType,
      tasksByPriority,
      oldestTask: this.taskQueue.length > 0 ? oldestTask : 0,
      newestTask
    };
  }

  /**
   * Clear the task queue
   */
  clearQueue(): number {
    const clearedCount = this.taskQueue.length;

    for (const task of this.taskQueue) {
      this.markTaskCancelled(task);
    }

    this.taskQueue = [];
    this.emit('queueCleared', { clearedCount });

    return clearedCount;
  }

  /**
   * Pause processing
   */
  pause(): void {
    this.isProcessing = false;
    this.emit('processingPaused');
  }

  /**
   * Resume processing
   */
  resume(): void {
    this.isProcessing = true;
    this.ensureProcessing();
    this.emit('processingResumed');
  }

  /**
   * Dispose async processing system
   */
  async dispose(): Promise<void> {
    this.isProcessing = false;

    if (this.metricsInterval) {
      clearInterval(this.metricsInterval);
      this.metricsInterval = null;
    }

    // Cancel all queued tasks
    this.clearQueue();

    // Wait for running tasks to complete (with timeout)
    const timeout = new Promise(resolve => setTimeout(resolve, 5000));
    const runningComplete = Promise.all(this.workers);

    await Promise.race([runningComplete, timeout]);

    this.resultCache.dispose();
    this.removeAllListeners();
  }

  /**
   * Private helper methods
   */

  private initializeStats(): void {
    this.stats = {
      totalTasks: 0,
      queuedTasks: 0,
      runningTasks: 0,
      completedTasks: 0,
      failedTasks: 0,
      cancelledTasks: 0,
      averageProcessingTime: 0,
      queueDepth: 0,
      throughputPerSecond: 0,
      errorRate: 0
    };
  }

  private initializeResultCache(): void {
    this.resultCache = this.cacheManager.getCache('task_results', {
      ttl: this.config.resultCacheTTL,
      maxEntries: 10000
    });
  }

  private startProcessing(): void {
    this.isProcessing = true;
    this.ensureProcessing();
  }

  private startMetricsCollection(): void {
    if (this.config.enableMetrics) {
      this.metricsInterval = setInterval(() => {
        this.updateStats();
        this.emit('metricsUpdated', this.stats);
      }, this.config.metricsInterval);
    }
  }

  private ensureProcessing(): void {
    if (!this.isProcessing) return;

    const availableWorkers = this.config.maxConcurrentTasks - this.runningTasks.size;
    const tasksToStart = Math.min(availableWorkers, this.taskQueue.length);

    for (let i = 0; i < tasksToStart; i++) {
      const task = this.getNextTask();
      if (task) {
        this.startTask(task);
      }
    }
  }

  private getNextTask(): AsyncTask | null {
    if (this.taskQueue.length === 0) return null;

    if (this.config.enablePriorityQueue) {
      // Sort by priority (highest first) and creation time (oldest first)
      this.taskQueue.sort((a, b) => {
        if (a.priority !== b.priority) {
          return b.priority - a.priority;
        }
        return a.createdAt - b.createdAt;
      });
    }

    // Find task with all dependencies satisfied
    for (let i = 0; i < this.taskQueue.length; i++) {
      const task = this.taskQueue[i];
      if (this.areDependenciesSatisfied(task)) {
        return this.taskQueue.splice(i, 1)[0];
      }
    }

    return null;
  }

  private areDependenciesSatisfied(task: AsyncTask): boolean {
    if (!task.dependencies || task.dependencies.length === 0) {
      return true;
    }

    for (const depId of task.dependencies) {
      const depResult = this.taskResults.get(depId);
      if (!depResult || depResult.status !== TaskStatus.COMPLETED) {
        return false;
      }
    }

    return true;
  }

  private async startTask(task: AsyncTask): Promise<void> {
    this.runningTasks.set(task.id, task);
    task.startedAt = Date.now();

    const worker = this.executeTask(task);
    this.workers.push(worker);

    // Remove worker when completed
    worker.finally(() => {
      this.workers = this.workers.filter(w => w !== worker);
      this.runningTasks.delete(task.id);
      this.ensureProcessing(); // Start next task if available
    });

    this.emit('taskStarted', { task });
  }

  private async executeTask(task: AsyncTask): Promise<void> {
    const startTime = Date.now();
    let retries = 0;
    let lastError: Error | null = null;

    this.performanceMonitor.startRequest(task.id, task.type);

    try {
      while (retries <= task.retries!) {
        try {
          // Execute with timeout
          const result = await Promise.race([
            task.execute(),
            this.createTaskTimeout(task)
          ]);

          const duration = Date.now() - startTime;

          // Cache result
          if (this.config.enableResultCaching) {
            await this.cacheTaskResult(task, result, duration);
          }

          // Mark as completed
          this.markTaskCompleted(task, result, duration, retries);
          this.performanceMonitor.endRequest(task.id, true);

          return;
        } catch (error) {
          lastError = error as Error;
          retries++;

          if (retries <= task.retries!) {
            this.emit('taskRetry', { task, error: lastError, retry: retries });
            await this.delay(1000 * retries); // Exponential backoff
          }
        }
      }

      // All retries failed
      const duration = Date.now() - startTime;
      this.markTaskFailed(task, lastError!, duration, retries);
      this.performanceMonitor.endRequest(task.id, false);

    } catch (error) {
      const duration = Date.now() - startTime;
      this.markTaskFailed(task, error as Error, duration, retries);
      this.performanceMonitor.endRequest(task.id, false);
    }
  }

  private createTaskTimeout(task: AsyncTask): Promise<never> {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Task ${task.id} timeout after ${task.timeout}ms`));
      }, task.timeout);
    });
  }

  private async findDuplicateTask(newTask: AsyncTask): AsyncTask | null {
    // Simple deduplication based on type and data hash
    for (const task of this.taskQueue) {
      if (task.type === newTask.type && this.areTasksEqual(task, newTask)) {
        return task;
      }
    }

    for (const task of this.runningTasks.values()) {
      if (task.type === newTask.type && this.areTasksEqual(task, newTask)) {
        return task;
      }
    }

    return null;
  }

  private areTasksEqual(task1: AsyncTask, task2: AsyncTask): boolean {
    // Simple equality check - in a real implementation, this would be more sophisticated
    return JSON.stringify(task1.data) === JSON.stringify(task2.data);
  }

  private async getCachedResult(task: AsyncTask): Promise<TaskResult | null> {
    const cacheKey = this.generateCacheKey(task);
    return await this.resultCache.get(cacheKey);
  }

  private async cacheTaskResult(task: AsyncTask, result: any, duration: number): Promise<void> {
    const taskResult: TaskResult = {
      task,
      status: TaskStatus.COMPLETED,
      result,
      duration,
      retries: 0
    };

    const cacheKey = this.generateCacheKey(task);
    await this.resultCache.set(cacheKey, taskResult);
  }

  private generateCacheKey(task: AsyncTask): string {
    const dataHash = this.hashData(task.data);
    return `${task.type}:${dataHash}`;
  }

  private hashData(data: any): string {
    // Simple hash function - in a real implementation, use a proper hash
    return btoa(JSON.stringify(data)).slice(0, 16);
  }

  private addToQueue(task: AsyncTask): void {
    this.taskQueue.push(task);
    this.updateTaskDependencies(task);
  }

  private updateTaskDependencies(task: AsyncTask): void {
    if (task.dependencies) {
      for (const depId of task.dependencies) {
        if (!this.taskDependencyGraph.has(depId)) {
          this.taskDependencyGraph.set(depId, new Set());
        }
        this.taskDependencyGraph.get(depId)!.add(task.id);
      }
    }
  }

  private markTaskCompleted(task: AsyncTask, result: any, duration: number, retries: number): void {
    const taskResult: TaskResult = {
      task,
      status: TaskStatus.COMPLETED,
      result,
      duration,
      retries
    };

    this.taskResults.set(task.id, taskResult);
    this.completedTasks.set(task.id, taskResult);
    task.completedAt = Date.now();

    this.emit('taskCompleted', { task, result, duration });
  }

  private markTaskFailed(task: AsyncTask, error: Error, duration: number, retries: number): void {
    const taskResult: TaskResult = {
      task,
      status: TaskStatus.FAILED,
      error,
      duration,
      retries
    };

    this.taskResults.set(task.id, taskResult);
    task.completedAt = Date.now();

    this.emit('taskFailed', { task, error, duration, retries });
  }

  private markTaskCancelled(task: AsyncTask): void {
    const taskResult: TaskResult = {
      task,
      status: TaskStatus.CANCELLED,
      duration: 0,
      retries: 0
    };

    this.taskResults.set(task.id, taskResult);
    task.completedAt = Date.now();

    this.emit('taskCancelled', { task });
  }

  private updateStats(): void {
    this.stats.totalTasks = this.taskResults.size;
    this.stats.queuedTasks = this.taskQueue.length;
    this.stats.runningTasks = this.runningTasks.size;

    let completedCount = 0;
    let failedCount = 0;
    let cancelledCount = 0;
    let totalDuration = 0;

    for (const result of this.taskResults.values()) {
      switch (result.status) {
        case TaskStatus.COMPLETED:
          completedCount++;
          totalDuration += result.duration;
          break;
        case TaskStatus.FAILED:
          failedCount++;
          break;
        case TaskStatus.CANCELLED:
          cancelledCount++;
          break;
      }
    }

    this.stats.completedTasks = completedCount;
    this.stats.failedTasks = failedCount;
    this.stats.cancelledTasks = cancelledCount;
    this.stats.averageProcessingTime = completedCount > 0 ? totalDuration / completedCount : 0;
    this.stats.queueDepth = this.taskQueue.length;
    this.stats.errorRate = this.stats.totalTasks > 0 ? failedCount / this.stats.totalTasks : 0;

    // Calculate throughput (tasks per second over the last minute)
    const oneMinuteAgo = Date.now() - 60000;
    const recentTasks = Array.from(this.taskResults.values())
      .filter(r => r.task.completedAt && r.task.completedAt > oneMinuteAgo);
    this.stats.throughputPerSecond = recentTasks.length / 60;
  }

  private generateTaskId(): string {
    return `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}