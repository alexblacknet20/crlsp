/**
 * Document Manager for Crystal Language Server
 * Manages file tracking, content synchronization, and document lifecycle
 */

import {
  CrystalDocument,
  CrystalAST,
  CrystalToken[],
  SymbolTable,
  Diagnostic[],
  ReferenceMap,
  AnalysisStatus,
  DocumentDependency,
  Position,
  Range
} from '../types/crystal';
import { TextDocumentItem, TextDocumentContentChangeEvent } from '../types/lsp';

export interface DocumentManagerOptions {
  maxDocuments?: number;
  enableWatching?: boolean;
  analysisDelay?: number;
}

export interface DocumentChange {
  uri: string;
  type: 'create' | 'update' | 'delete';
  document?: CrystalDocument;
  changes?: TextDocumentContentChangeEvent[];
  version?: number;
}

export class DocumentManager {
  private documents = new Map<string, CrystalDocument>();
  private changeListeners = new Set<(change: DocumentChange) => void>();
  private analysisQueue = new Set<string>();
  private options: Required<DocumentManagerOptions>;

  constructor(options: DocumentManagerOptions = {}) {
    this.options = {
      maxDocuments: options.maxDocuments || 1000,
      enableWatching: options.enableWatching || true,
      analysisDelay: options.analysisDelay || 300
    };
  }

  /**
   * Create or update a document from LSP textDocument item
   */
  createOrUpdateDocument(item: TextDocumentItem): CrystalDocument {
    const uri = item.uri;
    const existing = this.documents.get(uri);

    if (existing) {
      // Update existing document
      return this.updateDocument(existing, item.text, item.version);
    } else {
      // Create new document
      return this.createDocument(item);
    }
  }

  /**
   * Create a new document
   */
  private createDocument(item: TextDocumentItem): CrystalDocument {
    const uri = item.uri;

    if (this.documents.size >= this.options.maxDocuments) {
      this.evictOldestDocument();
    }

    const document: CrystalDocument = {
      uri,
      filePath: this.uriToPath(uri),
      languageId: item.languageId === 'crystal' || item.languageId === 'ecr' ? item.languageId : 'crystal',
      version: item.version,
      content: item.text,
      contentHash: this.calculateContentHash(item.text),
      ast: null as any,
      tokens: [],
      symbols: null as any,
      diagnostics: [],
      references: null as any,
      dependencies: [],
      dependents: [],
      lastAnalyzed: new Date(),
      analysisStatus: AnalysisStatus.PENDING,
    };

    this.documents.set(uri, document);
    this.notifyChange({
      uri,
      type: 'create',
      document
    });

    console.log(`[DocumentManager] Created document: ${uri}`);
    return document;
  }

  /**
   * Update an existing document
   */
  updateDocument(document: CrystalDocument, newContent: string, newVersion: number): CrystalDocument {
    const oldContent = document.content;
    const oldHash = document.contentHash;
    const newHash = this.calculateContentHash(newContent);

    // Check if content actually changed
    if (oldHash === newHash) {
      return document;
    }

    // Update document properties
    document.version = newVersion;
    document.content = newContent;
    document.contentHash = newHash;
    document.analysisStatus = AnalysisStatus.PENDING;

    // Invalidate derived data
    document.ast = null as any;
    document.tokens = [];
    document.symbols = null as any;
    document.diagnostics = [];

    this.notifyChange({
      uri: document.uri,
      type: 'update',
      document,
      version: newVersion
    });

    console.log(`[DocumentManager] Updated document: ${document.uri} (v${newVersion})`);
    return document;
  }

  /**
   * Apply incremental changes to a document
   */
  applyChanges(document: CrystalDocument, changes: TextDocumentContentChangeEvent[], version: number): CrystalDocument {
    let newContent = document.content;

    // Apply changes in reverse order to maintain position accuracy
    for (const change of changes.reverse()) {
      if (change.range) {
        // Incremental change
        const startOffset = this.offsetAt(newContent, change.range.start);
        const endOffset = this.offsetAt(newContent, change.range.end);
        newContent =
          newContent.substring(0, startOffset) +
          change.text +
          newContent.substring(endOffset);
      } else {
        // Full document change
        newContent = change.text;
      }
    }

    return this.updateDocument(document, newContent, version);
  }

  /**
   * Get a document by URI
   */
  getDocument(uri: string): CrystalDocument | undefined {
    return this.documents.get(uri);
  }

  /**
   * Get all documents
   */
  getAllDocuments(): CrystalDocument[] {
    return Array.from(this.documents.values());
  }

  /**
   * Get documents by language
   */
  getDocumentsByLanguage(languageId: string): CrystalDocument[] {
    return this.getAllDocuments().filter(doc => doc.languageId === languageId);
  }

  /**
   * Check if a document exists
   */
  hasDocument(uri: string): boolean {
    return this.documents.has(uri);
  }

