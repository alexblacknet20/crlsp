# Data Model: Standalone Crystal Language Server Protocol

**Created**: 2025-11-03
**Purpose**: Define core data entities and relationships for Crystal LSP implementation
**Input**: Feature specification and research findings

## Core Entities

### 1. Crystal Document

Represents a single Crystal source file (.cr) or ECR template (.ecr) with its parsed content and analysis results.

```typescript
interface CrystalDocument {
  // Document identification
  uri: string;                    // LSP document URI
  filePath: string;               // File system path
  languageId: 'crystal' | 'ecr';  // Language type
  version: number;                // LSP document version

  // Content analysis
  content: string;                // Current file content
  contentHash: string;            // SHA-256 hash for cache invalidation
  ast: CrystalAST;                // Abstract syntax tree
  tokens: CrystalToken[];         // Lexical tokens

  // Semantic information
  symbols: SymbolTable;           // All symbols in document
  diagnostics: Diagnostic[];      // Error and warning diagnostics
  references: ReferenceMap;       // Symbol references within document

  // Dependency tracking
  dependencies: DocumentDependency[];  // Files this document depends on
  dependents: string[];           // Files that depend on this document

  // ECR specific (for .ecr files)
  ecrInfo?: ECRTemplateInfo;      // ECR template analysis results

  // Metadata
  lastAnalyzed: Date;             // Last analysis timestamp
  analysisStatus: AnalysisStatus; // Current analysis state
}
```

### 2. Crystal AST

Abstract syntax tree representing the parsed Crystal code structure.

```typescript
interface CrystalAST {
  rootNode: CrystalNode;
  nodeCount: number;
  depth: number;
  comments: Comment[];
}

interface CrystalNode {
  id: string;                     // Unique node identifier
  type: NodeType;                 // Node type (class, module, method, etc.)
  location: Location;             // Source location
  parent?: CrystalNode;           // Parent node
  children: CrystalNode[];        // Child nodes

  // Type information
  inferredType?: CrystalType;     // Inferred type for expressions
  declaredType?: CrystalType;     // Explicitly declared type

  // Symbol information
  symbol?: Symbol;                // Associated symbol if declaration
  symbolReferences: Reference[];  // References to this symbol

  // Node-specific data
  data: NodeData;                 // Type-specific node data
}
```

### 3. Crystal Type System

Represents Crystal's type system including union types, generics, and type inference.

```typescript
interface CrystalType {
  kind: TypeKind;
  name: string;
  nullable: boolean;

  // Type resolution
  resolved?: CrystalType;         // Fully resolved type
  constraints: TypeConstraint[];  // Generic constraints

  // Metadata
  source?: string;                // Source file where type is defined
  documentation?: string;         // Type documentation
}

// Type kinds
enum TypeKind {
  Primitive = 'primitive',        // Int32, String, Bool, etc.
  Class = 'class',               // User-defined classes
  Module = 'module',             // Modules and namespaces
  Generic = 'generic',           // Generic type parameters
  Union = 'union',               // Union types (Int32 | String)
  Tuple = 'tuple',               // Tuple types {Int32, String}
  Proc = 'proc',                 // Function/proc types
  Alias = 'alias',               // Type aliases
  InstanceVariable = 'instance_variable',  // Instance variables
  ClassVariable = 'class_variable',        // Class variables
  Global = 'global',             // Global variables
}

interface UnionType extends CrystalType {
  kind: TypeKind.Union;
  types: CrystalType[];           // Union member types
}

interface GenericType extends CrystalType {
  kind: TypeKind.Generic;
  baseType: CrystalType;          // Base generic type (e.g., Array)
  typeArguments: CrystalType[];  // Type parameters (e.g., [String])
}
```

### 4. Symbol Table

Manages symbols (classes, modules, methods, variables) within a document and their relationships.

```typescript
interface SymbolTable {
  symbols: Map<string, Symbol>;   // All symbols in document
  imports: Import[];              // Import/require statements
  scopes: Scope[];                // Lexical scopes

  // Symbol lookup
  resolveSymbol(name: string, location: Location): Symbol | null;
  findSymbolsOfType(type: SymbolType): Symbol[];
  getSymbolAtPosition(position: Position): Symbol | null;
}

interface Symbol {
  id: string;                     // Unique symbol identifier
  name: string;                   // Symbol name
  type: SymbolType;               // Symbol type (class, method, etc.)
  location: Location;             // Declaration location
  container?: Symbol;             // Containing symbol (class/module)

  // Type information
  declaredType?: CrystalType;     // Declared type
  inferredType?: CrystalType;     // Inferred type

  // Visibility and accessibility
  visibility: Visibility;         // public, private, protected

  // Method-specific
  parameters?: Parameter[];       // Method parameters
  returnType?: CrystalType;       // Method return type
  isStatic?: boolean;             // Class method indicator
  isAbstract?: boolean;           // Abstract method indicator

  // Class/Module specific
  superClass?: Symbol;            // Superclass
  includedModules: Symbol[];      // Included modules
  extendedModules: Symbol[];      // Extended modules

  // Documentation
  documentation?: string;         // Symbol documentation

  // References
  references: Reference[];        // All references to this symbol
}

enum SymbolType {
  Class = 'class',
  Module = 'module',
  Method = 'method',
  InstanceVariable = 'instance_variable',
  ClassVariable = 'class_variable',
  GlobalVariable = 'global_variable',
  Constant = 'constant',
  Alias = 'alias',
  Enum = 'enum',
  Macro = 'macro'
}
```

