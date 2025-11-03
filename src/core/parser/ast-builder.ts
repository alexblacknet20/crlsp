/**
 * AST Builder Utilities for Crystal Language
 * Provides helper functions to build and manipulate AST nodes
 */

import { CrystalNode, NodeType, CrystalAST, Range, Location, CrystalSymbol, CrystalReference } from '../../types/crystal';
import { CrystalToken } from '../../types/crystal';

export interface ASTBuilderOptions {
  trackSymbols?: boolean;
  trackReferences?: boolean;
  generateIds?: boolean;
  preserveComments?: boolean;
}

export interface NodeBuilder {
  type: NodeType;
  location: Range;
  children?: CrystalNode[];
  data?: Record<string, any>;
  symbol?: CrystalSymbol;
  parent?: CrystalNode;
}

export class ASTBuilder {
  private options: Required<ASTBuilderOptions>;
  private nodeIdCounter: number = 0;

  constructor(options: ASTBuilderOptions = {}) {
    this.options = {
      trackSymbols: options.trackSymbols || true,
      trackReferences: options.trackReferences || true,
      generateIds: options.generateIds || true,
      preserveComments: options.preserveComments || true
    };
  }

  /**
   * Create a new AST node
   */
  createNode(builder: NodeBuilder): CrystalNode {
    const node: CrystalNode = {
      id: this.options.generateIds ? this.generateNodeId() : '',
      type: builder.type,
      location: builder.location,
      parent: builder.parent,
      children: builder.children || [],
      symbolReferences: [],
      data: builder.data || {}
    };

    if (builder.symbol) {
      node.symbol = builder.symbol;
    }

    // Set parent references for children
    for (const child of node.children) {
      child.parent = node;
    }

    return node;
  }

  /**
   * Create a program node
   */
  createProgram(children: CrystalNode[], range: Range): CrystalNode {
    return this.createNode({
      type: NodeType.PROGRAM,
      location: range,
      children,
      data: { nodeCount: this.countNodesRecursive(children) }
    });
  }

  /**
   * Create a class definition node
   */
  createClassDefinition(
    name: string,
    superClass?: string,
    genericParams: string[] = [],
    members: CrystalNode[] = [],
    range: Range
  ): CrystalNode {
    return this.createNode({
      type: NodeType.CLASS_DEFINITION,
      location: range,
      children: members,
      data: {
        name,
        superClass,
        genericParams,
        memberCount: members.length
      }
    });
  }

  /**
   * Create a module definition node
   */
  createModuleDefinition(
    name: string,
    members: CrystalNode[] = [],
    range: Range
  ): CrystalNode {
    return this.createNode({
      type: NodeType.MODULE_DEFINITION,
      location: range,
      children: members,
      data: {
        name,
        memberCount: members.length
      }
    });
  }

  /**
   * Create a method definition node
   */
  createMethodDefinition(
    name: string,
    parameters: ParameterDefinition[] = [],
    returnType?: string,
    body?: CrystalNode,
    isStatic: boolean = false,
    visibility: 'public' | 'private' | 'protected' = 'public',
    range: Range
  ): CrystalNode {
    const children: CrystalNode[] = [];

    // Add parameter nodes
    for (const param of parameters) {
      children.push(this.createParameter(param));
    }

    if (returnType) {
      children.push(this.createTypeAnnotation(returnType, range));
    }

    if (body) {
      children.push(body);
    }

    return this.createNode({
      type: NodeType.METHOD_DEFINITION,
      location: range,
      children,
      data: {
        name,
        parameters,
        returnType,
        isStatic,
        visibility,
        parameterCount: parameters.length
      }
    });
  }

  /**
   * Create a method call node
   */
  createMethodCall(
    receiver: CrystalNode,
    methodName: string,
    args: CrystalNode[] = [],
    range: Range
  ): CrystalNode {
    const methodNode = this.createIdentifier(methodName, range);
    const children = [receiver, methodNode, ...args];

    return this.createNode({
      type: NodeType.CALL_EXPRESSION,
      location: range,
      children,
      data: {
        methodName,
        receiverType: receiver.type,
        argumentCount: args.length
      }
    });
  }

  /**
   * Create a binary expression node
   */
  createBinaryExpression(
    left: CrystalNode,
    operator: string,
    right: CrystalNode,
    range: Range
  ): CrystalNode {
    return this.createNode({
      type: NodeType.BINARY_EXPRESSION,
      location: range,
      children: [left, right],
      data: {
        operator,
        leftType: left.type,
        rightType: right.type
      }
    });
  }

  /**
   * Create a unary expression node
   */
  createUnaryExpression(
    operator: string,
    operand: CrystalNode,
    range: Range
  ): CrystalNode {
    return this.createNode({
      type: NodeType.UNARY_EXPRESSION,
      location: range,
      children: [operand],
      data: {
        operator,
        operandType: operand.type
      }
    });
  }

