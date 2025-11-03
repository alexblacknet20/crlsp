/**
 * Definition Provider for Crystal Language Server
 * Provides go-to-definition functionality with intelligent symbol resolution
 */

import { CrystalDocument } from '../crystal/crystal-document';
import { SymbolTable, Symbol } from '../analysis/symbol-table';
import { SymbolResolutionEngine, ResolutionContext, ResolutionResult } from './symbol-resolution';
import { NavigationEngine, NavigationContext } from './navigation-engine';
import { Location, DefinitionLink, Position, Range } from 'vscode-languageserver-protocol';

/**
 * Definition options
 */
export interface DefinitionOptions {
  includeTypeDefinitions?: boolean;
  includeMultipleDefinitions?: boolean;
  includePrivateDefinitions?: boolean;
  searchInDependencies?: boolean;
  maxResults?: number;
}

/**
 * Default definition options
 */
const DEFAULT_DEFINITION_OPTIONS: Required<DefinitionOptions> = {
  includeTypeDefinitions: true,
  includeMultipleDefinitions: true,
  includePrivateDefinitions: false,
  searchInDependencies: false,
  maxResults: 10
};

/**
 * Definition result
 */
export interface DefinitionResult {
  locations: Location[];
  links: DefinitionLink[];
  primaryDefinition?: Location | DefinitionLink;
  alternativeDefinitions: (Location | DefinitionLink)[];
  typeDefinitions: Location[];
  message?: string;
  confidence: number;
}

/**
 * Crystal Definition Provider
 */
export class DefinitionProvider {
  private symbolTable: SymbolTable;
  private symbolResolver: SymbolResolutionEngine;
  private navigationEngine: NavigationEngine;

  constructor(
    symbolTable: SymbolTable,
    symbolResolver: SymbolResolutionEngine,
    navigationEngine: NavigationEngine
  ) {
    this.symbolTable = symbolTable;
    this.symbolResolver = symbolResolver;
    this.navigationEngine = navigationEngine;
  }

  /**
   * Get definition at position
   */
  async getDefinition(
    document: CrystalDocument,
    position: Position,
    options: DefinitionOptions = {}
  ): Promise<DefinitionResult> {
    const opts = { ...DEFAULT_DEFINITION_OPTIONS, ...options };
    const result: DefinitionResult = {
      locations: [],
      links: [],
      alternativeDefinitions: [],
      typeDefinitions: [],
      confidence: 0
    };

    try {
      // Resolve symbol at position
      const resolutionContext: ResolutionContext = {
        document,
        position,
        searchWorkspace: true,
        includeDependencies: opts.searchInDependencies
      };

      const resolution = await this.symbolResolver.resolveSymbol(resolutionContext);
      if (!resolution.symbol) {
        result.message = 'No symbol found at position';
        return result;
      }

      result.confidence = resolution.confidence;

      // Find primary definition
      const primaryDefinitions = await this.findPrimaryDefinitions(resolution.symbol, resolutionContext, opts);

      if (primaryDefinitions.length > 0) {
        result.primaryDefinition = primaryDefinitions[0];
        result.locations.push(primaryDefinitions[0] as Location);

        if (opts.includeMultipleDefinitions && primaryDefinitions.length > 1) {
          result.alternativeDefinitions.push(...primaryDefinitions.slice(1));
          result.locations.push(...primaryDefinitions.slice(1) as Location[]);
        }
      }

      // Find type definitions if requested
      if (opts.includeTypeDefinitions) {
        const typeDefinitions = await this.findTypeDefinitions(resolution, resolutionContext, opts);
        result.typeDefinitions.push(...typeDefinitions);
        result.locations.push(...typeDefinitions);
      }

      // Create definition links if multiple locations
      if (result.locations.length > 1) {
        result.links = await this.createDefinitionLinks(result.locations, resolution.symbol);
      }

      // Limit results
      if (opts.maxResults && result.locations.length > opts.maxResults) {
        result.locations = result.locations.slice(0, opts.maxResults);
        result.links = result.links.slice(0, opts.maxResults);
      }

      result.message = this.createDefinitionMessage(resolution, result);
    } catch (error) {
      console.error('Error getting definition:', error);
      result.message = `Error getting definition: ${error instanceof Error ? error.message : 'Unknown error'}`;
      result.confidence = 0;
    }

    return result;
  }

