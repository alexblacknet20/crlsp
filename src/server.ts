/**
 * Crystal Language Server - Main Entry Point
 * A comprehensive Language Server Protocol implementation for Crystal
 */

import {
  createConnection,
  ProposedFeatures,
  InitializeParams,
  TextDocuments,
  TextDocumentSyncKind,
  InitializeResult,
  CompletionItem,
  TextDocumentPositionParams,
  TextDocumentEdit,
  WorkspaceEdit,
  Location,
  DocumentHighlight,
  Definition
} from 'vscode-languageserver/node';

import { TextDocument } from 'vscode-languageserver-textdocument';

// Import our Crystal language server components
import { CrystalDocumentManager } from './core/crystal/document-manager';
import { CrystalParser } from './core/crystal/parser';
import { SymbolTable } from './core/analysis/symbol-table';
import { TypeInferenceEngine } from './core/analysis/type-inference';
import { DiagnosticEngine } from './core/analysis/diagnostic-engine';
import { CompletionEngine } from './core/completion/completion-engine';
import { NavigationHandler } from './core/lsp/navigation';
import { LSPCompletionProvider } from './core/lsp/completion';
import { PerformanceManager } from './core/performance/performance-manager';
import { StdlibDatabase } from './core/stdlib/stdlib-db';

// Create a connection for the server
const connection = createConnection(ProposedFeatures.all);

// Create a simple text document manager
const documents = new TextDocuments(TextDocument);

let crystalServer: CrystalLanguageServer;

/**
 * Main Crystal Language Server class
 */
class CrystalLanguageServer {
  private documentManager: CrystalDocumentManager;
  private parser: CrystalParser;
  private symbolTable: SymbolTable;
  private typeInference: TypeInferenceEngine;
  private diagnosticEngine: DiagnosticEngine;
  private completionEngine: CompletionEngine;
  private navigationHandler: NavigationHandler;
  private completionProvider: LSPCompletionProvider;
  private performanceManager: PerformanceManager;
  private stdlibDatabase: StdlibDatabase;

  constructor() {
    // Initialize performance manager first
    this.performanceManager = new PerformanceManager({
      enableMonitoring: true,
      enableCaching: true,
      enableMemoryOptimization: true,
      autoOptimization: true
    });

    // Initialize core components
    this.documentManager = new CrystalDocumentManager();
    this.parser = new CrystalParser();
    this.symbolTable = new SymbolTable();
    this.typeInference = new TypeInferenceEngine(this.symbolTable);
    this.diagnosticEngine = new DiagnosticEngine(this.symbolTable, this.typeInference);
    this.stdlibDatabase = new StdlibDatabase();

    // Initialize completion system
    this.completionEngine = new CompletionEngine(
      this.symbolTable,
      this.typeInference,
      this.stdlibDatabase
    );

    // Initialize LSP providers
    this.navigationHandler = new NavigationHandler(
      new (await import('./core/navigation/navigation-engine')).NavigationEngine(
        this.symbolTable,
        this.typeInference
      )
    );

    this.completionProvider = new LSPCompletionProvider(this.completionEngine);

    this.setupEventListeners();
    this.setupPerformanceMonitoring();
  }

  private setupEventListeners(): void {
    // Document lifecycle events
    documents.onDidOpen(e => this.handleDocumentOpen(e));
    documents.onDidChangeContent(e => this.handleDocumentChange(e));
    documents.onDidClose(e => this.handleDocumentClose(e));

    // LSP request handlers
    connection.onInitialize(this.handleInitialize.bind(this));
    connection.onCompletion(this.handleCompletion.bind(this));
    connection.onDefinition(this.handleDefinition.bind(this));
    connection.onReferences(this.handleReferences.bind(this));
    connection.onDocumentHighlight(this.handleDocumentHighlight.bind(this));
    connection.onRenameRequest(this.handleRename.bind(this));
    connection.onDocumentFormatting(this.handleFormatting.bind(this));
  }

  private setupPerformanceMonitoring(): void {
    // Monitor performance events
    this.performanceManager.on('performanceAlert', (alert) => {
      connection.console.warn(`Performance Alert: ${alert.message}`);
    });

    this.performanceManager.on('systemHealth', (health) => {
      connection.console.info(`System Health: ${health.status} (${health.score}/100)`);
    });
  }

  private async handleInitialize(params: InitializeParams): Promise<InitializeResult> {
    console.log('Crystal Language Server initializing...');

    const capabilities = {
      textDocumentSync: TextDocumentSyncKind.Incremental,
      // Tell the client that this server supports code completion.
      completionProvider: {
        resolveProvider: false,
        triggerCharacters: ['.', ':', '(', '[', '"', "'", '@']
      },
      definitionProvider: true,
      referencesProvider: true,
      documentHighlightProvider: true,
      renameProvider: {
        prepareProvider: true
      },
      documentFormattingProvider: true,
      hoverProvider: true,
      documentSymbolProvider: true,
      workspaceSymbolProvider: true
    };

    console.log('Crystal Language Server initialized successfully');
    return { capabilities };
  }

  private async handleDocumentOpen(event: any): Promise<void> {
    const crystalDoc = this.documentManager.createDocument(event.document.uri, event.document.getText());
    await this.analyzeDocument(crystalDoc);
  }

  private async handleDocumentChange(event: any): Promise<void> {
    const crystalDoc = this.documentManager.getDocument(event.document.uri);
    if (crystalDoc) {
      crystalDoc.updateContent(event.document.getText());
      await this.analyzeDocument(crystalDoc);
    }
  }

