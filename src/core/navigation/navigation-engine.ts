/**
 * Navigation Engine for Crystal Language Server
 * Provides core navigation functionality: definitions, references, symbols, etc.
 */

import { CrystalDocument } from '../crystal/crystal-document';
import { SymbolTable, Symbol } from '../analysis/symbol-table';
import { TypeInferenceEngine } from '../analysis/type-inference';
import { ASTNode, MethodDefinition, ClassDefinition, ModuleDefinition } from '../crystal/ast';
import { Position, Location } from 'vscode-languageserver-protocol';

import { NavigationContext, NavigationResult } from '../lsp/navigation';

/**
 * Navigation options
 */
export interface NavigationOptions {
  includeDeclaration?: boolean;
  includeReferences?: boolean;
  searchWorkspace?: boolean;
  searchInDependencies?: boolean;
  maxResults?: number;
}

/**
 * Default navigation options
 */
const DEFAULT_NAVIGATION_OPTIONS: Required<NavigationOptions> = {
  includeDeclaration: true,
  includeReferences: true,
  searchWorkspace: false,
  searchInDependencies: false,
  maxResults: 100
};

/**
 * Crystal Navigation Engine
 */
export class NavigationEngine {
  private symbolTable: SymbolTable;
  private typeInference: TypeInferenceEngine;

  constructor(symbolTable: SymbolTable, typeInference: TypeInferenceEngine) {
    this.symbolTable = symbolTable;
    this.typeInference = typeInference;
  }

