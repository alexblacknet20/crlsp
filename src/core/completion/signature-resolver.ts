/**
 * Method Signature Resolver for Crystal Language Server
 * Resolves method signatures, parameter information, and documentation
 */

import {
  CrystalDocument,
  CrystalSymbol,
  CrystalNode,
  CrystalType,
  SymbolType,
  MethodDefinitionData,
  Parameter,
  Range,
  Position
} from '../../types/crystal';
import { SignatureHelpParams, SignatureHelp, SignatureInformation, ParameterInformation } from '../../types/lsp';
import { SymbolTable } from '../analyzer/symbol-table';
import { TypeInferenceEngine } from '../analyzer/type-inference';
import { StdlibDatabase } from '../stdlib/stdlib-db';

export interface SignatureResolverOptions {
  enableDocumentation?: boolean;
  includeParameterTypes?: boolean;
  includeReturnType?: boolean;
  maxSignatures?: number;
}

export interface MethodSignature {
  name: string;
  parameters: Parameter[];
  returnType?: CrystalType;
  documentation?: string;
  source: 'local' | 'stdlib' | 'dependency';
  overloadIndex?: number;
  isVariadic?: boolean;
  hasOptionalParams?: boolean;
}

export interface SignatureContext {
  document: CrystalDocument;
  position: Position;
  methodCall?: {
    receiver?: string;
    methodName: string;
    argumentIndex: number;
    openingParenPosition?: Position;
  };
  currentArgument?: string;
}

export interface ResolvedSignature {
  signature: MethodSignature;
  activeParameter?: number;
  signatures: MethodSignature[];
  context: SignatureContext;
}

export class MethodSignatureResolver {
  private symbolTable: SymbolTable;
  private typeEngine: TypeInferenceEngine;
  private stdlibDb: StdlibDatabase;
  private options: Required<SignatureResolverOptions>;

  constructor(
    symbolTable: SymbolTable,
    typeEngine: TypeInferenceEngine,
    stdlibDb: StdlibDatabase,
    options: SignatureResolverOptions = {}
  ) {
    this.symbolTable = symbolTable;
    this.typeEngine = typeEngine;
    this.stdlibDb = stdlibDb;
    this.options = {
      enableDocumentation: options.enableDocumentation !== false,
      includeParameterTypes: options.includeParameterTypes !== false,
      includeReturnType: options.includeReturnType !== false,
      maxSignatures: options.maxSignatures || 10
    };
  }

  /**
   * Resolve method signature at position
   */
  async resolveSignature(document: CrystalDocument, position: Position): Promise<ResolvedSignature | null> {
    try {
      // Build signature context
      const context = await this.buildSignatureContext(document, position);
      if (!context.methodCall) {
        return null;
      }

      // Resolve method signatures
      const signatures = await this.resolveMethodSignatures(context);

      if (signatures.length === 0) {
        return null;
      }

      // Determine active parameter
      const activeParameter = this.determineActiveParameter(context);

      return {
        signature: signatures[0], // Primary signature
        activeParameter,
        signatures,
        context
      };

    } catch (error) {
      console.error('[SignatureResolver] Error resolving signature:', error);
      return null;
    }
  }

  /**
   * Convert to LSP SignatureHelp
   */
  toLSPSignatureHelp(resolved: ResolvedSignature): SignatureHelp {
    const signatures = resolved.signatures.slice(0, this.options.maxSignatures).map(sig =>
      this.convertToLSPSignature(sig, resolved.activeParameter)
    );

    return {
      signatures,
      activeSignature: 0, // Always use first signature as active
      activeParameter: resolved.activeParameter
    };
  }

  /**
   * Get method overloads
   */
  async getMethodOverloads(methodName: string, receiverType?: CrystalType): Promise<MethodSignature[]> {
    const signatures: MethodSignature[] = [];

    // Get local method signatures
    const localSignatures = await this.getLocalMethodSignatures(methodName, receiverType);
    signatures.push(...localSignatures);

    // Get stdlib method signatures
    const stdlibSignatures = await this.getStdlibMethodSignatures(methodName, receiverType);
    signatures.push(...stdlibSignatures);

    return signatures;
  }

