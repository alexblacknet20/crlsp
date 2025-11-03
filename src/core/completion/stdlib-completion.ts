/**
 * Standard Library Completion Provider for Crystal Language Server
 * Provides intelligent completion for Crystal standard library types and methods
 */

import { CompletionItem } from './completion-engine';
import { CompletionContext } from '../lsp/completion';
import { StdlibDatabase } from '../stdlib/stdlib-db';
import { StdlibType, StdlibMethod } from '../stdlib/stdlib-db';
import { TIER1_TYPES, getTier1Type, getTier1Methods } from '../../../contracts/crystal-stdlib/tier1-types';
import { TIER1_METHODS, getTier1Method } from '../../../contracts/crystal-stdlib/tier1-methods';

export interface StdlibCompletionOptions {
  includeTier1?: boolean;
  includeCommon?: boolean;
  includeExtended?: boolean;
  includePrivate?: boolean;
  includeDeprecated?: boolean;
  maxResultsPerType?: number;
  enableDocumentation?: boolean;
  enableExamples?: boolean;
}

export interface CompletionCache {
  methods: Map<string, CompletionItem[]>;
  types: Map<string, CompletionItem[]>;
  constants: Map<string, CompletionItem[]>;
  lastUpdated: number;
  isValid: boolean;
}

export class StdlibCompletionProvider {
  private stdlibDb: StdlibDatabase;
  private options: Required<StdlibCompletionOptions>;
  private cache: CompletionCache;
  private tier1Cache = new Map<string, CompletionItem[]>();

  constructor(stdlibDb: StdlibDatabase, options: StdlibCompletionOptions = {}) {
    this.stdlibDb = stdlibDb;
    this.options = {
      includeTier1: options.includeTier1 !== false,
      includeCommon: options.includeCommon !== false,
      includeExtended: options.includeExtended || false,
      includePrivate: options.includePrivate || false,
      includeDeprecated: options.includeDeprecated || false,
      maxResultsPerType: options.maxResultsPerType || 20,
      enableDocumentation: options.enableDocumentation !== false,
      enableExamples: options.enableExamples !== false
    };

    this.cache = {
      methods: new Map(),
      types: new Map(),
      constants: new Map(),
      lastUpdated: Date.now(),
      isValid: true
    };

    this.initializeTier1Cache();
  }

  /**
   * Get completions from standard library
   */
  getCompletions(context: CompletionContext): CompletionItem[] {
    const completions: CompletionItem[] = [];

    // Get type completions
    if (this.shouldIncludeTypes(context)) {
      completions.push(...this.getTypeCompletions(context));
    }

    // Get method completions
    if (this.shouldIncludeMethods(context)) {
      completions.push(...this.getMethodCompletions(context));
    }

    // Get constant completions
    if (this.shouldIncludeConstants(context)) {
      completions.push(...this.getConstantCompletions(context));
    }

    return completions;
  }

  /**
   * Get completions for a specific type
   */
  getTypeCompletions(context: CompletionContext): CompletionItem[] {
    const cacheKey = this.generateTypeCacheKey(context);
    if (this.cache.types.has(cacheKey) && this.isCacheValid()) {
      return this.cache.types.get(cacheKey)!;
    }

    const completions: CompletionItem[] = [];

    // Include Tier 1 types
    if (this.options.includeTier1) {
      completions.push(...this.getTier1TypeCompletions(context));
    }

    // Include common types from stdlib database
    if (this.options.includeCommon) {
      completions.push(...this.getStdlibTypeCompletions(context));
    }

    // Cache results
    this.cache.types.set(cacheKey, completions.slice(0, this.options.maxResultsPerType));
    return completions;
  }

  /**
   * Get method completions
   */
  getMethodCompletions(context: CompletionContext): CompletionItem[] {
    const cacheKey = this.generateMethodCacheKey(context);
    if (this.cache.methods.has(cacheKey) && this.isCacheValid()) {
      return this.cache.methods.get(cacheKey)!;
    }

    const completions: CompletionItem[] = [];

    // Get methods based on context (receiver type)
    if (context.wordAtPosition) {
      completions.push(...this.getMethodCompletionsByName(context.wordAtPosition, context));
    }

    // Include language keywords that might be confused with methods
    completions.push(...this.getKeywordMethodCompletions(context));

    // Cache results
    this.cache.methods.set(cacheKey, completions.slice(0, this.options.maxResultsPerType));
    return completions;
  }

  /**
   * Get completions for a specific receiver type
   */
  getMethodCompletionsForType(typeName: string, context: CompletionContext): CompletionItem[] {
    const completions: CompletionItem[] = [];

    // Get Tier 1 methods
    if (this.options.includeTier1) {
      completions.push(...this.getTier1MethodCompletions(typeName, context));
    }

    // Get stdlib methods
    const stdlibMethods = this.stdlibDb.getMethodsForType(typeName);
    for (const method of stdlibMethods) {
      if (this.shouldIncludeMethod(method, context)) {
        completions.push(this.createStdlibMethodCompletion(method, context));
      }
    }

    return completions;
  }

