/**
 * Dependency Tracker for Incremental Analysis
 * Tracks and manages dependencies between Crystal documents for efficient incremental updates
 */

import { CrystalDocument, DocumentDependency, Range, AnalysisStatus } from '../types/crystal';

export interface DependencyGraph {
  nodes: Map<string, DependencyNode>;
  edges: Map<string, Set<string>>;
  reverseEdges: Map<string, Set<string>>;
}

export interface DependencyNode {
  uri: string;
  document: CrystalDocument;
  dependencies: Set<string>;
  dependents: Set<string>;
  lastModified: number;
  analysisHash: string;
  needsReanalysis: boolean;
}

export interface DependencyChange {
  uri: string;
  type: 'added' | 'removed' | 'modified';
  oldDependencies?: string[];
  newDependencies?: string[];
  affectedDocuments: string[];
}

export interface DependencyTrackerOptions {
  maxGraphSize?: number;
  enableCircularDependencyDetection?: boolean;
  enableDependencyCaching?: boolean;
}

export class DependencyTracker {
  private graph: DependencyGraph;
  private options: Required<DependencyTrackerOptions>;
  private changeListeners = new Set<(change: DependencyChange) => void>();
  private dependencyCache = new Map<string, string[]>();

  constructor(options: DependencyTrackerOptions = {}) {
    this.options = {
      maxGraphSize: options.maxGraphSize || 10000,
      enableCircularDependencyDetection: options.enableCircularDependencyDetection || true,
      enableDependencyCaching: options.enableDependencyCaching || true
    };

    this.graph = {
      nodes: new Map(),
      edges: new Map(),
      reverseEdges: new Map()
    };
  }

  /**
   * Add or update a document in the dependency graph
   */
  addOrUpdateDocument(document: CrystalDocument, dependencies: DocumentDependency[]): DependencyChange {
    const uri = document.uri;
    const existingNode = this.graph.nodes.get(uri);
    const oldDependencies = existingNode ? Array.from(existingNode.dependencies) : [];

    // Extract dependency URIs
    const newDependencyUris = dependencies.map(dep => dep.uri);

    // Create or update node
    const node: DependencyNode = {
      uri,
      document,
      dependencies: new Set(newDependencyUris),
      dependents: existingNode?.dependents || new Set(),
      lastModified: Date.now(),
      analysisHash: this.calculateAnalysisHash(document, dependencies),
      needsReanalysis: false
    };

    this.graph.nodes.set(uri, node);

    // Update edges
    this.updateEdges(uri, oldDependencies, newDependencyUris);

    // Determine affected documents
    const affectedDocuments = this.getAffectedDocuments(uri);

    // Cache dependencies if enabled
    if (this.options.enableDependencyCaching) {
      this.dependencyCache.set(uri, newDependencyUris);
    }

    const change: DependencyChange = {
      uri,
      type: existingNode ? 'modified' : 'added',
      oldDependencies,
      newDependencies: newDependencyUris,
      affectedDocuments
    };

    this.notifyChange(change);
    return change;
  }

  /**
   * Remove a document from the dependency graph
   */
  removeDocument(uri: string): DependencyChange | null {
    const node = this.graph.nodes.get(uri);
    if (!node) {
      return null;
    }

    const oldDependencies = Array.from(node.dependencies);
    const affectedDocuments = this.getAffectedDocuments(uri);

    // Remove edges
    for (const depUri of node.dependencies) {
      const depEdges = this.graph.reverseEdges.get(depUri);
      if (depEdges) {
        depEdges.delete(uri);
        if (depEdges.size === 0) {
          this.graph.reverseEdges.delete(depUri);
        }
      }
    }

    // Remove reverse edges
    const reverseEdges = this.graph.reverseEdges.get(uri);
    if (reverseEdges) {
      for (const dependentUri of reverseEdges) {
        const dependentNode = this.graph.nodes.get(dependentUri);
        if (dependentNode) {
          dependentNode.dependencies.delete(uri);
        }
      }
      this.graph.reverseEdges.delete(uri);
    }

    // Remove node and edges
    this.graph.nodes.delete(uri);
    this.graph.edges.delete(uri);
    this.dependencyCache.delete(uri);

    const change: DependencyChange = {
      uri,
      type: 'removed',
      oldDependencies,
      affectedDocuments
    };

    this.notifyChange(change);
    return change;
  }