  /**
   * Create an identifier node
   */
  createIdentifier(name: string, range: Range): CrystalNode {
    return this.createNode({
      type: NodeType.IDENTIFIER,
      location: range,
      data: { name }
    });
  }

  /**
   * Create a literal node
   */
  createLiteral(value: any, literalType: 'number' | 'string' | 'char' | 'boolean' | 'nil', range: Range): CrystalNode {
    const nodeTypeMap = {
      number: NodeType.NUMBER_LITERAL,
      string: NodeType.STRING_LITERAL,
      char: NodeType.CHAR_LITERAL,
      boolean: NodeType.BOOLEAN_LITERAL,
      nil: NodeType.NIL_LITERAL
    };

    return this.createNode({
      type: nodeTypeMap[literalType],
      location: range,
      data: { value, literalType }
    });
  }

  /**
   * Create an array literal node
   */
  createArrayLiteral(elements: CrystalNode[], range: Range): CrystalNode {
    return this.createNode({
      type: NodeType.ARRAY_LITERAL,
      location: range,
      children: elements,
      data: {
        elementCount: elements.length,
        elementType: this.inferArrayType(elements)
      }
    });
  }

  /**
   * Create a hash literal node
   */
  createHashLiteral(pairs: Array<{ key: CrystalNode; value: CrystalNode }>, range: Range): CrystalNode {
    const children: CrystalNode[] = [];
    for (const pair of pairs) {
      children.push(pair.key, pair.value);
    }

    return this.createNode({
      type: NodeType.HASH_LITERAL,
      location: range,
      children,
      data: {
        pairCount: pairs.length,
        keyType: this.inferHashKeyType(pairs),
        valueType: this.inferHashValueType(pairs)
      }
    });
  }

  /**
   * Create an if statement node
   */
  createIfStatement(
    condition: CrystalNode,
    thenBranch: CrystalNode,
    elseBranch?: CrystalNode,
    range: Range
  ): CrystalNode {
    const children = [condition, thenBranch];
    if (elseBranch) {
      children.push(elseBranch);
    }

    return this.createNode({
      type: NodeType.IF_STATEMENT,
      location: range,
      children,
      data: {
        hasElse: !!elseBranch,
        conditionType: condition.type
      }
    });
  }

  /**
   * Create a block node
   */
  createBlock(statements: CrystalNode[], range: Range): CrystalNode {
    return this.createNode({
      type: NodeType.BLOCK,
      location: range,
      children: statements,
      data: {
        statementCount: statements.length
      }
    });
  }

  /**
   * Create a parameter node
   */
  createParameter(param: ParameterDefinition): CrystalNode {
    return this.createNode({
      type: NodeType.IDENTIFIER,
      location: param.range,
      data: {
        name: param.name,
        type: param.type,
        defaultValue: param.defaultValue,
        isSplat: param.splat,
        isBlock: param.block
      }
    });
  }

  /**
   * Create a type annotation node
   */
  createTypeAnnotation(typeName: string, range: Range): CrystalNode {
    return this.createNode({
      type: NodeType.TYPE_ANNOTATION,
      location: range,
      data: { typeName }
    });
  }

  /**
   * Add a symbol reference to a node
   */
  addSymbolReference(node: CrystalNode, reference: CrystalReference): void {
    if (this.options.trackReferences) {
      node.symbolReferences.push(reference);
    }
  }

  /**
   * Build a complete AST from nodes
   */
  buildAST(rootNode: CrystalNode, comments: any[] = [], tokens: CrystalToken[] = []): CrystalAST {
    const ast: CrystalAST = {
      rootNode,
      nodeCount: this.countNodes(rootNode),
      depth: this.calculateDepth(rootNode),
      comments: this.options.preserveComments ? comments : [],
      tokens
    };

    return ast;
  }

  /**
   * Clone a node (deep copy)
   */
  cloneNode(node: CrystalNode, newId?: boolean): CrystalNode {
    const cloned: CrystalNode = {
      id: newId ? this.generateNodeId() : node.id,
      type: node.type,
      location: { ...node.location },
      parent: node.parent, // Parent reference will need to be updated by caller
      children: node.children.map(child => this.cloneNode(child, newId)),
      symbolReferences: [...node.symbolReferences],
      data: { ...node.data },
      symbol: node.symbol ? { ...node.symbol } : undefined,
      inferredType: node.inferredType ? { ...node.inferredType } : undefined,
      declaredType: node.declaredType ? { ...node.declaredType } : undefined
    };

    // Update parent references in children
    for (const child of cloned.children) {
      child.parent = cloned;
    }

    return cloned;
  }

