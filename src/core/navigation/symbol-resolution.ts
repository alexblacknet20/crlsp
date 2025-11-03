/**
 * Symbol Resolution Engine for Crystal Language Server
 * Handles symbol resolution across files, scopes, and modules
 */

import { SymbolTable, Symbol } from '../analysis/symbol-table';
import { TypeInferenceEngine } from '../analysis/type-inference';
import { CrystalDocument } from '../crystal/crystal-document';
import { ASTNode, ClassDefinition, ModuleDefinition, MethodDefinition, RequireStatement } from '../crystal/ast';
import { Position, Location } from 'vscode-languageserver-protocol';

/**
 * Resolution context
 */
export interface ResolutionContext {
  document: CrystalDocument;
  position: Position;
  currentScope?: string;
  searchWorkspace?: boolean;
  includeDependencies?: boolean;
}

/**
 * Resolution result
 */
export interface ResolutionResult {
  symbol: Symbol | null;
  definition: Symbol | null;
  type: Symbol | null;
  container: Symbol | null;
  scope: string;
  isLocal: boolean;
  isPrivate: boolean;
  confidence: number;
  path: Symbol[]; // Resolution path
}

/**
 * Module resolution result
 */
export interface ModuleResolutionResult {
  module: Symbol | null;
  fileUri: string;
  isStandardLibrary: boolean;
  isDependency: boolean;
  exports: Symbol[];
}

/**
 * Method resolution result
 */
export interface MethodResolutionResult {
  method: Symbol | null;
  receiver: Symbol | null;
  receiverType: Symbol | null;
  isClassMethod: boolean;
  isInstanceMethod: boolean;
  overloads: Symbol[];
  candidates: Symbol[];
}

/**
 * Crystal Symbol Resolution Engine
 */
export class SymbolResolutionEngine {
  private symbolTable: SymbolTable;
  private typeInference: TypeInferenceEngine;

  constructor(symbolTable: SymbolTable, typeInference: TypeInferenceEngine) {
    this.symbolTable = symbolTable;
    this.typeInference = typeInference;
  }

  /**
   * Resolve symbol at position
   */
  async resolveSymbol(context: ResolutionContext): Promise<ResolutionResult> {
    const result: ResolutionResult = {
      symbol: null,
      definition: null,
      type: null,
      container: null,
      scope: 'global',
      isLocal: false,
      isPrivate: false,
      confidence: 0,
      path: []
    };

    try {
      // Get symbol at position
      const symbol = this.symbolTable.getSymbolAtPosition(context.document.uri, context.position);
      if (!symbol) {
        return result;
      }

      result.symbol = symbol;
      result.isLocal = symbol.scope === 'local';
      result.isPrivate = symbol.isPrivate || false;

      // Find definition
      result.definition = await this.findDefinition(symbol, context);

      // Resolve type
      result.type = await this.resolveType(symbol, context);

      // Find container
      result.container = await this.findContainer(symbol, context);

      // Determine scope
      result.scope = symbol.scope || 'global';

      // Calculate confidence
      result.confidence = this.calculateResolutionConfidence(symbol, result);

      // Build resolution path
      result.path = await this.buildResolutionPath(symbol, context);
    } catch (error) {
      console.error('Error resolving symbol:', error);
    }

    return result;
  }

  /**
   * Resolve module
   */
  async resolveModule(
    moduleName: string,
    context: ResolutionContext
  ): Promise<ModuleResolutionResult> {
    const result: ModuleResolutionResult = {
      module: null,
      fileUri: '',
      isStandardLibrary: false,
      isDependency: false,
      exports: []
    };

    try {
      // Check if it's a standard library module
      if (this.isStandardLibraryModule(moduleName)) {
        result.isStandardLibrary = true;
        result.module = this.symbolTable.lookupSymbol(moduleName);
        result.fileUri = this.getStandardLibraryPath(moduleName);
      } else {
        // Check workspace modules
        const workspaceModules = await this.findWorkspaceModules(moduleName, context);
        if (workspaceModules.length > 0) {
          const moduleSymbol = workspaceModules[0];
          result.module = moduleSymbol;
          result.fileUri = moduleSymbol.location?.uri || '';
        }

        // Check dependencies
        if (!result.module && context.includeDependencies) {
          const dependencyModules = await this.findDependencyModules(moduleName, context);
          if (dependencyModules.length > 0) {
            const moduleSymbol = dependencyModules[0];
            result.module = moduleSymbol;
            result.fileUri = moduleSymbol.location?.uri || '';
            result.isDependency = true;
          }
        }
      }

      // Get module exports
      if (result.module) {
        result.exports = await this.getModuleExports(result.module, context);
      }
    } catch (error) {
      console.error('Error resolving module:', error);
    }

    return result;
  }

