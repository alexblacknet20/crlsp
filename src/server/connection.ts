/**
 * LSP Server Connection Handler
 * Manages WebSocket and stdio connections for Crystal LSP server
 */

import {
  createConnection,
  ProposedFeatures,
  TextDocumentSyncKind,
  InitializeParams,
  InitializeResult,
  TextDocumentIdentifier,
  TextDocumentSyncOptions
} from 'vscode-languageserver';

import {
  CrystalLSPConfig,
  CrystalDocument,
  AnalysisStatus,
  CrystalErrorType,
  DiagnosticSeverity
} from '../types/crystal.js';
import {
  LSPMessage,
  InitializeParams as LSPInitializeParams,
  InitializeResult as LSPInitializeResult
} from '../types/lsp.js';

export type Connection = import('vscode-languageserver').Connection;

export interface CrystalLSPServer {
  connection: Connection;
  documents: Map<string, CrystalDocument>;
  config: CrystalLSPConfig;
  capabilities: any;
  workspaceRoot: string | null;
}

export class ConnectionHandler {
  private server: CrystalLSPServer;
  private messageQueue: LSPMessage[] = [];
  private isInitialized = false;

  constructor() {
    this.server = {
      connection: null as any,
      documents: new Map(),
      config: this.getDefaultConfig(),
      capabilities: {},
      workspaceRoot: null
    };
  }

  /**
   * Create and initialize LSP server connection
   */
  async createConnection(input: NodeJS.ReadableStream, output: NodeJS.WritableStream): Promise<Connection> {
    console.log('[CrystalLSP] Creating connection...');

    const connection = createConnection(input, output);
    this.server.connection = connection;

    // Set up event handlers
    this.setupEventHandlers(connection);

    console.log('[CrystalLSP] Connection created successfully');
    return connection;
  }

  /**
   * Set up event handlers for LSP protocol
   */
  private setupEventHandlers(connection: Connection): void {
    // Handle incoming messages
    connection.onRequest(async (method, params, token) => {
      console.log(`[CrystalLSP] Received request: ${method}`);

      try {
        let result: any;

        switch (method) {
          case 'initialize':
            result = await this.handleInitialize(params as LSPInitializeParams);
            break;

          case 'textDocument/didOpen':
            await this.handleDidOpen(params);
            result = null;
            break;

          case 'textDocument/didChange':
            await this.handleDidChange(params);
            result = null;
            break;

          case 'textDocument/didClose':
            await this.handleDidClose(params);
            result = null;
            break;

          default:
            console.warn(`[CrystalLSP] Unknown method: ${method}`);
            throw new Error(`Method '${method}' not supported`);
        }

        return result;
      } catch (error) {
        console.error(`[CrystalLSP] Error handling ${method}:`, error);
        throw error;
      }
    });

    // Handle notifications
    connection.onNotification(async (method, params) => {
      console.log(`[CrystalLSP] Received notification: ${method}`);

      try {
        switch (method) {
          case 'exit':
            console.log('[CrystalLSP] Exit notification received');
            process.exit(0);
            break;

          case 'workspace/didChangeConfiguration':
            await this.handleConfigurationChange(params);
            break;

          default:
            console.log(`[CrystalLSP] Unhandled notification: ${method}`);
        }
      } catch (error) {
        console.error(`[CrystalLSP] Error handling notification ${method}:`, error);
      }
    });

    // Handle connection close
    connection.onClose(() => {
      console.log('[CrystalLSP] Connection closed');
      this.isInitialized = false;
    });

    // Handle errors
    connection.onError((error) => {
      console.error('[CrystalLSP] Connection error:', error);
    });
  }

  /**
   * Handle initialize request
   */
  private async handleInitialize(params: LSPInitializeParams): Promise<LSPInitializeResult> {
    console.log('[CrystalLSP] Initializing Crystal LSP server...');

    // Store workspace root
    this.server.workspaceRoot = params.rootUri;

    // Update configuration with client capabilities
    this.updateConfiguration(params.capabilities);

    // Send capabilities back to client
    const result: LSPInitializeResult = {
      capabilities: {
        textDocumentSync: TextDocumentSyncKind.Incremental,
        completion: {
          resolveProvider: true,
          triggerCharacters: ['.', '@', '#', '<', '"', "'", '/', '$'],
        },
        hover: {
          contentFormat: 'markdown',
        },
        definition: true,
        references: true,
        documentSymbolProvider: true,
        workspaceSymbolProvider: true,
        codeActionProvider: {
          codeActionKinds: ['quickfix', 'refactor'],
          resolveProvider: true,
        },
        renameProvider: {
          prepareProvider: true,
        },
        workspace: {
          workspaceFolders: {
            supported: ['file'],
            changeNotifications: true,
          },
        },
      },
      serverInfo: {
        name: 'Crystal Language Server',
        version: '1.0.0',
      },
    };

    this.isInitialized = true;
    console.log('[CrystalLSP] Server initialized successfully');

    return result;
  }