  /**
   * Get constant completions
   */
  getConstantCompletions(context: CompletionContext): CompletionItem[] {
    const cacheKey = this.generateConstantCacheKey(context);
    if (this.cache.constants.has(cacheKey) && this.isCacheValid()) {
      return this.cache.constants.get(cacheKey)!;
    }

    const completions: CompletionItem[] = [];

    // Include Tier 1 constants
    completions.push(...this.getTier1ConstantCompletions(context));

    // Cache results
    this.cache.constants.set(cacheKey, completions.slice(0, this.options.maxResultsPerType));
    return completions;
  }

  /**
   * Resolve additional completion data
   */
  resolveCompletion(item: CompletionItem): Partial<CompletionItem> {
    if (item.data?.source === 'stdlib') {
      const type = this.stdlibDb.lookupType(item.data.name);
      const method = item.data.methodName ?
        this.stdlibDb.lookupMethod(item.data.methodName, item.data.receiverType) :
        undefined;

      if (type) {
        return {
          detail: this.formatTypeDetail(type),
          documentation: this.options.enableDocumentation ? type.documentation : undefined
        };
      }

      if (method && method.length > 0) {
        const primaryMethod = method[0];
        return {
          detail: primaryMethod.signature,
          documentation: this.options.enableDocumentation ? primaryMethod.documentation : undefined
        };
      }
    }

    return {};
  }

  /**
   * Update cache validity
   */
  invalidateCache(): void {
    this.cache.isValid = false;
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache = {
      methods: new Map(),
      types: new Map(),
      constants: new Map(),
      lastUpdated: Date.now(),
      isValid: true
    };
  }

  /**
   * Get completion statistics
   */
  getStats(): {
    cacheStats: {
      types: number;
      methods: number;
      constants: number;
      totalEntries: number;
      isValid: boolean;
    };
    tier1Stats: {
      types: number;
      methods: number;
      cached: number;
    };
  } {
    return {
      cacheStats: {
        types: this.cache.types.size,
        methods: this.cache.methods.size,
        constants: this.cache.constants.size,
        totalEntries: this.cache.types.size + this.cache.methods.size + this.cache.constants.size,
        isValid: this.cache.isValid
      },
      tier1Stats: {
        types: TIER1_TYPES.length,
        methods: Object.values(TIER1_METHODS).reduce((sum, methods) => sum + methods.length, 0),
        cached: this.tier1Cache.size
      }
    };
  }

  /**
   * Private helper methods
   */

  private initializeTier1Cache(): void {
    // Pre-populate Tier 1 completions
    for (const type of TIER1_TYPES) {
      const completion = this.createTier1TypeCompletion(type);
      this.tier1Cache.set(type.name, completion);
    }

    for (const [typeName, methods] of Object.entries(TIER1_METHODS)) {
      for (const method of methods) {
        const completion = this.createTier1MethodCompletion(typeName, method);
        this.tier1Cache.set(`${typeName}#${method.name}`, completion);
      }
    }
  }

  private getTier1TypeCompletions(context: CompletionContext): CompletionItem[] {
    const completions: CompletionItem[] = [];

    for (const type of TIER1_TYPES) {
      if (this.matchesPrefix(type.name, context.wordAtPosition || '')) {
        completions.push(this.createTier1TypeCompletion(type));
      }
    }

    return completions;
  }

  private getTier1MethodCompletions(typeName: string, context: CompletionContext): CompletionItem[] {
    const completions: CompletionItem[] = [];
    const methods = TIER1_METHODS[typeName] || [];

    for (const method of methods) {
      if (this.matchesPrefix(method.name, context.wordAtPosition || '')) {
        completions.push(this.createTier1MethodCompletion(typeName, method));
      }
    }

    return completions;
  }

  private getTier1ConstantCompletions(context: CompletionContext): CompletionItem[] {
    const completions: CompletionItem[] = [];

    // Add common constants
    const constants = [
      { name: 'PI', type: 'Float64', value: '3.14159', description: 'Mathematical constant π' },
      { name: 'E', type: 'Float64', value: '2.71828', description: 'Mathematical constant e' },
      { name: 'INFINITY', type: 'Float64', value: 'Infinity', description: 'Positive infinity' },
      { name: 'NAN', type: 'Float64', value: 'NaN', description: 'Not a Number' }
    ];

    for (const constant of constants) {
      if (this.matchesPrefix(constant.name, context.wordAtPosition || '')) {
        completions.push(this.createConstantCompletion(constant));
      }
    }

    return completions;
  }