  /**
   * Get definition for symbol by name
   */
  async getDefinitionByName(
    document: CrystalDocument,
    symbolName: string,
    options: DefinitionOptions = {}
  ): Promise<DefinitionResult> {
    const opts = { ...DEFAULT_DEFINITION_OPTIONS, ...options };
    const result: DefinitionResult = {
      locations: [],
      links: [],
      alternativeDefinitions: [],
      typeDefinitions: [],
      confidence: 0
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
        searchWorkspace: true,
        includeDependencies: opts.searchInDependencies
      };

      const resolution = await this.symbolResolver.resolveSymbol(resolutionContext);
      result.confidence = resolution.confidence;

      // Find definitions
      const definitions = await this.findPrimaryDefinitions(symbol, resolutionContext, opts);

      if (definitions.length > 0) {
        result.primaryDefinition = definitions[0];
        result.locations.push(...definitions);

        if (opts.includeMultipleDefinitions && definitions.length > 1) {
          result.alternativeDefinitions.push(...definitions.slice(1));
        }
      }

      // Find type definitions
      if (opts.includeTypeDefinitions) {
        const typeDefinitions = await this.findTypeDefinitions(resolution, resolutionContext, opts);
        result.typeDefinitions.push(...typeDefinitions);
        result.locations.push(...typeDefinitions);
      }

      // Create definition links
      if (result.locations.length > 1) {
        result.links = await this.createDefinitionLinks(result.locations, symbol);
      }

      result.message = this.createDefinitionMessage(resolution, result);
    } catch (error) {
      console.error('Error getting definition by name:', error);
      result.message = `Error getting definition for "${symbolName}": ${error instanceof Error ? error.message : 'Unknown error'}`;
      result.confidence = 0;
    }

