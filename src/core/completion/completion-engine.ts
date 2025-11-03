/**
 * Context-Aware Completion Engine for Crystal Language
 * Provides intelligent code completion based on context and analysis
 */

import {
  CrystalDocument,
  CrystalSymbol,
  CrystalNode,
  CrystalType,
  SymbolType,
  Visibility,
  Range,
  Position
} from '../../types/crystal';
import { SymbolTable } from '../analyzer/symbol-table';
import { TypeInferenceEngine } from '../analyzer/type-inference';
import { StdlibDatabase } from '../stdlib/stdlib-db';
import { CompletionContext } from '../lsp/completion';

export interface CompletionItem {
  label: string;
  kind: string;
  detail?: string;
  documentation?: string;
  insertText?: string;
  textEdit?: any;
  additionalTextEdits?: any[];
  sortText?: string;
  filterText?: string;
  data?: any;
  priority: number;
  relevance: number;
  source: 'local' | 'stdlib' | 'project' | 'import';
  type?: CrystalType;
  symbol?: CrystalSymbol;
}

export interface CompletionOptions {
  includePrivate?: boolean;
  includeStdlib?: boolean;
  includeImports?: boolean;
  maxResults?: number;
  enableSnippets?: boolean;
  enableDocumentation?: boolean;
}

export interface CompletionStats {
  totalRequests: number;
  totalTime: number;
  averageTime: number;
  cacheHits: number;
  cacheMisses: number;
  popularCompletions: Map<string, number>;
}

export class CompletionEngine {
  private symbolTable: SymbolTable;
  private typeEngine: TypeInferenceEngine;
  private stdlibDb: StdlibDatabase;
  private options: Required<CompletionOptions>;
  private completionCache = new Map<string, CompletionItem[]>();
  private stats: CompletionStats;

  constructor(
    symbolTable: SymbolTable,
    typeEngine: TypeInferenceEngine,
    stdlibDb: StdlibDatabase,
    options: CompletionOptions = {}
  ) {
    this.symbolTable = symbolTable;
    this.typeEngine = typeEngine;
    this.stdlibDb = stdlibDb;
    this.options = {
      includePrivate: options.includePrivate || false,
      includeStdlib: options.includeStdlib !== false,
      includeImports: options.includeImports !== false,
      maxResults: options.maxResults || 100,
      enableSnippets: options.enableSnippets !== false,
      enableDocumentation: options.enableDocumentation !== false
    };

    this.stats = {
      totalRequests: 0,
      totalTime: 0,
      averageTime: 0,
      cacheHits: 0,
      cacheMisses: 0,
      popularCompletions: new Map()
    };
  }

  /**
   * Get completions for a given context
   */
  async getCompletions(context: CompletionContext): Promise<CompletionItem[]> {
    const startTime = Date.now();
    this.stats.totalRequests++;

    try {
      // Check cache first
      const cacheKey = this.generateCacheKey(context);
      if (this.completionCache.has(cacheKey)) {
        this.stats.cacheHits++;
        return this.completionCache.get(cacheKey)!;
      }

      this.stats.cacheMisses++;

      // Analyze context
      const contextAnalysis = this.analyzeContext(context);

      // Generate completions based on context
      let completions: CompletionItem[] = [];

      switch (contextAnalysis.kind) {
        case 'method_call':
          completions = await this.getMethodCompletions(context, contextAnalysis);
          break;

        case 'identifier':
          completions = await this.getIdentifierCompletions(context, contextAnalysis);
          break;

        case 'type_annotation':
          completions = await this.getTypeCompletions(context, contextAnalysis);
          break;

        case 'import':
          completions = await this.getImportCompletions(context, contextAnalysis);
          break;

        default:
          completions = await this.getGeneralCompletions(context, contextAnalysis);
          break;
      }

      // Limit results
      const limitedCompletions = completions.slice(0, this.options.maxResults);

      // Update cache
      this.completionCache.set(cacheKey, limitedCompletions);

      // Update statistics
      const processingTime = Date.now() - startTime;
      this.stats.totalTime += processingTime;
      this.stats.averageTime = this.stats.totalTime / this.stats.totalRequests;

      // Update popular completions
      for (const completion of limitedCompletions) {
        const count = this.stats.popularCompletions.get(completion.label) || 0;
        this.stats.popularCompletions.set(completion.label, count + 1);
      }

      return limitedCompletions;

    } catch (error) {
      console.error('[CompletionEngine] Error generating completions:', error);
      return [];
    }
  }

