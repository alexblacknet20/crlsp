/**
 * Symbol Table Implementation for Crystal Language
 * Manages symbols, scopes, and name resolution during semantic analysis
 */

import { CrystalSymbol, SymbolType, Visibility, Location, Range, Position } from '../../types/crystal';
import { CrystalNode } from '../../types/crystal';

export interface ScopeInfo {
  id: string;
  parent?: ScopeInfo;
  symbols: Map<string, CrystalSymbol>;
  kind: 'class' | 'module' | 'method' | 'block' | 'top-level';
  startLocation: Location;
  endLocation?: Location;
  isClosed: boolean;
}

export interface SymbolResolution {
  symbol: CrystalSymbol;
  scope: ScopeInfo;
  path: string[];
  isQualified: boolean;
  importPath?: string;
}

export interface ImportInfo {
  name: string;
  source: string;
  symbols: string[];
  alias?: string;
  isRelative: boolean;
  location: Range;
}

export interface SymbolTableOptions {
  enableImports?: boolean;
  enableInheritance?: boolean;
  enableMixins?: boolean;
  caseSensitive?: boolean;
}

export class SymbolTable {
  private rootScope: ScopeInfo;
  private currentScope: ScopeInfo;
  private scopes: Map<string, ScopeInfo>;
  private imports: Map<string, ImportInfo>;
  private resolutionCache: Map<string, SymbolResolution | null>;
  private options: Required<SymbolTableOptions>;
  private scopeIdCounter: number = 0;

  constructor(options: SymbolTableOptions = {}) {
    this.options = {
      enableImports: options.enableImports || true,
      enableInheritance: options.enableInheritance || true,
      enableMixins: options.enableMixins || true,
      caseSensitive: options.caseSensitive !== false // Default to case sensitive
    };

    this.scopes = new Map();
    this.imports = new Map();
    this.resolutionCache = new Map();

    // Create root scope
    this.rootScope = this.createScope('top-level', { line: 0, column: 0, index: 0 });
    this.currentScope = this.rootScope;
  }

  /**
   * Create a new scope
   */
  createScope(kind: ScopeInfo['kind'], startLocation: Location, parent?: ScopeInfo): ScopeInfo {
    const scope: ScopeInfo = {
      id: this.generateScopeId(),
      parent: parent || this.currentScope,
      symbols: new Map(),
      kind,
      startLocation,
      isClosed: false
    };

    this.scopes.set(scope.id, scope);
    return scope;
  }

  /**
   * Enter a new scope
   */
  enterScope(scope: ScopeInfo): void {
    this.currentScope = scope;
  }

  /**
   * Exit the current scope
   */
  exitScope(endLocation?: Location): ScopeInfo {
    if (this.currentScope === this.rootScope) {
      throw new Error('Cannot exit root scope');
    }

    this.currentScope.isClosed = true;
    if (endLocation) {
      this.currentScope.endLocation = endLocation;
    }

    const exitedScope = this.currentScope;
    this.currentScope = this.currentScope.parent!;
    return exitedScope;
  }

  /**
   * Add a symbol to the current scope
   */
  addSymbol(symbol: CrystalSymbol): void {
    const key = this.getSymbolKey(symbol.name);

    // Check for name conflicts
    if (this.currentScope.symbols.has(key)) {
      const existing = this.currentScope.symbols.get(key)!;
      if (existing.location.start.line === symbol.location.start.line &&
          existing.location.start.column === symbol.location.start.column) {
        // Same location, likely a redefinition during analysis
        this.currentScope.symbols.set(key, symbol);
      } else {
        // Different location, this is a name conflict
        throw new Error(`Symbol '${symbol.name}' already defined in scope at line ${existing.location.start.line + 1}, column ${existing.location.start.column + 1}`);
      }
    } else {
      this.currentScope.symbols.set(key, symbol);
    }

    // Clear resolution cache since we added a new symbol
    this.resolutionCache.clear();
  }

  /**
   * Find a symbol by name in the current or parent scopes
   */
  findSymbol(name: string, location?: Location): SymbolResolution | null {
    const key = this.getSymbolKey(name);
    const cacheKey = `${key}:${this.currentScope.id}:${location?.line || 0}:${location?.column || 0}`;

    // Check cache first
    if (this.resolutionCache.has(cacheKey)) {
      return this.resolutionCache.get(cacheKey)!;
    }

    // Search in current scope and parent scopes
    let current: ScopeInfo | undefined = this.currentScope;
    const path: string[] = [];

    while (current) {
      if (current.symbols.has(key)) {
        const symbol = current.symbols.get(key)!;
        const resolution: SymbolResolution = {
          symbol,
          scope: current,
          path: [...path].reverse(),
          isQualified: false
        };

        this.resolutionCache.set(cacheKey, resolution);
        return resolution;
      }

      if (current.parent) {
        path.push(current.id);
      }
      current = current.parent;
    }

    // Check imports if enabled
    if (this.options.enableImports) {
      const importedSymbol = this.findImportedSymbol(name);
      if (importedSymbol) {
        this.resolutionCache.set(cacheKey, importedSymbol);
        return importedSymbol;
      }
    }

    this.resolutionCache.set(cacheKey, null);
    return null;
  }

