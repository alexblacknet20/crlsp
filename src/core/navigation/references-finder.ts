/**
 * References Finder for Crystal Language Server
 * Provides find-all-references functionality with comprehensive analysis
 */

import { CrystalDocument } from '../crystal/crystal-document';
import { SymbolTable, Symbol } from '../analysis/symbol-table';
import { SymbolResolutionEngine, ResolutionContext, ResolutionResult } from './symbol-resolution';
import { Location, Position, Range, ReferenceContext } from 'vscode-languageserver-protocol';

/**
 * Reference finding options
 */
export interface ReferencesOptions {
  includeDeclaration?: boolean;
  includeReadReferences?: boolean;
  includeWriteReferences?: boolean;
  searchWorkspace?: boolean;
  includeDependencies?: boolean;
  groupByFile?: boolean;
  includeContext?: boolean;
  maxResults?: number;
}

/**
 * Default references options
 */
const DEFAULT_REFERENCES_OPTIONS: Required<ReferencesOptions> = {
  includeDeclaration: true,
  includeReadReferences: true,
  includeWriteReferences: true,
  searchWorkspace: true,
  includeDependencies: false,
  groupByFile: false,
  includeContext: false,
  maxResults: 100
};

/**
 * Reference information
 */
export interface Reference {
  location: Location;
  symbol: Symbol;
  context: string;
  lineContent: string;
  referenceType: 'read' | 'write' | 'declaration' | 'unknown';
  confidence: number;
}

/**
 * File-grouped references
 */
export interface FileReferences {
  uri: string;
  references: Reference[];
  totalCount: number;
}

/**
 * References result
 */
export interface ReferencesResult {
  references: Reference[];
  fileGroups: FileReferences[];
  declarationCount: number;
  readCount: number;
  writeCount: number;
  totalFiles: number;
  totalCount: number;
  message?: string;
}

/**
 * Crystal References Finder
 */
