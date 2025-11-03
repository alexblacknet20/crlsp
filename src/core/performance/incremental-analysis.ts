/**
 * Incremental Analysis System for Crystal Language Server
 * Provides intelligent incremental parsing and analysis
 */

import { EventEmitter } from 'events';
import { CrystalDocument } from '../crystal/crystal-document';
import { ASTNode, ASTVisitor } from '../crystal/ast';
import { SymbolTable, Symbol } from '../analysis/symbol-table';
import { TypeInferenceEngine } from '../analysis/type-inference';
import { PerformanceMonitor } from './performance-monitor';
import { CacheManager } from './cache-system';
import { TextDocumentContentChangeEvent, Range, Position } from 'vscode-languageserver-protocol';

/**
 * Analysis change type
 */
export enum ChangeType {
  INSERT = 'insert',
  DELETE = 'delete',
  REPLACE = 'replace'
}

/**
 * Document change
 */
export interface DocumentChange {
  type: ChangeType;
  range: Range;
  text: string;
  offset: number;
  length: number;
  linesAdded: number;
  linesRemoved: number;
}

/**
 * Analysis scope
 */
export interface AnalysisScope {
  type: 'full' | 'incremental' | 'local';
  affectedRanges: Range[];
  affectedSymbols: string[];
  dependencies: string[];
  rebuildReason: string;
}

/**
 * Incremental analysis result
 */
export interface IncrementalAnalysisResult {
  success: boolean;
  scope: AnalysisScope;
  processingTime: number;
  symbolsUpdated: number;
  symbolsRemoved: number;
  symbolsAdded: number;
  diagnosticsGenerated: number;
  cacheHitRate: number;
  message?: string;
}

/**
 * Incremental analysis options
 */
export interface IncrementalAnalysisOptions {
  enableIncrementalParsing?: boolean;
  enableSmartInvalidation?: boolean;
  maxIncrementalChanges?: number;
  incrementalTimeout?: number;
  enableDependencyTracking?: boolean;
  enableSymbolCaching?: boolean;
  maxAnalysisDepth?: number;
}

/**
 * Default incremental analysis options
 */
const DEFAULT_INCREMENTAL_OPTIONS: Required<IncrementalAnalysisOptions> = {
  enableIncrementalParsing: true,
  enableSmartInvalidation: true,
  maxIncrementalChanges: 100,
  incrementalTimeout: 5000, // 5 seconds
  enableDependencyTracking: true,
  enableSymbolCaching: true,
  maxAnalysisDepth: 10
};

/**
 * Crystal Incremental Analysis System
 */
export class IncrementalAnalysisSystem extends EventEmitter {
  private options: Required<IncrementalAnalysisOptions>;
  private performanceMonitor: PerformanceMonitor;
  private cacheManager: CacheManager;
  private symbolCache: any; // AdvancedCache<Symbol>
  private astCache: any; // AdvancedCache<ASTNode>
  private analysisCache: any; // AdvancedCache<any>

  constructor(
    performanceMonitor: PerformanceMonitor,
    cacheManager: CacheManager,
    options: IncrementalAnalysisOptions = {}
  ) {
    super();
    this.options = { ...DEFAULT_INCREMENTAL_OPTIONS, ...options };
    this.performanceMonitor = performanceMonitor;
    this.cacheManager = cacheManager;

    // Initialize caches
    this.symbolCache = this.cacheManager.getCache('symbols', {
      ttl: 30 * 60 * 1000, // 30 minutes
      maxEntries: 100000
    });
    this.astCache = this.cacheManager.getCache('ast', {
      ttl: 60 * 60 * 1000, // 1 hour
      maxEntries: 10000
    });
    this.analysisCache = this.cacheManager.getCache('analysis', {
      ttl: 15 * 60 * 1000, // 15 minutes
      maxEntries: 50000
    });
  }

  /**
   * Analyze document changes incrementally
   */
  async analyzeChanges(
    document: CrystalDocument,
    changes: TextDocumentContentChangeEvent[]
  ): Promise<IncrementalAnalysisResult> {
    const startTime = Date.now();
    const requestId = `incremental_analysis_${Date.now()}`;

    this.performanceMonitor.startRequest(requestId, 'incremental_analysis');

    try {
      // Determine if incremental analysis is possible
      const scope = await this.determineAnalysisScope(document, changes);

      if (scope.type === 'full' || !this.options.enableIncrementalParsing) {
        return await this.performFullAnalysis(document, scope, startTime);
      }

      return await this.performIncrementalAnalysis(document, changes, scope, startTime);
    } catch (error) {
      this.performanceMonitor.recordError(error as Error, 'incremental_analysis');

      // Fallback to full analysis
      return this.createErrorResult(error as Error, startTime);
    } finally {
      this.performanceMonitor.endRequest(requestId, true);
    }
  }

