/**
 * Crystal Language Token Definitions
 * Based on Crystal 1.0+ syntax specification
 */

export enum TokenType {
  // Literals
  IDENTIFIER = "IDENTIFIER",
  NUMBER = "NUMBER",
  STRING = "STRING",
  CHAR = "CHAR",
  SYMBOL = "SYMBOL",

  // Keywords
  CLASS = "CLASS",
  MODULE = "MODULE",
  DEF = "DEF",
  END = "END",
  IF = "IF",
  UNLESS = "UNLESS",
  ELSE = "ELSE",
  ELSIF = "ELSIF",
  CASE = "CASE",
  WHEN = "WHEN",
  THEN = "THEN",
  FOR = "FOR",
  WHILE = "WHILE",
  UNTIL = "UNTIL",
  DO = "DO",
  BREAK = "BREAK",
  NEXT = "NEXT",
  RETURN = "RETURN",
  YIELD = "YIELD",
  BEGIN = "BEGIN",
  RESCUE = "RESCUE",
  ENSURE = "ENSURE",
  INCLUDE = "INCLUDE",
  EXTEND = "EXTEND",
  PRIVATE = "PRIVATE",
  PROTECTED = "PROTECTED",
  ABSTRACT = "ABSTRACT",
  SELECTOR = "SELECTOR",
  STRUCT = "STRUCT",
  UNION = "UNION",
  TYPE = "TYPE",
  ALIAS = "ALIAS",
  ENUM = "ENUM",
  LIB = "LIB",
  FUN = "FUN",
  MACRO = "MACRO",

  // Punctuation and Operators
  EQUALS = "=",
  EQUALS_EQUALS = "==",
  EQUALS_EQUALS_EQUALS = "===",
  NOT_EQUALS = "!=",
  NOT_EQUALS_EQUALS = "!==",
  LESS_THAN = "<",
  GREATER_THAN = ">",
  LESS_THAN_EQUALS = "<=",
  GREATER_THAN_EQUALS = ">=",
  ARROW = "=>",
  DOUBLE_ARROW = "<=>",

  // Symbols
  PLUS = "+",
  MINUS = "-",
  MULTIPLY = "*",
  DIVIDE = "/",
  MODULO = "%",
  POWER = "**",

  // Assignment
  PLUS_EQUALS = "+=",
  MINUS_EQUALS = "-=",
  MULTIPLY_EQUALS = "*=",
  DIVIDE_EQUALS = "/=",

  // Delimiters
  LEFT_PAREN = "(",
  RIGHT_PAREN = ")",
  LEFT_BRACKET = "[",
  RIGHT_BRACKET = "]",
  LEFT_BRACE = "{",
  RIGHT_BRACE = "}",
  LEFT_ANGLE = "<",
  RIGHT_ANGLE = ">",

  // Special
  DOT = ".",
  DOUBLE_DOT = "..",
  TRIPLE_DOT = "...",
  COMMA = ",",
  COLON = ":",
  DOUBLE_COLON = "::",
  SEMICOLON = ";",
  QUESTION = "?",
  EXCLAMATION = "!",
  AT = "@",
  DOLLAR = "$",
  AMPERSAND = "&",
  PIPE = "|",
  CARET = "^",
  TILDE = "~",

  // Comments
  COMMENT = "COMMENT",

  // Whitespace
  WHITESPACE = "WHITESPACE",
  NEWLINE = "NEWLINE",

  // End of file
  EOF = "EOF",

  // Invalid
  UNKNOWN = "UNKNOWN"
}

export interface CrystalToken {
  type: TokenType;
  value: string;
  line: number;
  column: number;
  index: number;
  text: string;
}

// Keywords mapping for quick lookup
export const KEYWORDS = new Map<string, TokenType>([
  // Control flow
  ["if", TokenType.IF],
  ["unless", TokenType.UNLESS],
  ["else", TokenType.ELSE],
  ["elsif", TokenType.ELSIF],
  ["case", TokenType.CASE],
  ["when", TokenType.WHEN],
  ["then", TokenType.THEN],
  ["end", TokenType.END],

  // Loops
  ["for", TokenType.FOR],
  ["while", TokenType.WHILE],
  ["until", TokenType.UNTIL],
  ["do", TokenType.DO],
  ["break", TokenType.BREAK],
  ["next", TokenType.NEXT],

  // Methods and control
  ["def", TokenType.DEF],
  ["return", TokenType.RETURN],
  ["yield", TokenType.YIELD],
  ["begin", TokenType.BEGIN],
  ["rescue", TokenType.RESCUE],
  ["ensure", TokenType.ENSURE],

  // Types and structures
  ["class", TokenType.CLASS],
  ["module", TokenType.MODULE],
  ["struct", TokenType.STRUCT],
  ["enum", TokenType.ENUM],
  ["union", TokenType.UNION],
  ["type", TokenType.TYPE],
  ["alias", TokenType.ALIAS],
  ["lib", TokenType.LIB],
  ["fun", TokenType.FUN],

  // Visibility
  ["private", TokenType.PRIVATE],
  ["protected", TokenType.PROTECTED],
  ["abstract", TokenType.ABSTRACT],

  // Methods
  ["macro", TokenType.MACRO],
  ["include", TokenType.INCLUDE],
  ["extend", TokenType.EXTEND],

  // Selectors
  ["selector", TokenType.SELECTOR],
]);