export class ReferencesFinder {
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
   * Find all references for symbol at position
   */
  async findReferences(
    document: CrystalDocument,
    position: Position,
    lspContext?: ReferenceContext,
    options: ReferencesOptions = {}
  ): Promise<ReferencesResult> {
    const opts = { ...DEFAULT_REFERENCES_OPTIONS, ...options };

    // Override includeDeclaration from LSP context if provided
    if (lspContext?.includeDeclaration !== undefined) {
      opts.includeDeclaration = lspContext.includeDeclaration;
    }

    const result: ReferencesResult = {
      references: [],
      fileGroups: [],
      declarationCount: 0,
      readCount: 0,
      writeCount: 0,
      totalFiles: 0,
      totalCount: 0
    };

    try {
      // Resolve symbol at position
      const resolutionContext: ResolutionContext = {
        document,
        position,
        searchWorkspace: opts.searchWorkspace,
        includeDependencies: opts.includeDependencies
      };

      const resolution = await this.symbolResolver.resolveSymbol(resolutionContext);
      if (!resolution.symbol) {
        result.message = 'No symbol found at position';
        return result;
      }

      // Find references
      result.references = await this.findAllReferences(resolution.symbol, resolutionContext, opts);

      // Categorize references
      this.categorizeReferences(result.references, result);

      // Group by file if requested
      if (opts.groupByFile) {
        result.fileGroups = this.groupReferencesByFile(result.references);
        result.totalFiles = result.fileGroups.length;
      } else {
        result.totalFiles = new Set(result.references.map(r => r.location.uri)).size;
      }

      // Limit results
      if (opts.maxResults && result.references.length > opts.maxResults) {
        result.references = result.references.slice(0, opts.maxResults);
      }

      // Add context if requested
      if (opts.includeContext) {
        await this.addReferenceContext(result.references);
      }

      result.message = this.createReferencesMessage(resolution.symbol, result);
    } catch (error) {
      console.error('Error finding references:', error);
      result.message = `Error finding references: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Find references for symbol by name
   */
  async findReferencesByName(
    document: CrystalDocument,
    symbolName: string,
    options: ReferencesOptions = {}
  ): Promise<ReferencesResult> {
    const opts = { ...DEFAULT_REFERENCES_OPTIONS, ...options };
    const result: ReferencesResult = {
      references: [],
      fileGroups: [],
      declarationCount: 0,
      readCount: 0,
      writeCount: 0,
      totalFiles: 0,
      totalCount: 0
    };

    try {
      // Look up symbol by name
      const symbol = this.symbolTable.lookupSymbol(symbolName, document.uri);
      if (!symbol) {
        result.message = `Symbol "${symbolName}" not found`;
        return result;
      }

      // Use symbol's location as position for resolution context
      const position = symbol.location?.range?.start || { line: 0, character: 0 };

      const resolutionContext: ResolutionContext = {
        document,
        position,
        searchWorkspace: opts.searchWorkspace,
        includeDependencies: opts.includeDependencies
      };

      // Find references
      result.references = await this.findAllReferences(symbol, resolutionContext, opts);

      // Categorize references
      this.categorizeReferences(result.references, result);

      // Group by file if requested
      if (opts.groupByFile) {
        result.fileGroups = this.groupReferencesByFile(result.references);
        result.totalFiles = result.fileGroups.length;
      } else {
        result.totalFiles = new Set(result.references.map(r => r.location.uri)).size;
      }

      // Add context if requested
      if (opts.includeContext) {
        await this.addReferenceContext(result.references);
      }

      result.message = this.createReferencesMessage(symbol, result);
    } catch (error) {
      console.error('Error finding references by name:', error);
      result.message = `Error finding references for "${symbolName}": ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Find references in specific file
   */
  async findReferencesInFile(
    document: CrystalDocument,
    symbolName: string,
    options: ReferencesOptions = {}
  ): Promise<ReferencesResult> {
    const opts = { ...DEFAULT_REFERENCES_OPTIONS, ...options };
    opts.searchWorkspace = false; // Force to current file only

    const result: ReferencesResult = {
      references: [],
      fileGroups: [],
      declarationCount: 0,
      readCount: 0,
      writeCount: 0,
      totalFiles: 0,
      totalCount: 0
    };

    try {
      // Look up symbol by name
      const symbol = this.symbolTable.lookupSymbol(symbolName, document.uri);
      if (!symbol) {
        result.message = `Symbol "${symbolName}" not found in file`;
        return result;
      }

      // Find references in current file only
      const symbolsInFile = this.symbolTable.getSymbolsInFile(document.uri);

      for (const s of symbolsInFile) {
        if (s.name === symbolName && this.areCompatibleSymbols(symbol, s)) {
          const reference = await this.createReference(s, document.uri, opts);
          if (reference) {
            result.references.push(reference);
          }
        }
      }

      // Categorize references
      this.categorizeReferences(result.references, result);

      // Group by file (only one file)
      if (opts.groupByFile && result.references.length > 0) {
        result.fileGroups = [{
          uri: document.uri,
          references: result.references,
          totalCount: result.references.length
        }];
        result.totalFiles = 1;
      }

      // Add context if requested
      if (opts.includeContext) {
        await this.addReferenceContext(result.references);
      }

      result.message = this.createReferencesMessage(symbol, result);
    } catch (error) {
      console.error('Error finding references in file:', error);
      result.message = `Error finding references in file: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Get reference statistics
   */
  async getReferenceStatistics(
    document: CrystalDocument,
    position: Position
  ): Promise<{
    totalReferences: number;
    filesWithReferences: number;
    declarations: number;
    reads: number;
    writes: number;
  }> {
    try {
      const result = await this.findReferences(document, position, {
        includeDeclaration: true,
        includeReadReferences: true,
        includeWriteReferences: true,
        searchWorkspace: true,
        groupByFile: true
      });

      return {
        totalReferences: result.totalCount,
        filesWithReferences: result.totalFiles,
        declarations: result.declarationCount,
        reads: result.readCount,
        writes: result.writeCount
      };
    } catch (error) {
      console.error('Error getting reference statistics:', error);
      return {
        totalReferences: 0,
        filesWithReferences: 0,
        declarations: 0,
        reads: 0,
        writes: 0
      };
    }
  }

  /**
   * Private helper methods
   */

  private async findAllReferences(
    symbol: Symbol,
    context: ResolutionContext,
    options: Required<ReferencesOptions>
  ): Promise<Reference[]> {
    const references: Reference[] = [];

    try {
      // Search in current file first
      const currentFileReferences = await this.findReferencesInDocument(
        symbol,
        context.document.uri,
        options
      );
      references.push(...currentFileReferences);

      // Search workspace if requested
      if (options.searchWorkspace) {
        const workspaceReferences = await this.findReferencesInWorkspace(
          symbol,
          context,
          options
        );
        references.push(...workspaceReferences);
      }

      // Search dependencies if requested
      if (options.includeDependencies) {
        const dependencyReferences = await this.findReferencesInDependencies(
          symbol,
          context,
          options
        );
        references.push(...dependencyReferences);
      }

      // Remove duplicates
      const uniqueReferences = this.removeDuplicateReferences(references);

      // Sort references by position
      uniqueReferences.sort((a, b) => {
        if (a.location.uri !== b.location.uri) {
          return a.location.uri.localeCompare(b.location.uri);
        }

        const aLine = a.location.range.start.line;
        const bLine = b.location.range.start.line;
        if (aLine !== bLine) {
          return aLine - bLine;
        }

        return a.location.range.start.character - b.location.range.start.character;
      });

      return uniqueReferences;
    } catch (error) {
      console.error('Error finding all references:', error);
      return [];
    }
  }

  private async findReferencesInDocument(
    symbol: Symbol,
    documentUri: string,
    options: Required<ReferencesOptions>
  ): Promise<Reference[]> {
    const references: Reference[] = [];

    try {
      const symbolsInDocument = this.symbolTable.getSymbolsInFile(documentUri);

      for (const s of symbolsInDocument) {
        if (s.name === symbol.name && this.areCompatibleSymbols(symbol, s)) {
          const reference = await this.createReference(s, documentUri, options);
          if (reference) {
            references.push(reference);
          }
        }
      }
    } catch (error) {
      console.error('Error finding references in document:', error);
    }

    return references;
  }

  private async findReferencesInWorkspace(
    symbol: Symbol,
    context: ResolutionContext,
    options: Required<ReferencesOptions>
  ): Promise<Reference[]> {
    const references: Reference[] = [];

    try {
      const allSymbols = this.symbolTable.getAllSymbols();

      for (const s of allSymbols) {
        if (s.name === symbol.name &&
            s.location?.uri !== context.document.uri &&
            this.areCompatibleSymbols(symbol, s)) {

          const reference = await this.createReference(s, s.location?.uri || '', options);
          if (reference) {
            references.push(reference);
          }
        }
      }
    } catch (error) {
      console.error('Error finding references in workspace:', error);
    }

    return references;
  }

  private async findReferencesInDependencies(
    symbol: Symbol,
    context: ResolutionContext,
    options: Required<ReferencesOptions>
  ): Promise<Reference[]> {
    // Placeholder for dependency reference finding
    // This would integrate with Crystal's shard system
    return [];
  }

  private async createReference(
    symbol: Symbol,
    documentUri: string,
    options: Required<ReferencesOptions>
  ): Promise<Reference | null> {
    if (!symbol.location) {
      return null;
    }

    const referenceType = this.determineReferenceType(symbol);

    // Filter based on reference type
    if (!this.shouldIncludeReference(referenceType, options)) {
      return null;
    }

    // Get line content
    const lineContent = await this.getLineContent(documentUri, symbol.location.range.start.line);

    return {
      location: {
        uri: documentUri,
        range: symbol.location.range
      },
      symbol,
      context: '', // Will be filled later if requested
      lineContent: lineContent || '',
      referenceType,
      confidence: this.calculateReferenceConfidence(symbol)
    };
  }

  private determineReferenceType(symbol: Symbol): 'read' | 'write' | 'declaration' | 'unknown' {
    if (symbol.isDefinition) {
      return 'declaration';
    }

    // Determine read vs write based on symbol kind and context
    if (symbol.kind === 'variable' || symbol.kind === 'parameter') {
      // This would need more sophisticated analysis
      // For now, default to read
      return 'read';
    }

    if (symbol.kind === 'method') {
      return 'read';
    }

    return 'unknown';
  }

  private shouldIncludeReference(
    referenceType: 'read' | 'write' | 'declaration' | 'unknown',
    options: Required<ReferencesOptions>
  ): boolean {
    switch (referenceType) {
      case 'declaration':
        return options.includeDeclaration;
      case 'read':
        return options.includeReadReferences;
      case 'write':
        return options.includeWriteReferences;
      case 'unknown':
        return options.includeReadReferences || options.includeWriteReferences;
    }
  }

  private async getLineContent(documentUri: string, lineNumber: number): Promise<string | null> {
    try {
      // This would be provided by the document manager
      // Placeholder implementation
      return null;
    } catch (error) {
      console.error('Error getting line content:', error);
      return null;
    }
  }

  private calculateReferenceConfidence(symbol: Symbol): number {
    let confidence = 0.5;

    // Higher confidence for definitions
    if (symbol.isDefinition) {
      confidence += 0.3;
    }

    // Higher confidence for public symbols
    if (!symbol.isPrivate) {
      confidence += 0.2;
    }

    return Math.min(confidence, 1.0);
  }

  private categorizeReferences(references: Reference[], result: ReferencesResult): void {
    result.declarationCount = references.filter(r => r.referenceType === 'declaration').length;
    result.readCount = references.filter(r => r.referenceType === 'read').length;
    result.writeCount = references.filter(r => r.referenceType === 'write').length;
    result.totalCount = references.length;
  }

  private groupReferencesByFile(references: Reference[]): FileReferences[] {
    const groups: { [uri: string]: Reference[] } = {};

    for (const reference of references) {
      const uri = reference.location.uri;
      if (!groups[uri]) {
        groups[uri] = [];
      }
      groups[uri].push(reference);
    }

    const fileGroups: FileReferences[] = [];
    for (const [uri, refs] of Object.entries(groups)) {
      fileGroups.push({
        uri,
        references: refs,
        totalCount: refs.length
      });
    }

    return fileGroups.sort((a, b) => a.uri.localeCompare(b.uri));
  }

  private async addReferenceContext(references: Reference[]): Promise<void> {
    for (const reference of references) {
      // This would extract context around the reference
      // For now, leave context empty
      reference.context = '';
    }
  }

  private removeDuplicateReferences(references: Reference[]): Reference[] {
    const seen = new Set<string>();
    const unique: Reference[] = [];

    for (const reference of references) {
      const key = `${reference.location.uri}:${reference.location.range.start.line}:${reference.location.range.start.character}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(reference);
      }
    }

    return unique;
  }

  private areCompatibleSymbols(symbol1: Symbol, symbol2: Symbol): boolean {
    return symbol1.kind === symbol2.kind ||
           (symbol1.kind === 'variable' && symbol2.kind === 'parameter') ||
           (symbol1.kind === 'parameter' && symbol2.kind === 'variable');
  }

  private createReferencesMessage(symbol: Symbol, result: ReferencesResult): string {
    if (result.totalCount === 0) {
      return `No references found for "${symbol.name}"`;
    }

    let message = `Found ${result.totalCount} reference(s) for "${symbol.name}"`;

    if (result.declarationCount > 0) {
      message += ` (${result.declarationCount} declaration(s)`;
    }

    if (result.readCount > 0) {
      message += `, ${result.readCount} read(s)`;
    }

    if (result.writeCount > 0) {
      message += `, ${result.writeCount} write(s)`;
    }

    if (result.declarationCount > 0 || result.readCount > 0 || result.writeCount > 0) {
      message += ')';
    }

    message += ` in ${result.totalFiles} file(s)`;

    return message;
  }

  /**
   * Convert internal result to LSP format
   */
  toLSPResult(result: ReferencesResult): Location[] | null {
    if (result.references.length === 0) {
      return null;
    }

    return result.references.map(r => r.location);
  }
}