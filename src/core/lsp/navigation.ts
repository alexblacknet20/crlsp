/**
 * Navigation Handler for Crystal Language Server
 * Provides LSP navigation capabilities: go to definition, find references, etc.
 */

import {
  Location,
  DefinitionParams,
  DefinitionLink,
  ReferencesParams,
  DocumentSymbolParams,
  WorkspaceSymbolParams,
  LocationLink,
  Range,
  Position,
  TextDocumentIdentifier,
  SymbolInformation
} from 'vscode-languageserver-protocol';

import { CrystalDocument } from '../crystal/crystal-document';
import { SymbolTable, Symbol } from '../analysis/symbol-table';
import { NavigationEngine } from '../navigation/navigation-engine';

/**
 * Navigation request context
 */
export interface NavigationContext {
  document: CrystalDocument;
  position: Position;
  wordAtPosition?: string;
  includeDeclaration?: boolean;
}

/**
 * Result of navigation operation
 */
export interface NavigationResult {
  locations: Location[];
  links: DefinitionLink[];
  symbols: SymbolInformation[];
  message?: string;
}

/**
 * Crystal Navigation Handler
 */
export class NavigationHandler {
  private navigationEngine: NavigationEngine;

  constructor(navigationEngine: NavigationEngine) {
    this.navigationEngine = navigationEngine;
  }

  /**
   * Handle textDocument/definition request
   */
  async handleDefinition(params: DefinitionParams): Promise<Location | Location[] | DefinitionLink[] | null> {
    try {
      const context = await this.createNavigationContext(params.textDocument, params.position);
      if (!context) {
        return null;
      }

      const result = await this.navigationEngine.findDefinitions(context);

      if (result.links.length > 0) {
        return result.links as DefinitionLink[];
      }

      return result.locations.length > 0 ? result.locations : null;
    } catch (error) {
      console.error('Error handling definition request:', error);
      return null;
    }
  }

  /**
   * Handle textDocument/typeDefinition request
   */
  async handleTypeDefinition(params: DefinitionParams): Promise<Location | Location[] | DefinitionLink[] | null> {
    try {
      const context = await this.createNavigationContext(params.textDocument, params.position);
      if (!context) {
        return null;
      }

      const result = await this.navigationEngine.findTypeDefinitions(context);

      if (result.links.length > 0) {
        return result.links as DefinitionLink[];
      }

      return result.locations.length > 0 ? result.locations : null;
    } catch (error) {
      console.error('Error handling type definition request:', error);
      return null;
    }
  }

  /**
   * Handle textDocument/implementation request
   */
  async handleImplementation(params: DefinitionParams): Promise<Location | Location[] | DefinitionLink[] | null> {
    try {
      const context = await this.createNavigationContext(params.textDocument, params.position);
      if (!context) {
        return null;
      }

      const result = await this.navigationEngine.findImplementations(context);

      if (result.links.length > 0) {
        return result.links as DefinitionLink[];
      }

      return result.locations.length > 0 ? result.locations : null;
    } catch (error) {
      console.error('Error handling implementation request:', error);
      return null;
    }
  }

  /**
   * Handle textDocument/references request
   */
  async handleReferences(params: ReferencesParams): Promise<Location[] | null> {
    try {
      const context = await this.createNavigationContext(
        params.textDocument,
        params.position,
        params.context.includeDeclaration
      );
      if (!context) {
        return null;
      }

      const result = await this.navigationEngine.findReferences(context);
      return result.locations.length > 0 ? result.locations : null;
    } catch (error) {
      console.error('Error handling references request:', error);
      return null;
    }
  }

  /**
   * Handle textDocument/documentSymbol request
   */
  async handleDocumentSymbols(params: DocumentSymbolParams): Promise<SymbolInformation[] | null> {
    try {
      const context = await this.createNavigationContext(params.textDocument);
      if (!context) {
        return null;
      }

      const result = await this.navigationEngine.getDocumentSymbols(context);
      return result.symbols.length > 0 ? result.symbols : null;
    } catch (error) {
      console.error('Error handling document symbols request:', error);
      return null;
    }
  }

  /**
   * Handle workspace/symbol request
   */
  async handleWorkspaceSymbols(params: WorkspaceSymbolParams): Promise<SymbolInformation[] | null> {
    try {
      const result = await this.navigationEngine.searchWorkspaceSymbols(params.query);
      return result.symbols.length > 0 ? result.symbols : null;
    } catch (error) {
      console.error('Error handling workspace symbols request:', error);
      return null;
    }
  }

  /**
   * Handle textDocument/prepareRename request (check if rename is possible)
   */
  async prepareRename(params: DefinitionParams): Promise<{ range: Range; placeholder: string } | null> {
    try {
      const context = await this.createNavigationContext(params.textDocument, params.position);
      if (!context) {
        return null;
      }

      const result = await this.navigationEngine.canRename(context);
      if (result.locations.length > 0) {
        const location = result.locations[0];
        return {
          range: location.range,
          placeholder: context.wordAtPosition || ''
        };
      }

      return null;
    } catch (error) {
      console.error('Error handling prepare rename request:', error);
      return null;
    }
  }

