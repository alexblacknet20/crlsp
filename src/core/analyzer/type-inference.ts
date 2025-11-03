/**
 * Type Inference Engine for Crystal Language
 * Performs static type analysis and inference for Crystal code
 */

import { CrystalType, TypeKind, CrystalNode, NodeType, CrystalSymbol, Range } from '../../types/crystal';
import { SymbolTable } from './symbol-table';

export interface TypeInferenceOptions {
  enableUnionTypes?: boolean;
  enableGenericTypes?: boolean;
  enableNilTracking?: boolean;
  strictMode?: boolean;
}

export interface TypeConstraint {
  nodeId: string;
  type: CrystalType;
  source: 'literal' | 'declaration' | 'inference' | 'assignment';
  confidence: number;
}

export interface InferenceResult {
  type: CrystalType;
  constraints: TypeConstraint[];
  errors: TypeError[];
  warnings: TypeWarning[];
}

export interface TypeError {
  message: string;
  location: Range;
  expectedType?: CrystalType;
  actualType?: CrystalType;
  nodeId: string;
}

export interface TypeWarning {
  message: string;
  location: Range;
  suggestion?: string;
  nodeId: string;
}

export interface InferenceContext {
  symbolTable: SymbolTable;
  nodeTypes: Map<string, CrystalType>;
  constraints: Map<string, TypeConstraint[]>;
  errors: TypeError[];
  warnings: TypeWarning[];
  genericBindings: Map<string, CrystalType>;
}

export class TypeInferenceEngine {
  private options: Required<TypeInferenceOptions>;
  private context: InferenceContext;
  private builtinTypes: Map<string, CrystalType>;

  constructor(symbolTable: SymbolTable, options: TypeInferenceOptions = {}) {
    this.options = {
      enableUnionTypes: options.enableUnionTypes !== false,
      enableGenericTypes: options.enableGenericTypes !== false,
      enableNilTracking: options.enableNilTracking !== false,
      strictMode: options.strictMode || false
    };

    this.context = {
      symbolTable,
      nodeTypes: new Map(),
      constraints: new Map(),
      errors: [],
      warnings: [],
      genericBindings: new Map()
    };

    this.initializeBuiltinTypes();
  }

  /**
   * Infer types for an entire AST
   */
  inferTypes(ast: CrystalNode): InferenceResult {
    this.context.errors = [];
    this.context.warnings = [];
    this.context.nodeTypes.clear();
    this.context.constraints.clear();
    this.context.genericBindings.clear();

    this.inferNodeTypes(ast);

    return {
      type: this.getNodeType(ast),
      constraints: this.getAllConstraints(),
      errors: this.context.errors,
      warnings: this.context.warnings
    };
  }

  /**
   * Infer type for a specific node
   */
  inferNodeType(node: CrystalNode): CrystalType {
    return this.inferNodeTypes(node);
  }

  /**
   * Get the inferred type for a node
   */
  getNodeType(node: CrystalNode): CrystalType {
    return this.context.nodeTypes.get(node.id) || this.createUnknownType();
  }

  /**
   * Add a type constraint
   */
  addConstraint(nodeId: string, type: CrystalType, source: TypeConstraint['source'], confidence: number = 1.0): void {
    if (!this.context.constraints.has(nodeId)) {
      this.context.constraints.set(nodeId, []);
    }

    const constraint: TypeConstraint = {
      nodeId,
      type,
      source,
      confidence
    };

    this.context.constraints.get(nodeId)!.push(constraint);
  }

  /**
   * Get all type constraints
   */
  getAllConstraints(): TypeConstraint[] {
    const allConstraints: TypeConstraint[] = [];
    for (const constraints of this.context.constraints.values()) {
      allConstraints.push(...constraints);
    }
    return allConstraints;
  }

