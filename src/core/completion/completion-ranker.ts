/**
 * Completion Ranking and Filtering System for Crystal Language Server
 * Ranks completion items by relevance and applies intelligent filtering
 */

import { CompletionItem } from './completion-engine';
import { CompletionContext } from '../lsp/completion';
import { CrystalSymbol, CrystalType, SymbolType, Visibility } from '../../types/crystal';

export interface RankingOptions {
  enableFuzzyMatching?: boolean;
  enableContextAwareRanking?: boolean;
  enableLearning?: boolean;
  maxResults?: number;
  boostRecent?: boolean;
  boostLocal?: boolean;
}

export interface RankingWeights {
  prefixMatch: number;
  fuzzyMatch: number;
  contextRelevance: number;
  frequency: number;
  recency: number;
  visibility: number;
  typeMatch: number;
}

export interface RankingMetrics {
  prefixScore: number;
  fuzzyScore: number;
  contextScore: number;
  frequencyScore: number;
  recencyScore: number;
  visibilityScore: number;
  typeScore: number;
  totalScore: number;
}

export interface FilterCriteria {
  kind?: string[];
  visibility?: Visibility[];
  source?: string[];
  minRelevance?: number;
  includePrivate?: boolean;
  includeDeprecated?: boolean;
}

export interface UsageStatistics {
  symbolUsage: Map<string, number>;
  lastUsed: Map<string, number>;
  contextPatterns: Map<string, string[]>;
  totalCompletions: number;
  learningEnabled: boolean;
}

export class CompletionRanker {
  private options: Required<RankingOptions>;
  private weights: RankingWeights;
  private usageStats: UsageStatistics;
  private learningData = new Map<string, any>();

  constructor(options: RankingOptions = {}) {
    this.options = {
      enableFuzzyMatching: options.enableFuzzyMatching !== false,
      enableContextAwareRanking: options.enableContextAwareRanking !== false,
      enableLearning: options.enableLearning || false,
      maxResults: options.maxResults || 50,
      boostRecent: options.boostRecent !== false,
      boostLocal: options.boostLocal !== false
    };

    this.weights = {
      prefixMatch: 100,
      fuzzyMatch: 50,
      contextRelevance: 80,
      frequency: 30,
      recency: 20,
      visibility: 40,
      typeMatch: 60
    };

    this.usageStats = {
      symbolUsage: new Map(),
      lastUsed: new Map(),
      contextPatterns: new Map(),
      totalCompletions: 0,
      learningEnabled: this.options.enableLearning
    };
  }

  /**
   * Rank completion items based on relevance
   */
  rankCompletions(items: CompletionItem[], context: CompletionContext): CompletionItem[] {
    const scoredItems = items.map(item => ({
      item,
      metrics: this.calculateRankingMetrics(item, context)
    }));

    // Sort by total score (descending)
    scoredItems.sort((a, b) => b.metrics.totalScore - a.metrics.totalScore);

    // Apply learning boost if enabled
    if (this.options.enableLearning) {
      this.applyLearningBoost(scoredItems, context);
    }

    // Filter items
    const filteredItems = this.filterItems(scoredItems.map(s => s.item), context);

    // Return top results
    return filteredItems.slice(0, this.options.maxResults);
  }

  /**
   * Filter completion items based on criteria
   */
  filterItems(items: CompletionItem[], context: CompletionContext, criteria?: FilterCriteria): CompletionItem[] {
    const filterCriteria: FilterCriteria = criteria || {
      includePrivate: false,
      includeDeprecated: false
    };

    return items.filter(item => {
      // Filter by kind
      if (filterCriteria.kind && filterCriteria.kind.length > 0) {
        if (!filterCriteria.kind.includes(item.kind)) {
          return false;
        }
      }

      // Filter by visibility
      if (filterCriteria.visibility && filterCriteria.visibility.length > 0) {
        const itemVisibility = this.getItemVisibility(item);
        if (!filterCriteria.visibility.includes(itemVisibility)) {
          return false;
        }
      }

      // Filter by source
      if (filterCriteria.source && filterCriteria.source.length > 0) {
        if (!filterCriteria.source.includes(item.source)) {
          return false;
        }
      }

      // Filter by relevance
      if (filterCriteria.minRelevance !== undefined) {
        if (item.relevance < filterCriteria.minRelevance) {
          return false;
        }
      }

      // Filter private items
      if (!filterCriteria.includePrivate && this.isPrivateItem(item)) {
        return false;
      }

      // Filter deprecated items
      if (!filterCriteria.includeDeprecated && this.isDeprecatedItem(item)) {
        return false;
      }

      return true;
    });
  }