  /**
   * Resolve additional completion data
   */
  async resolveCompletion(data: any): Promise<Partial<CompletionItem>> {
    try {
      if (data.type === 'method' || data.type === 'symbol') {
        const symbol = this.symbolTable.findSymbol(data.name);
        if (symbol) {
          return {
            detail: this.formatSymbolDetail(symbol),
            documentation: this.generateDocumentation(symbol)
          };
        }
      }

      if (data.type === 'stdlib') {
        const stdlibItem = this.stdlibDb.lookup(data.name);
        if (stdlibItem) {
          return {
            detail: stdlibItem.signature,
            documentation: stdlibItem.documentation
          };
        }
      }

      return {};
    } catch (error) {
      console.error('[CompletionEngine] Error resolving completion:', error);
      return {};
    }
  }

  /**
   * Get completion statistics
   */
  getStats(): CompletionStats {
    return { ...this.stats };
  }

  /**
   * Clear completion cache
   */
  clearCache(): void {
    this.completionCache.clear();
  }

  /**
   * Update completion options
   */
  updateOptions(options: Partial<CompletionOptions>): void {
    this.options = { ...this.options, ...options };
    this.clearCache(); // Clear cache since options changed
  }

  /**
   * Private methods
   */

  private async getMethodCompletions(
    context: CompletionContext,
    analysis: any
  ): Promise<CompletionItem[]> {
    const completions: CompletionItem[] = [];
    const { receiver } = analysis;

    if (!receiver) {
      return completions;
    }

    // Find receiver type
    const receiverType = await this.inferReceiverType(receiver, context);
    if (!receiverType) {
      return completions;
    }

    // Get methods for receiver type
    const methods = await this.getMethodsForType(receiverType, context);

    for (const method of methods) {
      completions.push(this.createMethodCompletion(method, context));
    }

    return completions;
  }

  private async getIdentifierCompletions(
    context: CompletionContext,
    analysis: any
  ): Promise<CompletionItem[]> {
    const completions: CompletionItem[] = [];
    const { prefix } = analysis;

    // Get symbols from current scope
    const currentScope = this.symbolTable.getCurrentScope();
    const scopeSymbols = this.symbolTable.getScopeSymbols(currentScope);

    for (const symbol of scopeSymbols) {
      if (this.shouldIncludeSymbol(symbol, context)) {
        completions.push(this.createSymbolCompletion(symbol, context, 'local'));
      }
    }

    // Add stdlib completions if enabled
    if (this.options.includeStdlib) {
      const stdlibSymbols = this.stdlibDb.search(prefix || '', {
        includePrivate: this.options.includePrivate
      });

      for (const stdlibSymbol of stdlibSymbols) {
        completions.push(this.createStdlibCompletion(stdlibSymbol, context));
      }
    }

    // Add keyword completions
    const keywords = this.getMatchingKeywords(prefix || '');
    for (const keyword of keywords) {
      completions.push(this.createKeywordCompletion(keyword, context));
    }

    return completions;
  }