  /**
   * Check type compatibility
   */
  isTypeCompatible(type1: CrystalType, type2: CrystalType): boolean {
    // Exact match
    if (this.areTypesEqual(type1, type2)) {
      return true;
    }

    // Nil handling
    if (this.options.enableNilTracking) {
      if (type1.nullable && this.isNilType(type2)) {
        return true;
      }
      if (type2.nullable && this.isNilType(type1)) {
        return true;
      }
    }

    // Union type handling
    if (this.options.enableUnionTypes) {
      if (type1.kind === TypeKind.UNION) {
        return (type1 as any).types.some((t: CrystalType) => this.isTypeCompatible(t, type2));
      }
      if (type2.kind === TypeKind.UNION) {
        return (type2 as any).types.some((t: CrystalType) => this.isTypeCompatible(type1, t));
      }
    }

    // Subtype relationships (simplified)
    return this.isSubtype(type1, type2) || this.isSubtype(type2, type1);
  }

  /**
   * Unify two types (find common type)
   */
  unifyTypes(type1: CrystalType, type2: CrystalType): CrystalType {
    if (this.areTypesEqual(type1, type2)) {
      return type1;
    }

    // Handle nil
    if (this.options.enableNilTracking) {
      if (this.isNilType(type1)) {
        return { ...type2, nullable: true };
      }
      if (this.isNilType(type2)) {
        return { ...type1, nullable: true };
      }
    }

    // Create union type if enabled
    if (this.options.enableUnionTypes) {
      return this.createUnionType([type1, type2]);
    }

    // Default to unknown type
    return this.createUnknownType();
  }

  /**
   * Clear the inference context
   */
  clear(): void {
    this.context.nodeTypes.clear();
    this.context.constraints.clear();
    this.context.errors = [];
    this.context.warnings = [];
    this.context.genericBindings.clear();
  }

  /**
   * Private helper methods
   */

  private inferNodeTypes(node: CrystalNode): CrystalType {
    // Check if we already inferred this node
    if (this.context.nodeTypes.has(node.id)) {
      return this.context.nodeTypes.get(node.id)!;
    }

    let type: CrystalType;

    switch (node.type) {
      case NodeType.NUMBER_LITERAL:
        type = this.inferNumberLiteral(node);
        break;

      case NodeType.STRING_LITERAL:
        type = this.inferStringLiteral(node);
        break;

      case NodeType.CHAR_LITERAL:
        type = this.inferCharLiteral(node);
        break;

      case NodeType.BOOLEAN_LITERAL:
        type = this.inferBooleanLiteral(node);
        break;

      case NodeType.NIL_LITERAL:
        type = this.inferNilLiteral(node);
        break;

      case NodeType.ARRAY_LITERAL:
        type = this.inferArrayLiteral(node);
        break;

      case NodeType.HASH_LITERAL:
        type = this.inferHashLiteral(node);
        break;

      case NodeType.IDENTIFIER:
        type = this.inferIdentifier(node);
        break;

      case NodeType.BINARY_EXPRESSION:
        type = this.inferBinaryExpression(node);
        break;

      case NodeType.UNARY_EXPRESSION:
        type = this.inferUnaryExpression(node);
        break;

      case NodeType.CALL_EXPRESSION:
        type = this.inferCallExpression(node);
        break;

      case NodeType.MEMBER_EXPRESSION:
        type = this.inferMemberExpression(node);
        break;

      case NodeType.ASSIGNMENT_EXPRESSION:
        type = this.inferAssignmentExpression(node);
        break;

      case NodeType.IF_STATEMENT:
        type = this.inferIfStatement(node);
        break;

      case NodeType.BLOCK:
        type = this.inferBlock(node);
        break;

      case NodeType.METHOD_DEFINITION:
        type = this.inferMethodDefinition(node);
        break;

      case NodeType.CLASS_DEFINITION:
        type = this.inferClassDefinition(node);
        break;

      default:
        type = this.createUnknownType();
        break;
    }

    this.context.nodeTypes.set(node.id, type);
    return type;
  }

  private inferNumberLiteral(node: CrystalNode): CrystalType {
    const value = node.data.value;
    const isFloat = value.includes('.') || value.includes('e') || value.includes('E');

    const baseType = isFloat ? 'Float64' : 'Int32';

    // Check for type suffixes
    if (value.includes('f')) {
      return this.createPrimitiveType('Float32');
    } else if (value.includes('i')) {
      return this.createPrimitiveType('Int64');
    } else if (value.includes('u')) {
      return this.createPrimitiveType('UInt32');
    }

    return this.createPrimitiveType(baseType);
  }