  /**
   * Find nodes by type in the AST
   */
  findNodesByType(root: CrystalNode, type: NodeType): CrystalNode[] {
    const results: CrystalNode[] = [];

    const traverse = (node: CrystalNode) => {
      if (node.type === type) {
        results.push(node);
      }
      for (const child of node.children) {
        traverse(child);
      }
    };

    traverse(root);
    return results;
  }

  /**
   * Find nodes by data property
   */
  findNodesByData(root: CrystalNode, key: string, value: any): CrystalNode[] {
    const results: CrystalNode[] = [];

    const traverse = (node: CrystalNode) => {
      if (node.data[key] === value) {
        results.push(node);
      }
      for (const child of node.children) {
        traverse(child);
      }
    };

    traverse(root);
    return results;
  }

  /**
   * Get the path from root to a node
   */
  getNodePath(node: CrystalNode): CrystalNode[] {
    const path: CrystalNode[] = [];
    let current: CrystalNode | undefined = node;

    while (current) {
      path.unshift(current);
      current = current.parent;
    }

    return path;
  }

  /**
   * Check if a node contains a location
   */
  containsLocation(node: CrystalNode, location: Location): boolean {
    const pos = location;
    const start = node.location.start;
    const end = node.location.end;

    return (
      pos.line > start.line ||
      (pos.line === start.line && pos.column >= start.column)
    ) && (
      pos.line < end.line ||
      (pos.line === end.line && pos.column <= end.column)
    );
  }

  /**
   * Private helper methods
   */

  private generateNodeId(): string {
    return `node_${++this.nodeIdCounter}_${Date.now()}`;
  }

  private countNodes(node: CrystalNode): number {
    let count = 1;
    for (const child of node.children) {
      count += this.countNodes(child);
    }
    return count;
  }

  private countNodesRecursive(nodes: CrystalNode[]): number {
    return nodes.reduce((total, node) => total + this.countNodes(node), 0);
  }

  private calculateDepth(node: CrystalNode): number {
    if (node.children.length === 0) {
      return 1;
    }
    return 1 + Math.max(...node.children.map(child => this.calculateDepth(child)));
  }

  private inferArrayType(elements: CrystalNode[]): string {
    if (elements.length === 0) return 'Array';

    // Simple inference: if all elements are of the same type, use that type
    const firstType = elements[0].type;
    const allSameType = elements.every(elem => elem.type === firstType);

    return allSameType ? `Array(${firstType})` : 'Array';
  }

  private inferHashKeyType(pairs: Array<{ key: CrystalNode; value: CrystalNode }>): string {
    if (pairs.length === 0) return 'Hash';

    const keyTypes = pairs.map(pair => pair.key.type);
    const uniqueTypes = [...new Set(keyTypes)];

    return uniqueTypes.length === 1 ? uniqueTypes[0] : 'Object';
  }

  private inferHashValueType(pairs: Array<{ key: CrystalNode; value: CrystalNode }>): string {
    if (pairs.length === 0) return 'Hash';

    const valueTypes = pairs.map(pair => pair.value.type);
    const uniqueTypes = [...new Set(valueTypes)];

    return uniqueTypes.length === 1 ? uniqueTypes[0] : 'Object';
  }
}

export interface ParameterDefinition {
  name: string;
  type?: string;
  defaultValue?: string;
  splat?: boolean;
  block?: boolean;
  range: Range;
}

/**
 * Convenience functions for common AST building patterns
 */

export function createProgram(children: CrystalNode[], range: Range): CrystalNode {
  const builder = new ASTBuilder();
  return builder.createProgram(children, range);
}

export function createClassDefinition(
  name: string,
  range: Range,
  superClass?: string,
  members?: CrystalNode[]
): CrystalNode {
  const builder = new ASTBuilder();
  return builder.createClassDefinition(name, superClass, [], members || [], range);
}

export function createMethodDefinition(
  name: string,
  range: Range,
  parameters?: ParameterDefinition[],
  body?: CrystalNode,
  isStatic?: boolean
): CrystalNode {
  const builder = new ASTBuilder();
  return builder.createMethodDefinition(name, parameters || [], undefined, body, isStatic || false, 'public', range);
}

export function createIdentifier(name: string, range: Range): CrystalNode {
  const builder = new ASTBuilder();
  return builder.createIdentifier(name, range);
}

export function createNumberLiteral(value: number, range: Range): CrystalNode {
  const builder = new ASTBuilder();
  return builder.createLiteral(value, 'number', range);
}

export function createBinaryExpression(
  left: CrystalNode,
  operator: string,
  right: CrystalNode,
  range: Range
): CrystalNode {
  const builder = new ASTBuilder();
  return builder.createBinaryExpression(left, operator, right, range);
}

export function createMethodCall(
  receiver: CrystalNode,
  methodName: string,
  args: CrystalNode[],
  range: Range
): CrystalNode {
  const builder = new ASTBuilder();
  return builder.createMethodCall(receiver, methodName, args, range);
}