// Operators mapping
export const OPERATORS = new Map<string, TokenType>([
  ["==", TokenType.EQUALS_EQUALS],
  ["===", TokenType.EQUALS_EQUALS_EQUALS],
  ["!=", TokenType.NOT_EQUALS],
  ["!==", TokenType.NOT_EQUALS_EQUALS],
  ["<=", TokenType.LESS_THAN_EQUALS],
  [">=", TokenType.GREATER_THAN_EQUALS],
  ["=>", TokenType.ARROW],
  ["<=>", TokenType.DOUBLE_ARROW],
  ["**", TokenType.POWER],
  ["+=", TokenType.PLUS_EQUALS],
  ["-=", TokenType.MINUS_EQUALS],
  ["*=", TokenType.MULTIPLY_EQUALS],
  ["/=", TokenType.DIVIDE_EQUALS],
  ["..", TokenType.DOUBLE_DOT],
  ["...", TokenType.TRIPLE_DOT],
  ["::", TokenType.DOUBLE_COLON],
]);

/**
 * Crystal AST Node Types
 */

export enum NodeType {
  // Top-level
  PROGRAM = "PROGRAM",
  CLASS_DEFINITION = "CLASS_DEFINITION",
  MODULE_DEFINITION = "MODULE_DEFINITION",
  STRUCT_DEFINITION = "STRUCT_DEFINITION",
  ENUM_DEFINITION = "ENUM_DEFINITION",
  TYPE_ALIAS = "TYPE_ALIAS",
  LIB_DEFINITION = "LIB_DEFINITION",
  FUN_DEFINITION = "FUN_DEFINITION",
  MACRO_DEFINITION = "MACRO_DEFINITION",

  // Members
  METHOD_DEFINITION = "METHOD_DEFINITION",
  INSTANCE_VARIABLE = "INSTANCE_VARIABLE",
  CLASS_VARIABLE = "CLASS_VARIABLE",
  CONSTANT = "CONSTANT",
  INCLUDE = "INCLUDE",
  EXTEND = "EXTEND",

  // Expressions
  BINARY_EXPRESSION = "BINARY_EXPRESSION",
  UNARY_EXPRESSION = "UNARY_EXPRESSION",
  CALL_EXPRESSION = "CALL_EXPRESSION",
  MEMBER_EXPRESSION = "MEMBER_EXPRESSION",
  INDEX_EXPRESSION = "INDEX_EXPRESSION",
  ASSIGNMENT_EXPRESSION = "ASSIGNMENT_EXPRESSION",
  CONDITIONAL_EXPRESSION = "CONDITIONAL_EXPRESSION",
  RANGE_EXPRESSION = "RANGE_EXPRESSION",

  // Literals
  NUMBER_LITERAL = "NUMBER_LITERAL",
  STRING_LITERAL = "STRING_LITERAL",
  CHAR_LITERAL = "CHAR_LITERAL",
  SYMBOL_LITERAL = "SYMBOL_LITERAL",
  BOOLEAN_LITERAL = "BOOLEAN_LITERAL",
  NIL_LITERAL = "NIL_LITERAL",
  ARRAY_LITERAL = "ARRAY_LITERAL",
  HASH_LITERAL = "HASH_LITERAL",
  TUPLE_LITERAL = "TUPLE_LITERAL",

  // Control flow
  IF_STATEMENT = "IF_STATEMENT",
  UNLESS_STATEMENT = "UNLESS_STATEMENT",
  CASE_STATEMENT = "CASE_STATEMENT",
  FOR_STATEMENT = "FOR_STATEMENT",
  WHILE_STATEMENT = "WHILE_STATEMENT",
  UNTIL_STATEMENT = "UNTIL_STATEMENT",
  BEGIN_BLOCK = "BEGIN_BLOCK",
  RESCUE_BLOCK = "RESCUE_BLOCK",
  ENSURE_BLOCK = "ENSURE_BLOCK",