  /**
   * Get parameter information for a method
   */
  async getParameterInfo(
    methodName: string,
    parameterIndex: number,
    receiverType?: CrystalType
  ): Promise<{
    parameter?: Parameter;
    documentation?: string;
    type?: CrystalType;
  } | null> {
    const signatures = await this.getMethodOverloads(methodName, receiverType);

    for (const signature of signatures) {
      if (parameterIndex < signature.parameters.length) {
        const parameter = signature.parameters[parameterIndex];
        return {
          parameter,
          documentation: this.generateParameterDocumentation(parameter),
          type: parameter.type ? this.parseTypeString(parameter.type) : undefined
        };
      }
    }

    return null;
  }

  /**
   * Private helper methods
   */

  private async buildSignatureContext(document: CrystalDocument, position: Position): Promise<SignatureContext> {
    const lines = document.content.split('\n');
    const lineIndex = position.line;
    const lineUpToCursor = lines[lineIndex]?.substring(0, position.character) || '';

    // Parse method call context
    const methodCall = this.parseMethodCallContext(lineUpToCursor, position);

    // Get current argument
    const currentArgument = this.getCurrentArgument(lineUpToCursor, position);

    return {
      document,
      position,
      methodCall,
      currentArgument
    };
  }

  private parseMethodCallContext(lineUpToCursor: string, position: Position): SignatureContext['methodCall'] {
    // Find the opening parenthesis for the method call
    let parenDepth = 0;
    let openingParenPos = -1;
    let methodNameEnd = -1;

    for (let i = lineUpToCursor.length - 1; i >= 0; i--) {
      const char = lineUpToCursor[i];

      if (char === ')') {
        parenDepth++;
      } else if (char === '(') {
        parenDepth--;
        if (parenDepth < 0) {
          openingParenPos = i;
          methodNameEnd = i - 1;
          break;
        }
      }
    }

    if (openingParenPos === -1) {
      return undefined; // Not inside a method call
    }

    // Extract method name and receiver
    const beforeParen = lineUpToCursor.substring(0, methodNameEnd + 1);
    const methodCallMatch = beforeParen.match(/([a-zA-Z_][a-zA-Z0-9_!?]*(?:\.[a-zA-Z_][a-zA-Z0-9_!?]*)*)$/);

    if (!methodCallMatch) {
      return undefined;
    }

    const fullMethodCall = methodCallMatch[1];
    const parts = fullMethodCall.split('.');

    let methodName: string;
    let receiver: string | undefined;

    if (parts.length === 1) {
      methodName = parts[0];
    } else {
      receiver = parts.slice(0, -1).join('.');
      methodName = parts[parts.length - 1];
    }

    // Calculate argument index
    const argumentText = lineUpToCursor.substring(openingParenPos + 1);
    const argumentIndex = this.calculateArgumentIndex(argumentText);

    return {
      receiver,
      methodName,
      argumentIndex,
      openingParenPosition: {
        line: position.line,
        character: openingParenPos
      }
    };
  }

  private getCurrentArgument(lineUpToCursor: string, position: Position): string {
    // Find current argument being typed
    let parenDepth = 0;
    let argumentStart = -1;

    for (let i = lineUpToCursor.length - 1; i >= 0; i--) {
      const char = lineUpToCursor[i];

      if (char === ')') {
        parenDepth++;
      } else if (char === '(') {
        parenDepth--;
        if (parenDepth < 0) {
          argumentStart = i + 1;
          break;
        }
      } else if (char === ',' && parenDepth === 0) {
        argumentStart = i + 1;
        break;
      }
    }

    if (argumentStart === -1) {
      return '';
    }

    return lineUpToCursor.substring(argumentStart).trim();
  }

  private calculateArgumentIndex(argumentText: string): number {
    if (!argumentText) {
      return 0;
    }

    // Count commas to determine argument index
    let depth = 0;
    let index = 0;

    for (let i = 0; i < argumentText.length; i++) {
      const char = argumentText[i];

      if (char === '(' || char === '[' || char === '{') {
        depth++;
      } else if (char === ')' || char === ']' || char === '}') {
        depth--;
      } else if (char === ',' && depth === 0) {
        index++;
      }
    }

    return index;
  }