  /**
   * Find definitions for symbol at position
   */
  async findDefinitions(
    context: NavigationContext,
    options: NavigationOptions = {}
  ): Promise<NavigationResult> {
    const opts = { ...DEFAULT_NAVIGATION_OPTIONS, ...options };
    const result: NavigationResult = { locations: [], links: [], symbols: [] };

    try {
      const symbol = await this.getSymbolAtPosition(context.document, context.position);
      if (!symbol) {
        return result;
      }

      // Find definition locations
      const definitionSymbols = await this.findSymbolDefinitions(symbol, context.document.uri);

      for (const defSymbol of definitionSymbols) {
        if (defSymbol.location) {
          result.locations.push({
            uri: defSymbol.location.uri || context.document.uri,
            range: defSymbol.location.range
          });
        }
      }

      result.message = `Found ${result.locations.length} definition(s) for "${symbol.name}"`;
    } catch (error) {
      console.error('Error finding definitions:', error);
      result.message = `Error finding definitions: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Find type definitions for symbol at position
   */
  async findTypeDefinitions(
    context: NavigationContext,
    options: NavigationOptions = {}
  ): Promise<NavigationResult> {
    const opts = { ...DEFAULT_NAVIGATION_OPTIONS, ...options };
    const result: NavigationResult = { locations: [], links: [], symbols: [] };

    try {
      const symbol = await this.getSymbolAtPosition(context.document, context.position);
      if (!symbol) {
        return result;
      }

      // Find the type of the symbol
      const typeSymbol = await this.findTypeOfSymbol(symbol, context.document.uri);

      if (typeSymbol) {
        const typeDefinitions = await this.findSymbolDefinitions(typeSymbol, context.document.uri);

        for (const typeDef of typeDefinitions) {
          if (typeDef.location) {
            result.locations.push({
              uri: typeDef.location.uri || context.document.uri,
              range: typeDef.location.range
            });
          }
        }
      }

      result.message = result.locations.length > 0
        ? `Found ${result.locations.length} type definition(s) for "${symbol.name}"`
        : `No type definition found for "${symbol.name}"`;
    } catch (error) {
      console.error('Error finding type definitions:', error);
      result.message = `Error finding type definitions: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Find implementations for symbol at position
   */
  async findImplementations(
    context: NavigationContext,
    options: NavigationOptions = {}
  ): Promise<NavigationResult> {
    const opts = { ...DEFAULT_NAVIGATION_OPTIONS, ...options };
    const result: NavigationResult = { locations: [], links: [], symbols: [] };

    try {
      const symbol = await this.getSymbolAtPosition(context.document, context.position);
      if (!symbol) {
        return result;
      }

      // Find implementations based on symbol type
      if (symbol.kind === 'class' || symbol.kind === 'module') {
        const implementations = await this.findTypeImplementations(symbol, context.document.uri);
        for (const impl of implementations) {
          if (impl.location) {
            result.locations.push({
              uri: impl.location.uri || context.document.uri,
              range: impl.location.range
            });
          }
        }
      } else if (symbol.kind === 'method') {
        const implementations = await this.findMethodImplementations(symbol, context.document.uri);
        for (const impl of implementations) {
          if (impl.location) {
            result.locations.push({
              uri: impl.location.uri || context.document.uri,
              range: impl.location.range
            });
          }
        }
      }

      result.message = result.locations.length > 0
        ? `Found ${result.locations.length} implementation(s) for "${symbol.name}"`
        : `No implementations found for "${symbol.name}"`;
    } catch (error) {
      console.error('Error finding implementations:', error);
      result.message = `Error finding implementations: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Find references for symbol at position
   */
  async findReferences(
    context: NavigationContext,
    options: NavigationOptions = {}
  ): Promise<NavigationResult> {
    const opts = { ...DEFAULT_NAVIGATION_OPTIONS, ...options };
    const result: NavigationResult = { locations: [], links: [], symbols: [] };

    try {
      const symbol = await this.getSymbolAtPosition(context.document, context.position);
      if (!symbol) {
        return result;
      }

      // Find references across the document
      const references = await this.findSymbolReferences(symbol, context.document.uri, opts.includeDeclaration);

      for (const ref of references) {
        if (ref.location) {
          result.locations.push({
            uri: ref.location.uri || context.document.uri,
            range: ref.location.range
          });
        }
      }

      // If workspace search is enabled, search other documents
      if (opts.searchWorkspace) {
        const workspaceReferences = await this.findWorkspaceReferences(symbol, opts.includeDeclaration);
        for (const ref of workspaceReferences) {
          if (ref.location) {
            result.locations.push({
              uri: ref.location.uri || '',
              range: ref.location.range
            });
          }
        }
      }

      result.message = `Found ${result.locations.length} reference(s) for "${symbol.name}"`;
    } catch (error) {
      console.error('Error finding references:', error);
      result.message = `Error finding references: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Get document symbols
   */
  async getDocumentSymbols(
    context: NavigationContext,
    options: NavigationOptions = {}
  ): Promise<NavigationResult> {
    const opts = { ...DEFAULT_NAVIGATION_OPTIONS, ...options };
    const result: NavigationResult = { locations: [], links: [], symbols: [] };

    try {
      const symbols = this.symbolTable.getSymbolsInFile(context.document.uri);

      for (const symbol of symbols) {
        if (symbol.location) {
          result.symbols.push({
            name: symbol.name,
            kind: this.getSymbolKind(symbol.kind),
            location: {
              uri: context.document.uri,
              range: symbol.location.range
            },
            containerName: symbol.container
          });
        }
      }

      // Sort symbols by position
      result.symbols.sort((a, b) => {
        const aStart = a.location.range.start;
        const bStart = b.location.range.start;
        return aStart.line === bStart.line
          ? aStart.character - bStart.character
          : aStart.line - bStart.line;
      });

      result.message = `Found ${result.symbols.length} symbol(s) in document`;
    } catch (error) {
      console.error('Error getting document symbols:', error);
      result.message = `Error getting document symbols: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Search workspace symbols
   */
  async searchWorkspaceSymbols(
    query: string,
    options: NavigationOptions = {}
  ): Promise<NavigationResult> {
    const opts = { ...DEFAULT_NAVIGATION_OPTIONS, ...options };
    const result: NavigationResult = { locations: [], links: [], symbols: [] };

    try {
      if (!query.trim()) {
        return result;
      }

      const symbols = this.symbolTable.searchSymbols(query, opts.maxResults);

      for (const symbol of symbols) {
        if (symbol.location) {
          result.symbols.push({
            name: symbol.name,
            kind: this.getSymbolKind(symbol.kind),
            location: {
              uri: symbol.location.uri || '',
              range: symbol.location.range
            },
            containerName: symbol.container
          });
        }
      }

      result.message = result.symbols.length > 0
        ? `Found ${result.symbols.length} symbol(s) matching "${query}"`
        : `No symbols found matching "${query}"`;
    } catch (error) {
      console.error('Error searching workspace symbols:', error);
      result.message = `Error searching workspace symbols: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Check if rename is possible at position
   */
  async canRename(
    context: NavigationContext,
    options: NavigationOptions = {}
  ): Promise<NavigationResult> {
    const opts = { ...DEFAULT_NAVIGATION_OPTIONS, ...options };
    const result: NavigationResult = { locations: [], links: [], symbols: [] };

    try {
      const symbol = await this.getSymbolAtPosition(context.document, context.position);
      if (!symbol) {
        return result;
      }

      // Check if symbol can be renamed
      if (this.canRenameSymbol(symbol)) {
        if (symbol.location) {
          result.locations.push({
            uri: context.document.uri,
            range: symbol.location.range
          });
        }
        result.message = `Can rename "${symbol.name}"`;
      } else {
        result.message = `Cannot rename "${symbol.name}" (${symbol.kind})`;
      }
    } catch (error) {
      console.error('Error checking rename possibility:', error);
      result.message = `Error checking rename: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Perform rename operation
   */
  async performRename(
    context: NavigationContext,
    newName: string,
    options: NavigationOptions = {}
  ): Promise<NavigationResult> {
    const opts = { ...DEFAULT_NAVIGATION_OPTIONS, ...options };
    const result: NavigationResult = { locations: [], links: [], symbols: [] };

    try {
      const symbol = await this.getSymbolAtPosition(context.document, context.position);
      if (!symbol) {
        return result;
      }

      // Validate new name
      if (!this.isValidIdentifier(newName)) {
        result.message = `Invalid identifier name: "${newName}"`;
        return result;
      }

      // Find all references to rename
      const references = await this.findSymbolReferences(symbol, context.document.uri, true);

      for (const ref of references) {
        if (ref.location) {
          result.locations.push({
            uri: ref.location.uri || context.document.uri,
            range: ref.location.range
          });
        }
      }

      // If workspace search is enabled, include workspace references
      if (opts.searchWorkspace) {
        const workspaceReferences = await this.findWorkspaceReferences(symbol, true);
        for (const ref of workspaceReferences) {
          if (ref.location) {
            result.locations.push({
              uri: ref.location.uri || '',
              range: ref.location.range
            });
          }
        }
      }

      result.message = `Ready to rename "${symbol.name}" to "${newName}" (${result.locations.length} location(s))`;
    } catch (error) {
      console.error('Error performing rename:', error);
      result.message = `Error performing rename: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Get document highlights for symbol at position
   */
  async getDocumentHighlights(
    context: NavigationContext,
    options: NavigationOptions = {}
  ): Promise<NavigationResult> {
    const opts = { ...DEFAULT_NAVIGATION_OPTIONS, ...options };
    const result: NavigationResult = { locations: [], links: [], symbols: [] };

    try {
      const symbol = await this.getSymbolAtPosition(context.document, context.position);
      if (!symbol) {
        return result;
      }

      // Find all occurrences in current document
      const occurrences = await this.findSymbolOccurrences(symbol, context.document.uri);

      for (const occ of occurrences) {
        if (occ.location) {
          result.locations.push({
            uri: context.document.uri,
            range: occ.location.range
          });
        }
      }

      result.message = `Found ${result.locations.length} highlight(s) for "${symbol.name}"`;
    } catch (error) {
      console.error('Error getting document highlights:', error);
      result.message = `Error getting document highlights: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Get symbol at position
   */
  async getSymbolAtPosition(document: CrystalDocument, position: Position): Promise<Symbol | null> {
    return this.symbolTable.getSymbolAtPosition(document.uri, position);
  }

  /**
   * Private helper methods
   */

  private async findSymbolDefinitions(symbol: Symbol, uri: string): Promise<Symbol[]> {
    const definitions: Symbol[] = [];

    // Check if symbol itself is a definition
    if (this.isDefinitionSymbol(symbol)) {
      definitions.push(symbol);
    }

    // Search for definition symbols with same name
    const allSymbols = this.symbolTable.getSymbolsInFile(uri);
    for (const s of allSymbols) {
      if (this.isDefinitionSymbol(s) &&
          s.name === symbol.name &&
          this.areRelatedSymbols(symbol, s)) {
        definitions.push(s);
      }
    }

    return definitions;
  }

  private async findTypeOfSymbol(symbol: Symbol, uri: string): Promise<Symbol | null> {
    // Get the type of the symbol using type inference
    const inferredType = this.typeInference.inferType(symbol, uri);
    if (inferredType) {
      // Look for type symbol
      return this.symbolTable.lookupType(inferredType, uri);
    }

    return null;
  }

  private async findTypeImplementations(typeSymbol: Symbol, uri: string): Promise<Symbol[]> {
    const implementations: Symbol[] = [];

    // Find classes that inherit from or include this type
    const allSymbols = this.symbolTable.getAllSymbols();
    for (const symbol of allSymbols) {
      if ((symbol.kind === 'class' || symbol.kind === 'struct') &&
          this.inheritsFrom(symbol, typeSymbol)) {
        implementations.push(symbol);
      }
    }

    return implementations;
  }

  private async findMethodImplementations(methodSymbol: Symbol, uri: string): Promise<Symbol[]> {
    const implementations: Symbol[] = [];

    // Find method overrides in subclasses
    const allSymbols = this.symbolTable.getAllSymbols();
    for (const symbol of allSymbols) {
      if (symbol.kind === 'method' &&
          symbol.name === methodSymbol.name &&
          this.isOverride(symbol, methodSymbol)) {
        implementations.push(symbol);
      }
    }

    return implementations;
  }

  private async findSymbolReferences(symbol: Symbol, uri: string, includeDeclaration: boolean): Promise<Symbol[]> {
    const references: Symbol[] = [];

    // Get all symbols in file
    const allSymbols = this.symbolTable.getSymbolsInFile(uri);

    for (const s of allSymbols) {
      if (s.name === symbol.name && this.areRelatedSymbols(symbol, s)) {
        if (includeDeclaration || !this.isDefinitionSymbol(s)) {
          references.push(s);
        }
      }
    }

    return references;
  }

  private async findWorkspaceReferences(symbol: Symbol, includeDeclaration: boolean): Promise<Symbol[]> {
    const references: Symbol[] = [];

    // Search across all files in workspace
    const allSymbols = this.symbolTable.getAllSymbols();

    for (const s of allSymbols) {
      if (s.name === symbol.name && this.areRelatedSymbols(symbol, s)) {
        if (includeDeclaration || !this.isDefinitionSymbol(s)) {
          references.push(s);
        }
      }
    }

    return references;
  }

  private async findSymbolOccurrences(symbol: Symbol, uri: string): Promise<Symbol[]> {
    const occurrences: Symbol[] = [];

    // Find all symbols with same name in the document
    const allSymbols = this.symbolTable.getSymbolsInFile(uri);
    for (const s of allSymbols) {
      if (s.name === symbol.name) {
        occurrences.push(s);
      }
    }

    return occurrences;
  }

  private isDefinitionSymbol(symbol: Symbol): boolean {
    return ['class', 'module', 'method', 'constant', 'variable'].includes(symbol.kind) &&
           symbol.isDefinition === true;
  }

  private canRenameSymbol(symbol: Symbol): boolean {
    // Don't allow renaming of certain symbol types
    const nonRenamableKinds = ['keyword', 'builtin', 'operator'];
    return !nonRenamableKinds.includes(symbol.kind) &&
           symbol.name !== 'self' &&
           symbol.name !== 'initialize';
  }

  private isValidIdentifier(name: string): boolean {
    // Crystal identifier validation
    return /^[a-zA-Z_][a-zA-Z0-9_!?]*$/.test(name);
  }

  private areRelatedSymbols(symbol1: Symbol, symbol2: Symbol): boolean {
    // Simple relation check - could be enhanced with type checking
    return symbol1.kind === symbol2.kind ||
           (symbol1.kind === 'variable' && symbol2.kind === 'parameter') ||
           (symbol1.kind === 'parameter' && symbol2.kind === 'variable');
  }

  private inheritsFrom(symbol: Symbol, parentType: Symbol): boolean {
    // Check if a class inherits from or includes another type
    return symbol.inherits?.includes(parentType.name) ||
           symbol.includes?.includes(parentType.name);
  }

  private isOverride(symbol: Symbol, baseMethod: Symbol): boolean {
    // Check if method overrides another method
    return symbol.kind === baseMethod.kind &&
           symbol.name === baseMethod.name &&
           symbol.container !== baseMethod.container;
  }

  private getSymbolKind(kind: string): number {
    // LSP SymbolKind mapping
    const kindMap: { [key: string]: number } = {
      'class': 5,
      'method': 6,
      'property': 7,
      'field': 8,
      'constructor': 9,
      'function': 12,
      'variable': 13,
      'constant': 14,
      'module': 2,
      'namespace': 3,
      'enum': 10,
      'interface': 11,
      'struct': 23,
      'event': 24,
      'operator': 25,
      'typeParameter': 16
    };

    return kindMap[kind] || 1; // Default to SymbolKind.File
  }
}