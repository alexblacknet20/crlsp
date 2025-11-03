/**
 * Project-wide Index Infrastructure for Crystal Language Server
 * Provides comprehensive indexing of symbols, definitions, and references across the entire project
 */

import { CrystalSymbol, CrystalDocument, SymbolType, Visibility, Range, Position } from '../types/crystal';
import { DependencyTracker } from './dependency-tracker';

export interface SymbolIndex {
  symbols: Map<string, IndexedSymbol>;
  definitions: Map<string, SymbolLocation[]>;
  references: Map<string, SymbolReference[]>;
  files: Map<string, FileIndex>;
  globalSymbols: Map<string, IndexedSymbol>; // Unqualified symbols
}

export interface IndexedSymbol extends CrystalSymbol {
  id: string;
  fileUri: string;
  qualifiedName: string;
  isExported: boolean;
  tags: Set<string>;
  documentation?: string;
  deprecationMessage?: string;
}

export interface SymbolLocation {
  uri: string;
  range: Range;
  symbolId: string;
  containerName?: string;
}

export interface SymbolReference {
  uri: string;
  range: Range;
  symbolId: string;
  context: string;
  isDefinition: boolean;
}

export interface FileIndex {
  uri: string;
  symbols: Map<string, IndexedSymbol>;
  exports: Map<string, IndexedSymbol>;
  imports: Map<string, string[]>; // Import name -> symbol IDs
  lastModified: number;
  version: number;
}

export interface IndexQuery {
  name?: string;
  pattern?: string;
  type?: SymbolType;
  visibility?: Visibility;
  fileUri?: string;
  exportedOnly?: boolean;
  includePrivate?: boolean;
}

export interface IndexOptions {
  enableFullTextSearch?: boolean;
  maxIndexSize?: number;
  enableSymbolCaching?: boolean;
  enableReferenceTracking?: boolean;
}

export class ProjectIndex {
  private index: SymbolIndex;
  private options: Required<IndexOptions>;
  private dependencyTracker: DependencyTracker;
  private changeListeners = new Set<() => void>();

  constructor(dependencyTracker: DependencyTracker, options: IndexOptions = {}) {
    this.dependencyTracker = dependencyTracker;
    this.options = {
      enableFullTextSearch: options.enableFullTextSearch || true,
      maxIndexSize: options.maxIndexSize || 50 * 1024 * 1024, // 50MB
      enableSymbolCaching: options.enableSymbolCaching || true,
      enableReferenceTracking: options.enableReferenceTracking || true
    };

    this.index = {
      symbols: new Map(),
      definitions: new Map(),
      references: new Map(),
      files: new Map(),
      globalSymbols: new Map()
    };
  }

  /**
   * Index a document and update the project index
   */
  indexDocument(document: CrystalDocument): void {
    const uri = document.uri;
    const existingFileIndex = this.index.files.get(uri);

    // Remove existing symbols for this file
    if (existingFileIndex) {
      this.removeFileSymbols(uri);
    }

    // Create new file index
    const fileIndex: FileIndex = {
      uri,
      symbols: new Map(),
      exports: new Map(),
      imports: new Map(),
      lastModified: Date.now(),
      version: document.version
    };

    // Process symbols from document
    if (document.symbols) {
      this.processDocumentSymbols(document, fileIndex);
    }

    // Update file index
    this.index.files.set(uri, fileIndex);

    // Notify listeners
    this.notifyChange();

    console.log(`[ProjectIndex] Indexed document: ${uri} (${fileIndex.symbols.size} symbols)`);
  }

  /**
   * Remove a document from the index
   */
  removeDocument(uri: string): void {
    this.removeFileSymbols(uri);
    this.index.files.delete(uri);
    this.notifyChange();
    console.log(`[ProjectIndex] Removed document from index: ${uri}`);
  }

  /**
   * Search for symbols by query
   */
  searchSymbols(query: IndexQuery): IndexedSymbol[] {
    let results: IndexedSymbol[] = [];

    // Filter by file if specified
    const searchSpace = query.fileUri
      ? Array.from(this.index.files.get(query.fileUri)?.symbols.values() || [])
      : Array.from(this.index.symbols.values());

    // Apply filters
    for (const symbol of searchSpace) {
      if (this.matchesQuery(symbol, query)) {
        results.push(symbol);
      }
    }

    // Sort by relevance
    results.sort((a, b) => this.calculateRelevance(a, query) - this.calculateRelevance(b, query));

    return results;
  }