  private async resolveMethodSignatures(context: SignatureContext): Promise<MethodSignature[]> {
    const { methodCall } = context;
    if (!methodCall) {
      return [];
    }

    const signatures: MethodSignature[] = [];

    // Get receiver type
    let receiverType: CrystalType | undefined;
    if (methodCall.receiver) {
      receiverType = await this.inferReceiverType(methodCall.receiver, context);
    }

    // Get method signatures from different sources
    const localSignatures = await this.getLocalMethodSignatures(methodCall.methodName, receiverType);
    signatures.push(...localSignatures);

    const stdlibSignatures = await this.getStdlibMethodSignatures(methodCall.methodName, receiverType);
    signatures.push(...stdlibSignatures);

    // Sort by relevance
    return this.sortSignaturesByRelevance(signatures, context);
  }

  private async inferReceiverType(receiver: string, context: SignatureContext): Promise<CrystalType | undefined> {
    // Try to resolve receiver as a symbol
    const resolution = this.symbolTable.findSymbol(receiver);
    if (resolution) {
      return resolution.symbol.inferredType || resolution.symbol.declaredType;
    }

    // Try to infer from context
    // This is a simplified implementation
    return undefined;
  }

  private async getLocalMethodSignatures(methodName: string, receiverType?: CrystalType): Promise<MethodSignature[]> {
    const signatures: MethodSignature[] = [];

    // Find method symbols
    const methodSymbols = this.symbolTable.findSymbolsByType(SymbolType.METHOD);

    for (const symbol of methodSymbols) {
      if (symbol.name === methodName) {
        // Check if method belongs to receiver type
        if (receiverType && symbol.container?.name !== receiverType.name) {
          continue;
        }

        const signature = this.convertSymbolToSignature(symbol, 'local');
        signatures.push(signature);
      }
    }

    return signatures;
  }

  private async getStdlibMethodSignatures(methodName: string, receiverType?: CrystalType): Promise<MethodSignature[]> {
    const signatures: MethodSignature[] = [];

    // Get stdlib methods
    const stdlibMethods = receiverType
      ? this.stdlibDb.getMethodsForType(receiverType.name, methodName)
      : this.stdlibDb.lookupMethod(methodName);

    for (const method of stdlibMethods) {
      const signature = this.convertStdlibMethodToSignature(method);
      signatures.push(signature);
    }

    return signatures;
  }

  private convertSymbolToSignature(symbol: CrystalSymbol, source: string): MethodSignature {
    const methodData = symbol.data as MethodDefinitionData;
    const parameters = methodData?.parameters || [];

    return {
      name: symbol.name,
      parameters,
      returnType: symbol.declaredType || symbol.inferredType,
      documentation: symbol.documentation,
      source: source as 'local' | 'stdlib' | 'dependency',
      isVariadic: parameters.some(p => p.splat),
      hasOptionalParams: parameters.some(p => p.defaultValue !== undefined)
    };
  }

  private convertStdlibMethodToSignature(stdlibMethod: any): MethodSignature {
    const parameters: Parameter[] = (stdlibMethod.parameters || []).map((param: any) => ({
      name: param.name,
      type: param.type,
      defaultValue: param.defaultValue,
      splat: param.splat || false,
      block: param.block || false
    }));

    return {
      name: stdlibMethod.name,
      parameters,
      returnType: stdlibMethod.returnType ? this.parseTypeString(stdlibMethod.returnType) : undefined,
      documentation: stdlibMethod.documentation,
      source: 'stdlib',
      isVariadic: parameters.some(p => p.splat),
      hasOptionalParams: parameters.some(p => p.defaultValue !== undefined)
    };
  }

  private convertToLSPSignature(signature: MethodSignature, activeParameter?: number): SignatureInformation {
    const parameters: ParameterInformation[] = signature.parameters.map((param, index) => ({
      label: this.formatParameterLabel(param),
      documentation: this.generateParameterDocumentation(param)
    }));

    let signatureLabel = `${signature.name}(`;

    if (parameters.length > 0) {
      signatureLabel += parameters.map(p => p.label).join(', ');
    }

    signatureLabel += ')';

    if (this.options.includeReturnType && signature.returnType) {
      signatureLabel += ` : ${signature.returnType.name}`;
    }

    const lspSignature: SignatureInformation = {
      label: signatureLabel,
      parameters,
      documentation: this.options.enableDocumentation ? signature.documentation : undefined
    };

    return lspSignature;
  }