  /**
   * Get all documents that depend on a given document (transitively)
   */
  getDependents(uri: string, includeTransitive: boolean = true): string[] {
    const dependents = new Set<string>();
    const visited = new Set<string>();

    const collectDependents = (currentUri: string) => {
      if (visited.has(currentUri)) {
        return;
      }
      visited.add(currentUri);

      const reverseEdges = this.graph.reverseEdges.get(currentUri);
      if (reverseEdges) {
        for (const dependentUri of reverseEdges) {
          dependents.add(dependentUri);
          if (includeTransitive) {
            collectDependents(dependentUri);
          }
        }
      }
    };

    collectDependents(uri);
    return Array.from(dependents);
  }

  /**
   * Get all documents that a given document depends on (transitively)
   */
  getDependencies(uri: string, includeTransitive: boolean = true): string[] {
    const dependencies = new Set<string>();
    const visited = new Set<string>();

    const collectDependencies = (currentUri: string) => {
      if (visited.has(currentUri)) {
        return;
      }
      visited.add(currentUri);

      const node = this.graph.nodes.get(currentUri);
      if (node) {
        for (const depUri of node.dependencies) {
          dependencies.add(depUri);
          if (includeTransitive) {
            collectDependencies(depUri);
          }
        }
      }
    };

    collectDependencies(uri);
    return Array.from(dependencies);
  }

  /**
   * Check if a document needs reanalysis due to dependency changes
   */
  needsReanalysis(uri: string): boolean {
    const node = this.graph.nodes.get(uri);
    if (!node) {
      return false;
    }

    // Check if any dependencies have been modified
    for (const depUri of node.dependencies) {
      const depNode = this.graph.nodes.get(depUri);
      if (depNode && depNode.lastModified > node.lastModified) {
        return true;
      }
    }

    return node.needsReanalysis;
  }

  /**
   * Mark documents as needing reanalysis
   */
  markForReanalysis(uris: string[]): void {
    for (const uri of uris) {
      const node = this.graph.nodes.get(uri);
      if (node) {
        node.needsReanalysis = true;
      }
    }
  }

  /**
   * Clear reanalysis flags for documents
   */
  clearReanalysisFlags(uris: string[]): void {
    for (const uri of uris) {
      const node = this.graph.nodes.get(uri);
      if (node) {
        node.needsReanalysis = false;
      }
    }
  }

  /**
   * Get documents that need reanalysis
   */
  getDocumentsNeedingReanalysis(): string[] {
    const result: string[] = [];
    for (const [uri, node] of this.graph.nodes) {
      if (node.needsReanalysis) {
        result.push(uri);
      }
    }
    return result;
  }

  /**
   * Detect circular dependencies
   */
  detectCircularDependencies(): Array<{ cycle: string[]; description: string }> {
    if (!this.options.enableCircularDependencyDetection) {
      return [];
    }

    const cycles: Array<{ cycle: string[]; description: string }> = [];
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    const path: string[] = [];

    const dfs = (uri: string): boolean => {
      if (recursionStack.has(uri)) {
        // Found a cycle
        const cycleStart = path.indexOf(uri);
        const cycle = path.slice(cycleStart).concat(uri);
        cycles.push({
          cycle,
          description: `Circular dependency detected: ${cycle.join(' → ')}`
        });
        return true;
      }

      if (visited.has(uri)) {
        return false;
      }

      visited.add(uri);
      recursionStack.add(uri);
      path.push(uri);

      const node = this.graph.nodes.get(uri);
      if (node) {
        for (const depUri of node.dependencies) {
          if (dfs(depUri)) {
            return true;
          }
        }
      }

      recursionStack.delete(uri);
      path.pop();
      return false;
    };

    for (const uri of this.graph.nodes.keys()) {
      if (!visited.has(uri)) {
        dfs(uri);
      }
    }

    return cycles;
  }

  /**
   * Get topological order of documents for analysis
   */
  getTopologicalOrder(): string[] {
    const visited = new Set<string>();
    const order: string[] = [];

    const visit = (uri: string) => {
      if (visited.has(uri)) {
        return;
      }

      // Visit dependencies first
      const node = this.graph.nodes.get(uri);
      if (node) {
        for (const depUri of node.dependencies) {
          visit(depUri);
        }
      }

      visited.add(uri);
      order.push(uri);
    };

    for (const uri of this.graph.nodes.keys()) {
      visit(uri);
    }

    return order;
  }