  /**
   * Get symbol by qualified name
   */
  getSymbol(qualifiedName: string): IndexedSymbol | undefined {
    return this.index.symbols.get(qualifiedName);
  }

  /**
   * Get symbols by simple name (unqualified)
   */
  getSymbolsByName(name: string): IndexedSymbol[] {
    return Array.from(this.index.symbols.values()).filter(symbol => symbol.name === name);
  }

  /**
   * Get symbol at position in document
   */
  getSymbolAtPosition(uri: string, position: Position): IndexedSymbol | undefined {
    const fileIndex = this.index.files.get(uri);
    if (!fileIndex) {
      return undefined;
    }

    for (const symbol of fileIndex.symbols.values()) {
      if (this.isPositionInRange(position, symbol.location)) {
        return symbol;
      }
    }

    return undefined;
  }

  /**
   * Get definitions for a symbol
   */
  getDefinitions(symbolId: string): SymbolLocation[] {
    return this.index.definitions.get(symbolId) || [];
  }

  /**
   * Get references for a symbol
   */
  getReferences(symbolId: string): SymbolReference[] {
    return this.index.references.get(symbolId) || [];
  }

  /**
   * Get all exported symbols from a file
   */
  getExports(uri: string): IndexedSymbol[] {
    const fileIndex = this.index.files.get(uri);
    return fileIndex ? Array.from(fileIndex.exports.values()) : [];
  }

  /**
   * Get symbols accessible from a document (including imports)
   */
  getAccessibleSymbols(uri: string): IndexedSymbol[] {
    const fileIndex = this.index.files.get(uri);
    if (!fileIndex) {
      return [];
    }

    const accessible = new Set<IndexedSymbol>();

    // Add symbols from current file
    for (const symbol of fileIndex.symbols.values()) {
      accessible.add(symbol);
    }

    // Add imported symbols
    for (const [importName, symbolIds] of fileIndex.imports) {
      for (const symbolId of symbolIds) {
        const symbol = this.index.symbols.get(symbolId);
        if (symbol) {
          accessible.add(symbol);
        }
      }
    }

    return Array.from(accessible);
  }

  /**
   * Find symbols with similar names (fuzzy search)
   */
  findSimilarSymbols(name: string, maxResults: number = 10): Array<{ symbol: IndexedSymbol; score: number }> {
    const candidates = Array.from(this.index.symbols.values());
    const results: Array<{ symbol: IndexedSymbol; score: number }> = [];

    for (const symbol of candidates) {
      const score = this.calculateSimilarity(name, symbol.name);
      if (score > 0.3) { // Threshold for similarity
        results.push({ symbol, score });
      }
    }

    return results
      .sort((a, b) => b.score - a.score)
      .slice(0, maxResults)
      .map(item => item.symbol);
  }

  /**
   * Get workspace symbols matching a query
   */
  getWorkspaceSymbols(query: string): IndexedSymbol[] {
    if (!query.trim()) {
      // Return all exported symbols for empty query
      return Array.from(this.index.symbols.values()).filter(symbol => symbol.isExported);
    }

    const searchQuery: IndexQuery = {
      pattern: query,
      exportedOnly: true
    };

    return this.searchSymbols(searchQuery);
  }

  /**
   * Get symbol hierarchy information
   */
  getSymbolHierarchy(symbolId: string): {
    symbol: IndexedSymbol;
    container?: IndexedSymbol;
    children: IndexedSymbol[];
    parentTypes: IndexedSymbol[];
  } | null {
    const symbol = this.index.symbols.get(symbolId);
    if (!symbol) {
      return null;
    }

    const container = symbol.container ? this.index.symbols.get(symbol.container.id) : undefined;
    const children = Array.from(this.index.symbols.values()).filter(s => s.container?.id === symbolId);

    // Find parent types (inheritance)
    const parentTypes: IndexedSymbol[] = [];
    // This would need type system integration to work properly

    return {
      symbol,
      container,
      children,
      parentTypes
    };
  }