  private inferStringLiteral(node: CrystalNode): CrystalType {
    return this.createPrimitiveType('String');
  }

  private inferCharLiteral(node: CrystalNode): CrystalType {
    return this.createPrimitiveType('Char');
  }

  private inferBooleanLiteral(node: CrystalNode): CrystalType {
    return this.createPrimitiveType('Bool');
  }

  private inferNilLiteral(node: CrystalNode): CrystalType {
    return this.createNilType();
  }

  private inferArrayLiteral(node: CrystalNode): CrystalType {
    if (node.children.length === 0) {
      return this.createArrayType(this.createUnknownType());
    }

    const elementTypes = node.children.map(child => this.inferNodeTypes(child));
    const elementType = elementTypes.length > 0 ? this.findCommonType(elementTypes) : this.createUnknownType();

    return this.createArrayType(elementType);
  }

  private inferHashLiteral(node: CrystalNode): CrystalType {
    if (node.children.length === 0) {
      return this.createHashType(this.createUnknownType(), this.createUnknownType());
    }

    // Assume key-value pairs (key, value, key, value, ...)
    const pairs: Array<{ key: CrystalType; value: CrystalType }> = [];

    for (let i = 0; i < node.children.length; i += 2) {
      if (i + 1 < node.children.length) {
        const keyType = this.inferNodeTypes(node.children[i]);
        const valueType = this.inferNodeTypes(node.children[i + 1]);
        pairs.push({ key: keyType, value: valueType });
      }
    }

    if (pairs.length === 0) {
      return this.createHashType(this.createUnknownType(), this.createUnknownType());
    }

    const keyType = this.findCommonType(pairs.map(p => p.key));
    const valueType = this.findCommonType(pairs.map(p => p.value));

    return this.createHashType(keyType, valueType);
  }

  private inferIdentifier(node: CrystalNode): CrystalType {
    const name = node.data.name;

    // Look up in symbol table
    const resolution = this.context.symbolTable.findSymbol(name);
    if (resolution) {
      if (resolution.symbol.inferredType) {
        return resolution.symbol.inferredType;
      }
      if (resolution.symbol.declaredType) {
        return resolution.symbol.declaredType;
      }
    }

    // Check if it's a built-in type
    if (this.builtinTypes.has(name)) {
      return this.builtinTypes.get(name)!;
    }

    return this.createUnknownType();
  }

  private inferBinaryExpression(node: CrystalNode): CrystalType {
    const operator = node.data.operator;
    const leftType = this.inferNodeTypes(node.children[0]);
    const rightType = this.inferNodeTypes(node.children[1]);

    switch (operator) {
      case '+':
      case '-':
      case '*':
      case '/':
      case '%':
        return this.inferArithmeticExpression(leftType, rightType, operator);

      case '==':
      case '!=':
      case '<':
      case '<=':
      case '>':
      case '>=':
        return this.createPrimitiveType('Bool');

      case '&&':
      case '||':
        return this.createPrimitiveType('Bool');

      default:
        return this.createUnknownType();
    }
  }

  private inferUnaryExpression(node: CrystalNode): CrystalType {
    const operator = node.data.operator;
    const operandType = this.inferNodeTypes(node.children[0]);

    switch (operator) {
      case '-':
      case '+':
        return operandType;

      case '!':
        return this.createPrimitiveType('Bool');

      default:
        return this.createUnknownType();
    }
  }

  private inferCallExpression(node: CrystalNode): CrystalType {
    // This is simplified - in practice, we'd need to resolve the method
    // and check its return type
    return this.createUnknownType();
  }

  private inferMemberExpression(node: CrystalNode): CrystalType {
    const objectType = this.inferNodeTypes(node.children[0]);
    const propertyName = node.data.property;

    // Simplified - would need to look up property types
    return this.createUnknownType();
  }

