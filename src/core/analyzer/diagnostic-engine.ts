/**
 * Diagnostic Engine for Crystal Language
 * Detects and reports syntax and semantic errors in Crystal code
 */

import {
  Diagnostic,
  DiagnosticSeverity,
  CrystalErrorType,
  CrystalSymbol,
  Range,
  CrystalNode,
  CrystalAST,
  AnalysisStatus
} from '../../types/crystal';
import { SymbolTable } from './symbol-table';
import { TypeInferenceEngine, TypeError } from './type-inference';

export interface DiagnosticEngineOptions {
  enableSyntaxErrors?: boolean;
  enableSemanticErrors?: boolean;
  enableTypeErrors?: boolean;
  enableStyleWarnings?: boolean;
  maxErrors?: number;
  enableSuggestions?: boolean;
}

export interface DiagnosticContext {
  symbolTable: SymbolTable;
  typeEngine: TypeInferenceEngine;
  diagnostics: Diagnostic[];
  errorCount: number;
  warningCount: number;
  informationCount: number;
}

export interface ErrorPattern {
  type: CrystalErrorType;
  severity: DiagnosticSeverity;
  pattern: RegExp | ((node: CrystalNode, context: DiagnosticContext) => boolean);
  message: string | ((node: CrystalNode, context: DiagnosticContext) => string);
  suggestion?: string | ((node: CrystalNode, context: DiagnosticContext) => string);
}

export class DiagnosticEngine {
  private options: Required<DiagnosticEngineOptions>;
  private context: DiagnosticContext;
  private errorPatterns: ErrorPattern[];

  constructor(symbolTable: SymbolTable, typeEngine: TypeInferenceEngine, options: DiagnosticEngineOptions = {}) {
    this.options = {
      enableSyntaxErrors: options.enableSyntaxErrors !== false,
      enableSemanticErrors: options.enableSemanticErrors !== false,
      enableTypeErrors: options.enableTypeErrors !== false,
      enableStyleWarnings: options.enableStyleWarnings || false,
      maxErrors: options.maxErrors || 100,
      enableSuggestions: options.enableSuggestions !== false
    };

    this.context = {
      symbolTable,
      typeEngine,
      diagnostics: [],
      errorCount: 0,
      warningCount: 0,
      informationCount: 0
    };

    this.initializeErrorPatterns();
  }

  /**
   * Analyze an AST and generate diagnostics
   */
  analyzeAST(ast: CrystalAST): Diagnostic[] {
    this.context.diagnostics = [];
    this.context.errorCount = 0;
    this.context.warningCount = 0;
    this.context.informationCount = 0;

    if (this.options.enableSyntaxErrors) {
      this.checkSyntaxErrors(ast);
    }

    if (this.options.enableSemanticErrors) {
      this.checkSemanticErrors(ast.rootNode);
    }

    if (this.options.enableTypeErrors) {
      this.checkTypeErrors(ast);
    }

    if (this.options.enableStyleWarnings) {
      this.checkStyleIssues(ast.rootNode);
    }

    // Sort diagnostics by location and severity
    this.context.diagnostics.sort((a, b) => {
      const severityOrder = {
        [DiagnosticSeverity.Error]: 0,
        [DiagnosticSeverity.Warning]: 1,
        [DiagnosticSeverity.Information]: 2,
        [DiagnosticSeverity.Hint]: 3
      };

      if (a.range.start.line !== b.range.start.line) {
        return a.range.start.line - b.range.start.line;
      }

      const severityDiff = severityOrder[a.severity!] - severityOrder[b.severity!];
      if (severityDiff !== 0) {
        return severityDiff;
      }

      return a.range.start.character - b.range.start.character;
    });

    return this.context.diagnostics;
  }

  /**
   * Get all diagnostics
   */
  getDiagnostics(): Diagnostic[] {
    return this.context.diagnostics;
  }

  /**
   * Get diagnostics by severity
   */
  getDiagnosticsBySeverity(severity: DiagnosticSeverity): Diagnostic[] {
    return this.context.diagnostics.filter(d => d.severity === severity);
  }

  /**
   * Get diagnostics by error type
   */
  getDiagnosticsByType(errorType: CrystalErrorType): Diagnostic[] {
    return this.context.diagnostics.filter(d => d.errorType === errorType);
  }