  private getStdlibTypeCompletions(context: CompletionContext): CompletionItem[] {
    const completions: CompletionItem[] = [];

    // Get types from stdlib database
    const allTypes = this.stdlibDb.getAllTypes();
    for (const type of allTypes) {
      if (this.matchesPrefix(type.name, context.wordAtPosition || '') &&
          this.shouldIncludeType(type, context)) {
        completions.push(this.createStdlibTypeCompletion(type));
      }
    }

    return completions;
  }

  private getMethodCompletionsByName(methodName: string, context: CompletionContext): CompletionItem[] {
    const completions: CompletionItem[] = [];

    // Search across all types
    const allTypes = this.stdlibDb.getAllTypes();
    for (const type of allTypes) {
      const methods = type.methods.filter(m => m.name === methodName);
      for (const method of methods) {
        if (this.shouldIncludeMethod(method, context)) {
          const completion = this.createStdlibMethodCompletion(method, context);
          completion.data = { ...completion.data, receiverType: type.name };
          completions.push(completion);
        }
      }
    }

    return completions;
  }

  private getKeywordMethodCompletions(context: CompletionContext): CompletionItem[] {
    // Add method-like keywords
    const keywordMethods = [
      { name: 'puts', signature: 'puts(obj)', description: 'Prints object to stdout with newline' },
      { name: 'print', signature: 'print(obj)', description: 'Prints object to stdout without newline' },
      { name: 'p', signature: 'p(obj)', description: 'Prints object for debugging' },
      { name: 'require', signature: 'require(path)', description: 'Loads a Crystal file' },
      { name: 'include', signature: 'include(module)', description: 'Includes a module in current class/module' },
      { name: 'extend', signature: 'extend(module)', description: 'Extends current class/module with module' },
      { name: 'raise', signature: 'raise(message)', description: 'Raises an exception' }
    ];

    const completions: CompletionItem[] = [];
    for (const keyword of keywordMethods) {
      if (this.matchesPrefix(keyword.name, context.wordAtPosition || '')) {
        completions.push(this.createKeywordMethodCompletion(keyword));
      }
    }

    return completions;
  }

  private createTier1TypeCompletion(type: any): CompletionItem {
    return {
      label: type.name,
      kind: 'class',
      detail: `${type.kind}: ${type.name}`,
      documentation: type.documentation,
      insertText: type.name,
      priority: 2,
      relevance: 0.9,
      source: 'stdlib',
      data: {
        type: 'stdlib_type',
        name: type.name,
        kind: type.kind,
        module: type.module,
        source: 'stdlib'
      }
    };
  }

  private createTier1MethodCompletion(typeName: string, method: any): CompletionItem {
    return {
      label: method.name,
      kind: 'method',
      detail: method.signature,
      documentation: this.formatMethodDocumentation(method),
      insertText: this.createMethodInsertText(method),
      priority: 2,
      relevance: 0.8,
      source: 'stdlib',
      data: {
        type: 'stdlib_method',
        name: method.name,
        typeName,
        signature: method.signature,
        source: 'stdlib'
      }
    };
  }

  private createStdlibTypeCompletion(type: StdlibType): CompletionItem {
    return {
      label: type.name,
      kind: 'class',
      detail: `${type.kind}: ${type.name}`,
      documentation: type.documentation,
      insertText: type.name,
      priority: 1,
      relevance: 0.7,
      source: 'stdlib',
      data: {
        type: 'stdlib_type',
        name: type.name,
        kind: type.kind,
        module: type.module,
        source: 'stdlib'
      }
    };
  }

  private createStdlibMethodCompletion(method: StdlibMethod, context: CompletionContext): CompletionItem {
    return {
      label: method.name,
      kind: 'method',
      detail: method.signature,
      documentation: method.documentation,
      insertText: this.createMethodInsertText(method),
      priority: 1,
      relevance: this.calculateMethodRelevance(method, context),
      source: 'stdlib',
      data: {
        type: 'stdlib_method',
        name: method.name,
        signature: method.signature,
        source: 'stdlib'
      }
    };
  }

  private createConstantCompletion(constant: any): CompletionItem {
    return {
      label: constant.name,
      kind: 'constant',
      detail: `${constant.type}: ${constant.name} = ${constant.value}`,
      documentation: constant.description,
      insertText: constant.name,
      priority: 2,
      relevance: 0.6,
      source: 'stdlib',
      data: {
        type: 'stdlib_constant',
        name: constant.name,
        value: constant.value,
        source: 'stdlib'
      }
    };
  }

  private createKeywordMethodCompletion(keyword: any): CompletionItem {
    return {
      label: keyword.name,
      kind: 'method',
      detail: keyword.signature,
      documentation: keyword.description,
      insertText: keyword.name,
      priority: 3,
      relevance: 0.8,
      source: 'stdlib',
      data: {
        type: 'keyword_method',
        name: keyword.name,
        signature: keyword.signature,
        source: 'stdlib'
      }
    };
  }