  private inferAssignmentExpression(node: CrystalNode): CrystalNode {
    const valueType = this.inferNodeTypes(node.children[1]);
    const variableType = this.inferNodeTypes(node.children[0]);

    // Check type compatibility
    if (!this.isTypeCompatible(variableType, valueType)) {
      this.addTypeError(
        `Cannot assign value of type ${this.typeToString(valueType)} to variable of type ${this.typeToString(variableType)}`,
        node.location,
        variableType,
        valueType,
        node.id
      );
    }

    // Assignment expression evaluates to the assigned value
    this.context.nodeTypes.set(node.id, valueType);
    return node;
  }

  private inferIfStatement(node: CrystalNode): CrystalType {
    // Infer condition type (should be Bool)
    const conditionType = this.inferNodeTypes(node.children[0]);
    if (!this.isTypeCompatible(conditionType, this.createPrimitiveType('Bool'))) {
      this.addWarning(
        'If condition should be a boolean value',
        node.children[0].location,
        'Consider adding an explicit boolean check',
        node.children[0].id
      );
    }

    // Infer then branch
    const thenType = this.inferNodeTypes(node.children[1]);

    // Infer else branch if present
    const elseBranch = node.children[2];
    if (elseBranch) {
      const elseType = this.inferNodeTypes(elseBranch);
      return this.unifyTypes(thenType, elseType);
    }

    // If no else branch, expression can be nil
    if (this.options.enableNilTracking) {
      return this.unifyTypes(thenType, this.createNilType());
    }

    return thenType;
  }

  private inferBlock(node: CrystalNode): CrystalType {
    if (node.children.length === 0) {
      return this.createNilType();
    }

    // Return the type of the last expression in the block
    const lastExpression = node.children[node.children.length - 1];
    return this.inferNodeTypes(lastExpression);
  }

  private inferMethodDefinition(node: CrystalNode): CrystalType {
    // Return type of a method definition is the method itself
    return this.createMethodType(node.data.parameters || [], node.data.returnType);
  }

  private inferClassDefinition(node: CrystalNode): CrystalType {
    return this.createClassType(node.data.name);
  }

  private inferArithmeticExpression(leftType: CrystalType, rightType: CrystalType, operator: string): CrystalType {
    // For simplicity, return the more general type
    if (this.isNumericType(leftType) && this.isNumericType(rightType)) {
      return this.unifyTypes(leftType, rightType);
    }

    // String concatenation
    if (operator === '+' && this.isStringType(leftType) && this.isStringType(rightType)) {
      return this.createPrimitiveType('String');
    }

    return this.createUnknownType();
  }

  private findCommonType(types: CrystalType[]): CrystalType {
    if (types.length === 0) {
      return this.createUnknownType();
    }

    if (types.length === 1) {
      return types[0];
    }

    let commonType = types[0];
    for (let i = 1; i < types.length; i++) {
      commonType = this.unifyTypes(commonType, types[i]);
    }

    return commonType;
  }

  private areTypesEqual(type1: CrystalType, type2: CrystalType): boolean {
    return type1.kind === type2.kind && type1.name === type2.name && type1.nullable === type2.nullable;
  }

  private isSubtype(subtype: CrystalType, supertype: CrystalType): boolean {
    // Simplified subtype checking
    if (this.areTypesEqual(subtype, supertype)) {
      return true;
    }

    // All types are subtypes of Object
    if (supertype.name === 'Object') {
      return true;
    }

    // Numeric type hierarchy
    const numericHierarchy = ['Int8', 'Int16', 'Int32', 'Int64', 'UInt8', 'UInt16', 'UInt32', 'UInt64', 'Float32', 'Float64'];
    const subIndex = numericHierarchy.indexOf(subtype.name);
    const superIndex = numericHierarchy.indexOf(supertype.name);

    if (subIndex !== -1 && superIndex !== -1) {
      return subIndex >= superIndex; // Higher precision is subtype of lower precision
    }

    return false;
  }

  private isNilType(type: CrystalType): boolean {
    return type.kind === TypeKind.NIL || type.name === 'Nil';
  }