  /**
   * Invalidate affected symbols and caches
   */
  async invalidateAffectedSymbols(
    document: CrystalDocument,
    changes: DocumentChange[]
  ): Promise<string[]> {
    const invalidatedSymbols: string[] = [];

    try {
      for (const change of changes) {
        // Find symbols in affected range
        const affectedSymbols = await this.findSymbolsInRange(document, change.range);

        for (const symbol of affectedSymbols) {
          // Invalidate symbol from cache
          await this.symbolCache.delete(`${document.uri}:${symbol.name}`);
          invalidatedSymbols.push(symbol.name);

          // Invalidate dependent symbols
          if (this.options.enableDependencyTracking) {
            const dependencies = await this.findSymbolDependencies(symbol, document.uri);
            for (const dep of dependencies) {
              await this.symbolCache.delete(`${document.uri}:${dep}`);
              invalidatedSymbols.push(dep);
            }
          }
        }
      }

      // Invalidate AST cache for affected ranges
      for (const change of changes) {
        const astKey = this.generateASTKey(document.uri, change.range);
        await this.astCache.delete(astKey);
      }

      this.emit('symbolsInvalidated', { document, invalidatedSymbols });
      return invalidatedSymbols;
    } catch (error) {
      this.performanceMonitor.recordError(error as Error, 'invalidate_symbols');
      return [];
    }
  }

  /**
   * Update symbol table incrementally
   */
  async updateSymbolTable(
    document: CrystalDocument,
    changes: DocumentChange[],
    symbolTable: SymbolTable
  ): Promise<{
    updated: string[];
    removed: string[];
    added: string[];
  }> {
    const result = {
      updated: [] as string[],
      removed: [] as string[],
      added: [] as string[]
    };

    try {
      // Analyze changes to determine symbol updates
      for (const change of changes) {
        const changeAnalysis = await this.analyzeChange(document, change, symbolTable);

        // Remove symbols that are no longer valid
        for (const symbolName of changeAnalysis.removedSymbols) {
          symbolTable.removeSymbol(document.uri, symbolName);
          result.removed.push(symbolName);
          await this.symbolCache.delete(`${document.uri}:${symbolName}`);
        }

        // Update existing symbols
        for (const symbol of changeAnalysis.updatedSymbols) {
          symbolTable.updateSymbol(document.uri, symbol);
          result.updated.push(symbol.name);

          // Cache updated symbol
          await this.symbolCache.set(
            `${document.uri}:${symbol.name}`,
            symbol,
            { metadata: { lastUpdated: Date.now() } }
          );
        }

        // Add new symbols
        for (const symbol of changeAnalysis.newSymbols) {
          symbolTable.addSymbol(document.uri, symbol);
          result.added.push(symbol.name);

          // Cache new symbol
          await this.symbolCache.set(
            `${document.uri}:${symbol.name}`,
            symbol,
            { metadata: { lastUpdated: Date.now() } }
          );
        }
      }

      this.emit('symbolTableUpdated', { document, result });
      return result;
    } catch (error) {
      this.performanceMonitor.recordError(error as Error, 'update_symbol_table');
      return result;
    }
  }

  /**
   * Perform incremental type inference
   */
  async incrementalTypeInference(
    document: CrystalDocument,
    changedSymbols: string[],
    typeInference: TypeInferenceEngine
  ): Promise<string[]> {
    const updatedTypes: string[] = [];

    try {
      for (const symbolName of changedSymbols) {
        // Get symbol from cache or symbol table
        const symbol = await this.symbolCache.get(`${document.uri}:${symbolName}`);
        if (!symbol) continue;

        // Infer type for symbol
        const inferredType = typeInference.inferType(symbol, document.uri);

        if (inferredType && symbol.type !== inferredType) {
          // Update symbol type
          symbol.type = inferredType;
          updatedTypes.push(symbolName);

          // Cache updated symbol
          await this.symbolCache.set(`${document.uri}:${symbolName}`, symbol);

          // Invalidate dependent symbols
          if (this.options.enableDependencyTracking) {
            const dependencies = await this.findTypeDependencies(symbolName, document.uri);
            for (const dep of dependencies) {
              await this.symbolCache.delete(`${document.uri}:${dep}`);
            }
          }
        }
      }

      this.emit('typesInferred', { document, updatedTypes });
      return updatedTypes;
    } catch (error) {
      this.performanceMonitor.recordError(error as Error, 'incremental_type_inference');
      return [];
    }
  }