  /**
   * Get diagnostic statistics
   */
  getStats(): {
    total: number;
    errors: number;
    warnings: number;
    information: number;
    hints: number;
    byType: Record<CrystalErrorType, number>;
  } {
    const byType: Record<string, number> = {};

    for (const diagnostic of this.context.diagnostics) {
      byType[diagnostic.errorType] = (byType[diagnostic.errorType] || 0) + 1;
    }

    return {
      total: this.context.diagnostics.length,
      errors: this.context.errorCount,
      warnings: this.context.warningCount,
      information: this.context.informationCount,
      hints: this.context.diagnostics.filter(d => d.severity === DiagnosticSeverity.Hint).length,
      byType: byType as Record<CrystalErrorType, number>
    };
  }

  /**
   * Clear all diagnostics
   */
  clear(): void {
    this.context.diagnostics = [];
    this.context.errorCount = 0;
    this.context.warningCount = 0;
    this.context.informationCount = 0;
  }

  /**
   * Private analysis methods
   */

  private checkSyntaxErrors(ast: CrystalAST): void {
    // Check for parser errors stored in AST nodes
    this.traverseAST(ast.rootNode, (node) => {
      if (node.data?.isError) {
        this.addDiagnostic(
          CrystalErrorType.SYNTAX_ERROR,
          DiagnosticSeverity.Error,
          `Syntax error in ${node.type}`,
          node.location,
          { message: 'Check the syntax and structure of your code' }
        );
      }
    });
  }

  private checkSemanticErrors(node: CrystalNode): void {
    this.traverseAST(node, (currentNode) => {
      for (const pattern of this.errorPatterns) {
        if (this.matchesPattern(currentNode, pattern)) {
          this.addDiagnosticFromPattern(currentNode, pattern);
        }
      }
    });
  }

  private checkTypeErrors(ast: CrystalAST): void {
    // Get type inference results
    const typeResult = this.context.typeEngine.inferTypes(ast.rootNode);

    // Convert type errors to diagnostics
    for (const typeError of typeResult.errors) {
      this.addDiagnostic(
        CrystalErrorType.INCOMPATIBLE_ASSIGNMENT,
        DiagnosticSeverity.Error,
        typeError.message,
        typeError.location,
        {
          message: typeError.message,
          actualType: typeError.actualType,
          expectedType: typeError.expectedType
        }
      );
    }

    // Convert type warnings to diagnostics
    for (const typeWarning of typeResult.warnings) {
      this.addDiagnostic(
        CrystalErrorType.SYNTAX_ERROR, // Using this as a general warning type
        DiagnosticSeverity.Warning,
        typeWarning.message,
        typeWarning.location,
        {
          message: typeWarning.message,
          suggestion: typeWarning.suggestion
        }
      );
    }
  }

  private checkStyleIssues(node: CrystalNode): void {
    this.traverseAST(node, (currentNode) => {
      // Check for long methods
      if (currentNode.type === NodeType.METHOD_DEFINITION) {
        const methodLength = this.countStatements(currentNode);
        if (methodLength > 20) {
          this.addDiagnostic(
            CrystalErrorType.SYNTAX_ERROR,
            DiagnosticSeverity.Information,
            `Method '${currentNode.data.name}' is quite long (${methodLength} statements). Consider breaking it into smaller methods.`,
            currentNode.location,
            {
              message: 'Consider breaking this method into smaller, more focused methods'
            }
          );
        }
      }

      // Check for deep nesting
      const nestingDepth = this.calculateNestingDepth(currentNode);
      if (nestingDepth > 4) {
        this.addDiagnostic(
          CrystalErrorType.SYNTAX_ERROR,
          DiagnosticSeverity.Information,
          `Code has deep nesting (depth: ${nestingDepth}). Consider refactoring to reduce complexity.`,
          currentNode.location,
          {
            message: 'Consider extracting nested logic into separate methods'
          }
        );
      }
    });
  }

  private matchesPattern(node: CrystalNode, pattern: ErrorPattern): boolean {
    if (pattern.pattern instanceof RegExp) {
      // For node types that might contain text content
      const text = this.getNodeText(node);
      return pattern.pattern.test(text);
    } else {
      return pattern.pattern(node, this.context);
    }
  }