  private isNumericType(type: CrystalType): boolean {
    return type.name === 'Int8' || type.name === 'Int16' || type.name === 'Int32' || type.name === 'Int64' ||
           type.name === 'UInt8' || type.name === 'UInt16' || type.name === 'UInt32' || type.name === 'UInt64' ||
           type.name === 'Float32' || type.name === 'Float64';
  }

  private isStringType(type: CrystalType): boolean {
    return type.name === 'String';
  }

  private createPrimitiveType(name: string): CrystalType {
    return {
      kind: TypeKind.PRIMITIVE,
      name,
      nullable: false,
      constraints: [],
      documentation: `Built-in ${name} type`
    };
  }

  private createArrayType(elementType: CrystalType): CrystalType {
    return {
      kind: TypeKind.GENERIC,
      name: 'Array',
      nullable: false,
      constraints: [],
      typeArguments: [elementType],
      documentation: 'Array type'
    };
  }

  private createHashType(keyType: CrystalType, valueType: CrystalType): CrystalType {
    return {
      kind: TypeKind.GENERIC,
      name: 'Hash',
      nullable: false,
      constraints: [],
      typeArguments: [keyType, valueType],
      documentation: 'Hash (Map) type'
    };
  }

  private createNilType(): CrystalType {
    return {
      kind: TypeKind.NIL,
      name: 'Nil',
      nullable: true,
      constraints: [],
      documentation: 'Nil type'
    };
  }

  private createUnknownType(): CrystalType {
    return {
      kind: TypeKind.UNKNOWN,
      name: 'Unknown',
      nullable: false,
      constraints: [],
      documentation: 'Unknown type'
    };
  }

  private createUnionType(types: CrystalType[]): CrystalType {
    return {
      kind: TypeKind.UNION,
      name: types.map(t => t.name).join(' | '),
      nullable: types.some(t => t.nullable),
      constraints: [],
      unionMembers: types,
      documentation: 'Union type'
    };
  }

  private createMethodType(parameters: any[], returnType?: string): CrystalType {
    return {
      kind: TypeKind.PROC,
      name: 'Method',
      nullable: false,
      constraints: [],
      documentation: 'Method type'
    };
  }

  private createClassType(name: string): CrystalType {
    return {
      kind: TypeKind.CLASS,
      name,
      nullable: false,
      constraints: [],
      documentation: `Class type: ${name}`
    };
  }

  private typeToString(type: CrystalType): string {
    let result = type.name;

    if (type.nullable) {
      result += '?';
    }

    if (type.typeArguments && type.typeArguments.length > 0) {
      result += '(' + type.typeArguments.map(t => this.typeToString(t)).join(', ') + ')';
    }

    return result;
  }

  private addTypeError(message: string, location: Range, expectedType?: CrystalType, actualType?: CrystalType, nodeId: string): void {
    this.context.errors.push({
      message,
      location,
      expectedType,
      actualType,
      nodeId
    });
  }

  private addWarning(message: string, location: Range, suggestion?: string, nodeId: string): void {
    this.context.warnings.push({
      message,
      location,
      suggestion,
      nodeId
    });
  }

  private initializeBuiltinTypes(): void {
    this.builtinTypes = new Map([
      ['Int8', this.createPrimitiveType('Int8')],
      ['Int16', this.createPrimitiveType('Int16')],
      ['Int32', this.createPrimitiveType('Int32')],
      ['Int64', this.createPrimitiveType('Int64')],
      ['UInt8', this.createPrimitiveType('UInt8')],
      ['UInt16', this.createPrimitiveType('UInt16')],
      ['UInt32', this.createPrimitiveType('UInt32')],
      ['UInt64', this.createPrimitiveType('UInt64')],
      ['Float32', this.createPrimitiveType('Float32')],
      ['Float64', this.createPrimitiveType('Float64')],
      ['String', this.createPrimitiveType('String')],
      ['Char', this.createPrimitiveType('Char')],
      ['Bool', this.createPrimitiveType('Bool')],
      ['Nil', this.createNilType()],
      ['Object', this.createPrimitiveType('Object')],
      ['Array', this.createArrayType(this.createUnknownType())],
      ['Hash', this.createHashType(this.createUnknownType(), this.createUnknownType())]
    ]);
  }
}