  /**
   * Get analysis statistics
   */
  getAnalysisStats(): {
    incrementalAnalysisCount: number;
    fullAnalysisCount: number;
    averageIncrementalTime: number;
    averageFullAnalysisTime: number;
    cacheHitRate: number;
    symbolCacheSize: number;
    astCacheSize: number;
  } {
    const symbolStats = this.symbolCache.getStats();
    const astStats = this.astCache.getStats();

    return {
      incrementalAnalysisCount: 0, // Would be tracked during operation
      fullAnalysisCount: 0, // Would be tracked during operation
      averageIncrementalTime: 0,
      averageFullAnalysisTime: 0,
      cacheHitRate: (symbolStats.hitRate + astStats.hitRate) / 2,
      symbolCacheSize: symbolStats.entryCount,
      astCacheSize: astStats.entryCount
    };
  }

  /**
   * Clear all caches
   */
  async clearCaches(): Promise<void> {
    await this.symbolCache.clear();
    await this.astCache.clear();
    await this.analysisCache.clear();

    this.emit('cachesCleared');
  }

  /**
   * Dispose incremental analysis system
   */
  async dispose(): Promise<void> {
    await this.clearCaches();
    this.removeAllListeners();
  }

  /**
   * Private helper methods
   */

  private async determineAnalysisScope(
    document: CrystalDocument,
    changes: TextDocumentContentChangeEvent[]
  ): Promise<AnalysisScope> {
    const scope: AnalysisScope = {
      type: 'incremental',
      affectedRanges: [],
      affectedSymbols: [],
      dependencies: [],
      rebuildReason: 'incremental'
    };

    // Check if incremental analysis is feasible
    if (changes.length > this.options.maxIncrementalChanges) {
      scope.type = 'full';
      scope.rebuildReason = 'too_many_changes';
      return scope;
    }

    // Analyze changes to determine affected ranges
    for (const change of changes) {
      if (change.range) {
        scope.affectedRanges.push(change.range);
      }
    }

    // Find affected symbols
    for (const range of scope.affectedRanges) {
      const symbols = await this.findSymbolsInRange(document, range);
      scope.affectedSymbols.push(...symbols.map(s => s.name));
    }

    // Check for structural changes that require full analysis
    const hasStructuralChanges = await this.hasStructuralChanges(document, changes);
    if (hasStructuralChanges) {
      scope.type = 'full';
      scope.rebuildReason = 'structural_changes';
      return scope;
    }

    // Find dependencies if enabled
    if (this.options.enableDependencyTracking) {
      for (const symbolName of scope.affectedSymbols) {
        const dependencies = await this.findSymbolDependencies({ name: symbolName } as Symbol, document.uri);
        scope.dependencies.push(...dependencies);
      }
    }

    return scope;
  }

  private async performIncrementalAnalysis(
    document: CrystalDocument,
    changes: TextDocumentContentChangeEvent[],
    scope: AnalysisScope,
    startTime: number
  ): Promise<IncrementalAnalysisResult> {
    const documentChanges = changes.map(change => this.convertToDocumentChange(change));

    // Invalidate affected symbols
    const invalidatedSymbols = await this.invalidateAffectedSymbols(document, documentChanges);

    // Re-analyze affected ranges
    const analysisResult = await this.reanalyzeRanges(document, scope.affectedRanges);

    return {
      success: true,
      scope,
      processingTime: Date.now() - startTime,
      symbolsUpdated: analysisResult.updatedSymbols,
      symbolsRemoved: invalidatedSymbols.length,
      symbolsAdded: analysisResult.newSymbols,
      diagnosticsGenerated: analysisResult.diagnostics,
      cacheHitRate: this.calculateCacheHitRate(),
      message: `Incremental analysis completed: ${analysisResult.updatedSymbols} symbols updated`
    };
  }

  private async performFullAnalysis(
    document: CrystalDocument,
    scope: AnalysisScope,
    startTime: number
  ): Promise<IncrementalAnalysisResult> {
    // Clear document-specific caches
    await this.clearDocumentCaches(document.uri);

    // Perform full document analysis
    const analysisResult = await this.analyzeFullDocument(document);

    return {
      success: true,
      scope,
      processingTime: Date.now() - startTime,
      symbolsUpdated: analysisResult.symbols.length,
      symbolsRemoved: 0,
      symbolsAdded: analysisResult.symbols.length,
      diagnosticsGenerated: analysisResult.diagnostics,
      cacheHitRate: 0, // Full analysis doesn't use cache
      message: `Full analysis completed: ${analysisResult.symbols.length} symbols analyzed`
    };
  }

