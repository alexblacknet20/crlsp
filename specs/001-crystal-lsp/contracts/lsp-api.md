# LSP API Specification: Crystal Language Server

**Created**: 2025-11-03
**Purpose**: Define LSP protocol implementation and Crystal-specific extensions
**Compliance**: Language Server Protocol 3.17

## Supported LSP Methods

### 1. Core Server Methods

#### initialize
**Priority**: Essential
**Response Time**: <2 seconds

Server initialization with Crystal-specific capabilities.

```typescript
interface InitializeParams {
  // Standard LSP parameters
  processId: number | null;
  rootUri: string | null;
  capabilities: ClientCapabilities;

  // Crystal-specific initialization options
  initializationOptions?: {
    crystal?: {
      configPath?: string;           // Path to crystal-lsp config
      stdlibPath?: string;           // Custom stdlib path
      excludePatterns?: string[];    // Additional exclude patterns
      coverageTier?: StdLibTier;     // Standard library coverage tier
    };
  };
}

interface InitializeResult {
  capabilities: ServerCapabilities;
  serverInfo?: {
    name: string;
    version: string;
  };
}

interface ServerCapabilities {
  // Standard capabilities
  textDocumentSync: TextDocumentSyncKind;
  completionProvider?: CompletionOptions;
  hoverProvider?: boolean | WorkDoneProgressOptions;
  definitionProvider?: boolean | WorkDoneProgressOptions;
  referencesProvider?: boolean | WorkDoneProgressOptions;
  documentSymbolProvider?: boolean | WorkDoneProgressOptions;
  workspaceSymbolProvider?: boolean | WorkDoneProgressOptions;
  codeActionProvider?: boolean | CodeActionOptions;
  renameProvider?: boolean | WorkDoneProgressOptions;

  // Crystal-specific capabilities
  crystal?: {
    version: string;                // Supported Crystal version
    features: {
      ecrSupport: boolean;          // ECR template support
      macroSupport: boolean;        // Macro simulation support
      stdlibCoverage: StdLibTier;   // Standard library coverage level
      incrementalAnalysis: boolean; // Incremental parsing support
    };
  };
}
```

#### shutdown & exit
**Priority**: Essential
**Response Time**: <1 second

Standard server shutdown procedures.

### 2. Document Synchronization

#### textDocument/didOpen
**Priority**: Essential
**Response Time**: <500ms

Handle document opening with immediate analysis.

```typescript
interface DidOpenTextDocumentParams {
  textDocument: TextDocumentItem;
}

// Server triggers:
// 1. Parse document
// 2. Generate initial diagnostics
// 3. Update project index
// 4. Send diagnostics via textDocument/publishDiagnostics
```

#### textDocument/didChange
**Priority**: Essential
**Response Time**: <200ms (debounced)

Handle document changes with incremental analysis.

```typescript
interface DidChangeTextDocumentParams {
  textDocument: VersionedTextDocumentIdentifier;
  contentChanges: TextDocumentContentChangeEvent[];
}

// Server processing:
// 1. Update document content
// 2. Invalidate affected caches
// 3. Schedule incremental analysis
// 4. Update dependent documents if needed
```

#### textDocument/didClose
**Priority**: Essential
**Response Time**: <100ms

Handle document closing and cleanup.

### 3. Language Features

#### textDocument/completion
**Priority**: Essential
**Response Time**: <100ms

Provide code completion suggestions.

```typescript
interface CompletionParams {
  textDocument: TextDocumentIdentifier;
  position: Position;
  context?: CompletionContext;
}

interface CompletionItem {
  // Standard completion properties
  label: string;
  kind?: CompletionItemKind;
  detail?: string;
  documentation?: string | MarkupContent;
  sortText?: string;
  filterText?: string;
  insertText?: string;
  insertTextFormat?: InsertTextFormat;

  // Crystal-specific properties
  data?: {
    type: CrystalCompletionType;
    symbolName?: string;
    moduleName?: string;
    genericParams?: string[];
    isStatic?: boolean;
    visibility?: Visibility;
  };
}

enum CrystalCompletionType {
  Class = 'class',
  Module = 'module',
  Method = 'method',
  InstanceVariable = 'instance_variable',
  ClassVariable = 'class_variable',
  Constant = 'constant',
  TypeAlias = 'type_alias',
  Enum = 'enum',
  Keyword = 'keyword',
  Snippet = 'snippet'
}

// Completion examples:
// 1. Method completion with signatures
// 2. Generic type parameter completion
// 3. ECR template variable completion
// 4. Standard library method completion
```