    return result;
  }

  /**
   * Get all definitions for a symbol (including overloads)
   */
  async getAllDefinitions(
    document: CrystalDocument,
    position: Position,
    options: DefinitionOptions = {}
  ): Promise<DefinitionResult> {
    const opts = { ...DEFAULT_DEFINITION_OPTIONS, ...options };

    // Override to always include multiple definitions
    const allOptions = { ...opts, includeMultipleDefinitions: true, maxResults: undefined };

    return this.getDefinition(document, position, allOptions);
  }

  /**
   * Check if position has a definition
   */
  async hasDefinition(
    document: CrystalDocument,
    position: Position
  ): Promise<boolean> {
    try {
      const symbol = this.symbolTable.getSymbolAtPosition(document.uri, position);
      return symbol !== null;
    } catch (error) {
      console.error('Error checking for definition:', error);
      return false;
    }
  }

  /**
   * Get definition preview (first few lines)
   */
  async getDefinitionPreview(
    document: CrystalDocument,
    position: Position,
    maxLines: number = 5
  ): Promise<string | null> {
    try {
      const result = await this.getDefinition(document, position);

      if (result.primaryDefinition) {
        const location = result.primaryDefinition as Location;
        const defDocument = await this.getDocument(location.uri);

        if (defDocument) {
          const range = location.range;
          const lines = defDocument.getText().split('\n');

          const startLine = Math.max(0, range.start.line - Math.floor(maxLines / 2));
          const endLine = Math.min(lines.length, startLine + maxLines);

          return lines.slice(startLine, endLine).join('\n');
        }
      }

      return null;
    } catch (error) {
      console.error('Error getting definition preview:', error);
      return null;
    }
  }

  /**
   * Private helper methods
   */

  private async findPrimaryDefinitions(
    symbol: Symbol,
    context: ResolutionContext,
    options: Required<DefinitionOptions>
  ): Promise<Location[]> {
    const definitions: Location[] = [];

    try {
      // Look for definition symbols with same name
      const allSymbols = this.symbolTable.getAllSymbols();

      for (const s of allSymbols) {
        if (this.isDefinitionCandidate(s, symbol) &&
            this.shouldIncludeDefinition(s, options)) {

          if (s.location) {
            definitions.push({
              uri: s.location.uri || context.document.uri,
              range: s.location.range
            });
          }
        }
      }

      // Sort by relevance (current file first, then by scope)
      definitions.sort((a, b) => {
        const aCurrentFile = a.uri === context.document.uri ? 0 : 1;
        const bCurrentFile = b.uri === context.document.uri ? 0 : 1;

        if (aCurrentFile !== bCurrentFile) {
          return aCurrentFile - bCurrentFile;
        }

        return 0;
      });
    } catch (error) {
      console.error('Error finding primary definitions:', error);
    }

    return definitions;
  }

  private async findTypeDefinitions(
    resolution: ResolutionResult,
    context: ResolutionContext,
    options: Required<DefinitionOptions>
  ): Promise<Location[]> {
    const typeDefinitions: Location[] = [];

    try {
      if (resolution.type && resolution.type.location) {
        typeDefinitions.push({
          uri: resolution.type.location.uri || context.document.uri,
          range: resolution.type.location.range
        });
      }

      // Also check for class/module definitions if symbol is a type
      if (resolution.symbol && ['class', 'module', 'struct', 'enum'].includes(resolution.symbol.kind)) {
        const typeSymbol = this.symbolTable.lookupType(resolution.symbol.name, context.document.uri);
        if (typeSymbol && typeSymbol.location) {
          typeDefinitions.push({
            uri: typeSymbol.location.uri || context.document.uri,
            range: typeSymbol.location.range
          });
        }
      }
    } catch (error) {
      console.error('Error finding type definitions:', error);
    }

    return typeDefinitions;
  }

  private async createDefinitionLinks(
    locations: Location[],
    symbol: Symbol
  ): Promise<DefinitionLink[]> {
    const links: DefinitionLink[] = [];

    for (const location of locations) {
      links.push({
        targetUri: location.uri,
        targetRange: location.range,
        targetSelectionRange: location.range,
        originSelectionRange: symbol.location?.range
      });
    }

    return links;
  }

  private isDefinitionCandidate(candidate: Symbol, original: Symbol): boolean {
    return candidate.name === original.name &&
           candidate.isDefinition &&
           this.areCompatibleDefinitionTypes(candidate.kind, original.kind);
  }

  private areCompatibleDefinitionTypes(candidateKind: string, originalKind: string): boolean {
    // Compatible type pairs for definitions
    const compatibleTypes: { [key: string]: string[] } = {
      'variable': ['variable', 'constant', 'parameter'],
      'constant': ['constant', 'variable'],
      'parameter': ['parameter', 'variable'],
      'method': ['method'],
      'function': ['function', 'method'],
      'class': ['class', 'struct'],
      'struct': ['struct', 'class'],
      'module': ['module'],
      'enum': ['enum']
    };

    return compatibleTypes[originalKind]?.includes(candidateKind) ||
           candidateKind === originalKind;
  }

  private shouldIncludeDefinition(symbol: Symbol, options: Required<DefinitionOptions>): boolean {
    // Filter private definitions if not requested
    if (symbol.isPrivate && !options.includePrivateDefinitions) {
      return false;
    }

    return true;
  }

  private createDefinitionMessage(resolution: ResolutionResult, result: DefinitionResult): string {
    if (result.locations.length === 0) {
      return `No definition found for "${resolution.symbol?.name}"`;
    }

    const locationText = result.locations.length === 1 ? 'definition' : 'definitions';
    let message = `Found ${result.locations.length} ${locationText} for "${resolution.symbol?.name}"`;

    if (result.typeDefinitions.length > 0) {
      message += ` (${result.typeDefinitions.length} type definition(s))`;
    }

    if (result.confidence < 0.5) {
      message += ' (low confidence)';
    }

    return message;
  }

  private async getDocument(uri: string): Promise<CrystalDocument | null> {
    // This would be provided by the document manager
    // Placeholder implementation
    return null;
  }

  /**
   * Convert internal result to LSP format
   */
  toLSPResult(result: DefinitionResult): Location | Location[] | DefinitionLink[] | null {
    if (result.links.length > 0) {
      return result.links as DefinitionLink[];
    }

    if (result.locations.length === 0) {
      return null;
    }

    if (result.locations.length === 1) {
      return result.locations[0];
    }

    return result.locations;
  }
}