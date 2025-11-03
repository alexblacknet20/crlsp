/**
 * Analysis Pipeline for Crystal Language Server
 * Orchestrates the complete analysis pipeline from parsing to diagnostics
 */

import {
  CrystalDocument,
  CrystalAST,
  AnalysisStatus,
  Diagnostic,
  CrystalSymbol,
  CrystalType,
  DocumentDependency
} from '../../types/crystal';
import { CrystalLexer } from '../parser/lexer';
import { CrystalParser } from '../parser/parser';
import { ASTBuilder } from '../parser/ast-builder';
import { SymbolTable, ScopeManager } from './symbol-table';
import { TypeInferenceEngine } from './type-inference';
import { DiagnosticEngine } from './diagnostic-engine';
import { DependencyTracker } from '../dependency-tracker';

export interface PipelineOptions {
  enableParsing?: boolean;
  enableSymbolResolution?: boolean;
  enableTypeInference?: boolean;
  enableDependencyAnalysis?: boolean;
  enableDiagnostics?: boolean;
  maxAnalysisTime?: number;
  enableIncrementalAnalysis?: boolean;
}

export interface PipelineStage {
  name: string;
  enabled: boolean;
  executionTime: number;
  success: boolean;
  errors: string[];
  warnings: string[];
}

export interface PipelineResult {
  document: CrystalDocument;
  ast?: CrystalAST;
  symbolTable?: SymbolTable;
  diagnostics: Diagnostic[];
  stages: PipelineStage[];
  totalTime: number;
  success: boolean;
  summary: {
    nodesAnalyzed: number;
    symbolsFound: number;
    dependenciesFound: number;
    diagnosticsGenerated: number;
    errorsCount: number;
    warningsCount: number;
  };
}

export interface AnalysisCache {
  ast?: CrystalAST;
  symbolTable?: SymbolTable;
  types?: Map<string, CrystalType>;
  dependencies?: DocumentDependency[];
  timestamp: number;
  contentHash: string;
}

export class AnalysisPipeline {
  private options: Required<PipelineOptions>;
  private cache = new Map<string, AnalysisCache>();
  private lexer: CrystalLexer;
  private parser: CrystalParser;
  private astBuilder: ASTBuilder;

  constructor(options: PipelineOptions = {}) {
    this.options = {
      enableParsing: options.enableParsing !== false,
      enableSymbolResolution: options.enableSymbolResolution !== false,
      enableTypeInference: options.enableTypeInference !== false,
      enableDependencyAnalysis: options.enableDependencyAnalysis !== false,
      enableDiagnostics: options.enableDiagnostics !== false,
      maxAnalysisTime: options.maxAnalysisTime || 30000,
      enableIncrementalAnalysis: options.enableIncrementalAnalysis !== false
    };

    this.astBuilder = new ASTBuilder({
      trackSymbols: this.options.enableSymbolResolution,
      trackReferences: true,
      generateIds: true,
      preserveComments: true
    });
  }

