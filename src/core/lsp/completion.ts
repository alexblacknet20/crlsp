/**
 * LSP Completion Provider for Crystal Language Server
 * Handles textDocument/completion requests and provides intelligent code completion
 */

import {
  CompletionParams,
  CompletionList,
  CompletionItem,
  CompletionItemKind,
  InsertTextFormat,
  Position,
  TextEdit,
  Range,
  MarkupContent,
  MarkupKind
} from '../../types/lsp';
import {
  CrystalDocument,
  CrystalSymbol,
  CrystalNode,
  CrystalType,
  SymbolType,
  Visibility,
  Position as CrystalPosition
} from '../../types/crystal';
import { Connection } from 'vscode-languageserver';
import { CompletionEngine } from '../completion/completion-engine';
import { CompletionRanker } from '../completion/completion-ranker';

export interface CompletionOptions {
  enableSnippets?: boolean;
  enableDocumentation?: boolean;
  maxResults?: number;
  includePrivate?: boolean;
  includeStdlib?: boolean;
  triggerCharacters?: string[];
}

export interface CompletionContext {
  document: CrystalDocument;
  position: Position;
  triggerKind: number;
  triggerCharacter?: string;
  wordAtPosition?: string;
  lineContent?: string;
  currentScope?: string;
  importContext?: string[];
}

export interface CompletionResult {
  items: CompletionItem[];
  isIncomplete: boolean;
  processingTime: number;
  context: CompletionContext;
}

export class LSPCompletionProvider {
  private connection: Connection;
  private options: Required<CompletionOptions>;
  private completionEngine: CompletionEngine;
  private completionRanker: CompletionRanker;

  constructor(
    connection: Connection,
    completionEngine: CompletionEngine,
    completionRanker: CompletionRanker,
    options: CompletionOptions = {}
  ) {
    this.connection = connection;
    this.options = {
      enableSnippets: options.enableSnippets !== false,
      enableDocumentation: options.enableDocumentation !== false,
      maxResults: options.maxResults || 50,
      includePrivate: options.includePrivate || false,
      includeStdlib: options.includeStdlib !== false,
      triggerCharacters: options.triggerCharacters || ['.', '@', '#', '<', '"', "'", '/', '$']
    };

    this.completionEngine = completionEngine;
    this.completionRanker = completionRanker;
  }

  /**
   * Handle completion request
   */
  async handleCompletion(params: CompletionParams): Promise<CompletionList> {
    const startTime = Date.now();

    try {
      // Build completion context
      const context = await this.buildCompletionContext(params);

      // Get completions from engine
      const rawCompletions = await this.completionEngine.getCompletions(context);

      // Rank and filter completions
      const rankedCompletions = this.completionRanker.rankCompletions(rawCompletions, context);

      // Limit results
      const limitedCompletions = rankedCompletions.slice(0, this.options.maxResults);

      // Convert to LSP format
      const completionItems = limitedCompletions.map(completion =>
        this.convertToLSPCompletionItem(completion, context)
      );

      const processingTime = Date.now() - startTime;
      const isIncomplete = limitedCompletions.length < rawCompletions.length;

      console.log(
        `[CompletionProvider] Generated ${completionItems.length} completions ` +
        `for ${context.document.uri} in ${processingTime}ms`
      );

      return {
        isIncomplete,
        items: completionItems
      };

    } catch (error) {
      console.error('[CompletionProvider] Error handling completion request:', error);
      return {
        isIncomplete: false,
        items: []
      };
    }
  }

  /**
   * Handle completion item resolution (for additional data)
   */
  async resolveCompletionItem(item: CompletionItem): Promise<CompletionItem> {
    try {
      // Resolve additional data like documentation
      if (item.data && typeof item.data === 'object') {
        const resolvedItem = await this.completionEngine.resolveCompletion(item.data);

        if (resolvedItem.documentation && !item.documentation) {
          item.documentation = this.formatDocumentation(resolvedItem.documentation);
        }

        if (resolvedItem.detail && !item.detail) {
          item.detail = resolvedItem.detail;
        }
      }

      return item;
    } catch (error) {
      console.error('[CompletionProvider] Error resolving completion item:', error);
      return item;
    }
  }

  /**
   * Get completion provider capabilities
   */
  getCapabilities() {
    return {
      resolveProvider: true,
      triggerCharacters: this.options.triggerCharacters,
      completionItem: {
        labelDetailsSupport: true,
        documentationFormat: [MarkupKind.Markdown],
        resolveSupport: {
          properties: ['documentation', 'detail', 'additionalTextEdits']
        }
      }
    };
  }

  /**
   * Update completion options
   */
  updateOptions(options: Partial<CompletionOptions>): void {
    this.options = { ...this.options, ...options };
  }