### 5. Standard Library Database

Comprehensive database of Crystal standard library symbols and documentation.

```typescript
interface StdLibDatabase {
  version: string;                // Crystal version
  modules: Map<string, StdLibModule>;  // All stdlib modules
  types: Map<string, CrystalType>;     // All stdlib types
  methods: Map<string, StdLibMethod>; // All stdlib methods

  // Search and lookup
  findMethod(className: string, methodName: string): StdLibMethod[];
  findType(typeName: string): CrystalType | null;
  searchSymbols(query: string): Symbol[];

  // Tier-based loading
  loadTier(tier: StdLibTier): Promise<void>;
  isLoaded(symbol: string): boolean;
}

interface StdLibModule {
  name: string;
  fullName: string;               // Full module path (e.g., HTTP::Client)
  documentation: string;
  types: Map<string, CrystalType>;
  methods: Map<string, StdLibMethod>;
  constants: Map<string, Symbol>;
  tier: StdLibTier;               // Coverage tier
}

interface StdLibMethod {
  name: string;
  owner: string;                  // Owning class/module
  signatures: MethodSignature[];  // Overloaded signatures
  documentation: string;
  visibility: Visibility;
  isStatic?: boolean;
  tier: StdLibTier;
}

interface MethodSignature {
  parameters: Parameter[];
  returnType: CrystalType;
  constraints?: TypeConstraint[];
  documentation?: string;
}
```

### 6. Project Index

Global index managing all documents, symbols, and relationships across the entire project.

```typescript
interface ProjectIndex {
  // Document management
  documents: Map<string, CrystalDocument>;  // All project documents
  openDocuments: Set<string>;               // Currently open documents

  // Global symbol index
  globalSymbols: Map<string, Symbol>;       // All project symbols
  symbolDefinitions: Map<string, Location>; // Symbol definition locations
  symbolReferences: Map<string, Reference[]>; // All symbol references

  // Dependency graph
  dependencyGraph: DependencyGraph;         // File dependencies
  reverseDependencies: Map<string, string[]>; // Reverse lookups

  // Type information
  typeDefinitions: Map<string, CrystalType>; // All type definitions
  inheritanceHierarchy: Map<string, string[]>; // Class hierarchies

  // Search and navigation
  workspaceSymbols: Symbol[];               // All workspace symbols
  documentSymbols: Map<string, Symbol[]>;   // Symbols per document

  // Operations
  addDocument(document: CrystalDocument): void;
  removeDocument(uri: string): void;
  updateDocument(uri: string, content: string): void;

  // Search operations
  findDefinitions(symbol: string): Location[];
  findReferences(symbol: string): Reference[];
  searchSymbols(query: string): Symbol[];
  getSymbolsAtLocation(uri: string, position: Position): Symbol[];
}
```

### 7. Diagnostic System

Manages error and warning diagnostics with precise location information.

```typescript
interface Diagnostic {
  range: Range;                    // Error location
  severity: DiagnosticSeverity;    // Error, warning, info, etc.
  code?: string | number;          // Diagnostic code
  source: string;                  // "crystal-lsp"
  message: string;                 // Error message

  // Crystal-specific
  errorType: CrystalErrorType;     // UndefinedMethod, WrongNumberOfArguments, etc.
  symbol?: Symbol;                 // Related symbol
  suggestions?: Suggestion[];      // Quick fix suggestions

  // Context
  relatedInformation?: DiagnosticRelatedInformation[];
  tags?: DiagnosticTag[];          // Deprecated, unnecessary, etc.
}

enum CrystalErrorType {
  SyntaxError = 'syntax_error',
  UndefinedMethod = 'undefined_method',
  UndefinedLocalVariable = 'undefined_local_variable',
  WrongNumberOfArguments = 'wrong_number_of_arguments',
  IncompatibleAssignment = 'incompatible_assignment',
  CannotInstantiateAbstract = 'cannot_instantiate_abstract',
  MainCantBeNil = 'main_cant_be_nil',
  UnreachableCode = 'unreachable_code',
  UnknownAttribute = 'unknown_attribute',
  InvalidGenericType = 'invalid_generic_type',
  MismatchedReturnType = 'mismatched_return_type',
  InvalidNilAssignment = 'invalid_nil_assignment',
  InvalidECRSyntax = 'invalid_ecr_syntax'
}
```