  private addDiagnosticFromPattern(node: CrystalNode, pattern: ErrorPattern): void {
    const message = typeof pattern.message === 'function'
      ? pattern.message(node, this.context)
      : pattern.message;

    const suggestion = this.options.enableSuggestions && pattern.suggestion
      ? (typeof pattern.suggestion === 'function' ? pattern.suggestion(node, this.context) : pattern.suggestion)
      : undefined;

    this.addDiagnostic(
      pattern.type,
      pattern.severity,
      message,
      node.location,
      {
        message,
        suggestion: suggestion ? [suggestion] : undefined
      }
    );
  }

  private addDiagnostic(
    errorType: CrystalErrorType,
    severity: DiagnosticSeverity,
    message: string,
    range: Range,
    data?: {
      message?: string;
      actualType?: any;
      expectedType?: any;
      suggestion?: string[];
    }
  ): void {
    if (this.context.diagnostics.length >= this.options.maxErrors) {
      return;
    }

    const diagnostic: Diagnostic = {
      range,
      severity,
      errorType,
      source: 'Crystal Language Server',
      message,
      ...data
    };

    this.context.diagnostics.push(diagnostic);

    // Update counters
    switch (severity) {
      case DiagnosticSeverity.Error:
        this.context.errorCount++;
        break;
      case DiagnosticSeverity.Warning:
        this.context.warningCount++;
        break;
      case DiagnosticSeverity.Information:
        this.context.informationCount++;
        break;
    }
  }

  private traverseAST(node: CrystalNode, callback: (node: CrystalNode) => void): void {
    callback(node);
    for (const child of node.children) {
      this.traverseAST(child, callback);
    }
  }

  private getNodeText(node: CrystalNode): string {
    // This would need access to the original source text
    // For now, return node type as placeholder
    return node.type;
  }

  private countStatements(node: CrystalNode): number {
    let count = 0;
    this.traverseAST(node, (currentNode) => {
      if (this.isStatementNode(currentNode)) {
        count++;
      }
    });
    return count;
  }

  private calculateNestingDepth(node: CrystalNode): number {
    let maxDepth = 0;

    this.traverseAST(node, (currentNode) => {
      if (this.isControlStructureNode(currentNode)) {
        const childDepth = 1 + Math.max(
          ...currentNode.children.map(child => this.calculateNestingDepth(child))
        );
        maxDepth = Math.max(maxDepth, childDepth);
      }
    });

    return maxDepth;
  }

  private isStatementNode(node: CrystalNode): boolean {
    return [
      NodeType.IF_STATEMENT,
      NodeType.UNLESS_STATEMENT,
      NodeType.WHILE_STATEMENT,
      NodeType.FOR_STATEMENT,
      NodeType.UNTIL_STATEMENT,
      NodeType.CASE_STATEMENT,
      NodeType.BEGIN_BLOCK,
      NodeType.RETURN,
      NodeType.NEXT,
      NodeType.BREAK,
      NodeType.YIELD,
      NodeType.ASSIGNMENT_EXPRESSION,
      NodeType.CALL_EXPRESSION
    ].includes(node.type);
  }

  private isControlStructureNode(node: CrystalNode): boolean {
    return [
      NodeType.IF_STATEMENT,
      NodeType.UNLESS_STATEMENT,
      NodeType.WHILE_STATEMENT,
      NodeType.FOR_STATEMENT,
      NodeType.UNTIL_STATEMENT,
      NodeType.CASE_STATEMENT,
      NodeType.BEGIN_BLOCK
    ].includes(node.type);
  }