  private async getTypeCompletions(
    context: CompletionContext,
    analysis: any
  ): Promise<CompletionItem[]> {
    const completions: CompletionItem[] = [];
    const { prefix } = analysis;

    // Get type symbols
    const types = this.symbolTable.findSymbolsByType(SymbolType.CLASS);
    types.push(...this.symbolTable.findSymbolsByType(SymbolType.MODULE));
    types.push(...this.symbolTable.findSymbolsByType(SymbolType.STRUCT));

    for (const type of types) {
      if (this.matchesPrefix(type.name, prefix || '')) {
        completions.push(this.createTypeCompletion(type, context));
      }
    }

    // Add stdlib types
    if (this.options.includeStdlib) {
      const stdlibTypes = this.stdlibDb.getTypes(prefix || '');
      for (const stdlibType of stdlibTypes) {
        completions.push(this.createStdlibTypeCompletion(stdlibType, context));
      }
    }

    return completions;
  }

  private async getImportCompletions(
    context: CompletionContext,
    analysis: any
  ): Promise<CompletionItem[]> {
    const completions: CompletionItem[] = [];
    const { prefix } = analysis;

    // This would integrate with a file system and project analysis
    // For now, provide some common Crystal library suggestions

    const commonLibs = [
      'json',
      'http/server',
      'http/client',
      'file',
      'dir',
      'time',
      'uri',
      'regex',
      'base64',
      'openssl',
      'sqlite3',
      'pg',
      'mysql'
    ];

    for (const lib of commonLibs) {
      if (this.matchesPrefix(lib, prefix || '')) {
        completions.push({
          label: lib,
          kind: 'module',
          detail: `Standard library: ${lib}`,
          insertText: lib,
          priority: 1,
          relevance: 0.8,
          source: 'stdlib'
        });
      }
    }

    return completions;
  }

  private async getGeneralCompletions(
    context: CompletionContext,
    analysis: any
  ): Promise<CompletionItem[]> {
    const completions: CompletionItem[] = [];

    // Combine identifier and method completions
    const identifierCompletions = await this.getIdentifierCompletions(context, analysis);
    completions.push(...identifierCompletions);

    return completions;
  }

  private async inferReceiverType(receiver: string, context: CompletionContext): Promise<CrystalType | null> {
    // This would use the type inference engine to determine the receiver's type
    // For now, return a placeholder implementation
    const resolution = this.symbolTable.findSymbol(receiver);
    return resolution?.symbol.inferredType || null;
  }

  private async getMethodsForType(type: CrystalType, context: CompletionContext): Promise<any[]> {
    // Get methods for the given type
    const methods: any[] = [];

    // Look up in stdlib database
    const stdlibMethods = this.stdlibDb.getMethodsForType(type.name);
    methods.push(...stdlibMethods);

    // Look up in project symbols
    const projectMethods = this.symbolTable.findSymbolsByType(SymbolType.METHOD);
    for (const method of projectMethods) {
      // Check if method belongs to this type (simplified)
      if (method.container?.name === type.name) {
        methods.push(method);
      }
    }

    return methods;
  }

  private createMethodCompletion(method: any, context: CompletionContext): CompletionItem {
    const signature = this.formatMethodSignature(method);
    const documentation = this.generateMethodDocumentation(method);

    return {
      label: method.name,
      kind: 'method',
      detail: signature,
      documentation,
      insertText: this.createMethodInsertText(method),
      sortText: this.generateSortText(method, 'method'),
      priority: this.calculatePriority(method, context),
      relevance: this.calculateRelevance(method, context),
      source: method.source || 'local',
      type: method.returnType,
      symbol: method.symbol,
      data: {
        type: 'method',
        name: method.name,
        source: method.source || 'local'
      }
    };
  }

  private createSymbolCompletion(symbol: CrystalSymbol, context: CompletionContext, source: string): CompletionItem {
    return {
      label: symbol.name,
      kind: this.mapSymbolTypeToCompletionKind(symbol.type),
      detail: this.formatSymbolDetail(symbol),
      documentation: this.generateDocumentation(symbol),
      insertText: symbol.name,
      sortText: this.generateSortText(symbol, 'symbol'),
      priority: this.calculatePriority(symbol, context),
      relevance: this.calculateRelevance(symbol, context),
      source,
      type: symbol.inferredType || symbol.declaredType,
      symbol,
      data: {
        type: 'symbol',
        name: symbol.name,
        source
      }
    };
  }