  /**
   * Resolve method
   */
  async resolveMethod(
    methodName: string,
    receiverContext: string,
    context: ResolutionContext
  ): Promise<MethodResolutionResult> {
    const result: MethodResolutionResult = {
      method: null,
      receiver: null,
      receiverType: null,
      isClassMethod: false,
      isInstanceMethod: false,
      overloads: [],
      candidates: []
    };

    try {
      // Resolve receiver
      const receiver = await this.resolveSymbol({
        ...context,
        currentScope: receiverContext
      });

      if (receiver.symbol) {
        result.receiver = receiver.symbol;

        // Get receiver type
        if (receiver.type) {
          result.receiverType = receiver.type;
        } else {
          result.receiverType = await this.inferType(receiver.symbol, context);
        }

        // Find methods on receiver type
        if (result.receiverType) {
          const methods = await this.findMethodsOnType(result.receiverType, methodName, context);
          result.candidates = methods.candidates;
          result.overloads = methods.overloads;

          // Select best match
          if (methods.candidates.length > 0) {
            result.method = methods.candidates[0];
            result.isClassMethod = methods.candidates[0].isClassMethod || false;
            result.isInstanceMethod = !result.isClassMethod;
          }
        }
      }

      // If no receiver found, look for free methods
      if (!result.receiver) {
        const freeMethods = await this.findFreeMethods(methodName, context);
        if (freeMethods.length > 0) {
          result.method = freeMethods[0];
          result.isInstanceMethod = true;
        }
      }
    } catch (error) {
      console.error('Error resolving method:', error);
    }

    return result;
  }

  /**
   * Resolve constant
   */
  async resolveConstant(
    constantName: string,
    context: ResolutionContext
  ): Promise<ResolutionResult> {
    // Similar to resolveSymbol but specialized for constants
    const resolutionContext = {
      ...context,
      currentScope: context.currentScope || 'constant'
    };

    const symbol = this.symbolTable.lookupSymbol(constantName, context.document.uri);
    if (!symbol || symbol.kind !== 'constant') {
      return {
        symbol: null,
        definition: null,
        type: null,
        container: null,
        scope: 'global',
        isLocal: false,
        isPrivate: false,
        confidence: 0,
        path: []
      };
    }

    return this.resolveSymbol({
      ...resolutionContext,
      position: symbol.location?.range?.start || { line: 0, character: 0 }
    });
  }

  /**
   * Check if symbol is accessible from context
   */
  async isAccessible(
    symbol: Symbol,
    context: ResolutionContext
  ): Promise<boolean> {
    // Public symbols are always accessible
    if (!symbol.isPrivate) {
      return true;
    }

    // Private symbols are accessible in same file
    if (symbol.location?.uri === context.document.uri) {
      return true;
    }

    // Private symbols are accessible in same module/class
    const currentModule = await this.getCurrentModule(context);
    if (currentModule && symbol.container === currentModule.name) {
      return true;
    }

    return false;
  }

  /**
   * Get all possible completions for ambiguous resolution
   */
  async getAmbiguousResolutions(
    symbolName: string,
    context: ResolutionContext
  ): Promise<Symbol[]> {
    const resolutions: Symbol[] = [];

    try {
      // Search in current file
      const localSymbols = this.symbolTable.getSymbolsInFile(context.document.uri);
      for (const symbol of localSymbols) {
        if (symbol.name === symbolName) {
          resolutions.push(symbol);
        }
      }

      // Search in workspace
      if (context.searchWorkspace) {
        const workspaceSymbols = this.symbolTable.searchSymbols(symbolName);
        for (const symbol of workspaceSymbols) {
          if (symbol.location?.uri !== context.document.uri &&
              !resolutions.find(r => r === symbol)) {
            resolutions.push(symbol);
          }
        }
      }

      // Filter by accessibility
      return resolutions.filter(symbol => this.isAccessible(symbol, context));
    } catch (error) {
      console.error('Error getting ambiguous resolutions:', error);
      return [];
    }
  }