  /**
   * Run the complete analysis pipeline on a document
   */
  async analyzeDocument(
    document: CrystalDocument,
    dependencyTracker?: DependencyTracker
  ): Promise<PipelineResult> {
    const startTime = Date.now();
    const stages: PipelineStage[] = [];

    try {
      // Update document status
      document.analysisStatus = AnalysisStatus.PARSING;

      // Check cache first
      const cacheKey = document.uri;
      const cached = this.cache.get(cacheKey);

      if (cached && this.options.enableIncrementalAnalysis &&
          cached.contentHash === document.contentHash) {
        console.log(`[AnalysisPipeline] Using cached analysis for ${document.uri}`);
        return this.createResultFromCache(document, cached, stages, startTime);
      }

      let ast: CrystalAST | undefined;
      let symbolTable: SymbolTable | undefined;
      let diagnostics: Diagnostic[] = [];

      // Stage 1: Parsing
      if (this.options.enableParsing) {
        const parsingResult = await this.executeParsingStage(document);
        stages.push(parsingResult.stage);

        if (!parsingResult.success) {
          return this.createFailedResult(document, stages, diagnostics, startTime);
        }

        ast = parsingResult.ast!;
        document.ast = ast;
      }

      // Stage 2: Symbol Resolution
      if (this.options.enableSymbolResolution && ast) {
        const symbolResult = await this.executeSymbolResolutionStage(ast, document);
        stages.push(symbolResult.stage);
        symbolTable = symbolResult.symbolTable;

        if (!symbolResult.success) {
          diagnostics.push(...symbolResult.errors);
        }
      }

      // Stage 3: Type Inference
      if (this.options.enableTypeInference && ast && symbolTable) {
        const typeResult = await this.executeTypeInferenceStage(ast, symbolTable);
        stages.push(typeResult.stage);

        if (!typeResult.success) {
          diagnostics.push(...typeResult.errors);
        }
      }

      // Stage 4: Dependency Analysis
      if (this.options.enableDependencyAnalysis && ast && dependencyTracker) {
        const depResult = await this.executeDependencyAnalysisStage(document, ast, dependencyTracker);
        stages.push(depResult.stage);

        if (!depResult.success) {
          diagnostics.push(...depResult.errors);
        }
      }

      // Stage 5: Diagnostics Generation
      if (this.options.enableDiagnostics && ast && symbolTable) {
        const diagnosticResult = await this.executeDiagnosticsStage(ast, symbolTable);
        stages.push(diagnosticResult.stage);
        diagnostics.push(...diagnosticResult.diagnostics);
      }

      // Update document
      document.diagnostics = diagnostics;
      document.analysisStatus = AnalysisStatus.COMPLETED;
      document.lastAnalyzed = new Date();

      // Update cache
      if (this.options.enableIncrementalAnalysis) {
        this.updateCache(cacheKey, {
          ast,
          symbolTable,
          dependencies: document.dependencies,
          timestamp: Date.now(),
          contentHash: document.contentHash
        });
      }

      return this.createSuccessResult(document, stages, diagnostics, startTime);

    } catch (error) {
      document.analysisStatus = AnalysisStatus.ERROR;
      console.error(`[AnalysisPipeline] Error analyzing ${document.uri}:`, error);

      return this.createErrorResult(document, stages, error, startTime);
    }
  }

  /**
   * Run incremental analysis on changed document
   */
  async analyzeIncremental(
    document: CrystalDocument,
    changes: any[],
    dependencyTracker?: DependencyTracker
  ): Promise<PipelineResult> {
    if (!this.options.enableIncrementalAnalysis) {
      return this.analyzeDocument(document, dependencyTracker);
    }

    console.log(`[AnalysisPipeline] Running incremental analysis for ${document.uri}`);

    // For now, fall back to full analysis
    // In practice, we'd analyze what changed and update only affected parts
    return this.analyzeDocument(document, dependencyTracker);
  }

  /**
   * Clear analysis cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): {
    size: number;
    totalEntries: number;
    memoryUsage: number;
    oldestEntry: number;
    newestEntry: number;
  } {
    if (this.cache.size === 0) {
      return {
        size: 0,
        totalEntries: 0,
        memoryUsage: 0,
        oldestEntry: 0,
        newestEntry: 0
      };
    }

    const entries = Array.from(this.cache.values());
    const timestamps = entries.map(e => e.timestamp);
    const oldestEntry = Math.min(...timestamps);
    const newestEntry = Math.max(...timestamps);

    // Rough memory estimation
    const memoryUsage = entries.reduce((total, entry) => {
      return total + JSON.stringify(entry).length * 2; // UTF-16
    }, 0);

    return {
      size: this.cache.size,
      totalEntries: entries.length,
      memoryUsage,
      oldestEntry,
      newestEntry
    };
  }

  /**
   * Private pipeline stages
   */