  private createStdlibCompletion(stdlibItem: any, context: CompletionContext): CompletionItem {
    return {
      label: stdlibItem.name,
      kind: stdlibItem.kind || 'method',
      detail: stdlibItem.signature,
      documentation: stdlibItem.documentation,
      insertText: this.createStdlibInsertText(stdlibItem),
      sortText: this.generateSortText(stdlibItem, 'stdlib'),
      priority: this.calculatePriority(stdlibItem, context),
      relevance: this.calculateRelevance(stdlibItem, context),
      source: 'stdlib',
      type: stdlibItem.returnType,
      data: {
        type: 'stdlib',
        name: stdlibItem.name,
        source: 'stdlib'
      }
    };
  }

  private createKeywordCompletion(keyword: string, context: CompletionContext): CompletionItem {
    return {
      label: keyword,
      kind: 'keyword',
      detail: `Crystal keyword: ${keyword}`,
      insertText: this.createKeywordInsertText(keyword),
      sortText: this.generateSortText({ name: keyword }, 'keyword'),
      priority: 1,
      relevance: 0.5,
      source: 'local',
      data: {
        type: 'keyword',
        name: keyword
      }
    };
  }

  private createTypeCompletion(type: CrystalSymbol, context: CompletionContext): CompletionItem {
    return {
      label: type.name,
      kind: 'class',
      detail: `${type.type}: ${type.name}`,
      documentation: this.generateDocumentation(type),
      insertText: type.name,
      sortText: this.generateSortText(type, 'type'),
      priority: this.calculatePriority(type, context),
      relevance: this.calculateRelevance(type, context),
      source: 'local',
      type: this.createClassType(type),
      symbol: type,
      data: {
        type: 'type',
        name: type.name,
        source: 'local'
      }
    };
  }

  private createStdlibTypeCompletion(stdlibType: any, context: CompletionContext): CompletionItem {
    return {
      label: stdlibType.name,
      kind: 'class',
      detail: `Standard library type: ${stdlibType.name}`,
      documentation: stdlibType.documentation,
      insertText: stdlibType.name,
      sortText: this.generateSortText(stdlibType, 'stdlib_type'),
      priority: this.calculatePriority(stdlibType, context),
      relevance: this.calculateRelevance(stdlibType, context),
      source: 'stdlib',
      data: {
        type: 'stdlib_type',
        name: stdlibType.name,
        source: 'stdlib'
      }
    };
  }

  private shouldIncludeSymbol(symbol: CrystalSymbol, context: CompletionContext): boolean {
    // Check visibility
    if (symbol.visibility === Visibility.PRIVATE && !this.options.includePrivate) {
      return false;
    }

    // Check prefix match
    if (context.wordAtPosition && !symbol.name.startsWith(context.wordAtPosition)) {
      return false;
    }

    return true;
  }

  private matchesPrefix(text: string, prefix: string): boolean {
    return text.toLowerCase().startsWith(prefix.toLowerCase());
  }

  private mapSymbolTypeToCompletionKind(symbolType: SymbolType): string {
    const kindMap: Record<SymbolType, string> = {
      [SymbolType.CLASS]: 'class',
      [SymbolType.MODULE]: 'module',
      [SymbolType.METHOD]: 'method',
      [SymbolType.INSTANCE_VARIABLE]: 'field',
      [SymbolType.CLASS_VARIABLE]: 'variable',
      [SymbolType.CONSTANT]: 'constant',
      [SymbolType.TYPE_ALIAS]: 'interface',
      [SymbolType.ENUM]: 'enum',
      [SymbolType.PARAMETER]: 'variable'
    };

    return kindMap[symbolType] || 'variable';
  }