  /**
   * Private helper methods
   */

  private async findDefinition(symbol: Symbol, context: ResolutionContext): Promise<Symbol | null> {
    // Look for definition symbol with same name
    const allSymbols = this.symbolTable.getAllSymbols();
    for (const s of allSymbols) {
      if (s.name === symbol.name &&
          s.isDefinition &&
          this.areCompatibleSymbols(symbol, s)) {
        return s;
      }
    }

    return null;
  }

  private async resolveType(symbol: Symbol, context: ResolutionContext): Promise<Symbol | null> {
    // Use type inference to determine symbol type
    const inferredType = this.typeInference.inferType(symbol, context.document.uri);
    if (inferredType) {
      return this.symbolTable.lookupType(inferredType, context.document.uri);
    }

    // For variables, check their assignment
    if (symbol.kind === 'variable' || symbol.kind === 'parameter') {
      return this.inferVariableType(symbol, context);
    }

    return null;
  }

  private async findContainer(symbol: Symbol, context: ResolutionContext): Promise<Symbol | null> {
    if (symbol.container) {
      return this.symbolTable.lookupSymbol(symbol.container, context.document.uri);
    }

    return null;
  }

  private calculateResolutionConfidence(symbol: Symbol, result: ResolutionResult): number {
    let confidence = 0.5;

    // Higher confidence for definitions
    if (symbol.isDefinition) {
      confidence += 0.3;
    }

    // Higher confidence for local symbols
    if (result.isLocal) {
      confidence += 0.2;
    }

    // Lower confidence for private symbols in different files
    if (result.isPrivate && !result.isLocal) {
      confidence -= 0.3;
    }

    return Math.min(Math.max(confidence, 0), 1);
  }

  private async buildResolutionPath(symbol: Symbol, context: ResolutionContext): Promise<Symbol[]> {
    const path: Symbol[] = [];

    // Build path from root to symbol
    let current = symbol;
    while (current) {
      path.unshift(current);
      if (current.container) {
        current = this.symbolTable.lookupSymbol(current.container, context.document.uri) || null;
      } else {
        break;
      }
    }

    return path;
  }

  private isStandardLibraryModule(moduleName: string): boolean {
    // Check against known standard library modules
    const stdlibModules = [
      'Object', 'String', 'Array', 'Hash', 'Int', 'Float',
      'Math', 'Time', 'File', 'Dir', 'Socket', 'URI', 'JSON',
      'Enumerable', 'Iterable', 'Comparable', 'Regex'
    ];

    return stdlibModules.includes(moduleName);
  }

  private getStandardLibraryPath(moduleName: string): string {
    // Return placeholder path for standard library
    return `stdlib://${moduleName}`;
  }

  private async findWorkspaceModules(moduleName: string, context: ResolutionContext): Promise<Symbol[]> {
    const modules: Symbol[] = [];
    const allSymbols = this.symbolTable.getAllSymbols();

    for (const symbol of allSymbols) {
      if (symbol.kind === 'module' &&
          symbol.name === moduleName &&
          symbol.location?.uri.startsWith('file://')) {
        modules.push(symbol);
      }
    }

    return modules;
  }

  private async findDependencyModules(moduleName: string, context: ResolutionContext): Promise<Symbol[]> {
    // Placeholder for dependency module resolution
    // This would integrate with Crystal's shard system
    return [];
  }

  private async getModuleExports(module: Symbol, context: ResolutionContext): Promise<Symbol[]> {
    const exports: Symbol[] = [];

    if (module.location?.uri) {
      const symbolsInModule = this.symbolTable.getSymbolsInFile(module.location.uri);
      for (const symbol of symbolsInModule) {
        if (symbol.container === module.name && !symbol.isPrivate) {
          exports.push(symbol);
        }
      }
    }

    return exports;
  }

