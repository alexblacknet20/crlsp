/**
 * LSP Diagnostics Handler for Crystal Language Server
 * Converts internal diagnostics to LSP diagnostic format and manages publishing
 */

import {
  PublishDiagnosticsParams,
  Diagnostic as LSPDiagnostic,
  DiagnosticSeverity as LSPDiagnosticSeverity,
  DiagnosticTag as LSPDiagnosticTag,
  Position,
  Range
} from '../../types/lsp';
import {
  Diagnostic,
  DiagnosticSeverity,
  CrystalErrorType,
  CrystalDocument,
  Range as CrystalRange,
  Position as CrystalPosition
} from '../../types/crystal';
import { Connection } from 'vscode-languageserver';

export interface DiagnosticPublisherOptions {
  enableRealtimePublishing?: boolean;
  debounceDelay?: number;
  maxDiagnosticsPerFile?: number;
  enableRelatedInformation?: boolean;
  enableTagging?: boolean;
}

export interface DiagnosticBatch {
  uri: string;
  diagnostics: LSPDiagnostic[];
  timestamp: number;
  version?: number;
}

export interface DiagnosticFilter {
  severity?: LSPDiagnosticSeverity[];
  errorType?: CrystalErrorType[];
  source?: string;
}

export class LSPDiagnosticHandler {
  private connection: Connection;
  private options: Required<DiagnosticPublisherOptions>;
  private pendingBatches = new Map<string, DiagnosticBatch>();
  private publishTimers = new Map<string, NodeJS.Timeout>();
  private lastPublishedVersions = new Map<string, number>();

  constructor(connection: Connection, options: DiagnosticPublisherOptions = {}) {
    this.connection = connection;
    this.options = {
      enableRealtimePublishing: options.enableRealtimePublishing !== false,
      debounceDelay: options.debounceDelay || 300,
      maxDiagnosticsPerFile: options.maxDiagnosticsPerFile || 1000,
      enableRelatedInformation: options.enableRelatedInformation !== false,
      enableTagging: options.enableTagging !== false
    };
  }

  /**
   * Publish diagnostics for a document
   */
  publishDiagnostics(uri: string, diagnostics: Diagnostic[], document?: CrystalDocument): void {
    const lspDiagnostics = this.convertToLSPDiagnostics(diagnostics, document);

    if (this.options.enableRealtimePublishing) {
      this.schedulePublish(uri, lspDiagnostics, document?.version);
    } else {
      this.publishImmediately(uri, lspDiagnostics, document?.version);
    }
  }

  /**
   * Clear diagnostics for a document
   */
  clearDiagnostics(uri: string): void {
    this.cancelScheduledPublish(uri);
    this.publishImmediately(uri, []);
    this.lastPublishedVersions.delete(uri);
  }

  /**
   * Convert Crystal diagnostics to LSP format
   */
  convertToLSPDiagnostics(diagnostics: Diagnostic[], document?: CrystalDocument): LSPDiagnostic[] {
    const lspDiagnostics: LSPDiagnostic[] = [];

    // Limit number of diagnostics to prevent overwhelming the client
    const limitedDiagnostics = diagnostics.slice(0, this.options.maxDiagnosticsPerFile);

    for (const diagnostic of limitedDiagnostics) {
      const lspDiagnostic = this.convertDiagnostic(diagnostic, document);
      if (lspDiagnostic) {
        lspDiagnostics.push(lspDiagnostic);
      }
    }

    return lspDiagnostics;
  }

  /**
   * Filter diagnostics based on criteria
   */
  filterDiagnostics(diagnostics: Diagnostic[], filter: DiagnosticFilter): Diagnostic[] {
    return diagnostics.filter(diagnostic => {
      // Filter by severity
      if (filter.severity && filter.severity.length > 0) {
        const lspSeverity = this.mapDiagnosticSeverity(diagnostic.severity);
        if (!lspSeverity || !filter.severity.includes(lspSeverity)) {
          return false;
        }
      }

      // Filter by error type
      if (filter.errorType && filter.errorType.length > 0) {
        if (!filter.errorType.includes(diagnostic.errorType)) {
          return false;
        }
      }

      // Filter by source
      if (filter.source && diagnostic.source !== filter.source) {
        return false;
      }

      return true;
    });
  }

  /**
   * Get diagnostic statistics
   */
  getDiagnosticStats(uri?: string): {
    total: number;
    bySeverity: Record<LSPDiagnosticSeverity, number>;
    byErrorType: Record<CrystalErrorType, number>;
    bySource: Record<string, number>;
    filesWithDiagnostics: number;
  } {
    // This would need access to stored diagnostics
    // For now, return placeholder stats
    return {
      total: 0,
      bySeverity: {
        [LSPDiagnosticSeverity.Error]: 0,
        [LSPDiagnosticSeverity.Warning]: 0,
        [LSPDiagnosticSeverity.Information]: 0,
        [LSPDiagnosticSeverity.Hint]: 0
      },
      byErrorType: {} as Record<CrystalErrorType, number>,
      bySource: {},
      filesWithDiagnostics: 0
    };
  }