  private formatMethodSignature(method: any): string {
    const params = method.parameters || [];
    const paramStr = params.map((p: any) => `${p.name}${p.type ? ': ' + p.type : ''}`).join(', ');
    const returnType = method.returnType ? ` : ${method.returnType}` : '';
    return `def ${method.name}(${paramStr})${returnType}`;
  }

  private formatSymbolDetail(symbol: CrystalSymbol): string {
    let detail = `${symbol.type}: ${symbol.name}`;

    if (symbol.declaredType) {
      detail += ` : ${symbol.declaredType.name}`;
    }

    if (symbol.visibility === Visibility.PRIVATE) {
      detail += ' (private)';
    }

    return detail;
  }

  private generateDocumentation(symbol: CrystalSymbol): string {
    if (symbol.documentation) {
      return symbol.documentation;
    }

    // Generate basic documentation
    let doc = `**${symbol.name}**\n\n`;
    doc += `Type: ${symbol.type}\n`;
    doc += `Visibility: ${symbol.visibility}\n`;

    if (symbol.declaredType) {
      doc += `Declared type: ${symbol.declaredType.name}\n`;
    }

    return doc;
  }

  private generateMethodDocumentation(method: any): string {
    let doc = `**${method.name}**\n\n`;
    doc += `${this.formatMethodSignature(method)}\n\n`;

    if (method.description) {
      doc += `${method.description}\n\n`;
    }

    if (method.parameters && method.parameters.length > 0) {
      doc += '**Parameters:**\n';
      for (const param of method.parameters) {
        doc += `- \`${param.name}\`${param.type ? `: ${param.type}` : ''}\n`;
        if (param.description) {
          doc += `  ${param.description}\n`;
        }
      }
      doc += '\n';
    }

    if (method.returnType) {
      doc += `**Returns:** ${method.returnType}\n\n`;
    }

    return doc;
  }

  private createMethodInsertText(method: any): string {
    if (!this.options.enableSnippets) {
      return method.name;
    }

    const params = method.parameters || [];
    if (params.length === 0) {
      return `${method.name}()$0`;
    }

    const paramPlaceholders = params.map((p: any, i: number) => `\${${i + 1}:${p.name}}`).join(', ');
    return `${method.name}(${paramPlaceholders})$0`;
  }

  private createStdlibInsertText(stdlibItem: any): string {
    if (!this.options.enableSnippets || !stdlibItem.parameters) {
      return stdlibItem.name;
    }

    const paramPlaceholders = stdlibItem.parameters
      .map((p: any, i: number) => `\${${i + 1}:${p.name}}`)
      .join(', ');
    return `${stdlibItem.name}(${paramPlaceholders})$0`;
  }

  private createKeywordInsertText(keyword: string): string {
    if (!this.options.enableSnippets) {
      return keyword;
    }

    // Create snippet for common keywords
    switch (keyword) {
      case 'def':
        return 'def ${1:method_name}(${2:args})\n  ${3:# TODO: implement method}\nend';
      case 'class':
        return 'class ${1:ClassName}\n  ${2:# TODO: implement class}\nend';
      case 'module':
        return 'module ${1:ModuleName}\n  ${2:# TODO: implement module}\nend';
      case 'if':
        return 'if ${1:condition}\n  ${2:# TODO: implement if block}\nend';
      case 'unless':
        return 'unless ${1:condition}\n  ${2:# TODO: implement unless block}\nend';
      case 'while':
        return 'while ${1:condition}\n  ${2:# TODO: implement while block}\nend';
      case 'for':
        return 'for ${1:item} in ${2:collection}\n  ${3:# TODO: implement for block}\nend';
      case 'case':
        return 'case ${1:value}\nwhen ${2:condition}\n  ${3:# TODO: implement when block}\nend';
      default:
        return keyword;
    }
  }