  /**
   * Record completion usage for learning
   */
  recordUsage(selectedItem: CompletionItem, context: CompletionContext): void {
    if (!this.options.enableLearning) {
      return;
    }

    // Update usage statistics
    const currentUsage = this.usageStats.symbolUsage.get(selectedItem.label) || 0;
    this.usageStats.symbolUsage.set(selectedItem.label, currentUsage + 1);
    this.usageStats.lastUsed.set(selectedItem.label, Date.now());
    this.usageStats.totalCompletions++;

    // Update context patterns
    const contextKey = this.generateContextKey(context);
    if (!this.usageStats.contextPatterns.has(contextKey)) {
      this.usageStats.contextPatterns.set(contextKey, []);
    }

    const contextItems = this.usageStats.contextPatterns.get(contextKey)!;
    if (!contextItems.includes(selectedItem.label)) {
      contextItems.push(selectedItem.label);
    }

    // Limit stored data
    this.pruneUsageData();
  }

  /**
   * Get ranking statistics
   */
  getRankingStats(): {
    totalUsages: number;
    uniqueSymbols: number;
    averageUsage: number;
    mostUsed: Array<{ symbol: string; count: number }>;
    learningEnabled: boolean;
  } {
    const totalUsages = Array.from(this.usageStats.symbolUsage.values()).reduce((sum, count) => sum + count, 0);
    const uniqueSymbols = this.usageStats.symbolUsage.size;
    const averageUsage = uniqueSymbols > 0 ? totalUsages / uniqueSymbols : 0;

    const mostUsed = Array.from(this.usageStats.symbolUsage.entries())
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([symbol, count]) => ({ symbol, count }));