#### textDocument/hover
**Priority**: Essential
**Response Time**: <150ms

Provide hover information for symbols.

```typescript
interface HoverParams {
  textDocument: TextDocumentIdentifier;
  position: Position;
}

interface Hover {
  contents: MarkupContent | MarkedString[];
  range?: Range;
}

// Hover content includes:
// 1. Symbol type information
// 2. Method signatures with overloads
// 3. Documentation from source or stdlib
// 4. Generic type parameter information
// 5. ECR template variable information
```

#### textDocument/definition
**Priority**: High
**Response Time**: <200ms

Navigate to symbol definitions.

```typescript
interface DefinitionParams {
  textDocument: TextDocumentIdentifier;
  position: Position;
}

// Returns locations for:
// 1. Class/module definitions
// 2. Method definitions
// 3. Constant definitions
// 4. Type alias definitions
// 5. Macro definitions (if available)
```

#### textDocument/references
**Priority**: High
**Response Time**: <300ms

Find all references to a symbol.

```typescript
interface ReferencesParams {
  textDocument: TextDocumentIdentifier;
  position: Position;
  context: ReferenceContext;
}

// Returns locations for:
// 1. Symbol definition
// 2. All symbol usages
// 3. Method calls
// 4. Type references
// 5. Variable assignments and reads
```

#### textDocument/documentSymbol
**Priority**: High
**Response Time**: <250ms

Provide document outline/symbols.

```typescript
interface DocumentSymbolParams {
  textDocument: TextDocumentIdentifier;
}

interface DocumentSymbol {
  name: string;
  detail?: string;
  kind: SymbolKind;
  deprecated?: boolean;
  range: Range;
  selectionRange: Range;
  children?: DocumentSymbol[];

  // Crystal-specific
  data?: {
    symbolType: SymbolType;
    visibility?: Visibility;
    isStatic?: boolean;
    genericParams?: string[];
    modulePath?: string; // Full module path
  };
}

// Includes:
// 1. Class and module definitions
// 2. Method definitions with visibility
// 3. Constant definitions
// 4. Type alias definitions
// 5. ECR template structure
```

#### textDocument/codeAction
**Priority**: Medium
**Response Time**: <500ms

Provide code actions and refactoring.

```typescript
interface CodeActionParams {
  textDocument: TextDocumentIdentifier;
  range: Range;
  context: CodeActionContext;
}

interface CodeAction {
  title: string;
  kind?: CodeActionKind;
  diagnostics?: Diagnostic[];
  edit?: WorkspaceEdit;
  command?: Command;

  // Crystal-specific actions
  data?: {
    actionType: CrystalCodeActionType;
    symbolName?: string;
    symbolType?: SymbolType;
  };
}

enum CrystalCodeActionType {
  ExtractMethod = 'extract_method',
  RenameSymbol = 'rename_symbol',
  AddTypeAnnotation = 'add_type_annotation',
  FixUndefinedMethod = 'fix_undefined_method',
  FixTypeMismatch = 'fix_type_mismatch',
  ImportModule = 'import_module',
  GenerateProperty = 'generate_property'
}
```

#### textDocument/rename
**Priority**: Medium
**Response Time**: <400ms

Rename symbols across the project.

```typescript
interface RenameParams {
  textDocument: TextDocumentIdentifier;
  position: Position;
  newName: string;
}

// Supports renaming:
// 1. Classes and modules
// 2. Methods (with overload awareness)
// 3. Instance and class variables
// 4. Constants
// 5. Type aliases
// 6. ECR template variables
```

### 4. Workspace Features

#### workspace/symbol
**Priority**: High
**Response Time**: <500ms

Search for symbols across the workspace.

```typescript
interface WorkspaceSymbolParams {
  query: string;
}

interface SymbolInformation {
  name: string;
  kind: SymbolKind;
  deprecated?: boolean;
  location: Location;
  containerName?: string;

  // Crystal-specific
  data?: {
    symbolType: SymbolType;
    modulePath?: string;
    visibility?: Visibility;
  };
}
```

### 5. Diagnostics

#### textDocument/publishDiagnostics
**Priority**: Essential
**Frequency**: Debounced (300ms)

Publish error and warning diagnostics.

```typescript
interface PublishDiagnosticsParams {
  uri: string;
  diagnostics: Diagnostic[];
}

// Crystal diagnostic types:
// 1. Syntax errors
// 2. Type errors
// 3. Method resolution errors
// 4. Variable usage errors
// 5. ECR template errors
// 6. Performance warnings

interface Diagnostic {
  range: Range;
  severity: DiagnosticSeverity;
  code?: string | number;
  source: string; // 'crystal-lsp'
  message: string;

  // Crystal-specific
  data?: {
    errorType: CrystalErrorType;
    symbolName?: string;
    suggestedFixes?: Suggestion[];
    relatedSymbols?: string[];
  };
}
```

