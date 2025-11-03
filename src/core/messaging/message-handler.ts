/**
 * LSP Message Handling Infrastructure
 * Provides core message routing and processing capabilities
 */

import { LSPMessage, InitializeParams, InitializeResult } from '../../types/lsp';
import { CrystalDocument } from '../../types/crystal';

export interface MessageHandler {
  canHandle(method: string): boolean;
  handle(params: any, token?: any): Promise<any>;
}

export interface RequestContext {
  method: string;
  params: any;
  token?: any;
  timestamp: number;
}

export class MessageRouter {
  private handlers = new Map<string, MessageHandler>();
  private middleware: MiddlewareFunction[] = [];

  /**
   * Register a handler for a specific LSP method
   */
  register(method: string, handler: MessageHandler): void {
    this.handlers.set(method, handler);
    console.log(`[MessageRouter] Registered handler for: ${method}`);
  }

  /**
   * Register middleware for message processing
   */
  use(middleware: MiddlewareFunction): void {
    this.middleware.push(middleware);
  }

  /**
   * Route an incoming LSP message to the appropriate handler
   */
  async routeMessage(context: RequestContext): Promise<any> {
    const { method, params, token } = context;

    console.log(`[MessageRouter] Routing message: ${method}`);

    // Apply middleware
    for (const middleware of this.middleware) {
      try {
        await middleware(context);
      } catch (error) {
        console.error(`[MessageRouter] Middleware error:`, error);
        throw error;
      }
    }

    // Find appropriate handler
    const handler = this.handlers.get(method);
    if (!handler) {
      throw new Error(`No handler registered for method: ${method}`);
    }

    // Verify handler can process this method
    if (!handler.canHandle(method)) {
      throw new Error(`Handler cannot process method: ${method}`);
    }

    // Execute handler
    try {
      const result = await handler.handle(params, token);
      console.log(`[MessageRouter] Successfully handled: ${method}`);
      return result;
    } catch (error) {
      console.error(`[MessageRouter] Handler error for ${method}:`, error);
      throw error;
    }
  }

  /**
   * Get all registered methods
   */
  getRegisteredMethods(): string[] {
    return Array.from(this.handlers.keys());
  }

  /**
   * Check if a method has a registered handler
   */
  hasHandler(method: string): boolean {
    return this.handlers.has(method);
  }
}

export type MiddlewareFunction = (context: RequestContext) => Promise<void>;

/**
 * Logging middleware for message routing
 */
export const loggingMiddleware: MiddlewareFunction = async (context) => {
  const { method, params } = context;
  console.log(`[Middleware] Processing ${method} request`);

  if (process.env.NODE_ENV === 'development') {
    console.log(`[Middleware] Request params:`, JSON.stringify(params, null, 2));
  }
};

/**
 * Timing middleware for performance monitoring
 */
export const timingMiddleware: MiddlewareFunction = async (context) => {
  const startTime = Date.now();

  // Store start time for later calculation
  (context as any).startTime = startTime;
};

export const timingCompleteMiddleware: MiddlewareFunction = async (context) => {
  const startTime = (context as any).startTime;
  if (startTime) {
    const duration = Date.now() - startTime;
    console.log(`[Middleware] ${context.method} completed in ${duration}ms`);
  }
};

/**
 * Validation middleware for request parameters
 */
export const validationMiddleware: MiddlewareFunction = async (context) => {
  const { method, params } = context;

  // Basic validation for common methods
  switch (method) {
    case 'initialize':
      if (!params || typeof params.rootUri !== 'string') {
        throw new Error('Invalid initialize request: missing rootUri');
      }
      break;

    case 'textDocument/didOpen':
      if (!params?.textDocument?.uri || !params?.textDocument?.text) {
        throw new Error('Invalid textDocument/didOpen request');
      }
      break;

    case 'textDocument/didChange':
      if (!params?.textDocument?.uri || !Array.isArray(params?.contentChanges)) {
        throw new Error('Invalid textDocument/didChange request');
      }
      break;

    case 'textDocument/completion':
      if (!params?.textDocument?.uri || !params?.position) {
        throw new Error('Invalid textDocument/completion request');
      }
      break;
  }
};

/**
 * Base class for message handlers
 */
export abstract class BaseMessageHandler implements MessageHandler {
  protected router: MessageRouter;

  constructor(router: MessageRouter) {
    this.router = router;
  }

  abstract canHandle(method: string): boolean;
  abstract handle(params: any, token?: any): Promise<any>;

  /**
   * Emit an event to other parts of the system
   */
  protected emit(event: string, data: any): void {
    console.log(`[MessageHandler] Emitting event: ${event}`);
    // Event emission implementation would go here
  }

  /**
   * Get current timestamp
   */
  protected now(): number {
    return Date.now();
  }
}

/**
 * Request context with additional metadata
 */
export interface EnhancedRequestContext extends RequestContext {
  connectionId?: string;
  workspaceRoot?: string;
  capabilities?: any;
  document?: CrystalDocument;
}

/**
 * Enhanced message router with additional context
 */
export class EnhancedMessageRouter extends MessageRouter {
  private connections = new Map<string, EnhancedRequestContext>();

  /**
   * Register a new connection context
   */
  registerConnection(connectionId: string, context: Partial<EnhancedRequestContext>): void {
    this.connections.set(connectionId, {
      method: '',
      params: null,
      timestamp: Date.now(),
      ...context
    });
  }

  /**
   * Get connection context
   */
  getConnection(connectionId: string): EnhancedRequestContext | undefined {
    return this.connections.get(connectionId);
  }

  /**
   * Update connection context
   */
  updateConnection(connectionId: string, updates: Partial<EnhancedRequestContext>): void {
    const existing = this.connections.get(connectionId);
    if (existing) {
      this.connections.set(connectionId, { ...existing, ...updates });
    }
  }

  /**
   * Remove connection context
   */
  removeConnection(connectionId: string): void {
    this.connections.delete(connectionId);
  }
}