  // Other
  COMMENT = "COMMENT",
  IDENTIFIER = "IDENTIFIER",
  TYPE_ANNOTATION = "TYPE_ANNOTATION",
  GENERIC_PARAMETER = "GENERIC_PARAMETER",
  BLOCK = "BLOCK",
  EMPTY_STATEMENT = "EMPTY_STATEMENT",
  UNKNOWN = "UNKNOWN"
}

export interface Location {
  line: number;
  column: number;
  index: number;
}

export interface Range {
  start: Location;
  end: Location;
}

export interface CrystalNode {
  id: string;
  type: NodeType;
  location: Range;
  parent?: CrystalNode;
  children: CrystalNode[];

  // Type information
  inferredType?: CrystalType;
  declaredType?: CrystalType;

  // Symbol information
  symbol?: CrystalSymbol;
  symbolReferences: CrystalReference[];

  // Node-specific data
  data: Record<string, any>;
}

export interface CrystalAST {
  rootNode: CrystalNode;
  nodeCount: number;
  depth: number;
  comments: CrystalComment[];
  tokens: CrystalToken[];
}

export interface CrystalComment {
  text: string;
  location: Range;
  type: "single" | "multi";
}

export interface CrystalSymbol {
  id: string;
  name: string;
  type: SymbolType;
  location: Range;
  container?: CrystalSymbol;
  declaredType?: CrystalType;
  inferredType?: CrystalType;
  visibility: Visibility;
}

export interface CrystalReference {
  location: Range;
  symbol: CrystalSymbol;
  context: string;
}

// Node-specific data interfaces
export interface ClassDefinitionData {
  name: string;
  superClass?: string;
  genericParams?: GenericParameter[];
  includedModules: string[];
  extendedModules: string[];
}

export interface MethodDefinitionData {
  name: string;
  parameters: Parameter[];
  returnType?: string;
  isStatic: boolean;
  visibility: Visibility;
  isAbstract: boolean;
}

export interface Parameter {
  name: string;
  type?: string;
  defaultValue?: string;
  splat: boolean;
  block: boolean;
}

export interface GenericParameter {
  name: string;
  variance: "invariant" | "covariant" | "contravariant";
  defaultType?: string;
}

export enum SymbolType {
  CLASS = "CLASS",
  MODULE = "MODULE",
  METHOD = "METHOD",
  INSTANCE_VARIABLE = "INSTANCE_VARIABLE",
  CLASS_VARIABLE = "CLASS_VARIABLE",
  CONSTANT = "CONSTANT",
  TYPE_ALIAS = "TYPE_ALIAS",
  ENUM = "ENUM",
  MACRO = "MACRO",
  PARAMETER = "PARAMETER"
}

export enum Visibility {
  PUBLIC = "PUBLIC",
  PRIVATE = "PRIVATE",
  PROTECTED = "PROTECTED"
}

/**
 * Crystal Type System Interfaces
 */

export enum TypeKind {
  PRIMITIVE = "PRIMITIVE",
  CLASS = "CLASS",
  MODULE = "MODULE",
  GENERIC = "GENERIC",
  UNION = "UNION",
  TUPLE = "TUPLE",
  PROC = "PROC",
  ALIAS = "ALIAS",
  INSTANCE_VARIABLE = "INSTANCE_VARIABLE",
  CLASS_VARIABLE = "CLASS_VARIABLE",
  GLOBAL = "GLOBAL",
  NIL = "NIL",
  UNKNOWN = "UNKNOWN"
}

export interface CrystalType {
  kind: TypeKind;
  name: string;
  nullable: boolean;

  // Type resolution
  resolved?: CrystalType;
  constraints: TypeConstraint[];

  // Generic information
  genericParams?: GenericParameter[];
  typeArguments?: CrystalType[];

  // Union type specific
  unionMembers?: CrystalType[];

  // Documentation
  documentation?: string;
  module?: string;
  sourceLocation?: string;
}

export interface UnionType extends CrystalType {
  kind: TypeKind.UNION;
  types: CrystalType[];
}

export interface GenericType extends CrystalType {
  kind: TypeKind.GENERIC;
  baseType: CrystalType;
  typeArguments: CrystalType[];
}

export interface TupleType extends CrystalType {
  kind: TypeKind.TUPLE;
  types: CrystalType[];
}