  private initializeErrorPatterns(): void {
    this.errorPatterns = [
      // Undefined method calls
      {
        type: CrystalErrorType.UNDEFINED_METHOD,
        severity: DiagnosticSeverity.Error,
        pattern: (node: CrystalNode) => {
          return node.type === NodeType.CALL_EXPRESSION &&
                 !this.context.symbolTable.findSymbol(node.data.methodName);
        },
        message: (node: CrystalNode) => `Undefined method '${node.data.methodName}'`,
        suggestion: (node: CrystalNode) => `Check if the method name is correct or define the method`
      },

      // Undefined variables
      {
        type: CrystalErrorType.UNDEFINED_LOCAL_VARIABLE,
        severity: DiagnosticSeverity.Error,
        pattern: (node: CrystalNode) => {
          return node.type === NodeType.IDENTIFIER &&
                 !this.context.symbolTable.findSymbol(node.data.name);
        },
        message: (node: CrystalNode) => `Undefined local variable or method '${node.data.name}'`,
        suggestion: (node: CrystalNode) => `Check spelling or define the variable/method`
      },

      // Invalid nil assignments
      {
        type: CrystalErrorType.INVALID_NIL_ASSIGNMENT,
        severity: DiagnosticSeverity.Error,
        pattern: (node: CrystalNode) => {
          return node.type === NodeType.ASSIGNMENT_EXPRESSION &&
                 node.children[1].type === NodeType.NIL_LITERAL &&
                 !this.allowsNilAssignment(node.children[0]);
        },
        message: "Cannot assign nil to non-nullable variable",
        suggestion: "Make the variable nullable or check for nil before assignment"
      },

      // Unreachable code
      {
        type: CrystalErrorType.UNREACHABLE_CODE,
        severity: DiagnosticSeverity.Warning,
        pattern: (node: CrystalNode, context: DiagnosticContext) => {
          // This is simplified - would need more sophisticated control flow analysis
          return node.type === NodeType.RETURN || node.type === NodeType.BREAK;
        },
        message: "Unreachable code detected",
        suggestion: "Remove or restructure the unreachable code"
      },

      // Missing return statements
      {
        type: CrystalErrorType.MISMATCHED_RETURN_TYPE,
        severity: DiagnosticSeverity.Warning,
        pattern: (node: CrystalNode) => {
          return node.type === NodeType.METHOD_DEFINITION &&
                 node.data.returnType &&
                 !this.hasValidReturnStatement(node);
        },
        message: (node: CrystalNode) => `Method '${node.data.name}' should return a value of type ${node.data.returnType}`,
        suggestion: "Add a return statement or change the method signature"
      }
    ];
  }

  private allowsNilAssignment(node: CrystalNode): boolean {
    // Simplified check - would need proper type analysis
    const symbolResolution = this.context.symbolTable.findSymbol(node.data.name);
    return symbolResolution?.symbol.declaredType?.nullable || false;
  }

  private hasValidReturnStatement(node: CrystalNode): boolean {
    let hasReturn = false;

    this.traverseAST(node, (currentNode) => {
      if (currentNode.type === NodeType.RETURN) {
        hasReturn = true;
      }
    });

    return hasReturn;
  }
}

/**
 * Diagnostic collector for managing multiple diagnostic sources
 */
export class DiagnosticCollector {
  private diagnostics: Diagnostic[] = [];
  private maxDiagnostics: number;

  constructor(maxDiagnostics: number = 1000) {
    this.maxDiagnostics = maxDiagnostics;
  }

  /**
   * Add diagnostics from a source
   */
  addDiagnostics(source: string, diagnostics: Diagnostic[]): void {
    for (const diagnostic of diagnostics) {
      if (this.diagnostics.length >= this.maxDiagnostics) {
        break;
      }

      this.diagnostics.push({
        ...diagnostic,
        source: source
      });
    }
  }

  /**
   * Get all collected diagnostics
   */
  getAllDiagnostics(): Diagnostic[] {
    return [...this.diagnostics];
  }

  /**
   * Get diagnostics by source
   */
  getDiagnosticsBySource(source: string): Diagnostic[] {
    return this.diagnostics.filter(d => d.source === source);
  }

  /**
   * Clear all diagnostics
   */
  clear(): void {
    this.diagnostics = [];
  }

  /**
   * Get diagnostic statistics
   */
  getStats(): {
    total: number;
    bySource: Record<string, number>;
    bySeverity: Record<DiagnosticSeverity, number>;
    byType: Record<CrystalErrorType, number>;
  } {
    const bySource: Record<string, number> = {};
    const bySeverity: Record<string, number> = {};
    const byType: Record<string, number> = {};

    for (const diagnostic of this.diagnostics) {
      bySource[diagnostic.source!] = (bySource[diagnostic.source!] || 0) + 1;
      bySeverity[diagnostic.severity!] = (bySeverity[diagnostic.severity!] || 0) + 1;
      byType[diagnostic.errorType] = (byType[diagnostic.errorType] || 0) + 1;
    }

    return {
      total: this.diagnostics.length,
      bySource,
      bySeverity: bySeverity as Record<DiagnosticSeverity, number>,
      byType: byType as Record<CrystalErrorType, number>
    };
  }
}