  /**
   * Get dependency analysis order for a set of documents
   */
  getAnalysisOrder(uris: string[]): string[] {
    const dependencies = new Set<string>();
    const documents = new Set(uris);

    // Collect all dependencies
    for (const uri of uris) {
      const deps = this.getDependencies(uri, true);
      deps.forEach(dep => dependencies.add(dep));
    }

    // Combine documents and dependencies, then get topological order
    const allUris = new Set([...uris, ...dependencies]);
    const order = this.getTopologicalOrder();

    return order.filter(uri => allUris.has(uri));
  }

  /**
   * Get statistics about the dependency graph
   */
  getStats(): {
    totalDocuments: number;
    totalDependencies: number;
    averageDependenciesPerDocument: number;
    maxDependencyChain: number;
    documentsNeedingReanalysis: number;
    circularDependencies: number;
  } {
    const totalDocuments = this.graph.nodes.size;
    let totalDependencies = 0;
    let maxDependencyChain = 0;

    for (const node of this.graph.nodes.values()) {
      totalDependencies += node.dependencies.size;
      const chainLength = this.getDependencies(node.uri, true).length;
      maxDependencyChain = Math.max(maxDependencyChain, chainLength);
    }

    const circularDeps = this.detectCircularDependencies();
    const documentsNeedingReanalysis = this.getDocumentsNeedingReanalysis().length;

    return {
      totalDocuments,
      totalDependencies,
      averageDependenciesPerDocument: totalDocuments > 0 ? totalDependencies / totalDocuments : 0,
      maxDependencyChain,
      documentsNeedingReanalysis,
      circularDependencies: circularDeps.length
    };
  }

  /**
   * Export dependency graph for debugging
   */
  exportGraph(): {
    nodes: Array<{ uri: string; dependencies: string[]; dependents: string[]; needsReanalysis: boolean }>;
    edges: Array<{ from: string; to: string }>;
  } {
    const nodes = Array.from(this.graph.nodes.values()).map(node => ({
      uri: node.uri,
      dependencies: Array.from(node.dependencies),
      dependents: Array.from(node.dependents),
      needsReanalysis: node.needsReanalysis
    }));

    const edges: Array<{ from: string; to: string }> = [];
    for (const [from, toSet] of this.graph.edges) {
      for (const to of toSet) {
        edges.push({ from, to });
      }
    }

    return { nodes, edges };
  }

  /**
   * Subscribe to dependency changes
   */
  onChange(listener: (change: DependencyChange) => void): () => void {
    this.changeListeners.add(listener);
    return () => this.changeListeners.delete(listener);
  }

  /**
   * Clear the entire dependency graph
   */
  clear(): void {
    this.graph.nodes.clear();
    this.graph.edges.clear();
    this.graph.reverseEdges.clear();
    this.dependencyCache.clear();
  }

  /**
   * Private helper methods
   */

  private updateEdges(uri: string, oldDependencies: string[], newDependencies: string[]): void {
    // Remove old edges
    for (const oldDep of oldDependencies) {
      const edges = this.graph.edges.get(uri);
      if (edges) {
        edges.delete(oldDep);
        if (edges.size === 0) {
          this.graph.edges.delete(uri);
        }
      }

      const reverseEdges = this.graph.reverseEdges.get(oldDep);
      if (reverseEdges) {
        reverseEdges.delete(uri);
        if (reverseEdges.size === 0) {
          this.graph.reverseEdges.delete(oldDep);
        }
      }
    }

    // Add new edges
    for (const newDep of newDependencies) {
      if (!this.graph.edges.has(uri)) {
        this.graph.edges.set(uri, new Set());
      }
      this.graph.edges.get(uri)!.add(newDep);

      if (!this.graph.reverseEdges.has(newDep)) {
        this.graph.reverseEdges.set(newDep, new Set());
      }
      this.graph.reverseEdges.get(newDep)!.add(uri);
    }
  }

  private getAffectedDocuments(uri: string): string[] {
    // Get all documents that transitively depend on this document
    return this.getDependents(uri, true);
  }

  private calculateAnalysisHash(document: CrystalDocument, dependencies: DocumentDependency[]): string {
    const content = document.content;
    const depUris = dependencies.map(dep => dep.uri).sort().join(',');
    const combined = `${content}:${depUris}`;

    // Simple hash function
    let hash = 0;
    for (let i = 0; i < combined.length; i++) {
      const char = combined.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(16);
  }

  private notifyChange(change: DependencyChange): void {
    for (const listener of this.changeListeners) {
      try {
        listener(change);
      } catch (error) {
        console.error('[DependencyTracker] Error in change listener:', error);
      }
    }
  }
}