  private createMethodInsertText(method: any): string {
    if (!method.parameters || method.parameters.length === 0) {
      return `${method.name}()$0`;
    }

    const paramPlaceholders = method.parameters
      .map((p: any, i: number) => {
        if (p.isOptional) {
          return `${p.name}?`;
        }
        return `\${${i + 1}:${p.name}}`;
      })
      .join(', ');

    return `${method.name}(${paramPlaceholders})$0`;
  }

  private formatMethodDocumentation(method: any): string {
    let doc = `**${method.name}**\n\n`;
    doc += `${method.signature}\n\n`;

    if (method.documentation) {
      doc += `${method.documentation}\n\n`;
    }

    if (method.parameters && method.parameters.length > 0) {
      doc += '**Parameters:**\n';
      for (const param of method.parameters) {
        doc += `- \`${param.name}\`${param.type ? ` : ${param.type}` : ''}\n`;
        if (param.description) {
          doc += `  ${param.description}\n`;
        }
        if (param.defaultValue) {
          doc += `  Default: \`${param.defaultValue}\`\n`;
        }
      }
      doc += '\n';
    }

    if (method.returnType) {
      doc += `**Returns:** ${method.returnType}\n\n`;
    }

    if (method.examples && method.examples.length > 0) {
      doc += '**Examples:**\n';
      for (const example of method.examples) {
        doc += ``;
        doc += `\`\`\`crystal\n${example}\n\`\`\`\n`;
      }
    }

    return doc;
  }

  private formatTypeDetail(type: StdlibType): string {
    let detail = `${type.kind}: ${type.name}`;

    if (type.module && type.module !== 'core') {
      detail += ` (${type.module})`;
    }

    if (type.inherits && type.inherits.length > 0) {
      detail += ` < ${type.inherits.join(', ')}`;
    }

    if (type.includes && type.includes.length > 0) {
      detail += ` includes ${type.includes.join(', ')}`;
    }

    return detail;
  }

  private calculateMethodRelevance(method: StdlibMethod, context: CompletionContext): number {
    let relevance = 0.5;

    // Boost relevance based on context
    if (context.triggerCharacter === '.') {
      relevance += 0.3;
    }

    // Boost instance methods in method call context
    if (method.isInstanceMethod && !method.isClassMethod) {
      relevance += 0.2;
    }

    // Reduce relevance for private methods
    if (method.isPrivate && !this.options.includePrivate) {
      relevance -= 0.3;
    }

    // Reduce relevance for deprecated methods
    if (method.isDeprecated && !this.options.includeDeprecated) {
      relevance -= 0.2;
    }

    return Math.min(Math.max(relevance, 0), 1);
  }

  private shouldIncludeTypes(context: CompletionContext): boolean {
    // Include types in type annotation context
    return context.lineContent?.includes(':') || false;
  }

  private shouldIncludeMethods(context: CompletionContext): boolean {
    // Include methods after dot or in general context
    return context.triggerCharacter === '.' ||
           context.lineContent?.endsWith('.') ||
           !context.wordAtPosition;
  }

  private shouldIncludeConstants(context: CompletionContext): boolean {
    // Include constants in general context
    return true;
  }

  private shouldIncludeType(type: StdlibType, context: CompletionContext): boolean {
    // Check type filter based on context
    if (context.currentScope && context.currentScope !== 'global') {
      // Only include commonly used types in specific contexts
      const commonTypes = ['String', 'Array', 'Hash', 'Int32', 'Float64'];
      return commonTypes.includes(type.name);
    }

    return true;
  }

  private shouldIncludeMethod(method: StdlibMethod, context: CompletionContext): boolean {
    // Check privacy
    if (method.isPrivate && !this.options.includePrivate) {
      return false;
    }

    // Check deprecation
    if (method.isDeprecated && !this.options.includeDeprecated) {
      return false;
    }

    return true;
  }

  private matchesPrefix(text: string, prefix: string): boolean {
    if (!prefix) return true;
    return text.toLowerCase().startsWith(prefix.toLowerCase());
  }

  private generateTypeCacheKey(context: CompletionContext): string {
    return `types:${context.currentScope || 'global'}:${context.wordAtPosition || ''}`;
  }

  private generateMethodCacheKey(context: CompletionContext): string {
    return `methods:${context.currentScope || 'global'}:${context.wordAtPosition || ''}:${context.triggerCharacter || ''}`;
  }

  private generateConstantCacheKey(context: CompletionContext): string {
    return `constants:${context.currentScope || 'global'}:${context.wordAtPosition || ''}`;
  }

  private isCacheValid(): boolean {
    return this.cache.isValid && (Date.now() - this.cache.lastUpdated) < 300000; // 5 minutes
  }
}