## Crystal-Specific Extensions

### 1. Configuration Options

```typescript
interface CrystalConfiguration {
  // File handling
  crystal.files: {
    include: string[];
    exclude: string[];
    maxFileSize: number;
  };

  // Analysis settings
  crystal.analysis: {
    enableTypeChecking: boolean;
    diagnosticDelay: number;
    enableIncremental: boolean;
  };

  // Standard library
  crystal.stdlib: {
    coverageTier: StdLibTier;
    autoUpdate: boolean;
  };

  // ECR templates
  crystal.ecr: {
    enableAnalysis: boolean;
    inferOutputType: boolean;
  };
}
```

### 2. Custom Notifications

#### crystal/analysisProgress
Report analysis progress for large projects.

```typescript
interface AnalysisProgressParams {
  uri?: string;                    // Current file being analyzed
  progress: number;                // Progress percentage (0-100)
  message?: string;                // Status message
  filesAnalyzed: number;           // Number of files analyzed
  totalFiles: number;              // Total files to analyze
}
```

#### crystal/stdlibUpdate
Notify when standard library database is updated.

```typescript
interface StdlibUpdateParams {
  version: string;
  newSymbols: string[];
  updatedSymbols: string[];
  removedSymbols: string[];
}
```

### 3. Custom Requests

#### crystal/getSymbolInfo
Get detailed information about a symbol.

```typescript
interface GetSymbolInfoParams {
  textDocument: TextDocumentIdentifier;
  position: Position;
}

interface SymbolInfo {
  symbol: Symbol;
  type: CrystalType;
  documentation: string;
  usages: Reference[];
  inheritance?: InheritanceInfo;
  genericConstraints?: TypeConstraint[];
}
```

#### crystal/getMethodOverloads
Get all overloads for a method.

```typescript
interface GetMethodOverloadsParams {
  methodName: string;
  className?: string;
  moduleName?: string;
}

interface MethodOverloads {
  methodName: string;
  overloads: MethodSignature[];
  documentation: string;
}
```

## Performance Requirements

### Response Time Targets
- **Completion**: <100ms (cache hit), <300ms (cache miss)
- **Hover**: <150ms
- **Definition**: <200ms
- **References**: <300ms (small project), <1s (large project)
- **Document Symbols**: <250ms
- **Workspace Symbols**: <500ms
- **Diagnostics**: Debounced 300ms, batch updates

### Concurrent Operations
- **Maximum concurrent file analyses**: 4
- **Maximum concurrent symbol lookups**: 16
- **Cache size**: 10,000 entries
- **Memory usage**: <1GB for 1000+ file projects

## Error Handling

### Server Errors
- **Invalid Crystal syntax**: Provide syntax error diagnostics
- **Type inference failures**: Graceful degradation with warnings
- **File system errors**: Error notifications and retry mechanisms
- **Memory pressure**: Cache cleanup and performance warnings

### Client Errors
- **Invalid requests**: Proper error responses with codes
- **Unsupported methods**: Method not available responses
- **Timeout handling**: Cancel operations and notify client

## Compliance Matrix

| LSP Method | Support | Priority | Notes |
|------------|---------|----------|-------|
| initialize | ✅ Full | Essential | Crystal-specific capabilities |
| shutdown | ✅ Full | Essential | Standard implementation |
| textDocument/didOpen | ✅ Full | Essential | Immediate analysis |
| textDocument/didChange | ✅ Full | Essential | Incremental updates |
| textDocument/didClose | ✅ Full | Essential | Cleanup on close |
| textDocument/completion | ✅ Full | Essential | Crystal-specific types |
| textDocument/hover | ✅ Full | Essential | Type and doc information |
| textDocument/definition | ✅ Full | High | Full symbol support |
| textDocument/references | ✅ Full | High | Cross-file references |
| textDocument/documentSymbol | ✅ Full | High | Crystal structure |
| workspace/symbol | ✅ Full | High | Project-wide search |
| textDocument/codeAction | 🟡 Partial | Medium | Basic refactoring |
| textDocument/rename | ✅ Full | Medium | Safe renaming |
| textDocument/formatting | ❌ Not Planned | Low | Future enhancement |

**Legend**: ✅ Full Support, 🟡 Partial Support, ❌ Not Supported