export interface ProcType extends CrystalType {
  kind: TypeKind.PROC;
  parameters: Parameter[];
  returnType: CrystalType;
}

export interface TypeConstraint {
  type: "upper_bound" | "lower_bound" | "implementation";
  typeRef: CrystalType;
}

// Crystal-specific type interfaces
export interface CrystalDocument {
  uri: string;
  filePath: string;
  languageId: "crystal" | "ecr";
  version: number;
  content: string;
  contentHash: string;
  ast: CrystalAST;
  tokens: CrystalToken[];
  symbols: SymbolTable;
  diagnostics: Diagnostic[];
  references: ReferenceMap;
  dependencies: DocumentDependency[];
  dependents: string[];
  ecrInfo?: ECRTemplateInfo;
  lastAnalyzed: Date;
  analysisStatus: AnalysisStatus;
}

export interface SymbolTable {
  symbols: Map<string, CrystalSymbol>;
  imports: Import[];
  scopes: Scope[];

  resolveSymbol(name: string, location: Location): CrystalSymbol | null;
  findSymbolsOfType(type: SymbolType): CrystalSymbol[];
  getSymbolAtPosition(position: Position): CrystalSymbol | null;
}

export interface Scope {
  id: string;
  parent?: Scope;
  symbols: Map<string, CrystalSymbol>;
  startLocation: Location;
  endLocation?: Location;
}

export interface Import {
  name: string;
  source: string;
  location: Range;
  symbols: string[];
}

export interface ReferenceMap {
  references: Map<string, CrystalReference[]>;
  addReference(symbolId: string, reference: CrystalReference): void;
  getReferences(symbolId: string): CrystalReference[];
}

export interface DocumentDependency {
  uri: string;
  type: "require" | "include" | "extend" | "inheritance";
  location: Range;
}

export enum AnalysisStatus {
  PENDING = "PENDING",
  PARSING = "PARSING",
  ANALYZING = "ANALYZING",
  COMPLETED = "COMPLETED",
  ERROR = "ERROR"
}

export interface Position {
  line: number;
  character: number;
}

export interface Diagnostic {
  range: Range;
  severity: DiagnosticSeverity;
  code?: string | number;
  source: string;
  message: string;
  errorType: CrystalErrorType;
  symbol?: CrystalSymbol;
  suggestions?: Suggestion[];
  relatedInformation?: DiagnosticRelatedInformation[];
  tags?: DiagnosticTag[];
}

export enum DiagnosticSeverity {
  ERROR = 1,
  WARNING = 2,
  INFORMATION = 3,
  HINT = 4
}

export enum CrystalErrorType {
  SYNTAX_ERROR = "syntax_error",
  UNDEFINED_METHOD = "undefined_method",
  UNDEFINED_LOCAL_VARIABLE = "undefined_local_variable",
  WRONG_NUMBER_OF_ARGUMENTS = "wrong_number_of_arguments",
  INCOMPATIBLE_ASSIGNMENT = "incompatible_assignment",
  CANNOT_INSTANTIATE_ABSTRACT = "cannot_instantiate_abstract",
  MAIN_CANT_BE_NIL = "main_cant_be_nil",
  UNREACHABLE_CODE = "unreachable_code",
  UNKNOWN_ATTRIBUTE = "unknown_attribute",
  INVALID_GENERIC_TYPE = "invalid_generic_type",
  MISMATCHED_RETURN_TYPE = "mismatched_return_type",
  INVALID_NIL_ASSIGNMENT = "invalid_nil_assignment",
  INVALID_ECR_SYNTAX = "invalid_ecr_syntax"
}

export interface Suggestion {
  title: string;
  kind: "quickfix" | "refactor" | "info";
  data?: any;
}

export interface DiagnosticRelatedInformation {
  location: Range;
  message: string;
}

export enum DiagnosticTag {
  UNNECESSARY = 1,
  DEPRECATED = 2
}

// ECR Template Support
export interface ECRTemplateInfo {
  templateType: "html" | "text" | "json";
  crystalRegions: CrystalRegion[];
  templateRegions: TemplateRegion[];
  instanceVariables: Map<string, CrystalType>;
  localVariables: Map<string, CrystalType>;
  outputType?: CrystalType;
  renderMethod?: CrystalSymbol;
}

export interface CrystalRegion {
  range: Range;
  ast: CrystalAST;
  symbols: SymbolTable;
  variables: Map<string, CrystalType>;
}

export interface TemplateRegion {
  range: Range;
  content: string;
  outputType?: CrystalType;
}