  private async executeParsingStage(document: CrystalDocument): Promise<{
    stage: PipelineStage;
    ast?: CrystalAST;
    success: boolean;
    errors: Diagnostic[];
  }> {
    const startTime = Date.now();
    const errors: Diagnostic[] = [];
    const warnings: string[] = [];

    try {
      // Lexical analysis
      this.lexer = new CrystalLexer(document.content, {
        trackComments: true,
        trackWhitespace: false
      });

      const tokens = this.lexer.tokenize();
      const lexerErrors = this.lexer.getErrors();

      if (lexerErrors.length > 0) {
        warnings.push(`Lexer generated ${lexerErrors.length} warnings`);
      }

      // Syntactic analysis
      this.parser = new CrystalParser(document.content, {
        trackComments: true,
        trackTrivia: false,
        strictMode: false
      });

      const ast = this.parser.parse();
      const parserErrors = this.parser.getErrors();
      const parserWarnings = this.parser.getWarnings();

      // Convert parser errors to diagnostics
      for (const parserError of parserErrors) {
        errors.push({
          range: parserError.location,
          severity: parserError.severity === 'error' ? 1 : 2, // Error or Warning
          errorType: 'syntax_error' as any,
          source: 'Parser',
          message: parserError.message
        });
      }

      for (const parserWarning of parserWarnings) {
        warnings.push(parserWarning.message);
      }

      const executionTime = Date.now() - startTime;
      const success = parserErrors.length === 0;

      return {
        stage: {
          name: 'Parsing',
          enabled: true,
          executionTime,
          success,
          errors: parserErrors.map(e => e.message),
          warnings
        },
        ast,
        success,
        errors
      };

    } catch (error) {
      const executionTime = Date.now() - startTime;

      return {
        stage: {
          name: 'Parsing',
          enabled: true,
          executionTime,
          success: false,
          errors: [error instanceof Error ? error.message : String(error)],
          warnings
        },
        success: false,
        errors: [{
          range: {
            start: { line: 0, column: 0, index: 0 },
            end: { line: 0, column: 0, index: 0 }
          },
          severity: 1,
          errorType: 'syntax_error' as any,
          source: 'Parser',
          message: error instanceof Error ? error.message : String(error)
        }]
      };
    }
  }

  private async executeSymbolResolutionStage(
    ast: CrystalAST,
    document: CrystalDocument
  ): Promise<{
    stage: PipelineStage;
    symbolTable?: SymbolTable;
    success: boolean;
    errors: Diagnostic[];
  }> {
    const startTime = Date.now();
    const errors: Diagnostic[] = [];
    const warnings: string[] = [];

    try {
      const symbolTable = new SymbolTable({
        enableImports: true,
        enableInheritance: true,
        enableMixins: true
      });

      // Build symbol table by traversing AST
      this.buildSymbolTable(ast.rootNode, symbolTable);

      const executionTime = Date.now() - startTime;

      return {
        stage: {
          name: 'Symbol Resolution',
          enabled: true,
          executionTime,
          success: true,
          errors: [],
          warnings
        },
        symbolTable,
        success: true,
        errors: []
      };

    } catch (error) {
      const executionTime = Date.now() - startTime;

      return {
        stage: {
          name: 'Symbol Resolution',
          enabled: true,
          executionTime,
          success: false,
          errors: [error instanceof Error ? error.message : String(error)],
          warnings
        },
        success: false,
        errors: [{
          range: {
            start: { line: 0, column: 0, index: 0 },
            end: { line: 0, column: 0, index: 0 }
          },
          severity: 1,
          errorType: 'syntax_error' as any,
          source: 'Symbol Resolver',
          message: error instanceof Error ? error.message : String(error)
        }]
      };
    }
  }