  /**
   * Remove a document
   */
  removeDocument(uri: string): boolean {
    const document = this.documents.get(uri);
    if (!document) {
      return false;
    }

    this.documents.delete(uri);
    this.notifyChange({
      uri,
      type: 'delete'
    });

    console.log(`[DocumentManager] Removed document: ${uri}`);
    return true;
  }

  /**
   * Get documents that depend on a given document
   */
  getDependents(uri: string): CrystalDocument[] {
    const document = this.documents.get(uri);
    if (!document) {
      return [];
    }

    return document.dependents
      .map(dependentUri => this.documents.get(dependentUri))
      .filter((doc): doc is CrystalDocument => doc !== undefined);
  }

  /**
   * Update document dependencies
   */
  updateDependencies(uri: string, dependencies: DocumentDependency[]): void {
    const document = this.documents.get(uri);
    if (!document) {
      return;
    }

    // Remove old dependencies
    for (const oldDep of document.dependencies) {
      const oldDoc = this.documents.get(oldDep.uri);
      if (oldDoc) {
        oldDoc.dependents = oldDoc.dependents.filter(dep => dep !== uri);
      }
    }

    // Add new dependencies
    document.dependencies = dependencies;
    for (const newDep of dependencies) {
      const depDoc = this.documents.get(newDep.uri);
      if (depDoc && !depDoc.dependents.includes(uri)) {
        depDoc.dependents.push(uri);
      }
    }
  }

  /**
   * Get document at a specific position
   */
  getDocumentAt(uri: string, position: Position): CrystalDocument | undefined {
    return this.getDocument(uri);
  }

  /**
   * Get text content of a document
   */
  getText(uri: string): string | undefined {
    const document = this.documents.get(uri);
    return document?.content;
  }

  /**
   * Get line content from a document
   */
  getLine(uri: string, line: number): string | undefined {
    const content = this.getText(uri);
    if (!content) {
      return undefined;
    }

    const lines = content.split('\n');
    return line < lines.length ? lines[line] : undefined;
  }

  /**
   * Get text range from a document
   */
  getTextRange(uri: string, range: Range): string | undefined {
    const content = this.getText(uri);
    if (!content) {
      return undefined;
    }

    const startOffset = this.offsetAt(content, range.start);
    const endOffset = this.offsetAt(content, range.end);
    return content.substring(startOffset, endOffset);
  }

  /**
   * Subscribe to document changes
   */
  onDocumentChange(listener: (change: DocumentChange) => void): () => void {
    this.changeListeners.add(listener);
    return () => this.changeListeners.delete(listener);
  }

  /**
   * Get document statistics
   */
  getStats(): {
    totalDocuments: number;
    crystalFiles: number;
    ecrFiles: number;
    totalSize: number;
    pendingAnalysis: number;
  } {
    const documents = this.getAllDocuments();
    const crystalFiles = documents.filter(doc => doc.languageId === 'crystal').length;
    const ecrFiles = documents.filter(doc => doc.languageId === 'ecr').length;
    const totalSize = documents.reduce((sum, doc) => sum + doc.content.length, 0);
    const pendingAnalysis = documents.filter(doc => doc.analysisStatus === AnalysisStatus.PENDING).length;

    return {
      totalDocuments: documents.length,
      crystalFiles,
      ecrFiles,
      totalSize,
      pendingAnalysis
    };
  }

  /**
   * Clear all documents
   */
  clear(): void {
    for (const uri of this.documents.keys()) {
      this.notifyChange({
        uri,
        type: 'delete'
      });
    }
    this.documents.clear();
    console.log('[DocumentManager] Cleared all documents');
  }

  /**
   * Private helper methods
   */

  private notifyChange(change: DocumentChange): void {
    for (const listener of this.changeListeners) {
      try {
        listener(change);
      } catch (error) {
        console.error('[DocumentManager] Error in change listener:', error);
      }
    }
  }

  private evictOldestDocument(): void {
    let oldestUri = '';
    let oldestTime = Date.now();

    for (const [uri, document] of this.documents) {
      if (document.lastAnalyzed.getTime() < oldestTime) {
        oldestTime = document.lastAnalyzed.getTime();
        oldestUri = uri;
      }
    }

    if (oldestUri) {
      this.removeDocument(oldestUri);
      console.log(`[DocumentManager] Evicted oldest document: ${oldestUri}`);
    }
  }

  private uriToPath(uri: string): string {
    try {
      const url = new URL(uri);
      return decodeURIComponent(url.pathname);
    } catch (error) {
      return uri;
    }
  }

  private calculateContentHash(content: string): string {
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(16);
  }

  private offsetAt(content: string, position: Position): number {
    let offset = 0;
    for (let line = 0; line < position.line; line++) {
      const index = content.indexOf('\n', offset);
      if (index === -1) break;
      offset = index + 1;
    }
    return offset + position.character;
  }
}