  /**
   * Handle textDocument/didOpen notification
   */
  private async handleDidOpen(params: any): Promise<void> {
    const { textDocument } = params;
    const { uri, languageId, version, text } = textDocument;

    console.log(`[CrystalLSP] Opened document: ${uri} (${languageId})`);

    // Create Crystal document
    const document: CrystalDocument = {
      uri,
      filePath: this.uriToPath(uri),
      languageId: languageId === 'crystal' || languageId === 'ecr' ? languageId : 'crystal',
      version,
      content: text,
      contentHash: this.calculateContentHash(text),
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

    // Store document
    this.server.documents.set(uri, document);

    // Schedule analysis
    this.scheduleAnalysis(document);
  }

  /**
   * Handle textDocument/didChange notification
   */
  private async handleDidChange(params: any): Promise<void> {
    const { textDocument, contentChanges } = params;
    const { uri, version } = textDocument;

    const document = this.server.documents.get(uri);
    if (!document) {
      console.warn(`[CrystalLSP] Change notification for unknown document: ${uri}`);
      return;
    }

    // Update document
    document.version = version;

    // Apply content changes
    for (const change of contentChanges) {
      if (change.range) {
        // Incremental change
        const startOffset = this.offsetAt(document.content, change.range.start);
        const endOffset = this.offsetAt(document.content, change.range.end);
        document.content =
          document.content.substring(0, startOffset) +
          change.text +
          document.content.substring(endOffset);
      } else {
        // Full document change
        document.content = change.text;
      }
    }

    // Update content hash
    document.contentHash = this.calculateContentHash(document.content);
    document.analysisStatus = AnalysisStatus.PENDING;

    console.log(`[CrystalLSP] Changed document: ${uri} (v${version})`);

    // Schedule analysis
    this.scheduleAnalysis(document);
  }

  /**
   * Handle textDocument/didClose notification
   */
  private async handleDidClose(params: any): Promise<void> {
    const { textDocument } = params;
    const { uri } = textDocument;

    console.log(`[CrystalLSP] Closed document: ${uri}`);

    // Remove from documents
    this.server.documents.delete(uri);
  }

  /**
   * Handle workspace/didChangeConfiguration notification
   */
  private async handleConfigurationChange(params: any): Promise<void> {
    console.log('[CrystalLSP] Configuration changed');
    // Implementation for configuration changes
  }

  /**
   * Schedule document analysis
   */
  private scheduleAnalysis(document: CrystalDocument): void {
    console.log(`[CrystalLSP] Scheduling analysis for: ${document.uri}`);

    // Add to message queue for processing
    this.messageQueue.push({
      jsonrpc: '2.0',
      method: 'crystal/analyze',
      params: {
        document: {
          uri: document.uri,
          content: document.content,
          version: document.version,
        },
      },
    });

    // Process message queue
    this.processMessageQueue();
  }

  /**
   * Process queued messages
   */
  private async processMessageQueue(): Promise<void> {
    while (this.messageQueue.length > 0 && this.isInitialized) {
      const message = this.messageQueue.shift();

      try {
        // Process message (implementation will be added in analyzer tasks)
        console.log(`[CrystalLSP] Processing message: ${message.method}`);
      } catch (error) {
        console.error(`[CrystalLSP] Error processing message:`, error);
      }
    }
  }

  /**
   * Update configuration based on client capabilities
   */
  private updateConfiguration(capabilities: any): void {
    // Update server configuration based on client capabilities
    this.server.capabilities = capabilities;

    // Adjust config based on client features
    if (capabilities.textDocument?.completion?.dynamicRegistration) {
      console.log('[CrystalLSP] Client supports dynamic completion registration');
    }

    if (capabilities.workspace?.workspaceFolders) {
      console.log('[CrystalLSP] Client supports workspace folders');
    }
  }

  /**
   * Get default configuration
   */
  private getDefaultConfig(): CrystalLSPConfig {
    return {
      files: {
        include: ['**/*.cr', '**/*.ecr'],
        exclude: ['**/node_modules/**', '**/build/**', '**/.git/**'],
        maxFileSize: 1024 * 1024, // 1MB
        watchFiles: true,
      },
      analysis: {
        enableTypeChecking: true,
        enableDiagnostics: true,
        diagnosticDelay: 300,
        enableIncremental: true,
      },
      performance: {
        maxConcurrentAnalyses: 4,
        cacheSize: 10000,
        analysisTimeout: 30000,
      },
      stdlib: {
        coverageTier: 'core',
        autoUpdate: true,
        customPaths: [],
      },
      ecr: {
        enableAnalysis: true,
        inferOutputType: true,
        variableTracking: true,
      },
      features: {
        completion: {
          enable: true,
          includeStdlib: true,
          includePrivate: false,
          maxResults: 50,
        },
        hover: {
          enable: true,
          includeDocumentation: true,
          includeTypeInfo: true,
        },
        navigation: {
          enableDefinition: true,
          enableReferences: true,
          enableSymbolSearch: true,
        },
      },
    };
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<CrystalLSPConfig>): void {
    this.server.config = { ...this.server.config, ...config };
    console.log('[CrystalLSP] Configuration updated');
  }

  /**
   * Get current configuration
   */
  getConfig(): CrystalLSPConfig {
    return this.server.config;
  }

  /**
   * Get connection instance
   */
  getConnection(): Connection {
    return this.server.connection;
  }

  /**
   * Get server instance
   */
  getServer(): CrystalLSPServer {
    return this.server;
  }

  /**
   * Check if server is initialized
   */
  isServerInitialized(): boolean {
    return this.isInitialized;
  }

  /**
   * Utility: Convert URI to file path
   */
  private uriToPath(uri: string): string {
    try {
      const url = new URL(uri);
      return url.pathname;
    } catch (error) {
      return uri;
    }
  }

  /**
   * Utility: Calculate content hash
   */
  private calculateContentHash(content: string): string {
    // Simple hash implementation (in production, use crypto)
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(16);
  }

  /**
   * Utility: Get character offset from position
   */
  private offsetAt(content: string, position: { line: number; character: number }): number {
    let offset = 0;
    for (let line = 0; line < position.line; line++) {
      const index = content.indexOf('\n', offset);
      if (index === -1) break;
      offset = index + 1;
    }
    return offset + position.character;
  }
}