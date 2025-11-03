/**
 * Document Processor for Crystal Language Server
 * Handles real-time processing of document changes and triggers analysis
 */

import {
  CrystalDocument,
  CrystalAST,
  AnalysisStatus,
  Diagnostic,
  DocumentDependency,
  Range,
  DiagnosticSeverity,
  CrystalErrorType
} from '../types/crystal';
import {
  TextDocumentContentChangeEvent,
  TextDocumentItem,
  VersionedTextDocumentIdentifier
} from '../types/lsp';
import { DocumentManager } from './document-manager';
import { DependencyTracker } from './dependency-tracker';
import { DiagnosticEngine } from './analyzer/diagnostic-engine';
import { TypeInferenceEngine } from './analyzer/type-inference';
import { SymbolTable } from './analyzer/symbol-table';
import { CrystalLexer } from './parser/lexer';
import { CrystalParser } from './parser/parser';

export interface DocumentProcessorOptions {
  enableIncrementalAnalysis?: boolean;
  analysisTimeout?: number;
  enableFullReanalysis?: boolean;
  maxConcurrentAnalyses?: number;
  enableChangeDetection?: boolean;
}

export interface ProcessingResult {
  document: CrystalDocument;
  diagnostics: Diagnostic[];
  success: boolean;
  processingTime: number;
  incremental: boolean;
  errors: string[];
}

export interface ChangeAnalysis {
  hasSignificantChanges: boolean;
  changedScopes: Range[];
  affectedSymbols: string[];
  requiresFullReanalysis: boolean;
  estimatedComplexity: number;
}

export class DocumentProcessor {
  private options: Required<DocumentProcessorOptions>;
  private documentManager: DocumentManager;
  private dependencyTracker: DependencyTracker;
  private diagnosticEngine: DiagnosticEngine;
  private typeEngine: TypeInferenceEngine;
  private processingQueue = new Map<string, Promise<ProcessingResult>>();
  private changeHistory = new Map<string, TextDocumentContentChangeEvent[]>();

  constructor(
    documentManager: DocumentManager,
    dependencyTracker: DependencyTracker,
    options: DocumentProcessorOptions = {}
  ) {
    this.options = {
      enableIncrementalAnalysis: options.enableIncrementalAnalysis !== false,
      analysisTimeout: options.analysisTimeout || 30000,
      enableFullReanalysis: options.enableFullReanalysis || false,
      maxConcurrentAnalyses: options.maxConcurrentAnalyses || 4,
      enableChangeDetection: options.enableChangeDetection !== false
    };

    this.documentManager = documentManager;
    this.dependencyTracker = dependencyTracker;

    // Initialize analysis engines
    const symbolTable = new SymbolTable();
    this.typeEngine = new TypeInferenceEngine(symbolTable);
    this.diagnosticEngine = new DiagnosticEngine(symbolTable, this.typeEngine);
  }

  /**
   * Process a document change event
   */
  async processDocumentChange(
    uri: string,
    changes: TextDocumentContentChangeEvent[],
    version: number
  ): Promise<ProcessingResult> {
    const startTime = Date.now();

    // Check if already processing this document
    if (this.processingQueue.has(uri)) {
      const existingProcess = this.processingQueue.get(uri)!;
      return existingProcess;
    }

    // Create processing promise
    const processPromise = this.processDocumentChangeInternal(uri, changes, version, startTime);
    this.processingQueue.set(uri, processPromise);

    try {
      const result = await processPromise;
      return result;
    } finally {
      this.processingQueue.delete(uri);
    }
  }

  /**
   * Process a new document (didOpen)
   */
  async processNewDocument(documentItem: TextDocumentItem): Promise<ProcessingResult> {
    const startTime = Date.now();
    const uri = documentItem.uri;

    // Create or update document
    const document = this.documentManager.createOrUpdateDocument(documentItem);

    try {
      // Perform full analysis for new document
      const result = await this.analyzeDocument(document, false, startTime);
      return result;
    } catch (error) {
      return this.createErrorResult(document, error, startTime);
    }
  }

  /**
   * Process document close
   */
  processDocumentClose(uri: string): void {
    // Cancel any pending processing
    if (this.processingQueue.has(uri)) {
      // In a real implementation, we might want to cancel the operation
      this.processingQueue.delete(uri);
    }

    // Remove from document manager
    this.documentManager.removeDocument(uri);
    this.changeHistory.delete(uri);

    console.log(`[DocumentProcessor] Closed document: ${uri}`);
  }

  /**
   * Get processing status for a document
   */
  getProcessingStatus(uri: string): {
    isProcessing: boolean;
    lastProcessed?: Date;
    queuedChanges: number;
  } {
    return {
      isProcessing: this.processingQueue.has(uri),
      lastProcessed: undefined, // Would need to track this
      queuedChanges: this.changeHistory.get(uri)?.length || 0
    };
  }