  /**
   * Find symbols by type
   */
  findSymbolsByType(type: SymbolType): CrystalSymbol[] {
    const symbols: CrystalSymbol[] = [];

    for (const scope of this.scopes.values()) {
      for (const symbol of scope.symbols.values()) {
        if (symbol.type === type) {
          symbols.push(symbol);
        }
      }
    }

    return symbols;
  }

  /**
   * Find symbols at a specific position
   */
  findSymbolAtPosition(position: Position): CrystalSymbol | null {
    // Find the scope that contains this position
    const containingScope = this.findScopeAtPosition(position);
    if (!containingScope) {
      return null;
    }

    // Search for symbols at this position in the containing scope and its parents
    let current: ScopeInfo | undefined = containingScope;

    while (current) {
      for (const symbol of current.symbols.values()) {
        if (this.isPositionInRange(position, symbol.location)) {
          return symbol;
        }
      }
      current = current.parent;
    }

    return null;
  }

  /**
   * Resolve a qualified name (e.g., "Module::Class.method")
   */
  resolveQualifiedName(qualifiedName: string): SymbolResolution | null {
    const parts = qualifiedName.split('::');
    if (parts.length === 1) {
      return this.findSymbol(parts[0]);
    }

    // Start with the first part
    let resolution = this.findSymbol(parts[0]);
    if (!resolution) {
      return null;
    }

    // Navigate through the qualified parts
    for (let i = 1; i < parts.length; i++) {
      const part = parts[i];
      const nextSymbol = this.findSymbolInScope(resolution.symbol, part);

      if (!nextSymbol) {
        return null;
      }

      resolution = {
        symbol: nextSymbol.symbol,
        scope: nextSymbol.scope,
        path: [...resolution.path, part],
        isQualified: true
      };
    }

    resolution.path = parts;
    return resolution;
  }

  /**
   * Add an import to the symbol table
   */
  addImport(importInfo: ImportInfo): void {
    const key = importInfo.name;
    this.imports.set(key, importInfo);
    this.resolutionCache.clear();
  }

  /**
   * Check if a name is accessible from the current scope
   */
  isAccessible(symbol: CrystalSymbol, fromScope: ScopeInfo = this.currentScope): boolean {
    // Public symbols are always accessible
    if (symbol.visibility === Visibility.PUBLIC) {
      return true;
    }

    // Private symbols are only accessible within the same scope
    if (symbol.visibility === Visibility.PRIVATE) {
      return this.isSymbolInScope(symbol, fromScope);
    }

    // Protected symbols are accessible within the same class hierarchy
    if (symbol.visibility === Visibility.PROTECTED) {
      return this.isInSameClassHierarchy(symbol, fromScope);
    }

    return false;
  }

  /**
   * Get all symbols in a scope (including inherited)
   */
  getScopeSymbols(scope: ScopeInfo, includeInherited: boolean = true): CrystalSymbol[] {
    const symbols = Array.from(scope.symbols.values());

    if (includeInherited && this.options.enableInheritance) {
      // Add inherited symbols from parent classes/modules
      const inheritedSymbols = this.getInheritedSymbols(scope);
      symbols.push(...inheritedSymbols);
    }

    if (includeInherited && this.options.enableMixins) {
      // Add symbols from mixed-in modules
      const mixedInSymbols = this.getMixedInSymbols(scope);
      symbols.push(...mixedInSymbols);
    }

    return symbols;
  }

  /**
   * Get the current scope
   */
  getCurrentScope(): ScopeInfo {
    return this.currentScope;
  }

  /**
   * Get the root scope
   */
  getRootScope(): ScopeInfo {
    return this.rootScope;
  }

  /**
   * Get all scopes
   */
  getAllScopes(): ScopeInfo[] {
    return Array.from(this.scopes.values());
  }

  /**
   * Get all imports
   */
  getAllImports(): ImportInfo[] {
    return Array.from(this.imports.values());
  }

  /**
   * Clear the symbol table
   */
  clear(): void {
    this.scopes.clear();
    this.imports.clear();
    this.resolutionCache.clear();
    this.currentScope = this.rootScope;
    this.rootScope.symbols.clear();
  }

  /**
   * Get symbol table statistics
   */
  getStats(): {
    totalScopes: number;
    totalSymbols: number;
    totalImports: number;
    symbolsByType: Record<SymbolType, number>;
    symbolsByVisibility: Record<Visibility, number>;
    scopeTypes: Record<string, number>;
  } {
    const symbolsByType: Record<string, number> = {};
    const symbolsByVisibility: Record<string, number> = {};
    const scopeTypes: Record<string, number> = {};

    let totalSymbols = 0;

    for (const scope of this.scopes.values()) {
      scopeTypes[scope.kind] = (scopeTypes[scope.kind] || 0) + 1;

      for (const symbol of scope.symbols.values()) {
        totalSymbols++;
        symbolsByType[symbol.type] = (symbolsByType[symbol.type] || 0) + 1;
        symbolsByVisibility[symbol.visibility] = (symbolsByVisibility[symbol.visibility] || 0) + 1;
      }
    }

    return {
      totalScopes: this.scopes.size,
      totalSymbols,
      totalImports: this.imports.size,
      symbolsByType: symbolsByType as Record<SymbolType, number>,
      symbolsByVisibility: symbolsByVisibility as Record<Visibility, number>,
      scopeTypes
    };
  }

