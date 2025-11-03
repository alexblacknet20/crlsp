/**
 * Document Highlight Provider for Crystal Language Server
 * Provides intelligent symbol highlighting within documents
 */

import { CrystalDocument } from '../crystal/crystal-document';
import { SymbolTable, Symbol } from '../analysis/symbol-table';
import { SymbolResolutionEngine, ResolutionContext, ResolutionResult } from './symbol-resolution';
import { DocumentHighlight, DocumentHighlightKind, Position, Range } from 'vscode-languageserver-protocol';

/**
 * Highlight options
 */
export interface HighlightOptions {
  includeDefinition?: boolean;
  includeReferences?: boolean;
  includeWriteReferences?: boolean;
  includeReadReferences?: boolean;
  highlightRelatedSymbols?: boolean;
  highlightOverloads?: boolean;
  maxHighlights?: number;
}

/**
 * Default highlight options
 */
const DEFAULT_HIGHLIGHT_OPTIONS: Required<HighlightOptions> = {
  includeDefinition: true,
  includeReferences: true,
  includeWriteReferences: true,
  includeReadReferences: true,
  highlightRelatedSymbols: false,
  highlightOverloads: false,
  maxHighlights: 100
};

/**
 * Highlight information
 */
export interface HighlightInfo {
  highlight: DocumentHighlight;
  symbol: Symbol;
  highlightType: 'definition' | 'read' | 'write' | 'related';
  confidence: number;
}

/**
 * Document highlight result
 */
export interface DocumentHighlightResult {
  highlights: DocumentHighlight[];
  highlightInfo: HighlightInfo[];
  definitionCount: number;
  readCount: number;
  writeCount: number;
  relatedCount: number;
  totalCount: number;
  message?: string;
}

/**
 * Crystal Document Highlight Provider
 */
export class DocumentHighlightProvider {
  private symbolTable: SymbolTable;
  private symbolResolver: SymbolResolutionEngine;

  constructor(
    symbolTable: SymbolTable,
    symbolResolver: SymbolResolutionEngine
  ) {
    this.symbolTable = symbolTable;
    this.symbolResolver = symbolResolver;
  }