  /**
   * Force reanalysis of a document
   */
  async forceReanalysis(uri: string): Promise<ProcessingResult> {
    const document = this.documentManager.getDocument(uri);
    if (!document) {
      throw new Error(`Document not found: ${uri}`);
    }

    const startTime = Date.now();
    return this.analyzeDocument(document, false, startTime);
  }

  /**
   * Get all documents currently being processed
   */
  getProcessingDocuments(): string[] {
    return Array.from(this.processingQueue.keys());
  }

  /**
   * Clear processing state
   */
  clear(): void {
    // Cancel all pending processing
    for (const [uri, promise] of this.processingQueue) {
      // In a real implementation, we would cancel these promises
      console.log(`[DocumentProcessor] Cancelled processing for: ${uri}`);
    }

    this.processingQueue.clear();
    this.changeHistory.clear();
  }

  /**
   * Private methods
   */

  private async processDocumentChangeInternal(
    uri: string,
    changes: TextDocumentContentChangeEvent[],
    version: number,
    startTime: number
  ): Promise<ProcessingResult> {
    try {
      // Get current document
      const document = this.documentManager.getDocument(uri);
      if (!document) {
        throw new Error(`Document not found: ${uri}`);
      }

      // Analyze changes
      const changeAnalysis = this.analyzeChanges(document, changes);

      // Apply changes to document
      const updatedDocument = this.documentManager.applyChanges(document, changes, version);

      // Update change history
      this.updateChangeHistory(uri, changes);

      // Determine analysis strategy
      const incremental = this.options.enableIncrementalAnalysis &&
                        !changeAnalysis.requiresFullReanalysis &&
                        !this.options.enableFullReanalysis;

      // Perform analysis
      const result = await this.analyzeDocument(updatedDocument, incremental, startTime);

      // Update dependencies if significant changes
      if (changeAnalysis.hasSignificantChanges) {
        this.updateDocumentDependencies(updatedDocument);
      }

      // Mark affected documents for reanalysis
      if (changeAnalysis.requiresFullReanalysis) {
        this.markAffectedDocuments(updatedDocument);
      }

      return result;
    } catch (error) {
      const document = this.documentManager.getDocument(uri);
      if (!document) {
        throw new Error(`Document not found during error handling: ${uri}`);
      }
      return this.createErrorResult(document, error, startTime);
    }
  }

  private async analyzeDocument(
    document: CrystalDocument,
    incremental: boolean,
    startTime: number
  ): Promise<ProcessingResult> {
    return new Promise((resolve) => {
      // Set timeout for analysis
      const timeout = setTimeout(() => {
        resolve(this.createTimeoutResult(document, startTime));
      }, this.options.analysisTimeout);

      this.performAnalysis(document, incremental)
        .then(result => {
          clearTimeout(timeout);
          resolve(result);
        })
        .catch(error => {
          clearTimeout(timeout);
          resolve(this.createErrorResult(document, error, startTime));
        });
    });
  }

  private async performAnalysis(
    document: CrystalDocument,
    incremental: boolean
  ): Promise<ProcessingResult> {
    const startTime = Date.now();
    const errors: string[] = [];

    try {
      // Update document status
      document.analysisStatus = AnalysisStatus.PARSING;

      // Parse the document
      const ast = this.parseDocument(document.content);
      document.ast = ast;

      // Check for parse errors
      if (ast.rootNode.data?.isError) {
        errors.push('Parse errors detected in document');
      }

      // Update document status
      document.analysisStatus = AnalysisStatus.ANALYZING;

      // Perform semantic analysis
      const diagnostics = this.diagnosticEngine.analyzeAST(ast);

      // Update document
      document.diagnostics = diagnostics;
      document.analysisStatus = AnalysisStatus.COMPLETED;
      document.lastAnalyzed = new Date();

      const processingTime = Date.now() - startTime;

      console.log(
        `[DocumentProcessor] Analyzed ${document.uri} ` +
        `(${incremental ? 'incremental' : 'full'}) in ${processingTime}ms`
      );

      return {
        document,
        diagnostics,
        success: true,
        processingTime,
        incremental,
        errors
      };
    } catch (error) {
      document.analysisStatus = AnalysisStatus.ERROR;
      throw error;
    }
  }

  private parseDocument(content: string): CrystalAST {
    const lexer = new CrystalLexer(content, {
      trackComments: true,
      trackWhitespace: false
    });

    const parser = new CrystalParser(content, {
      trackComments: true,
      trackTrivia: false,
      strictMode: false
    });

    return parser.parse();
  }