  /**
   * Get all pending diagnostic batches
   */
  getPendingBatches(): DiagnosticBatch[] {
    return Array.from(this.pendingBatches.values());
  }

  /**
   * Cancel pending publish for a document
   */
  private cancelScheduledPublish(uri: string): void {
    const timer = this.publishTimers.get(uri);
    if (timer) {
      clearTimeout(timer);
      this.publishTimers.delete(uri);
    }
    this.pendingBatches.delete(uri);
  }

  /**
   * Schedule diagnostic publishing with debouncing
   */
  private schedulePublish(uri: string, diagnostics: LSPDiagnostic[], version?: number): void {
    // Cancel any existing scheduled publish
    this.cancelScheduledPublish(uri);

    // Store the batch
    const batch: DiagnosticBatch = {
      uri,
      diagnostics,
      timestamp: Date.now(),
      version
    };
    this.pendingBatches.set(uri, batch);

    // Schedule the publish
    const timer = setTimeout(() => {
      this.publishBatch(batch);
      this.pendingBatches.delete(uri);
      this.publishTimers.delete(uri);
    }, this.options.debounceDelay);

    this.publishTimers.set(uri, timer);
  }

  /**
   * Publish diagnostics immediately
   */
  private publishImmediately(uri: string, diagnostics: LSPDiagnostic[], version?: number): void {
    const params: PublishDiagnosticsParams = {
      uri,
      diagnostics,
      version
    };

    this.connection.sendNotification('textDocument/publishDiagnostics', params);

    // Track the published version
    if (version !== undefined) {
      this.lastPublishedVersions.set(uri, version);
    }
  }

  /**
   * Publish a batch of diagnostics
   */
  private publishBatch(batch: DiagnosticBatch): void {
    this.publishImmediately(batch.uri, batch.diagnostics, batch.version);
  }

  /**
   * Convert a single Crystal diagnostic to LSP format
   */
  private convertDiagnostic(diagnostic: Diagnostic, document?: CrystalDocument): LSPDiagnostic | null {
    try {
      const lspDiagnostic: LSPDiagnostic = {
        range: this.convertRange(diagnostic.range),
        severity: this.mapDiagnosticSeverity(diagnostic.severity),
        code: diagnostic.code,
        source: diagnostic.source || 'Crystal Language Server',
        message: diagnostic.message,
        tags: this.convertDiagnosticTags(diagnostic)
      };

      // Add related information if enabled
      if (this.options.enableRelatedInformation && diagnostic.relatedInformation) {
        lspDiagnostic.relatedInformation = diagnostic.relatedInformation.map(info => ({
          location: {
            uri: document?.uri || 'unknown',
            range: this.convertRange(info.location)
          },
          message: info.message
        }));
      }

      // Add suggestions as code actions (if supported)
      if (diagnostic.suggestions && diagnostic.suggestions.length > 0) {
        // This would be used for quick fixes
        lspDiagnostic.data = {
          suggestions: diagnostic.suggestions,
          errorType: diagnostic.errorType
        };
      }

      return lspDiagnostic;
    } catch (error) {
      console.error('[DiagnosticHandler] Error converting diagnostic:', error);
      return null;
    }
  }

  /**
   * Convert Crystal range to LSP range
   */
  private convertRange(range: CrystalRange): Range {
    return {
      start: this.convertPosition(range.start),
      end: this.convertPosition(range.end)
    };
  }

  /**
   * Convert Crystal position to LSP position
   */
  private convertPosition(position: CrystalPosition): Position {
    return {
      line: position.line,
      character: position.column
    };
  }

  /**
   * Map Crystal diagnostic severity to LSP diagnostic severity
   */
  private mapDiagnosticSeverity(severity: DiagnosticSeverity): LSPDiagnosticSeverity {
    switch (severity) {
      case DiagnosticSeverity.ERROR:
        return LSPDiagnosticSeverity.Error;
      case DiagnosticSeverity.WARNING:
        return LSPDiagnosticSeverity.Warning;
      case DiagnosticSeverity.INFORMATION:
        return LSPDiagnosticSeverity.Information;
      case DiagnosticSeverity.HINT:
        return LSPDiagnosticSeverity.Hint;
      default:
        return LSPDiagnosticSeverity.Error;
    }
  }

  /**
   * Convert diagnostic tags
   */
  private convertDiagnosticTags(diagnostic: Diagnostic): LSPDiagnosticTag[] | undefined {
    if (!this.options.enableTagging || !diagnostic.tags) {
      return undefined;
    }

    const tags: LSPDiagnosticTag[] = [];
    for (const tag of diagnostic.tags) {
      switch (tag) {
        case 1: // DiagnosticTag.Unnecessary
          tags.push(LSPDiagnosticTag.Unnecessary);
          break;
        case 2: // DiagnosticTag.Deprecated
          tags.push(LSPDiagnosticTag.Deprecated);
          break;
      }
    }

    return tags.length > 0 ? tags : undefined;
  }
}

/**
 * Diagnostic formatter for improving diagnostic messages
 */