  private async findSymbolsInRange(document: CrystalDocument, range: Range): Promise<Symbol[]> {
    // This would use the symbol table to find symbols in the given range
    // Simplified implementation
    return [];
  }

  private async findSymbolDependencies(symbol: Symbol, uri: string): Promise<string[]> {
    // Find symbols that depend on the given symbol
    // Simplified implementation
    return [];
  }

  private async findTypeDependencies(symbolName: string, uri: string): Promise<string[]> {
    // Find types that depend on the given type
    // Simplified implementation
    return [];
  }

  private async hasStructuralChanges(document: CrystalDocument, changes: TextDocumentContentChangeEvent[]): Promise<boolean> {
    // Check if changes affect structural elements (class definitions, method signatures, etc.)
    for (const change of changes) {
      if (change.range) {
        const text = document.getText(change.range);
        if (this.isStructuralChange(text)) {
          return true;
        }
      }
    }
    return false;
  }

  private isStructuralChange(text: string): boolean {
    const structuralKeywords = ['class', 'module', 'def', 'enum', 'struct', 'require', 'include', 'extend'];
    return structuralKeywords.some(keyword => text.includes(keyword));
  }

  private convertToDocumentChange(change: TextDocumentContentChangeEvent): DocumentChange {
    return {
      type: change.range ? ChangeType.REPLACE : ChangeType.INSERT,
      range: change.range || {
        start: { line: 0, character: 0 },
        end: { line: 0, character: 0 }
      },
      text: change.text,
      offset: 0, // Would be calculated
      length: change.range ? this.calculateRangeLength(change.range) : 0,
      linesAdded: change.text.split('\n').length - 1,
      linesRemoved: change.range ? change.range.end.line - change.range.start.line : 0
    };
  }

  private calculateRangeLength(range: Range): number {
    // Simplified calculation
    return (range.end.line - range.start.line) + (range.end.character - range.start.character);
  }

  private generateASTKey(uri: string, range: Range): string {
    return `${uri}:${range.start.line}:${range.start.character}:${range.end.line}:${range.end.character}`;
  }

  private async analyzeChange(
    document: CrystalDocument,
    change: DocumentChange,
    symbolTable: SymbolTable
  ): Promise<{
    removedSymbols: Symbol[];
    updatedSymbols: Symbol[];
    newSymbols: Symbol[];
  }> {
    // Analyze the specific change to determine symbol impacts
    // Simplified implementation
    return {
      removedSymbols: [],
      updatedSymbols: [],
      newSymbols: []
    };
  }

  private async reanalyzeRanges(document: CrystalDocument, ranges: Range[]): Promise<{
    updatedSymbols: number;
    newSymbols: number;
    diagnostics: number;
  }> {
    // Re-analyze specific ranges of the document
    // Simplified implementation
    return {
      updatedSymbols: 0,
      newSymbols: 0,
      diagnostics: 0
    };
  }

  private async analyzeFullDocument(document: CrystalDocument): Promise<{
    symbols: Symbol[];
    diagnostics: number;
  }> {
    // Perform full document analysis
    // Simplified implementation
    return {
      symbols: [],
      diagnostics: 0
    };
  }

  private async clearDocumentCaches(uri: string): Promise<void> {
    // Clear all caches related to the document
    const symbolKeys = await this.getCacheKeysByPrefix(this.symbolCache, uri);
    const astKeys = await this.getCacheKeysByPrefix(this.astCache, uri);
    const analysisKeys = await this.getCacheKeysByPrefix(this.analysisCache, uri);

    for (const key of symbolKeys) {
      await this.symbolCache.delete(key);
    }
    for (const key of astKeys) {
      await this.astCache.delete(key);
    }
    for (const key of analysisKeys) {
      await this.analysisCache.delete(key);
    }
  }

  private async getCacheKeysByPrefix(cache: any, prefix: string): Promise<string[]> {
    // This would need to be implemented in the cache system
    // Simplified implementation
    return [];
  }

  private calculateCacheHitRate(): number {
    const symbolStats = this.symbolCache.getStats();
    const astStats = this.astCache.getStats();
    return (symbolStats.hitRate + astStats.hitRate) / 2;
  }

  private createErrorResult(error: Error, startTime: number): IncrementalAnalysisResult {
    return {
      success: false,
      scope: {
        type: 'full',
        affectedRanges: [],
        affectedSymbols: [],
        dependencies: [],
        rebuildReason: 'error_fallback'
      },
      processingTime: Date.now() - startTime,
      symbolsUpdated: 0,
      symbolsRemoved: 0,
      symbolsAdded: 0,
      diagnosticsGenerated: 0,
      cacheHitRate: 0,
      message: `Analysis failed: ${error.message}`
    };
  }
}