  private createClassType(symbol: CrystalSymbol): CrystalType {
    return {
      kind: 'CLASS' as any,
      name: symbol.name,
      nullable: false,
      constraints: []
    };
  }

  private generateSortText(item: any, category: string): string {
    // Generate sort text based on category and relevance
    const categoryOrder: Record<string, number> = {
      'local': 1,
      'stdlib': 2,
      'project': 3,
      'import': 4,
      'keyword': 5
    };

    const order = categoryOrder[category] || 999;
    return `${order}${item.name}`;
  }

  private calculatePriority(item: any, context: CompletionContext): number {
    let priority = 1;

    // Boost priority for exact prefix matches
    if (context.wordAtPosition && item.name.startsWith(context.wordAtPosition)) {
      priority += 2;
    }

    // Boost priority for public symbols
    if (item.visibility === 'public' || !item.visibility) {
      priority += 1;
    }

    // Reduce priority for private symbols
    if (item.visibility === 'private') {
      priority -= 1;
    }

    return priority;
  }

  private calculateRelevance(item: any, context: CompletionContext): number {
    let relevance = 0.5; // Base relevance

    // Increase relevance based on context match
    if (context.wordAtPosition) {
      const prefix = context.wordAtPosition.toLowerCase();
      const name = item.name.toLowerCase();

      if (name.startsWith(prefix)) {
        relevance += 0.3;
      }

      if (name === prefix) {
        relevance += 0.5;
      }
    }

    // Increase relevance for recently used symbols
    const usageCount = this.stats.popularCompletions.get(item.name) || 0;
    relevance += Math.min(usageCount / 100, 0.2);

    return Math.min(relevance, 1.0);
  }

  private getMatchingKeywords(prefix: string): string[] {
    const allKeywords = [
      'class', 'module', 'def', 'end', 'if', 'unless', 'else', 'elsif', 'case', 'when',
      'then', 'for', 'while', 'until', 'do', 'break', 'next', 'return', 'yield',
      'begin', 'rescue', 'ensure', 'include', 'extend', 'private', 'protected',
      'abstract', 'struct', 'enum', 'type', 'alias', 'lib', 'fun', 'macro',
      'true', 'false', 'nil', 'self', 'super'
    ];

    return allKeywords.filter(keyword => keyword.startsWith(prefix));
  }

  private analyzeContext(context: CompletionContext): any {
    // This is a simplified context analysis
    // In practice, we'd analyze the AST to understand the context better

    const lineContent = context.lineContent || '';
    const position = context.position;

    // Check for method call pattern
    const methodCallMatch = lineContent.substring(0, position.character).match(/([a-zA-Z_][a-zA-Z0-9_!?]*)\.([a-zA-Z_][a-zA-Z0-9_!?]*)?$/);
    if (methodCallMatch) {
      return {
        kind: 'method_call',
        receiver: methodCallMatch[1],
        prefix: methodCallMatch[2] || ''
      };
    }

    // Check for type annotation pattern
    const typeAnnotationMatch = lineContent.substring(0, position.character).match(/:\s*([a-zA-Z_][a-zA-Z0-9_!?]*)?$/);
    if (typeAnnotationMatch) {
      return {
        kind: 'type_annotation',
        prefix: typeAnnotationMatch[1] || ''
      };
    }

    // Default to identifier
    const identifierMatch = lineContent.substring(0, position.character).match(/([a-zA-Z_][a-zA-Z0-9_!?]*)?$/);
    return {
      kind: 'identifier',
      prefix: identifierMatch ? identifierMatch[1] : ''
    };
  }

  private generateCacheKey(context: CompletionContext): string {
    const keyParts = [
      context.document.uri,
      context.position.line.toString(),
      context.position.character.toString(),
      context.triggerCharacter || '',
      context.wordAtPosition || ''
    ];

    return keyParts.join('|');
  }
}