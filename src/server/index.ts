/**
 * Crystal Language Server Protocol Entry Point
 * Main server initialization and startup logic
 */

import { ConnectionHandler } from './connection';
import { CrystalLSPConfig } from '../types/crystal';

export interface ServerOptions {
  port?: number;
  host?: string;
  stdio?: boolean;
  config?: Partial<CrystalLSPConfig>;
}

/**
 * Main Crystal LSP Server class
 */
export class CrystalLSPServer {
  private connectionHandler: ConnectionHandler;
  private isRunning = false;

  constructor(options: ServerOptions = {}) {
    this.connectionHandler = new ConnectionHandler();

    // Apply configuration if provided
    if (options.config) {
      this.connectionHandler.updateConfig(options.config);
    }
  }

  /**
   * Start the LSP server
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      throw new Error('Server is already running');
    }

    console.log('[CrystalLSP] Starting Crystal Language Server...');

    try {
      // Determine connection type based on environment
      if (process.argv.includes('--stdio')) {
        await this.startStdioServer();
      } else if (process.argv.includes('--socket')) {
        const port = this.getPortFromArgs() || 3000;
        await this.startSocketServer(port);
      } else {
        // Default to stdio for LSP compliance
        await this.startStdioServer();
      }

      this.isRunning = true;
      console.log('[CrystalLSP] Server started successfully');
    } catch (error) {
      console.error('[CrystalLSP] Failed to start server:', error);
      throw error;
    }
  }

  /**
   * Start server using stdio (standard LSP communication)
   */
  private async startStdioServer(): Promise<void> {
    console.log('[CrystalLSP] Starting stdio server...');

    const connection = await this.connectionHandler.createConnection(
      process.stdin,
      process.stdout
    );

    // Handle process signals
    process.on('SIGINT', () => {
      console.log('[CrystalLSP] Received SIGINT, shutting down...');
      this.shutdown();
    });

    process.on('SIGTERM', () => {
      console.log('[CrystalLSP] Received SIGTERM, shutting down...');
      this.shutdown();
    });

    // Start listening for messages
    connection.listen();
  }

  /**
   * Start server using WebSocket (for development/testing)
   */
  private async startSocketServer(port: number): Promise<void> {
    console.log(`[CrystalLSP] Starting socket server on port ${port}...`);

    // WebSocket server implementation would go here
    // For now, we'll fall back to stdio
    console.warn('[CrystalLSP] WebSocket server not implemented, falling back to stdio');
    await this.startStdioServer();
  }

  /**
   * Shutdown the server gracefully
   */
  async shutdown(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    console.log('[CrystalLSP] Shutting down server...');
    this.isRunning = false;

    // Cleanup would go here
    // Close connections, save caches, etc.

    process.exit(0);
  }

  /**
   * Get port from command line arguments
   */
  private getPortFromArgs(): number | null {
    const portIndex = process.argv.indexOf('--port');
    if (portIndex !== -1 && portIndex + 1 < process.argv.length) {
      const port = parseInt(process.argv[portIndex + 1], 10);
      return isNaN(port) ? null : port;
    }
    return null;
  }

  /**
   * Get server configuration
   */
  getConfig(): CrystalLSPConfig {
    return this.connectionHandler.getConfig();
  }

  /**
   * Update server configuration
   */
  updateConfig(config: Partial<CrystalLSPConfig>): void {
    this.connectionHandler.updateConfig(config);
  }

  /**
   * Check if server is running
   */
  isActive(): boolean {
    return this.isRunning;
  }
}

/**
 * CLI entry point
 */
async function main(): Promise<void> {
  try {
    const server = new CrystalLSPServer();
    await server.start();
  } catch (error) {
    console.error('[CrystalLSP] Fatal error:', error);
    process.exit(1);
  }
}

// Start server if this file is run directly
if (require.main === module) {
  main().catch((error) => {
    console.error('[CrystalLSP] Unhandled error:', error);
    process.exit(1);
  });
}

export { main };