  /**
   * Handle textDocument/rename request
   */
  async handleRename(params: any): Promise<{ [uri: string]: any } | null> {
    try {
      const context = await this.createNavigationContext(params.textDocument, params.position);
      if (!context) {
        return null;
      }

      const result = await this.navigationEngine.performRename(context, params.newName);

      // Convert to LSP workspace edit format
      const workspaceEdit: { [uri: string]: any } = {};
      for (const location of result.locations) {
        const uri = location.uri;
        if (!workspaceEdit[uri]) {
          workspaceEdit[uri] = [];
        }

        workspaceEdit[uri].push({
          range: location.range,
          newText: params.newName
        });
      }

      return Object.keys(workspaceEdit).length > 0 ? workspaceEdit : null;
    } catch (error) {
      console.error('Error handling rename request:', error);
      return null;
    }
  }

  /**
   * Handle textDocument/documentHighlight request
   */
  async handleDocumentHighlight(params: any): Promise<any[] | null> {
    try {
      const context = await this.createNavigationContext(params.textDocument, params.position);
      if (!context) {
        return null;
      }

      const result = await this.navigationEngine.getDocumentHighlights(context);

      // Convert to LSP DocumentHighlight format
      return result.locations.map(location => ({
        range: location.range,
        kind: this.getHighlightKind(location)
      }));
    } catch (error) {
      console.error('Error handling document highlight request:', error);
      return null;
    }
  }

  /**
   * Get navigation capabilities
   */
  getCapabilities(): any {
    return {
      definitionProvider: {
        workDoneProgress: false,
        resolveProvider: false
      },
      typeDefinitionProvider: {
        workDoneProgress: false,
        resolveProvider: false
      },
      implementationProvider: {
        workDoneProgress: false,
        resolveProvider: false
      },
      referencesProvider: {
        workDoneProgress: false
      },
      documentSymbolProvider: {
        workDoneProgress: false,
        resolveProvider: false,
        hierarchicalDocumentSymbolSupport: true
      },
      workspaceSymbolProvider: {
        workDoneProgress: false,
        resolveProvider: false
      },
      renameProvider: {
        workDoneProgress: false,
        prepareProvider: true
      },
      documentHighlightProvider: {
        workDoneProgress: false
      }
    };
  }

  /**
   * Get symbol at position
   */
  async getSymbolAtPosition(
    document: CrystalDocument,
    position: Position
  ): Promise<Symbol | null> {
    return this.navigationEngine.getSymbolAtPosition(document, position);
  }

  /**
   * Get word at position
   */
  async getWordAtPosition(
    document: CrystalDocument,
    position: Position
  ): Promise<string | null> {
    const offset = document.offsetAt(position);
    const content = document.getText();

    // Find word boundaries
    let start = offset;
    let end = offset;

    // Crystal identifier pattern: alphanumeric + underscore
    const identifierPattern = /[a-zA-Z0-9_!?]/;

    while (start > 0 && identifierPattern.test(content[start - 1])) {
      start--;
    }

    while (end < content.length && identifierPattern.test(content[end])) {
      end++;
    }

    if (start < end) {
      return content.substring(start, end);
    }

    return null;
  }

  /**
   * Create navigation context from LSP parameters
   */
  private async createNavigationContext(
    textDocument: TextDocumentIdentifier,
    position: Position,
    includeDeclaration: boolean = false
  ): Promise<NavigationContext | null> {
    try {
      const document = await this.getDocument(textDocument.uri);
      if (!document) {
        return null;
      }

      const wordAtPosition = await this.getWordAtPosition(document, position);

      return {
        document,
        position,
        wordAtPosition,
        includeDeclaration
      };
    } catch (error) {
      console.error('Error creating navigation context:', error);
      return null;
    }
  }

  /**
   * Get document by URI
   * This would be implemented by the document manager
   */
  private async getDocument(uri: string): Promise<CrystalDocument | null> {
    // Implementation depends on document manager
    // This is a placeholder that would be injected or provided
    return null;
  }

  /**
   * Convert navigation result to highlight kind
   */
  private getHighlightKind(location: Location): number {
    // LSP DocumentHighlightKind enum values
    // Text = 1, Read = 2, Write = 3
    // For now, default to Text
    return 1;
  }

  /**
   * Convert symbol to location
   */
  private symbolToLocation(symbol: Symbol): Location | null {
    if (!symbol.location) {
      return null;
    }

    return {
      uri: symbol.location.uri || '',
      range: symbol.location.range || {
        start: { line: 0, character: 0 },
        end: { line: 0, character: 0 }
      }
    };
  }

  /**
   * Convert symbol to location link
   */
  private symbolToLocationLink(symbol: Symbol): DefinitionLink | null {
    if (!symbol.location) {
      return null;
    }

    return {
      targetUri: symbol.location.uri || '',
      targetRange: symbol.location.range || {
        start: { line: 0, character: 0 },
        end: { line: 0, character: 0 }
      },
      targetSelectionRange: symbol.location.range || {
        start: { line: 0, character: 0 },
        end: { line: 0, character: 0 }
      }
    };
  }

  /**
   * Convert symbol to symbol information
   */
  private symbolToSymbolInformation(symbol: Symbol, uri: string): SymbolInformation | null {
    if (!symbol.location) {
      return null;
    }

    return {
      name: symbol.name,
      kind: this.getSymbolKind(symbol.kind),
      location: {
        uri,
        range: symbol.location.range || {
          start: { line: 0, character: 0 },
          end: { line: 0, character: 0 }
        }
      },
      containerName: symbol.container
    };
  }

  /**
   * Convert internal symbol kind to LSP symbol kind
   */
  private getSymbolKind(kind: string): number {
    // LSP SymbolKind enum values (partial mapping)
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