    return {
      totalUsages,
      uniqueSymbols,
      averageUsage,
      mostUsed,
      learningEnabled: this.usageStats.learningEnabled
    };
  }

  /**
   * Update ranking weights
   */
  updateWeights(weights: Partial<RankingWeights>): void {
    this.weights = { ...this.weights, ...weights };
  }

  /**
   * Update ranking options
   */
  updateOptions(options: Partial<RankingOptions>): void {
    this.options = { ...this.options, ...options };
    this.usageStats.learningEnabled = this.options.enableLearning;
  }

  /**
   * Clear learning data
   */
  clearLearningData(): void {
    this.usageStats.symbolUsage.clear();
    this.usageStats.lastUsed.clear();
    this.usageStats.contextPatterns.clear();
    this.usageStats.totalCompletions = 0;
  }

  /**
   * Private helper methods
   */

  private calculateRankingMetrics(item: CompletionItem, context: CompletionContext): RankingMetrics {
    const prefixScore = this.calculatePrefixScore(item, context);
    const fuzzyScore = this.calculateFuzzyScore(item, context);
    const contextScore = this.calculateContextScore(item, context);
    const frequencyScore = this.calculateFrequencyScore(item);
    const recencyScore = this.calculateRecencyScore(item);
    const visibilityScore = this.calculateVisibilityScore(item);
    const typeScore = this.calculateTypeScore(item, context);

    const totalScore =
      prefixScore * this.weights.prefixMatch +
      fuzzyScore * this.weights.fuzzyMatch +
      contextScore * this.weights.contextRelevance +
      frequencyScore * this.weights.frequency +
      recencyScore * this.weights.recency +
      visibilityScore * this.weights.visibility +
      typeScore * this.weights.typeMatch;

    return {
      prefixScore,
      fuzzyScore,
      contextScore,
      frequencyScore,
      recencyScore,
      visibilityScore,
      typeScore,
      totalScore
    };
  }

  private calculatePrefixScore(item: CompletionItem, context: CompletionContext): number {
    if (!context.wordAtPosition) {
      return 0;
    }

    const itemLabel = item.label.toLowerCase();
    const prefix = context.wordAtPosition.toLowerCase();

    if (itemLabel === prefix) {
      return 100; // Exact match
    }

    if (itemLabel.startsWith(prefix)) {
      return 80; // Prefix match
    }

    // Check camel case matching
    if (this.matchesCamelCase(itemLabel, prefix)) {
      return 60;
    }

    // Check snake case matching
    if (this.matchesSnakeCase(itemLabel, prefix)) {
      return 50;
    }

    return 0;
  }

  private calculateFuzzyScore(item: CompletionItem, context: CompletionContext): number {
    if (!this.options.enableFuzzyMatching || !context.wordAtPosition) {
      return 0;
    }

    const itemLabel = item.label.toLowerCase();
    const prefix = context.wordAtPosition.toLowerCase();

    // Simple fuzzy matching using Levenshtein distance
    const distance = this.calculateLevenshteinDistance(prefix, itemLabel);
    const maxLength = Math.max(prefix.length, itemLabel.length);
    const similarity = 1 - (distance / maxLength);

    return Math.floor(similarity * 100);
  }

  private calculateContextScore(item: CompletionItem, context: CompletionContext): number {
    let score = 0;

    // Boost local symbols
    if (this.options.boostLocal && item.source === 'local') {
      score += 30;
    }

    // Boost items in current scope
    if (context.currentScope && this.isInCurrentScope(item, context)) {
      score += 40;
    }

    // Boost items matching import context
    if (context.importContext && this.matchesImportContext(item, context)) {
      score += 20;
    }

    // Boost method completions in method call context
    if (context.triggerCharacter === '.' && item.kind === 'method') {
      score += 50;
    }

    // Boost type completions in type annotation context
    if (context.lineContent?.includes(':') && item.kind === 'class') {
      score += 30;
    }

    return Math.min(score, 100);
  }

  private calculateFrequencyScore(item: CompletionItem): number {
    if (!this.options.enableLearning) {
      return 50; // Default score when learning is disabled
    }

    const usage = this.usageStats.symbolUsage.get(item.label) || 0;
    const maxUsage = Math.max(...Array.from(this.usageStats.symbolUsage.values()), 1);

    // Normalize to 0-100 scale
    return Math.floor((usage / maxUsage) * 100);
  }

  private calculateRecencyScore(item: CompletionItem): number {
    if (!this.options.enableLearning || !this.options.boostRecent) {
      return 50;
    }

    const lastUsed = this.usageStats.lastUsed.get(item.label);
    if (!lastUsed) {
      return 0;
    }

    const now = Date.now();
    const daysSinceUse = (now - lastUsed) / (1000 * 60 * 60 * 24);

    // Decay score based on time since last use
    return Math.max(0, 100 - Math.floor(daysSinceUse * 5));
  }

  private calculateVisibilityScore(item: CompletionItem): number {
    const visibility = this.getItemVisibility(item);

    switch (visibility) {
      case Visibility.PUBLIC:
        return 100;
      case Visibility.PROTECTED:
        return 70;
      case Visibility.PRIVATE:
        return 30;
      default:
        return 50;
    }
  }

  private calculateTypeScore(item: CompletionItem, context: CompletionContext): number {
    // This would use type inference to boost items matching expected types
    // For now, provide a basic implementation
    if (item.type && context.wordAtPosition) {
      // Boost if type name contains the prefix
      if (item.type.name.toLowerCase().includes(context.wordAtPosition.toLowerCase())) {
        return 80;
      }
    }

    return 50;
  }

  private applyLearningBoost(scoredItems: Array<{ item: CompletionItem; metrics: RankingMetrics }>, context: CompletionContext): void {
    const contextKey = this.generateContextKey(context);
    const contextItems = this.usageStats.contextPatterns.get(contextKey);

    if (!contextItems) {
      return;
    }

    for (const scored of scoredItems) {
      if (contextItems.includes(scored.item.label)) {
        // Boost items that have been used in this context before
        scored.metrics.contextScore += 20;
        scored.metrics.totalScore += 20 * this.weights.contextRelevance;
      }
    }
  }

  private getItemVisibility(item: CompletionItem): Visibility {
    if (item.symbol) {
      return item.symbol.visibility;
    }

    // Default to public for items without explicit visibility
    return Visibility.PUBLIC;
  }

  private isPrivateItem(item: CompletionItem): boolean {
    return this.getItemVisibility(item) === Visibility.PRIVATE;
  }

  private isDeprecatedItem(item: CompletionItem): boolean {
    // Check if item is marked as deprecated
    return item.documentation?.toLowerCase().includes('deprecated') || false;
  }

  private isInCurrentScope(item: CompletionItem, context: CompletionContext): boolean {
    // This would check if the item is accessible in the current scope
    // For now, provide a basic implementation
    return item.source === 'local';
  }

  private matchesImportContext(item: CompletionItem, context: CompletionContext): boolean {
    if (!context.importContext || context.importContext.length === 0) {
      return true;
    }

    // Check if item comes from any of the imported modules
    return context.importContext.some(imp =>
      item.documentation?.includes(imp) ||
      item.detail?.includes(imp)
    );
  }

  private matchesCamelCase(text: string, pattern: string): boolean {
    // Convert both to camel case pattern and check match
    const textCamel = text.replace(/[^a-zA-Z]/g, '');
    const patternCamel = pattern.replace(/[^a-zA-Z]/g, '');

    let textIndex = 0;
    let patternIndex = 0;

    while (textIndex < textCamel.length && patternIndex < patternCamel.length) {
      if (textCamel[textIndex].toUpperCase() === patternCamel[patternIndex].toUpperCase()) {
        patternIndex++;
      }
      textIndex++;
    }

    return patternIndex === patternCamel.length && patternCamel.length > 0;
  }

  private matchesSnakeCase(text: string, pattern: string): boolean {
    // Check if pattern matches snake_case or kebab-case
    const textParts = text.split(/[-_]/);
    const patternParts = pattern.split(/[-_]/);

    if (patternParts.length === 1) {
      // Single word pattern
      return textParts.some(part => part.toLowerCase().startsWith(pattern.toLowerCase()));
    }

    // Multi-word pattern
    let textIndex = 0;
    for (const patternPart of patternParts) {
      while (textIndex < textParts.length) {
        if (textParts[textIndex].toLowerCase().startsWith(patternPart.toLowerCase())) {
          textIndex++;
          break;
        }
        textIndex++;
      }
    }

    return textIndex <= textParts.length;
  }

  private calculateLevenshteinDistance(str1: string, str2: string): number {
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

  private generateContextKey(context: CompletionContext): string {
    // Generate a key representing the completion context
    const parts = [
      context.document.uri,
      context.position.line.toString(),
      context.triggerCharacter || '',
      context.currentScope || '',
      (context.importContext || []).join(',')
    ];

    return parts.join('|');
  }

  private pruneUsageData(): void {
    // Limit stored usage data to prevent memory issues
    const maxEntries = 1000;

    if (this.usageStats.symbolUsage.size > maxEntries) {
      const entries = Array.from(this.usageStats.symbolUsage.entries())
        .sort(([, a], [, b]) => b - a)
        .slice(maxEntries);

      this.usageStats.symbolUsage.clear();
      entries.forEach(([key, value]) => {
        this.usageStats.symbolUsage.set(key, value);
      });
    }

    // Clean old last used entries (older than 30 days)
    const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
    for (const [key, timestamp] of this.usageStats.lastUsed.entries()) {
      if (timestamp < thirtyDaysAgo) {
        this.usageStats.lastUsed.delete(key);
        this.usageStats.symbolUsage.delete(key);
      }
    }

    // Limit context patterns
    const maxContexts = 500;
    if (this.usageStats.contextPatterns.size > maxContexts) {
      const contexts = Array.from(this.usageStats.contextPatterns.keys())
        .slice(maxContexts);

      contexts.forEach(key => {
        this.usageStats.contextPatterns.delete(key);
      });
    }
  }
}