  /**
   * Get index statistics
   */
  getStats(): {
    totalSymbols: number;
    totalFiles: number;
    totalDefinitions: number;
    totalReferences: number;
    exportedSymbols: number;
    symbolsByType: Record<SymbolType, number>;
    indexSize: number;
  } {
    const symbolsByType: Record<string, number> = {};

    for (const symbol of this.index.symbols.values()) {
      symbolsByType[symbol.type] = (symbolsByType[symbol.type] || 0) + 1;
    }

    const totalDefinitions = Array.from(this.index.definitions.values())
      .reduce((sum, defs) => sum + defs.length, 0);

    const totalReferences = Array.from(this.index.references.values())
      .reduce((sum, refs) => sum + refs.length, 0);

    const exportedSymbols = Array.from(this.index.symbols.values())
      .filter(symbol => symbol.isExported).length;

    return {
      totalSymbols: this.index.symbols.size,
      totalFiles: this.index.files.size,
      totalDefinitions,
      totalReferences,
      exportedSymbols,
      symbolsByType: symbolsByType as Record<SymbolType, number>,
      indexSize: this.estimateIndexSize()
    };
  }

  /**
   * Clear the entire index
   */
  clear(): void {
    this.index.symbols.clear();
    this.index.definitions.clear();
    this.index.references.clear();
    this.index.files.clear();
    this.index.globalSymbols.clear();
    this.notifyChange();
  }

  /**
   * Subscribe to index changes
   */
  onChange(listener: () => void): () => void {
    this.changeListeners.add(listener);
    return () => this.changeListeners.delete(listener);
  }

  /**
   * Private helper methods
   */

  private processDocumentSymbols(document: CrystalDocument, fileIndex: FileIndex): void {
    if (!document.symbols) return;

    // Process all symbols in the document
    const allSymbols = this.collectAllSymbols(document.symbols);

    for (const symbol of allSymbols) {
      const indexedSymbol = this.createIndexedSymbol(symbol, document.uri);
      const symbolId = indexedSymbol.id;

      // Add to file index
      fileIndex.symbols.set(symbolId, indexedSymbol);

      // Add to global index
      this.index.symbols.set(symbolId, indexedSymbol);

      // Add to definitions
      if (!this.index.definitions.has(symbolId)) {
        this.index.definitions.set(symbolId, []);
      }
      this.index.definitions.get(symbolId)!.push({
        uri: document.uri,
        range: symbol.location,
        symbolId,
        containerName: symbol.container?.name
      });

      // Add to exports if visible
      if (symbol.visibility === Visibility.PUBLIC) {
        fileIndex.exports.set(symbolId, indexedSymbol);
        indexedSymbol.isExported = true;
      }

      // Add to global symbols for unqualified access
      if (symbol.type === SymbolType.CLASS || symbol.type === SymbolType.MODULE) {
        this.index.globalSymbols.set(symbol.name, indexedSymbol);
      }
    }

    // Process imports (would need to be extracted from document analysis)
    this.processImports(document, fileIndex);
  }

  private collectAllSymbols(symbols: any): CrystalSymbol[] {
    const result: CrystalSymbol[] = [];

    const collect = (symbolList: any) => {
      if (!symbolList) return;

      for (const symbol of symbolList) {
        result.push(symbol);
        // Recursively collect nested symbols if they exist
        if (symbol.children) {
          collect(symbol.children);
        }
      }
    };

    collect(symbols.symbols?.values() || []);
    return result;
  }

  private createIndexedSymbol(symbol: CrystalSymbol, fileUri: string): IndexedSymbol {
    const id = this.generateSymbolId(symbol, fileUri);
    const qualifiedName = this.generateQualifiedName(symbol, fileUri);

    return {
      ...symbol,
      id,
      fileUri,
      qualifiedName,
      isExported: false,
      tags: new Set()
    };
  }

  private generateSymbolId(symbol: CrystalSymbol, fileUri: string): string {
    // Create unique ID based on location and name
    const location = symbol.location;
    return `${fileUri}:${location.start.line}:${location.start.column}:${symbol.name}`;
  }

  private generateQualifiedName(symbol: CrystalSymbol, fileUri: string): string {
    // Generate qualified name based on container hierarchy
    const parts = [symbol.name];

    let current = symbol.container;
    while (current) {
      parts.unshift(current.name);
      current = current.container;
    }

    return parts.join('::');
  }