  private async executeTypeInferenceStage(
    ast: CrystalAST,
    symbolTable: SymbolTable
  ): Promise<{
    stage: PipelineStage;
    success: boolean;
    errors: Diagnostic[];
  }> {
    const startTime = Date.now();
    const errors: Diagnostic[] = [];

    try {
      const typeEngine = new TypeInferenceEngine(symbolTable, {
        enableUnionTypes: true,
        enableGenericTypes: true,
        enableNilTracking: true,
        strictMode: false
      });

      const result = typeEngine.inferTypes(ast);

      // Convert type errors to diagnostics
      for (const typeError of result.errors) {
        errors.push({
          range: typeError.location,
          severity: 1,
          errorType: 'incompatible_assignment' as any,
          source: 'Type Inference',
          message: typeError.message
        });
      }

      const executionTime = Date.now() - startTime;

      return {
        stage: {
          name: 'Type Inference',
          enabled: true,
          executionTime,
          success: result.errors.length === 0,
          errors: result.errors.map(e => e.message),
          warnings: result.warnings.map(w => w.message)
        },
        success: result.errors.length === 0,
        errors
      };

    } catch (error) {
      const executionTime = Date.now() - startTime;

      return {
        stage: {
          name: 'Type Inference',
          enabled: true,
          executionTime,
          success: false,
          errors: [error instanceof Error ? error.message : String(error)],
          warnings: []
        },
        success: false,
        errors: [{
          range: {
            start: { line: 0, column: 0, index: 0 },
            end: { line: 0, column: 0, index: 0 }
          },
          severity: 1,
          errorType: 'syntax_error' as any,
          source: 'Type Inference',
          message: error instanceof Error ? error.message : String(error)
        }]
      };
    }
  }

  private async executeDependencyAnalysisStage(
    document: CrystalDocument,
    ast: CrystalAST,
    dependencyTracker: DependencyTracker
  ): Promise<{
    stage: PipelineStage;
    success: boolean;
    errors: Diagnostic[];
  }> {
    const startTime = Date.now();
    const errors: Diagnostic[] = [];

    try {
      // Extract dependencies from AST
      const dependencies = this.extractDependencies(ast);

      // Update dependency tracker
      dependencyTracker.addOrUpdateDocument(document, dependencies);

      const executionTime = Date.now() - startTime;

      return {
        stage: {
          name: 'Dependency Analysis',
          enabled: true,
          executionTime,
          success: true,
          errors: [],
          warnings: []
        },
        success: true,
        errors
      };

    } catch (error) {
      const executionTime = Date.now() - startTime;

      return {
        stage: {
          name: 'Dependency Analysis',
          enabled: true,
          executionTime,
          success: false,
          errors: [error instanceof Error ? error.message : String(error)],
          warnings: []
        },
        success: false,
        errors: [{
          range: {
            start: { line: 0, column: 0, index: 0 },
            end: { line: 0, column: 0, index: 0 }
          },
          severity: 1,
          errorType: 'syntax_error' as any,
          source: 'Dependency Analyzer',
          message: error instanceof Error ? error.message : String(error)
        }]
      };
    }
  }

  private async executeDiagnosticsStage(
    ast: CrystalAST,
    symbolTable: SymbolTable
  ): Promise<{
    stage: PipelineStage;
    diagnostics: Diagnostic[];
    success: boolean;
    errors: Diagnostic[];
  }> {
    const startTime = Date.now();

    try {
      const typeEngine = new TypeInferenceEngine(symbolTable);
      const diagnosticEngine = new DiagnosticEngine(symbolTable, typeEngine);

      const diagnostics = diagnosticEngine.analyzeAST(ast);
      const executionTime = Date.now() - startTime;

      return {
        stage: {
          name: 'Diagnostics Generation',
          enabled: true,
          executionTime,
          success: true,
          errors: [],
          warnings: []
        },
        diagnostics,
        success: true,
        errors: []
      };

    } catch (error) {
      const executionTime = Date.now() - startTime;

      return {
        stage: {
          name: 'Diagnostics Generation',
          enabled: true,
          executionTime,
          success: false,
          errors: [error instanceof Error ? error.message : String(error)],
          warnings: []
        },
        diagnostics: [],
        success: false,
        errors: [{
          range: {
            start: { line: 0, column: 0, index: 0 },
            end: { line: 0, column: 0, index: 0 }
          },
          severity: 1,
          errorType: 'syntax_error' as any,
          source: 'Diagnostic Engine',
          message: error instanceof Error ? error.message : String(error)
        }]
      };
    }
  }

  /**
   * Helper methods
   */

  private buildSymbolTable(node: any, symbolTable: SymbolTable): void {
    // This is a simplified implementation
    // In practice, we'd traverse the AST and build the symbol table properly
    // For now, we'll create a basic structure
  }