  private analyzeChanges(document: CrystalDocument, changes: TextDocumentContentChangeEvent[]): ChangeAnalysis {
    if (!this.options.enableChangeDetection) {
      return {
        hasSignificantChanges: true,
        changedScopes: [],
        affectedSymbols: [],
        requiresFullReanalysis: true,
        estimatedComplexity: 10
      };
    }

    let hasSignificantChanges = false;
    const changedScopes: Range[] = [];
    const affectedSymbols: string[] = [];
    let estimatedComplexity = 0;

    for (const change of changes) {
      if (change.range) {
        // Incremental change
        const range = change.range;
        changedScopes.push(range);

        // Analyze what changed in this range
        const analysis = this.analyzeChangeRange(document, range);
        hasSignificantChanges = hasSignificantChanges || analysis.hasSignificantChanges;
        affectedSymbols.push(...analysis.affectedSymbols);
        estimatedComplexity += analysis.complexity;
      } else {
        // Full document change
        hasSignificantChanges = true;
        estimatedComplexity += 10; // Base complexity for full changes
      }

      // Check change size
      if (change.text && change.text.length > 1000) {
        hasSignificantChanges = true;
        estimatedComplexity += 5;
      }
    }

    // Determine if full reanalysis is needed
    const requiresFullReanalysis = hasSignificantChanges ||
                                  estimatedComplexity > 20 ||
                                  changedScopes.length > 5;

    return {
      hasSignificantChanges,
      changedScopes,
      affectedSymbols: [...new Set(affectedSymbols)],
      requiresFullReanalysis,
      estimatedComplexity
    };
  }

  private analyzeChangeRange(document: CrystalDocument, range: Range): {
    hasSignificantChanges: boolean;
    affectedSymbols: string[];
    complexity: number;
  } {
    // This is a simplified analysis
    // In practice, we'd look at the AST to determine what changed
    const text = document.content.substring(
      this.getOffset(document.content, range.start),
      this.getOffset(document.content, range.end)
    );

    const hasSignificantChanges = text.includes('def') ||
                                text.includes('class') ||
                                text.includes('module') ||
                                text.includes('end') ||
                                text.length > 500;

    const complexity = hasSignificantChanges ? 10 : 1;

    return {
      hasSignificantChanges,
      affectedSymbols: [], // Would extract from AST
      complexity
    };
  }

  private updateChangeHistory(uri: string, changes: TextDocumentContentChangeEvent[]): void {
    if (!this.changeHistory.has(uri)) {
      this.changeHistory.set(uri, []);
    }

    const history = this.changeHistory.get(uri)!;
    history.push(...changes);

    // Keep only recent changes (last 50)
    if (history.length > 50) {
      this.changeHistory.set(uri, history.slice(-50));
    }
  }

  private updateDocumentDependencies(document: CrystalDocument): void {
    // Extract dependencies from the document
    const dependencies = this.extractDependencies(document);
    this.dependencyTracker.updateDependencies(document.uri, dependencies);
  }

  private extractDependencies(document: CrystalDocument): DocumentDependency[] {
    // This is a simplified implementation
    // In practice, we'd parse the AST and extract require statements, etc.
    const dependencies: DocumentDependency[] = [];

    // Simple regex-based dependency extraction
    const requireRegex = /require\s+["']([^"']+)["']/g;
    let match;

    while ((match = requireRegex.exec(document.content)) !== null) {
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

  private markAffectedDocuments(document: CrystalDocument): void {
    const dependents = this.dependencyTracker.getDependents(document.uri, true);
    this.dependencyTracker.markForReanalysis(dependents);
  }

  private createErrorResult(
    document: CrystalDocument,
    error: any,
    startTime: number
  ): ProcessingResult {
    const processingTime = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : String(error);

    console.error(`[DocumentProcessor] Error processing ${document.uri}:`, error);

    return {
      document,
      diagnostics: [{
        range: {
          start: { line: 0, column: 0, index: 0 },
          end: { line: 0, column: 0, index: 0 }
        },
        severity: DiagnosticSeverity.Error,
        errorType: CrystalErrorType.SYNTAX_ERROR,
        source: 'Document Processor',
        message: `Analysis failed: ${errorMessage}`,
        errorType: CrystalErrorType.SYNTAX_ERROR
      }],
      success: false,
      processingTime,
      incremental: false,
      errors: [errorMessage]
    };
  }

  private createTimeoutResult(document: CrystalDocument, startTime: number): ProcessingResult {
    const processingTime = Date.now() - startTime;

    console.warn(`[DocumentProcessor] Analysis timeout for ${document.uri}`);

    return {
      document,
      diagnostics: [{
        range: {
          start: { line: 0, column: 0, index: 0 },
          end: { line: 0, column: 0, index: 0 }
        },
        severity: DiagnosticSeverity.Warning,
        errorType: CrystalErrorType.SYNTAX_ERROR,
        source: 'Document Processor',
        message: 'Analysis timed out - the document may be too complex',
        errorType: CrystalErrorType.SYNTAX_ERROR
      }],
      success: false,
      processingTime,
      incremental: false,
      errors: ['Analysis timeout']
    };
  }

  private getOffset(content: string, position: { line: number; character: number }): number {
    let offset = 0;
    for (let line = 0; line < position.line; line++) {
      const index = content.indexOf('\n', offset);
      if (index === -1) break;
      offset = index + 1;
    }
    return offset + position.character;
  }
}