  private processImports(document: CrystalDocument, fileIndex: FileIndex): void {
    // This would be implemented based on actual import analysis
    // For now, it's a placeholder
    fileIndex.imports.clear();
  }

  private removeFileSymbols(uri: string): void {
    const fileIndex = this.index.files.get(uri);
    if (!fileIndex) return;

    // Remove symbols from global index
    for (const symbolId of fileIndex.symbols.keys()) {
      this.index.symbols.delete(symbolId);
      this.index.definitions.delete(symbolId);
      this.index.references.delete(symbolId);
    }

    // Remove from global symbols
    for (const symbol of fileIndex.symbols.values()) {
      if (this.index.globalSymbols.get(symbol.name)?.id === symbol.id) {
        this.index.globalSymbols.delete(symbol.name);
      }
    }
  }

  private matchesQuery(symbol: IndexedSymbol, query: IndexQuery): boolean {
    // Name filter
    if (query.name && symbol.name !== query.name) {
      return false;
    }

    // Pattern filter
    if (query.pattern && !this.matchesPattern(symbol.name, query.pattern)) {
      return false;
    }

    // Type filter
    if (query.type && symbol.type !== query.type) {
      return false;
    }

    // Visibility filter
    if (query.visibility && symbol.visibility !== query.visibility) {
      return false;
    }

    // Export filter
    if (query.exportedOnly && !symbol.isExported) {
      return false;
    }

    // Private filter
    if (!query.includePrivate && symbol.visibility === Visibility.PRIVATE) {
      return false;
    }

    return true;
  }

  private matchesPattern(name: string, pattern: string): boolean {
    if (!this.options.enableFullTextSearch) {
      return name.toLowerCase().includes(pattern.toLowerCase());
    }

    // Simple fuzzy matching
    const nameLower = name.toLowerCase();
    const patternLower = pattern.toLowerCase();

    let patternIndex = 0;
    for (let i = 0; i < nameLower.length && patternIndex < patternLower.length; i++) {
      if (nameLower[i] === patternLower[patternIndex]) {
        patternIndex++;
      }
    }

    return patternIndex === patternLower.length;
  }

  private calculateRelevance(symbol: IndexedSymbol, query: IndexQuery): number {
    let score = 0;

    // Exact name match gets highest score
    if (query.name && symbol.name === query.name) {
      score += 100;
    }

    // Name starts with pattern gets high score
    if (query.pattern && symbol.name.toLowerCase().startsWith(query.pattern.toLowerCase())) {
      score += 50;
    }

    // Exported symbols get higher score
    if (symbol.isExported) {
      score += 10;
    }

    // Public symbols get higher score
    if (symbol.visibility === Visibility.PUBLIC) {
      score += 5;
    }

    return score;
  }

  private calculateSimilarity(str1: string, str2: string): number {
    // Simple Levenshtein distance based similarity
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;

    if (longer.length === 0) return 1.0;

    const distance = this.levenshteinDistance(longer, shorter);
    return (longer.length - distance) / longer.length;
  }

  private levenshteinDistance(str1: string, str2: string): number {
    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) {
      matrix[0][i] = i;
    }

    for (let j = 0; j <= str2.length; j++) {
      matrix[j][0] = j;
    }

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1, // deletion
          matrix[j - 1][i] + 1, // insertion
          matrix[j - 1][i - 1] + indicator // substitution
        );
      }
    }

    return matrix[str2.length][str1.length];
  }

  private isPositionInRange(position: Position, range: Range): boolean {
    return (
      position.line > range.start.line ||
      (position.line === range.start.line && position.character >= range.start.character)
    ) && (
      position.line < range.end.line ||
      (position.line === range.end.line && position.character <= range.end.character)
    );
  }

  private estimateIndexSize(): number {
    // Rough estimation in bytes
    let size = 0;

    for (const symbol of this.index.symbols.values()) {
      size += JSON.stringify(symbol).length * 2; // Approximate UTF-16 byte size
    }

    return size;
  }

  private notifyChange(): void {
    for (const listener of this.changeListeners) {
      try {
        listener();
      } catch (error) {
        console.error('[ProjectIndex] Error in change listener:', error);
      }
    }
  }
}