  /**
   * Get completion statistics
   */
  getStats(): {
    totalRequests: number;
    averageTime: number;
    cacheHitRate: number;
    popularCompletions: Array<{ text: string; count: number }>;
  } {
    return this.completionEngine.getStats();
  }

  /**
   * Private helper methods
   */

  private async buildCompletionContext(params: CompletionParams): Promise<CompletionContext> {
    const { textDocument, position } = params;
    const document = await this.getDocument(textDocument.uri);

    if (!document) {
      throw new Error(`Document not found: ${textDocument.uri}`);
    }

    // Get line content
    const lineIndex = position.line;
    const lines = document.content.split('\n');
    const lineContent = lineIndex < lines.length ? lines[lineIndex] : '';

    // Get word at position
    const wordAtPosition = this.getWordAtPosition(document.content, position);

    // Determine current scope (simplified)
    const currentScope = this.determineCurrentScope(document, position);

    // Get import context
    const importContext = this.getImportContext(document);

    return {
      document,
      position,
      triggerKind: params.context?.triggerKind || 1,
      triggerCharacter: params.context?.triggerCharacter,
      wordAtPosition,
      lineContent,
      currentScope,
      importContext
    };
  }

  private getWordAtPosition(content: string, position: Position): string | undefined {
    const lines = content.split('\n');
    const line = lines[position.line] || '';
    const lineUpToCursor = line.substring(0, position.character);

    // Match word characters (letters, numbers, underscore, question mark, exclamation mark)
    const wordMatch = lineUpToCursor.match(/[a-zA-Z0-9_!?]*$/);
    return wordMatch ? wordMatch[0] : undefined;
  }

  private determineCurrentScope(document: CrystalDocument, position: Position): string {
    // This is a simplified implementation
    // In practice, we'd use the symbol table to determine the current scope
    return 'global';
  }

  private getImportContext(document: CrystalDocument): string[] {
    // Extract imported modules/dependencies
    const imports: string[] = [];
    const requireRegex = /require\s+["']([^"']+)["']/g;
    let match;

    while ((match = requireRegex.exec(document.content)) !== null) {
      imports.push(match[1]);
    }

    return imports;
  }

  private convertToLSPCompletionItem(completion: any, context: CompletionContext): CompletionItem {
    const item: CompletionItem = {
      label: completion.label,
      kind: this.mapCompletionKind(completion.kind),
      detail: completion.detail,
      documentation: completion.documentation ? this.formatDocumentation(completion.documentation) : undefined,
      sortText: completion.sortText || this.generateSortText(completion, context),
      filterText: completion.filterText || completion.label,
      insertText: completion.insertText || completion.label,
      insertTextFormat: this.options.enableSnippets ? InsertTextFormat.Snippet : InsertTextFormat.PlainText,
      data: completion.data || {
        uri: context.document.uri,
        position: context.position,
        type: completion.type,
        name: completion.name
      }
    };

    // Add text edit if provided
    if (completion.textEdit) {
      item.textEdit = this.convertTextEdit(completion.textEdit, context);
    }

    // Add additional text edits if provided
    if (completion.additionalTextEdits) {
      item.additionalTextEdits = completion.additionalTextEdits.map((edit: any) =>
        this.convertTextEdit(edit, context)
      );
    }

    // Add commit characters if provided
    if (completion.commitCharacters) {
      item.commitCharacters = completion.commitCharacters;
    }

    return item;
  }

  private mapCompletionKind(kind: string): CompletionItemKind {
    const kindMap: Record<string, CompletionItemKind> = {
      'class': CompletionItemKind.Class,
      'module': CompletionItemKind.Module,
      'method': CompletionItemKind.Method,
      'function': CompletionItemKind.Function,
      'variable': CompletionItemKind.Variable,
      'constant': CompletionItemKind.Constant,
      'field': CompletionItemKind.Field,
      'property': CompletionItemKind.Property,
      'constructor': CompletionItemKind.Constructor,
      'enum': CompletionItemKind.Enum,
      'interface': CompletionItemKind.Interface,
      'keyword': CompletionItemKind.Keyword,
      'snippet': CompletionItemKind.Snippet,
      'file': CompletionItemKind.File,
      'folder': CompletionItemKind.Folder,
      'color': CompletionItemKind.Color,
      'reference': CompletionItemKind.Reference
    };

    return kindMap[kind] || CompletionItemKind.Text;
  }

  private generateSortText(completion: any, context: CompletionContext): string {
    // Generate sort text based on relevance and context
    let score = 0;

    // Boost score for exact prefix match
    if (context.wordAtPosition && completion.label.startsWith(context.wordAtPosition)) {
      score += 1000;
    }

    // Boost score for symbols in current scope
    if (completion.scope === context.currentScope) {
      score += 500;
    }

    // Boost score for public symbols
    if (completion.visibility === 'public') {
      score += 100;
    }

    // Lower score for private symbols (unless explicitly included)
    if (completion.visibility === 'private' && !this.options.includePrivate) {
      score -= 200;
    }

    // Convert to sort text (inverse of score, padded)
    const sortScore = 999999 - score;
    return sortScore.toString().padStart(6, '0');
  }