/**
 * Completion filter for advanced filtering options
 */
export class CompletionFilter {
  /**
   * Create filter criteria from context
   */
  static createCriteriaFromContext(context: CompletionContext): FilterCriteria {
    const criteria: FilterCriteria = {
      includePrivate: false,
      includeDeprecated: false
    };

    // Adjust criteria based on context
    if (context.triggerCharacter === '.') {
      // In method call context, prefer methods and properties
      criteria.kind = ['method', 'property', 'field'];
    }

    if (context.lineContent?.includes(':')) {
      // In type annotation context, prefer types
      criteria.kind = ['class', 'module', 'interface'];
    }

    return criteria;
  }

  /**
   * Apply quick filters for common scenarios
   */
  static applyQuickFilter(items: CompletionItem[], scenario: 'constructor' | 'enum' | 'constant'): CompletionItem[] {
    switch (scenario) {
      case 'constructor':
        return items.filter(item =>
          item.kind === 'constructor' ||
          (item.kind === 'method' && item.label === 'new')
        );

      case 'enum':
        return items.filter(item =>
          item.kind === 'enum' ||
          (item.detail?.toLowerCase().includes('enum'))
        );

      case 'constant':
        return items.filter(item =>
          item.kind === 'constant' ||
          (item.label === item.label.toUpperCase())
        );

      default:
        return items;
    }
  }
}