  private async handleDocumentClose(event: any): Promise<void> {
    this.documentManager.removeDocument(event.document.uri);
  }

  private async analyzeDocument(crystalDoc: any): Promise<void> {
    const requestId = `analyze_${Date.now()}`;
    this.performanceManager.performanceMonitor.startRequest(requestId, 'document_analysis');

    try {
      // Parse the document
      const ast = this.parser.parse(crystalDoc.getContent());

      // Update symbol table
      this.symbolTable.updateDocument(crystalDoc.getUri(), ast);

      // Infer types
      this.typeInference.inferDocumentTypes(crystalDoc.getUri(), ast);

      // Generate diagnostics
      const diagnostics = this.diagnosticEngine.analyzeDocument(crystalDoc, ast);

      // Send diagnostics to client
      connection.sendDiagnostics({
        uri: crystalDoc.getUri(),
        diagnostics
      });

    } catch (error) {
      console.error(`Error analyzing document ${crystalDoc.getUri()}:`, error);
    } finally {
      this.performanceManager.performanceMonitor.endRequest(requestId, true);
    }
  }

  private async handleCompletion(params: TextDocumentPositionParams): Promise<CompletionItem[]> {
    const doc = documents.get(params.textDocument.uri);
    if (!doc) return [];

    try {
      const crystalDoc = this.documentManager.getDocument(params.textDocument.uri);
      if (!crystalDoc) return [];

      const completions = await this.completionProvider.getCompletions(
        crystalDoc,
        params.position,
        doc.getText()
      );

      return completions;
    } catch (error) {
      console.error('Error in completion:', error);
      return [];
    }
  }

  private async handleDefinition(params: TextDocumentPositionParams): Promise<Definition | Location[]> {
    const doc = documents.get(params.textDocument.uri);
    if (!doc) return [];

    try {
      const crystalDoc = this.documentManager.getDocument(params.textDocument.uri);
      if (!crystalDoc) return [];

      return await this.navigationHandler.handleDefinition({
        textDocument: params.textDocument,
        position: params.position
      }) || [];
    } catch (error) {
      console.error('Error in definition:', error);
      return [];
    }
  }

  private async handleReferences(params: any): Promise<Location[]> {
    const doc = documents.get(params.textDocument.uri);
    if (!doc) return [];

    try {
      const crystalDoc = this.documentManager.getDocument(params.textDocument.uri);
      if (!crystalDoc) return [];

      return await this.navigationHandler.handleReferences({
        textDocument: params.textDocument,
        position: params.position,
        context: params.context
      }) || [];
    } catch (error) {
      console.error('Error in references:', error);
      return [];
    }
  }

  private async handleDocumentHighlight(params: TextDocumentPositionParams): Promise<DocumentHighlight[]> {
    const doc = documents.get(params.textDocument.uri);
    if (!doc) return [];

    try {
      const crystalDoc = this.documentManager.getDocument(params.textDocument.uri);
      if (!crystalDoc) return [];

      return await this.navigationHandler.handleDocumentHighlight({
        textDocument: params.textDocument,
        position: params.position
      }) || [];
    } catch (error) {
      console.error('Error in document highlight:', error);
      return [];
    }
  }

  private async handleRename(params: any): Promise<WorkspaceEdit | null> {
    const doc = documents.get(params.textDocument.uri);
    if (!doc) return null;

    try {
      const crystalDoc = this.documentManager.getDocument(params.textDocument.uri);
      if (!crystalDoc) return null;

      return await this.navigationHandler.handleRename({
        textDocument: params.textDocument,
        position: params.position,
        newName: params.newName
      }) || null;
    } catch (error) {
      console.error('Error in rename:', error);
      return null;
    }
  }

  private async handleFormatting(params: any): Promise<TextDocumentEdit[]> {
    const doc = documents.get(params.textDocument.uri);
    if (!doc) return [];

    try {
      const crystalDoc = this.documentManager.getDocument(params.textDocument.uri);
      if (!crystalDoc) return [];

      const (await import('./core/navigation/code-formatting')).CodeFormattingProvider;

      // For now, return empty formatting
      return [];
    } catch (error) {
      console.error('Error in formatting:', error);
      return [];
    }
  }

  async dispose(): Promise<void> {
    await this.performanceManager.dispose();
  }
}

// Initialize the server
connection.onInitialize((params: InitializeParams) => {
  crystalServer = new CrystalLanguageServer();
  return crystalServer['handleInitialize'](params);
});

// Set up event handlers
documents.onDidOpen((event) => crystalServer?.handleDocumentOpen(event));
documents.onDidChangeContent((event) => crystalServer?.handleDocumentChange(event));
documents.onDidClose((event) => crystalServer?.handleDocumentClose(event));

connection.onCompletion((params) => crystalServer?.handleCompletion(params));
connection.onDefinition((params) => crystalServer?.handleDefinition(params));
connection.onReferences((params) => crystalServer?.handleReferences(params));
connection.onDocumentHighlight((params) => crystalServer?.handleDocumentHighlight(params));
connection.onRenameRequest((params) => crystalServer?.handleRename(params));
connection.onDocumentFormatting((params) => crystalServer?.handleFormatting(params));

// Start the server
connection.listen();

// Make the text document manager listen on the connection
documents.listen(connection);

console.log('Crystal Language Server started');