  /**
   * Private helper methods
   */

  private generateScopeId(): string {
    return `scope_${++this.scopeIdCounter}`;
  }

  private getSymbolKey(name: string): string {
    return this.options.caseSensitive ? name : name.toLowerCase();
  }

  private isPositionInRange(position: Position, range: Range): boolean {
    const pos = position;
    const start = range.start;
    const end = range.end;

    return (
      pos.line > start.line ||
      (pos.line === start.line && pos.column >= start.column)
    ) && (
      pos.line < end.line ||
      (pos.line === end.line && pos.column <= end.column)
    );
  }

  private findScopeAtPosition(position: Position): ScopeInfo | null {
    for (const scope of this.scopes.values()) {
      const end = scope.endLocation || { line: Number.MAX_VALUE, column: Number.MAX_VALUE, index: Number.MAX_VALUE };

      if (
        position.line >= scope.startLocation.line &&
        position.line <= end.line &&
        (position.line > scope.startLocation.line || position.column >= scope.startLocation.column) &&
        (position.line < end.line || position.column <= end.column)
      ) {
        return scope;
      }
    }

    return null;
  }

  private findImportedSymbol(name: string): SymbolResolution | null {
    for (const importInfo of this.imports.values()) {
      if (importInfo.symbols.includes(name) || importInfo.name === name) {
        // Create a synthetic symbol for the imported symbol
        const symbol: CrystalSymbol = {
          id: `imported_${name}_${Date.now()}`,
          name: importInfo.alias || name,
          type: SymbolType.MODULE, // Default type, would be refined in practice
          location: importInfo.location,
          visibility: Visibility.PUBLIC
        };

        return {
          symbol,
          scope: this.rootScope,
          path: [importInfo.source],
          isQualified: true,
          importPath: importInfo.source
        };
      }
    }

    return null;
  }

  private findSymbolInScope(container: CrystalSymbol, name: string): SymbolResolution | null {
    // This would need access to the scope that contains the container symbol
    // For now, return a placeholder implementation
    return null;
  }

  private isSymbolInScope(symbol: CrystalSymbol, scope: ScopeInfo): boolean {
    let current: ScopeInfo | undefined = scope;

    while (current) {
      const key = this.getSymbolKey(symbol.name);
      if (current.symbols.has(key)) {
        const existing = current.symbols.get(key)!;
        return existing.id === symbol.id;
      }
      current = current.parent;
    }

    return false;
  }

  private isInSameClassHierarchy(symbol: CrystalSymbol, fromScope: ScopeInfo): boolean {
    // This would need to track class relationships
    // For now, return false as a conservative default
    return false;
  }

  private getInheritedSymbols(scope: ScopeInfo): CrystalSymbol[] {
    // This would need to resolve parent classes and collect their symbols
    // For now, return empty array
    return [];
  }

  private getMixedInSymbols(scope: ScopeInfo): CrystalSymbol[] {
    // This would need to resolve mixed-in modules and collect their symbols
    // For now, return empty array
    return [];
  }
}

/**
 * Scope manager for convenient scope handling
 */
export class ScopeManager {
  private symbolTable: SymbolTable;
  private scopeStack: ScopeInfo[] = [];

  constructor(symbolTable: SymbolTable) {
    this.symbolTable = symbolTable;
  }

  /**
   * Enter a new scope
   */
  enterScope(kind: ScopeInfo['kind'], startLocation: Location): void {
    const scope = this.symbolTable.createScope(kind, startLocation);
    this.symbolTable.enterScope(scope);
    this.scopeStack.push(scope);
  }

  /**
   * Exit the current scope
   */
  exitScope(endLocation?: Location): ScopeInfo {
    const exited = this.symbolTable.exitScope(endLocation);
    this.scopeStack.pop();
    return exited;
  }

  /**
   * Get the current scope depth
   */
  getDepth(): number {
    return this.scopeStack.length;
  }

  /**
   * Check if we're in a specific scope type
   */
  isInScope(kind: ScopeInfo['kind']): boolean {
    return this.scopeStack.some(scope => scope.kind === kind);
  }

  /**
   * Get the nearest scope of a specific type
   */
  getNearestScope(kind: ScopeInfo['kind']): ScopeInfo | undefined {
    for (let i = this.scopeStack.length - 1; i >= 0; i--) {
      if (this.scopeStack[i].kind === kind) {
        return this.scopeStack[i];
      }
    }
    return undefined;
  }

  /**
   * Get all active scopes
   */
  getActiveScopes(): ScopeInfo[] {
    return [...this.scopeStack];
  }
}