  /**
   * Get document highlights for position
   */
  async getDocumentHighlights(
    document: CrystalDocument,
    position: Position,
    options: HighlightOptions = {}
  ): Promise<DocumentHighlightResult> {
    const opts = { ...DEFAULT_HIGHLIGHT_OPTIONS, ...options };

    const result: DocumentHighlightResult = {
      highlights: [],
      highlightInfo: [],
      definitionCount: 0,
      readCount: 0,
      writeCount: 0,
      relatedCount: 0,
      totalCount: 0
    };

    try {
      // Resolve symbol at position
      const resolutionContext: ResolutionContext = {
        document,
        position,
        searchWorkspace: false // Only current document
      };

      const resolution = await this.symbolResolver.resolveSymbol(resolutionContext);
      if (!resolution.symbol) {
        result.message = 'No symbol found at position';
        return result;
      }

      // Find all occurrences in current document
      const occurrences = await this.findDocumentOccurrences(resolution.symbol, document.uri, opts);

      // Create highlights for each occurrence
      for (const occurrence of occurrences) {
        const highlightInfo = await this.createHighlightInfo(occurrence, resolution.symbol, opts);
        if (highlightInfo) {
          result.highlightInfo.push(highlightInfo);
          result.highlights.push(highlightInfo.highlight);
        }
      }

      // Find related symbols if requested
      if (opts.highlightRelatedSymbols) {
        const relatedHighlights = await this.findRelatedSymbolHighlights(resolution, document.uri, opts);
        result.highlightInfo.push(...relatedHighlights);
        result.highlights.push(...relatedHighlights.map(h => h.highlight));
      }

      // Find overloads if requested
      if (opts.highlightOverloads && resolution.symbol.kind === 'method') {
        const overloadHighlights = await this.findOverloadHighlights(resolution, document.uri, opts);
        result.highlightInfo.push(...overloadHighlights);
        result.highlights.push(...overloadHighlights.map(h => h.highlight));
      }

      // Categorize highlights
      this.categorizeHighlights(result.highlightInfo, result);

      // Sort highlights by position
      this.sortHighlights(result.highlights);
      this.sortHighlightInfo(result.highlightInfo);

      // Limit highlights
      if (opts.maxHighlights && result.highlights.length > opts.maxHighlights) {
        result.highlights = result.highlights.slice(0, opts.maxHighlights);
        result.highlightInfo = result.highlightInfo.slice(0, opts.maxHighlights);
      }

      result.totalCount = result.highlights.length;
      result.message = this.createHighlightMessage(resolution.symbol, result);
    } catch (error) {
      console.error('Error getting document highlights:', error);
      result.message = `Error getting highlights: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Get highlights for symbol by name
   */
  async getHighlightsByName(
    document: CrystalDocument,
    symbolName: string,
    options: HighlightOptions = {}
  ): Promise<DocumentHighlightResult> {
    const opts = { ...DEFAULT_HIGHLIGHT_OPTIONS, ...options };

    const result: DocumentHighlightResult = {
      highlights: [],
      highlightInfo: [],
      definitionCount: 0,
      readCount: 0,
      writeCount: 0,
      relatedCount: 0,
      totalCount: 0
    };

    try {
      // Look up symbol by name
      const symbol = this.symbolTable.lookupSymbol(symbolName, document.uri);
      if (!symbol) {
        result.message = `Symbol "${symbolName}" not found in document`;
        return result;
      }

      // Use symbol's location as position for resolution context
      const position = symbol.location?.range?.start || { line: 0, character: 0 };

      const resolutionContext: ResolutionContext = {
        document,
        position,
        searchWorkspace: false
      };

      const resolution = await this.symbolResolver.resolveSymbol(resolutionContext);

      // Find occurrences
      const occurrences = await this.findDocumentOccurrences(symbol, document.uri, opts);

      // Create highlights
      for (const occurrence of occurrences) {
        const highlightInfo = await this.createHighlightInfo(occurrence, symbol, opts);
        if (highlightInfo) {
          result.highlightInfo.push(highlightInfo);
          result.highlights.push(highlightInfo.highlight);
        }
      }

      // Categorize highlights
      this.categorizeHighlights(result.highlightInfo, result);

      // Sort highlights
      this.sortHighlights(result.highlights);
      this.sortHighlightInfo(result.highlightInfo);

      result.totalCount = result.highlights.length;
      result.message = this.createHighlightMessage(symbol, result);
    } catch (error) {
      console.error('Error getting highlights by name:', error);
      result.message = `Error getting highlights for "${symbolName}": ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Get highlight kind statistics
   */
  async getHighlightStatistics(
    document: CrystalDocument,
    position: Position
  ): Promise<{
    totalHighlights: number;
    definitions: number;
    reads: number;
    writes: number;
    related: number;
  }> {
    try {
      const result = await this.getDocumentHighlights(document, position, {
        includeDefinition: true,
        includeReferences: true,
        includeWriteReferences: true,
        includeReadReferences: true,
        highlightRelatedSymbols: true,
        highlightOverloads: true
      });

      return {
        totalHighlights: result.totalCount,
        definitions: result.definitionCount,
        reads: result.readCount,
        writes: result.writeCount,
        related: result.relatedCount
      };
    } catch (error) {
      console.error('Error getting highlight statistics:', error);
      return {
        totalHighlights: 0,
        definitions: 0,
        reads: 0,
        writes: 0,
        related: 0
      };
    }
  }

  /**
   * Check if position has highlights
   */
  async hasHighlights(
    document: CrystalDocument,
    position: Position
  ): Promise<boolean> {
    try {
      const result = await this.getDocumentHighlights(document, position);
      return result.totalCount > 0;
    } catch (error) {
      console.error('Error checking for highlights:', error);
      return false;
    }
  }

  /**
   * Convert internal result to LSP format
   */
  toLSPResult(result: DocumentHighlightResult): DocumentHighlight[] | null {
    if (result.highlights.length === 0) {
      return null;
    }

    return result.highlights;
  }

  /**
   * Private helper methods
   */

  private async findDocumentOccurrences(
    symbol: Symbol,
    documentUri: string,
    options: Required<HighlightOptions>
  ): Promise<Symbol[]> {
    const occurrences: Symbol[] = [];

    try {
      const symbolsInDocument = this.symbolTable.getSymbolsInFile(documentUri);

      for (const s of symbolsInDocument) {
        if (s.name === symbol.name && this.areCompatibleSymbols(symbol, s)) {
          occurrences.push(s);
        }
      }
    } catch (error) {
      console.error('Error finding document occurrences:', error);
    }

    return occurrences;
  }

  private async createHighlightInfo(
    occurrence: Symbol,
    targetSymbol: Symbol,
    options: Required<HighlightOptions>
  ): Promise<HighlightInfo | null> {
    if (!occurrence.location) {
      return null;
    }

    const highlightType = this.determineHighlightType(occurrence, targetSymbol);

    // Filter based on highlight type
    if (!this.shouldIncludeHighlight(highlightType, options)) {
      return null;
    }

    const highlightKind = this.getHighlightKind(highlightType);

    return {
      highlight: {
        range: occurrence.location.range,
        kind: highlightKind
      },
      symbol: occurrence,
      highlightType,
      confidence: this.calculateHighlightConfidence(occurrence, targetSymbol)
    };
  }

  private determineHighlightType(
    occurrence: Symbol,
    targetSymbol: Symbol
  ): 'definition' | 'read' | 'write' | 'related' {
    if (occurrence.isDefinition) {
      return 'definition';
    }

    // Determine read vs write based on context
    if (occurrence.kind === 'variable' || occurrence.kind === 'parameter') {
      // This would need more sophisticated analysis
      // For now, default to read
      return 'read';
    }

    if (occurrence.kind === 'method') {
      return 'read';
    }

    return 'read';
  }

  private shouldIncludeHighlight(
    highlightType: 'definition' | 'read' | 'write' | 'related',
    options: Required<HighlightOptions>
  ): boolean {
    switch (highlightType) {
      case 'definition':
        return options.includeDefinition;
      case 'read':
        return options.includeReadReferences;
      case 'write':
        return options.includeWriteReferences;
      case 'related':
        return options.highlightRelatedSymbols;
    }
  }

  private getHighlightKind(highlightType: 'definition' | 'read' | 'write' | 'related'): DocumentHighlightKind {
    switch (highlightType) {
      case 'definition':
        return DocumentHighlightKind.Write; // Definitions are typically "write" highlights
      case 'read':
        return DocumentHighlightKind.Read;
      case 'write':
        return DocumentHighlightKind.Write;
      case 'related':
        return DocumentHighlightKind.Text; // Related symbols use text highlighting
    }
  }

  private calculateHighlightConfidence(occurrence: Symbol, targetSymbol: Symbol): number {
    let confidence = 0.5;

    // Higher confidence for definitions
    if (occurrence.isDefinition) {
      confidence += 0.3;
    }

    // Higher confidence for same kind
    if (occurrence.kind === targetSymbol.kind) {
      confidence += 0.2;
    }

    // Higher confidence for public symbols
    if (!occurrence.isPrivate) {
      confidence += 0.1;
    }

    return Math.min(confidence, 1.0);
  }

  private async findRelatedSymbolHighlights(
    resolution: ResolutionResult,
    documentUri: string,
    options: Required<HighlightOptions>
  ): Promise<HighlightInfo[]> {
    const highlights: HighlightInfo[] = [];

    try {
      if (!resolution.symbol) {
        return highlights;
      }

      // Find related symbols (variables with same type, methods on same class, etc.)
      const relatedSymbols = await this.findRelatedSymbols(resolution.symbol, documentUri);

      for (const relatedSymbol of relatedSymbols) {
        if (relatedSymbol.location) {
          const highlightInfo: HighlightInfo = {
            highlight: {
              range: relatedSymbol.location.range,
              kind: DocumentHighlightKind.Text
            },
            symbol: relatedSymbol,
            highlightType: 'related',
            confidence: 0.6
          };
          highlights.push(highlightInfo);
        }
      }
    } catch (error) {
      console.error('Error finding related symbol highlights:', error);
    }

    return highlights;
  }

  private async findOverloadHighlights(
    resolution: ResolutionResult,
    documentUri: string,
    options: Required<HighlightOptions>
  ): Promise<HighlightInfo[]> {
    const highlights: HighlightInfo[] = [];

    try {
      if (!resolution.symbol || resolution.symbol.kind !== 'method') {
        return highlights;
      }

      // Find method overloads
      const overloads = await this.findMethodOverloads(resolution.symbol, documentUri);

      for (const overload of overloads) {
        if (overload.location) {
          const highlightInfo: HighlightInfo = {
            highlight: {
              range: overload.location.range,
              kind: DocumentHighlightKind.Text
            },
            symbol: overload,
            highlightType: 'related',
            confidence: 0.7
          };
          highlights.push(highlightInfo);
        }
      }
    } catch (error) {
      console.error('Error finding overload highlights:', error);
    }

    return highlights;
  }

  private async findRelatedSymbols(symbol: Symbol, documentUri: string): Promise<Symbol[]> {
    const related: Symbol[] = [];

    try {
      // Find symbols of same type
      if (symbol.kind === 'variable' || symbol.kind === 'parameter') {
        // Find other variables of same type
        const allSymbols = this.symbolTable.getSymbolsInFile(documentUri);
        for (const s of allSymbols) {
          if ((s.kind === 'variable' || s.kind === 'parameter') &&
              s !== symbol &&
              this.areSymbolsRelated(symbol, s)) {
            related.push(s);
          }
        }
      }

      // Find methods on same class
      if (symbol.kind === 'method' && symbol.container) {
        const allSymbols = this.symbolTable.getSymbolsInFile(documentUri);
        for (const s of allSymbols) {
          if (s.kind === 'method' &&
              s.container === symbol.container &&
              s !== symbol) {
            related.push(s);
          }
        }
      }
    } catch (error) {
      console.error('Error finding related symbols:', error);
    }

    return related;
  }

  private async findMethodOverloads(method: Symbol, documentUri: string): Promise<Symbol[]> {
    const overloads: Symbol[] = [];

    try {
      const allSymbols = this.symbolTable.getSymbolsInFile(documentUri);

      for (const s of allSymbols) {
        if (s.kind === 'method' &&
            s.name === method.name &&
            s.container === method.container &&
            s !== method) {
          overloads.push(s);
        }
      }
    } catch (error) {
      console.error('Error finding method overloads:', error);
    }

    return overloads;
  }

  private areCompatibleSymbols(symbol1: Symbol, symbol2: Symbol): boolean {
    return symbol1.kind === symbol2.kind ||
           (symbol1.kind === 'variable' && symbol2.kind === 'parameter') ||
           (symbol1.kind === 'parameter' && symbol2.kind === 'variable');
  }

  private areSymbolsRelated(symbol1: Symbol, symbol2: Symbol): boolean {
    // Check if symbols are related (same type, same container, etc.)
    return symbol1.type === symbol2.type ||
           symbol1.container === symbol2.container;
  }

  private categorizeHighlights(highlights: HighlightInfo[], result: DocumentHighlightResult): void {
    result.definitionCount = highlights.filter(h => h.highlightType === 'definition').length;
    result.readCount = highlights.filter(h => h.highlightType === 'read').length;
    result.writeCount = highlights.filter(h => h.highlightType === 'write').length;
    result.relatedCount = highlights.filter(h => h.highlightType === 'related').length;
  }

  private sortHighlights(highlights: DocumentHighlight[]): void {
    highlights.sort((a, b) => {
      const aStart = a.range.start;
      const bStart = b.range.start;

      if (aStart.line !== bStart.line) {
        return aStart.line - bStart.line;
      }

      return aStart.character - bStart.character;
    });
  }

  private sortHighlightInfo(highlights: HighlightInfo[]): void {
    highlights.sort((a, b) => {
      const aStart = a.highlight.range.start;
      const bStart = b.highlight.range.start;

      if (aStart.line !== bStart.line) {
        return aStart.line - bStart.line;
      }

      return aStart.character - bStart.character;
    });
  }

  private createHighlightMessage(symbol: Symbol, result: DocumentHighlightResult): string {
    if (result.totalCount === 0) {
      return `No highlights found for "${symbol.name}"`;
    }

    let message = `Found ${result.totalCount} highlight(s) for "${symbol.name}"`;

    if (result.definitionCount > 0) {
      message += ` (${result.definitionCount} definition(s)`;
    }

    if (result.readCount > 0) {
      message += `, ${result.readCount} read(s)`;
    }

    if (result.writeCount > 0) {
      message += `, ${result.writeCount} write(s)`;
    }

    if (result.relatedCount > 0) {
      message += `, ${result.relatedCount} related)`;
    } else if (result.definitionCount > 0 || result.readCount > 0 || result.writeCount > 0) {
      message += ')';
    }

    return message;
  }
}