  private async findMethodsOnType(
    type: Symbol,
    methodName: string,
    context: ResolutionContext
  ): Promise<{ candidates: Symbol[]; overloads: Symbol[] }> {
    const candidates: Symbol[] = [];
    const overloads: Symbol[] = [];

    // Find methods defined on the type
    const allSymbols = this.symbolTable.getAllSymbols();
    for (const symbol of allSymbols) {
      if (symbol.kind === 'method' &&
          symbol.name === methodName &&
          symbol.container === type.name) {
        candidates.push(symbol);
      }
    }

    // Find methods in included modules
    if (type.includes) {
      for (const moduleName of type.includes) {
        const moduleMethods = await this.findMethodsInModule(moduleName, methodName, context);
        candidates.push(...moduleMethods);
      }
    }

    // Find inherited methods
    if (type.inherits) {
      for (const parentName of type.inherits) {
        const parentMethods = await this.findMethodsInType(parentName, methodName, context);
        candidates.push(...parentMethods);
      }
    }

    // Separate overloads
    overloads.push(...candidates.filter(s => s !== candidates[0]));

    return { candidates, overloads };
  }

  private async findMethodsInModule(
    moduleName: string,
    methodName: string,
    context: ResolutionContext
  ): Promise<Symbol[]> {
    const methods: Symbol[] = [];
    const moduleSymbol = this.symbolTable.lookupSymbol(moduleName, context.document.uri);

    if (moduleSymbol && moduleSymbol.location?.uri) {
      const symbolsInModule = this.symbolTable.getSymbolsInFile(moduleSymbol.location.uri);
      for (const symbol of symbolsInModule) {
        if (symbol.kind === 'method' &&
            symbol.name === methodName &&
            symbol.container === moduleName) {
          methods.push(symbol);
        }
      }
    }

    return methods;
  }

  private async findMethodsInType(
    typeName: string,
    methodName: string,
    context: ResolutionContext
  ): Promise<Symbol[]> {
    const methods: Symbol[] = [];
    const typeSymbol = this.symbolTable.lookupType(typeName, context.document.uri);

    if (typeSymbol) {
      const allSymbols = this.symbolTable.getAllSymbols();
      for (const symbol of allSymbols) {
        if (symbol.kind === 'method' &&
            symbol.name === methodName &&
            symbol.container === typeName) {
          methods.push(symbol);
        }
      }
    }

    return methods;
  }

  private async findFreeMethods(methodName: string, context: ResolutionContext): Promise<Symbol[]> {
    const methods: Symbol[] = [];
    const allSymbols = this.symbolTable.getAllSymbols();

    for (const symbol of allSymbols) {
      if (symbol.kind === 'method' &&
          symbol.name === methodName &&
          !symbol.container) {
        methods.push(symbol);
      }
    }

    return methods;
  }

  private async inferType(symbol: Symbol, context: ResolutionContext): Promise<Symbol | null> {
    const inferredType = this.typeInference.inferType(symbol, context.document.uri);
    if (inferredType) {
      return this.symbolTable.lookupType(inferredType, context.document.uri);
    }

    return null;
  }

  private async inferVariableType(variable: Symbol, context: ResolutionContext): Promise<Symbol | null> {
    // Placeholder for variable type inference
    // This would analyze assignments and usage patterns
    return null;
  }

  private areCompatibleSymbols(symbol1: Symbol, symbol2: Symbol): boolean {
    // Check if two symbols are compatible for resolution
    return symbol1.kind === symbol2.kind ||
           (symbol1.kind === 'variable' && symbol2.kind === 'parameter') ||
           (symbol1.kind === 'parameter' && symbol2.kind === 'variable');
  }

  private async getCurrentModule(context: ResolutionContext): Promise<Symbol | null> {
    // Find the current module/class context
    const symbols = this.symbolTable.getSymbolsInFile(context.document.uri);
    const position = context.position;

    for (const symbol of symbols) {
      if ((symbol.kind === 'module' || symbol.kind === 'class') &&
          symbol.location?.range &&
          this.isPositionInRange(position, symbol.location.range)) {
        return symbol;
      }
    }

    return null;
  }

  private isPositionInRange(position: Position, range: any): boolean {
    return position.line >= range.start.line &&
           position.line <= range.end.line &&
           (position.line !== range.start.line || position.character >= range.start.character) &&
           (position.line !== range.end.line || position.character <= range.end.character);
  }
}