  private convertTextEdit(textEdit: any, context: CompletionContext): TextEdit {
    if (typeof textEdit === 'object' && textEdit.range) {
      return {
        range: this.convertRange(textEdit.range),
        newText: textEdit.newText
      };
    }

    // Default: replace the word at cursor position
    const wordRange = this.getWordRange(context.document.content, context.position);
    return {
      range: wordRange,
      newText: textEdit
    };
  }

  private convertRange(range: any): Range {
    return {
      start: {
        line: range.start.line,
        character: range.start.column
      },
      end: {
        line: range.end.line,
        character: range.end.column
      }
    };
  }

  private getWordRange(content: string, position: Position): Range {
    const lines = content.split('\n');
    const line = lines[position.line] || '';
    const lineUpToCursor = line.substring(0, position.character);
    const lineAfterCursor = line.substring(position.character);

    // Find word start
    const startMatch = lineUpToCursor.match(/[a-zA-Z0-9_!?]*$/);
    const startChar = startMatch ? position.character - startMatch[0].length : 0;

    // Find word end
    const endMatch = lineAfterCursor.match(/^[a-zA-Z0-9_!?]*/);
    const endChar = position.character + (endMatch ? endMatch[0].length : 0);

    return {
      start: {
        line: position.line,
        character: startChar
      },
      end: {
        line: position.line,
        character: endChar
      }
    };
  }

  private formatDocumentation(doc: string | { kind: string; value: string }): MarkupContent | string {
    if (typeof doc === 'string') {
      return {
        kind: MarkupKind.Markdown,
        value: doc
      };
    }

    if (doc.kind === 'markdown') {
      return {
        kind: MarkupKind.Markdown,
        value: doc.value
      };
    }

    return doc.value;
  }

  private async getDocument(uri: string): Promise<CrystalDocument | undefined> {
    // This would need to be implemented to retrieve the document
    // For now, return undefined as placeholder
    return undefined;
  }
}

/**
 * Completion context analyzer for understanding the completion context
 */
export class CompletionContextAnalyzer {
  /**
   * Analyze the completion context to determine what kind of completions to provide
   */
  static analyzeContext(lineContent: string, position: Position): {
    kind: 'identifier' | 'dot' | 'method_call' | 'type_annotation' | 'import' | 'comment' | 'string';
    prefix?: string;
    receiver?: string;
    methodChain?: boolean;
  } {
    const textUpToCursor = lineContent.substring(0, position.character);

    // Check if we're in a comment
    if (textUpToCursor.includes('#')) {
      return { kind: 'comment' };
    }

    // Check if we're in a string
    const stringQuotes = textUpToCursor.match(/["']/g);
    if (stringQuotes && stringQuotes.length % 2 === 1) {
      return { kind: 'string' };
    }

    // Check for method call pattern (receiver.method)
    const dotMatch = textUpToCursor.match(/([a-zA-Z_][a-zA-Z0-9_!?]*)\.([a-zA-Z_][a-zA-Z0-9_!?]*)?$/);
    if (dotMatch) {
      return {
        kind: 'method_call',
        receiver: dotMatch[1],
        prefix: dotMatch[2] || ''
      };
    }

    // Check for type annotation pattern
    const typeMatch = textUpToCursor.match(/:\s*([a-zA-Z_][a-zA-Z0-9_!?]*)?$/);
    if (typeMatch) {
      return {
        kind: 'type_annotation',
        prefix: typeMatch[1] || ''
      };
    }

    // Check for import context
    const importMatch = textUpToCursor.match(/require\s+["']([^"']*)$/);
    if (importMatch) {
      return {
        kind: 'import',
        prefix: importMatch[1]
      };
    }

    // Default to identifier completion
    const identifierMatch = textUpToCursor.match(/([a-zA-Z_][a-zA-Z0-9_!?]*)$/);
    return {
      kind: 'identifier',
      prefix: identifierMatch ? identifierMatch[1] : ''
    };
  }

  /**
   * Determine if we should trigger completion automatically
   */
  static shouldTriggerCompletion(lineContent: string, position: Position, triggerChar?: string): boolean {
    const context = this.analyzeContext(lineContent, position);

    // Always trigger on explicit trigger characters
    if (triggerChar && ['.', '@', '#', ':'].includes(triggerChar)) {
      return true;
    }

    // Trigger for certain contexts
    switch (context.kind) {
      case 'method_call':
      case 'type_annotation':
      case 'identifier':
        return true;
      default:
        return false;
    }
  }
}