### 8. ECR Template Support

Special handling for ECR (Embedded Crystal) template files.

```typescript
interface ECRTemplateInfo {
  templateType: 'html' | 'text' | 'json'; // Template output type
  crystalRegions: CrystalRegion[];         // Crystal code regions
  templateRegions: TemplateRegion[];       // Template regions

  // Variable context
  instanceVariables: Map<string, CrystalType>; // Available @variables
  localVariables: Map<string, CrystalType>;    // Local variables

  // Template-specific analysis
  outputType?: CrystalType;               // Inferred output type
  renderMethod?: Symbol;                  # Generated render method
}

interface CrystalRegion {
  range: Range;                   // Crystal code location in template
  ast: CrystalAST;                // Parsed Crystal AST
  symbols: SymbolTable;           // Symbols in this region
  variables: Map<string, CrystalType>; // Variables available
}

interface TemplateRegion {
  range: Range;                   // Template code location
  content: string;                // Template content
  outputType?: CrystalType;       // Inferred output type
}
```

### 9. Configuration Management

User and workspace configuration for the LSP server.

```typescript
interface CrystalLSPConfig {
  // File handling
  files: {
    include: string[];            // Include patterns
    exclude: string[];            // Exclude patterns
    maxFileSize: number;          // Maximum file size to analyze
    watchFiles: boolean;          // Enable file watching
  };

  // Analysis settings
  analysis: {
    enableTypeChecking: boolean;  // Enable semantic analysis
    enableDiagnostics: boolean;   // Enable error diagnostics
    diagnosticDelay: number;      // Debounce delay for diagnostics
    enableIncremental: boolean;   // Enable incremental analysis
  };

  // Performance settings
  performance: {
    maxConcurrentAnalyses: number; // Max parallel analyses
    cacheSize: number;             // Cache size limit
    analysisTimeout: number;       // Analysis timeout per file
    memoryLimit: number;           // Memory usage limit
  };

  // Standard library
  stdlib: {
    coverageTier: StdLibTier;      // Coverage level
    autoUpdate: boolean;           // Auto-update stdlib database
    customPaths: string[];         // Custom library paths
  };

  // ECR templates
  ecr: {
    enableAnalysis: boolean;       // Enable ECR analysis
    inferOutputType: boolean;      // Infer template output types
    variableTracking: boolean;     // Track instance variables
  };

  // Editor features
  features: {
    completion: {
      enable: boolean;
      includeStdlib: boolean;
      includePrivate: boolean;
      maxResults: number;
    };
    hover: {
      enable: boolean;
      includeDocumentation: boolean;
      includeTypeInfo: boolean;
    };
    navigation: {
      enableDefinition: boolean;
      enableReferences: boolean;
      enableSymbolSearch: boolean;
    };
  };
}
```

### 10. Cache System

Content-based caching for performance optimization.

```typescript
interface CacheEntry<T> {
  key: string;                    // Cache key (content hash)
  value: T;                       // Cached value
  timestamp: number;              // Creation timestamp
  accessCount: number;            // Access frequency
  dependencies: string[];         // Dependencies
}

interface AnalysisCache {
  // AST cache
  astCache: Map<string, CacheEntry<CrystalAST>>;

  // Type inference cache
  typeCache: Map<string, CacheEntry<CrystalType>>;

  // Symbol resolution cache
  symbolCache: Map<string, CacheEntry<Symbol>>;

  // Standard library cache
  stdlibCache: Map<string, CacheEntry<any>>;

  // Cache operations
  get<T>(key: string): T | null;
  set<T>(key: string, value: T, dependencies?: string[]): void;
  invalidate(key: string): void;
  invalidateDependents(key: string): void;
  clear(): void;

  // Cache statistics
  getStats(): CacheStats;
}
```

## Relationships and Data Flow

1. **Document Processing**: CrystalDocument → CrystalAST → SymbolTable → Diagnostics
2. **Type Resolution**: CrystalType ← TypeConstraint ← SymbolTable
3. **Project Analysis**: ProjectIndex ↔ CrystalDocument ↔ StdLibDatabase
4. **ECR Processing**: CrystalDocument → ECRTemplateInfo → CrystalRegion
5. **Cache Optimization**: AnalysisCache ↔ All major data structures
6. **Configuration**: CrystalLSPConfig → All analysis and processing components

## Validation Rules

- All CrystalType instances must have valid type kind and constraints
- Symbol references must resolve to existing symbols within scope
- Document dependencies must form an acyclic graph (no circular dependencies)
- Cache entries must include all dependencies for proper invalidation
- Diagnostic ranges must be within document bounds
- ECR regions must not overlap and must cover entire document