export class DiagnosticFormatter {
  private formatRules: Map<CrystalErrorType, (diagnostic: Diagnostic) => string>;

  constructor() {
    this.formatRules = new Map();
    this.initializeFormatRules();
  }

  /**
   * Format a diagnostic message
   */
  formatDiagnostic(diagnostic: Diagnostic): string {
    const formatter = this.formatRules.get(diagnostic.errorType);
    if (formatter) {
      return formatter(diagnostic);
    }

    return diagnostic.message;
  }

  /**
   * Add a custom format rule
   */
  addFormatRule(errorType: CrystalErrorType, formatter: (diagnostic: Diagnostic) => string): void {
    this.formatRules.set(errorType, formatter);
  }

  /**
   * Initialize default format rules
   */
  private initializeFormatRules(): void {
    // Syntax errors
    this.addFormatRule(CrystalErrorType.SYNTAX_ERROR, (diagnostic) => {
      return `Syntax Error: ${diagnostic.message}`;
    });

    // Undefined method
    this.addFormatRule(CrystalErrorType.UNDEFINED_METHOD, (diagnostic) => {
      return `Undefined method '${diagnostic.message.split("'")[1] || 'unknown'}'`;
    });

    // Type mismatches
    this.addFormatRule(CrystalErrorType.INCOMPATIBLE_ASSIGNMENT, (diagnostic) => {
      const actualType = diagnostic.data?.actualType?.name || 'unknown';
      const expectedType = diagnostic.data?.expectedType?.name || 'unknown';
      return `Type mismatch: cannot assign value of type '${actualType}' to variable of type '${expectedType}'`;
    });

    // Argument count errors
    this.addFormatRule(CrystalErrorType.WRONG_NUMBER_OF_ARGUMENTS, (diagnostic) => {
      return `Wrong number of arguments: ${diagnostic.message}`;
    });

    // Nil-related errors
    this.addFormatRule(CrystalErrorType.INVALID_NIL_ASSIGNMENT, (diagnostic) => {
      return `Invalid nil assignment: ${diagnostic.message}`;
    });

    // Unreachable code
    this.addFormatRule(CrystalErrorType.UNREACHABLE_CODE, (diagnostic) => {
      return `Unreachable code: ${diagnostic.message}`;
    });

    // Generic errors (fallback)
    this.addFormatRule(CrystalErrorType.UNKNOWN_ATTRIBUTE, (diagnostic) => {
      return `Unknown attribute: ${diagnostic.message}`;
    });

    this.addFormatRule(CrystalErrorType.INVALID_GENERIC_TYPE, (diagnostic) => {
      return `Invalid generic type: ${diagnostic.message}`;
    });

    this.addFormatRule(CrystalErrorType.MISMATCHED_RETURN_TYPE, (diagnostic) => {
      return `Mismatched return type: ${diagnostic.message}`;
    });

    this.addFormatRule(CrystalErrorType.CANNOT_INSTANTIATE_ABSTRACT, (diagnostic) => {
      return `Cannot instantiate abstract class: ${diagnostic.message}`;
    });

    this.addFormatRule(CrystalErrorType.MAIN_CANT_BE_NIL, (diagnostic) => {
      return `Main method cannot return nil: ${diagnostic.message}`;
    });
  }
}

/**
 * Diagnostic manager for coordinating multiple diagnostic sources
 */
export class DiagnosticManager {
  private handler: LSPDiagnosticHandler;
  private formatter: DiagnosticFormatter;
  private diagnosticSources = new Map<string, () => Diagnostic[]>();

  constructor(connection: Connection, options?: DiagnosticPublisherOptions) {
    this.handler = new LSPDiagnosticHandler(connection, options);
    this.formatter = new DiagnosticFormatter();
  }

  /**
   * Register a diagnostic source
   */
  registerDiagnosticSource(name: string, source: () => Diagnostic[]): void {
    this.diagnosticSources.set(name, source);
  }

  /**
   * Update and publish all diagnostics for a document
   */
  updateDiagnostics(uri: string, document?: CrystalDocument): void {
    const allDiagnostics: Diagnostic[] = [];

    // Collect diagnostics from all sources
    for (const [sourceName, source] of this.diagnosticSources) {
      try {
        const diagnostics = source();
        const formattedDiagnostics = diagnostics.map(diag => ({
          ...diag,
          message: this.formatter.formatDiagnostic(diag),
          source: sourceName
        }));
        allDiagnostics.push(...formattedDiagnostics);
      } catch (error) {
        console.error(`[DiagnosticManager] Error in source '${sourceName}':`, error);
      }
    }

    // Publish combined diagnostics
    this.handler.publishDiagnostics(uri, allDiagnostics, document);
  }

  /**
   * Clear diagnostics for a document
   */
  clearDiagnostics(uri: string): void {
    this.handler.clearDiagnostics(uri);
  }

  /**
   * Get diagnostic handler for advanced operations
   */
  getHandler(): LSPDiagnosticHandler {
    return this.handler;
  }

  /**
   * Get diagnostic formatter
   */
  getFormatter(): DiagnosticFormatter {
    return this.formatter;
  }
}