  private extractDependencies(ast: CrystalAST): DocumentDependency[] {
    const dependencies: DocumentDependency[] = [];

    // Simple regex-based extraction from original content
    // In practice, we'd extract this from the AST
    const requireRegex = /require\s+["']([^"']+)["']/g;
    const content = ''; // Would need to get original content

    let match;
    while ((match = requireRegex.exec(content)) !== null) {
      dependencies.push({
        uri: match[1],
        type: 'require',
        location: {
          start: { line: 0, column: 0, index: match.index },
          end: { line: 0, column: 0, index: match.index + match[0].length }
        }
      });
    }

    return dependencies;
  }

  private createResultFromCache(
    document: CrystalDocument,
    cache: AnalysisCache,
    stages: PipelineStage[],
    startTime: number
  ): PipelineResult {
    const totalTime = Date.now() - startTime;

    return {
      document,
      ast: cache.ast,
      symbolTable: cache.symbolTable,
      diagnostics: [],
      stages: [{
        name: 'Cache Retrieval',
        enabled: true,
        executionTime: totalTime,
        success: true,
        errors: [],
        warnings: []
      }],
      totalTime,
      success: true,
      summary: {
        nodesAnalyzed: cache.ast?.nodeCount || 0,
        symbolsFound: cache.symbolTable?.getStats().totalSymbols || 0,
        dependenciesFound: cache.dependencies?.length || 0,
        diagnosticsGenerated: 0,
        errorsCount: 0,
        warningsCount: 0
      }
    };
  }

  private createSuccessResult(
    document: CrystalDocument,
    stages: PipelineStage[],
    diagnostics: Diagnostic[],
    startTime: number
  ): PipelineResult {
    const totalTime = Date.now() - startTime;
    const errorsCount = diagnostics.filter(d => d.severity === 1).length;
    const warningsCount = diagnostics.filter(d => d.severity === 2).length;

    return {
      document,
      ast: document.ast,
      diagnostics,
      stages,
      totalTime,
      success: true,
      summary: {
        nodesAnalyzed: document.ast?.nodeCount || 0,
        symbolsFound: 0, // Would be populated by symbol resolution stage
        dependenciesFound: document.dependencies.length,
        diagnosticsGenerated: diagnostics.length,
        errorsCount,
        warningsCount
      }
    };
  }

  private createFailedResult(
    document: CrystalDocument,
    stages: PipelineStage[],
    diagnostics: Diagnostic[],
    startTime: number
  ): PipelineResult {
    const totalTime = Date.now() - startTime;

    return {
      document,
      diagnostics,
      stages,
      totalTime,
      success: false,
      summary: {
        nodesAnalyzed: 0,
        symbolsFound: 0,
        dependenciesFound: 0,
        diagnosticsGenerated: diagnostics.length,
        errorsCount: diagnostics.filter(d => d.severity === 1).length,
        warningsCount: diagnostics.filter(d => d.severity === 2).length
      }
    };
  }

  private createErrorResult(
    document: CrystalDocument,
    stages: PipelineStage[],
    error: any,
    startTime: number
  ): PipelineResult {
    const totalTime = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : String(error);

    return {
      document,
      diagnostics: [{
        range: {
          start: { line: 0, column: 0, index: 0 },
          end: { line: 0, column: 0, index: 0 }
        },
        severity: 1,
        errorType: 'syntax_error' as any,
        source: 'Analysis Pipeline',
        message: `Pipeline error: ${errorMessage}`
      }],
      stages,
      totalTime,
      success: false,
      summary: {
        nodesAnalyzed: 0,
        symbolsFound: 0,
        dependenciesFound: 0,
        diagnosticsGenerated: 1,
        errorsCount: 1,
        warningsCount: 0
      }
    };
  }

  private updateCache(key: string, cache: AnalysisCache): void {
    this.cache.set(key, cache);

    // Limit cache size
    const maxCacheSize = 100;
    if (this.cache.size > maxCacheSize) {
      const oldestKey = Array.from(this.cache.keys())[0];
      this.cache.delete(oldestKey);
    }
  }
}