  private formatParameterLabel(parameter: Parameter): string {
    let label = parameter.name;

    if (this.options.includeParameterTypes && parameter.type) {
      label += ` : ${parameter.type}`;
    }

    if (parameter.defaultValue) {
      label += ` = ${parameter.defaultValue}`;
    }

    if (parameter.splat) {
      label = `*${label}`;
    }

    if (parameter.block) {
      label = `&${label}`;
    }

    return label;
  }

  private generateParameterDocumentation(parameter: Parameter): string | undefined {
    if (!this.options.enableDocumentation) {
      return undefined;
    }

    let doc = `**${parameter.name}**`;

    if (parameter.type) {
      doc += ` : ${parameter.type}`;
    }

    if (parameter.defaultValue) {
      doc += ` (default: \`${parameter.defaultValue}\`)`;
    }

    if (parameter.splat) {
      doc += '\n\nSplat parameter - accepts multiple arguments';
    }

    if (parameter.block) {
      doc += '\n\nBlock parameter';
    }

    return doc;
  }

  private parseTypeString(typeString: string): CrystalType {
    // Simple type parsing - would need more sophisticated implementation
    return {
      kind: 'PRIMITIVE' as any,
      name: typeString,
      nullable: false,
      constraints: []
    };
  }

  private sortSignaturesByRelevance(signatures: MethodSignature[], context: SignatureContext): MethodSignature[] {
    return signatures.sort((a, b) => {
      // Prioritize local signatures
      if (a.source === 'local' && b.source !== 'local') {
        return -1;
      }
      if (b.source === 'local' && a.source !== 'local') {
        return 1;
      }

      // Prioritize signatures with matching parameter count
      const aParamMatch = Math.abs(a.parameters.length - context.methodCall!.argumentIndex);
      const bParamMatch = Math.abs(b.parameters.length - context.methodCall!.argumentIndex);

      if (aParamMatch !== bParamMatch) {
        return aParamMatch - bParamMatch;
      }

      // Prioritize signatures without variadic parameters when argument count is known
      if (a.isVariadic && !b.isVariadic) {
        return 1;
      }
      if (b.isVariadic && !a.isVariadic) {
        return -1;
      }

      return 0;
    });
  }

  private determineActiveParameter(context: SignatureContext): number | undefined {
    if (!context.methodCall) {
      return undefined;
    }

    return context.methodCall.argumentIndex;
  }
}

/**
 * Signature help provider for LSP integration
 */
export class SignatureHelpProvider {
  private resolver: MethodSignatureResolver;

  constructor(resolver: MethodSignatureResolver) {
    this.resolver = resolver;
  }

  /**
   * Handle signature help request
   */
  async handleSignatureHelp(
    document: CrystalDocument,
    position: Position
  ): Promise<SignatureHelp | null> {
    try {
      const resolved = await this.resolver.resolveSignature(document, position);
      return resolved ? this.resolver.toLSPSignatureHelp(resolved) : null;
    } catch (error) {
      console.error('[SignatureHelpProvider] Error handling signature help:', error);
      return null;
    }
  }

  /**
   * Check if signature help should be triggered
   */
  shouldTriggerSignatureHelp(lineContent: string, position: Position, triggerCharacter?: string): boolean {
    const textUpToCursor = lineContent.substring(0, position.character);

    // Trigger on specific characters
    if (triggerCharacter && ['(', ','].includes(triggerCharacter)) {
      return this.isInsideMethodCall(textUpToCursor);
    }

    // Trigger after opening parenthesis
    if (textUpToCursor.endsWith('(')) {
      return true;
    }

    return false;
  }

  private isInsideMethodCall(textUpToCursor: string): boolean {
    // Check if we're inside a method call parentheses
    let parenDepth = 0;

    for (let i = textUpToCursor.length - 1; i >= 0; i--) {
      const char = textUpToCursor[i];

      if (char === ')') {
        parenDepth++;
      } else if (char === '(') {
        parenDepth--;
        if (parenDepth < 0) {
          // Found the opening parenthesis, check if there's a method name before it
          const beforeParen = textUpToCursor.substring(0, i);
          return /[a-zA-Z_][a-zA-Z0-9_!?]*$/.test(beforeParen);
        }
      }
    }

    return false;
  }
}