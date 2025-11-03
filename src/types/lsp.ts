/**
 * Language Server Protocol Type Definitions
 * Based on LSP 3.17 specification
 */

// Core LSP Types
export interface LSPMessage {
  jsonrpc: string;
  id?: number | string;
  method?: string;
  params?: any;
  result?: any;
  error?: LSPError;
}

export interface LSPError {
  code: number;
  message: string;
  data?: any;
}

// Initialize Request/Response
export interface InitializeParams {
  processId: number | null;
  rootUri: string | null;
  capabilities: ClientCapabilities;
  initializationOptions?: any;
  workDoneToken?: string;
}

export interface InitializeResult {
  capabilities: ServerCapabilities;
  serverInfo?: {
    name: string;
    version: string;
  };
}

export interface ClientCapabilities {
  workspace?: {
    applyEdit?: boolean;
    workspaceEdit?: WorkspaceEditClientCapabilities;
    didChangeConfiguration?: DynamicRegistrationCapability;
    didChangeWatchedFiles?: DidChangeWatchedFilesClientCapabilities;
    symbol?: WorkspaceSymbolClientCapabilities;
    executeCommand?: ExecuteCommandClientCapabilities;
    workspaceFolders?: boolean;
    configuration?: boolean;
    textDocument?: TextDocumentClientCapabilities;
  };
  textDocument?: {
    synchronization?: SynchronizationCapability;
    completion?: CompletionCapability;
    hover?: HoverCapability;
    signatureHelp?: SignatureHelpCapability;
    definition?: DefinitionCapability;
    typeDefinition?: TypeDefinitionCapability;
    implementation?: ImplementationCapability;
    references?: ReferencesCapability;
    documentHighlight?: DocumentHighlightCapability;
    documentSymbol?: DocumentSymbolCapability;
    codeAction?: CodeActionCapability;
    codeLens?: CodeLensCapability;
    documentLink?: DocumentLinkCapability;
    colorProvider?: DocumentColorCapability;
    rename?: RenameCapability;
    publishDiagnostics?: PublishDiagnosticsCapability;
    foldingRange?: FoldingRangeCapability;
    selectionRange?: SelectionRangeCapability;
  };
}

export interface ServerCapabilities {
  textDocumentSync?: TextDocumentSyncKind | TextDocumentSyncOptions;
  completion?: CompletionOptions;
  hover?: boolean | HoverOptions;
  signatureHelp?: SignatureHelpOptions;
  definition?: boolean | DefinitionOptions;
  typeDefinition?: boolean | TypeDefinitionOptions;
  implementation?: boolean | ImplementationOptions;
  references?: boolean | ReferencesOptions;
  documentSymbolProvider?: boolean | DocumentSymbolOptions;
  workspaceSymbolProvider?: boolean | WorkspaceSymbolOptions;
  codeActionProvider?: boolean | CodeActionOptions;
  codeLensProvider?: boolean | CodeLensOptions;
  documentFormattingProvider?: boolean | DocumentFormattingOptions;
  documentRangeFormattingProvider?: boolean | DocumentRangeFormattingOptions;
  documentOnTypeFormattingProvider?: boolean | DocumentOnTypeFormattingOptions;
  renameProvider?: boolean | RenameOptions;
  executeCommandProvider?: boolean | ExecuteCommandOptions;
  workspaceSymbolProvider?: boolean | WorkspaceSymbolOptions;
  workspace?: {
    workspaceFolders: WorkspaceFoldersServerCapabilities;
  };
  experimental?: any;
}

// Text Document Synchronization
export enum TextDocumentSyncKind {
  None = 0,
  Full = 1,
  Incremental = 2
}

export interface TextDocumentSyncOptions {
  openClose?: boolean;
  change?: TextDocumentSyncKind;
  willSave?: boolean;
  willSaveWaitUntil?: boolean;
  save?: SaveOptions;
}

export interface SaveOptions {
    includeText?: boolean;
}

// Text Document Operations
export interface TextDocumentIdentifier {
  uri: string;
}

export interface VersionedTextDocumentIdentifier extends TextDocumentIdentifier {
  version: number;
}

export interface TextDocumentItem {
  uri: string;
  languageId: string;
  version: number;
  text: string;
}

export interface TextDocumentContentChangeEvent {
  range?: Range;
  rangeLength?: number;
  text: string;
}

// Completion
export interface CompletionParams {
  textDocument: TextDocumentIdentifier;
  position: Position;
  context?: CompletionContext;
}

export interface CompletionContext {
  triggerKind: CompletionTriggerKind;
  triggerCharacter?: string;
}

export enum CompletionTriggerKind {
  Invoked = 1,
  TriggerCharacter = 2,
  TriggerForIncompleteCompletions = 3
}

export interface CompletionList {
  isIncomplete?: boolean;
  itemDefaults?: CompletionItemDefaults;
  items: CompletionItem[];
}

export interface CompletionItem {
  label: string;
  kind?: CompletionItemKind;
  tags?: CompletionItemTag[];
  detail?: string;
  documentation?: string | MarkupContent;
  deprecated?: boolean;
  preselect?: boolean;
  sortText?: string;
  filterText?: string;
  insertText?: string;
  insertTextFormat?: InsertTextFormat;
  insertTextMode?: InsertTextMode;
  textEdit?: TextEdit;
  additionalTextEdits?: TextEdit[];
  commitCharacters?: string[];
  data?: any;
  command?: Command;
}

export enum CompletionItemKind {
  Text = 1,
  Method = 2,
  Function = 3,
  Constructor = 4,
  Field = 5,
  Variable = 6,
  Class = 7,
  Interface = 8,
  Module = 9,
  Property = 10,
  Unit = 11,
  Value = 12,
  Enum = 13,
  Keyword = 14,
  Snippet = 15,
  Color = 16,
  File = 17,
  Reference = 18,
  Folder = 19,
  EnumMember = 20,
  Constant = 21,
  Struct = 22,
  Event = 23,
  Operator = 24,
  TypeParameter = 25
}

export enum CompletionItemTag {
  Deprecated = 1
}

export interface CompletionOptions {
  resolveProvider?: boolean | CompletionItemResolveOptions;
  triggerCharacters?: string[];
  workDoneProgress?: boolean;
  allCommitCharacters?: string[];
  completionItem?: CompletionItemOptions;
}

export interface CompletionItemOptions {
  labelDetailsSupport?: boolean;
  documentationFormat?: MarkupKind[] | string[];
  resolveSupport?: boolean;
  snippetSupport?: boolean;
  commitCharactersSupport?: boolean;
}

export interface CompletionItemResolveOptions {
  properties?: CompletionItemResolveProperties;
}

export interface CompletionItemResolveProperties {
  documentation?: string[] | string;
  details?: string[] | string;
  additionalTextEdits?: boolean;
}

// Hover
export interface HoverParams {
  textDocument: TextDocumentIdentifier;
  position: Position;
}

export interface Hover {
  contents: MarkupContent | MarkedString[] | string;
  range?: Range;
}

export enum MarkupKind {
  PlainText = "plaintext",
  Markdown = "markdown"
}

// Definition
export interface DefinitionParams {
  textDocument: TextDocumentIdentifier;
  position: Position;
}

export interface Definition {
  uri: string;
  range: Range;
}

// References
export interface ReferencesParams {
  textDocument: TextDocumentIdentifier;
  position: Position;
  context: ReferenceContext;
}

export interface ReferenceContext {
  includeDeclaration: boolean;
}

export interface Location {
  uri: string;
  range: Range;
}

// Document Symbols
export interface DocumentSymbolParams {
  textDocument: TextDocumentIdentifier;
}

export interface DocumentSymbol {
  name: string;
  detail?: string;
  kind: SymbolKind;
  deprecated?: boolean;
  range: Range;
  selectionRange: Range;
  children?: DocumentSymbol[];
}

export enum SymbolKind {
  File = 1,
  Module = 2,
  Namespace = 3,
  Package = 4,
  Class = 5,
  Method = 6,
  Property = 7,
  Field = 8,
  Constructor = 9,
  Enum = 10,
  Interface = 11,
  Function = 12,
  Variable = 13,
  Constant = 14,
  String = 15,
  Number = 16,
  Boolean = 17,
  Array = 18,
  Object = 19,
  Key = 20,
  Null = 21,
  EnumMember = 22,
  Struct = 23,
  Event = 24,
  Operator = 25,
  TypeParameter = 26
}

// Workspace Symbols
export interface WorkspaceSymbolParams {
  query: string;
}

export interface WorkspaceSymbol {
  name: string;
  kind: SymbolKind;
  location: Location;
  containerName?: string;
  data?: any;
}

// Diagnostics
export interface PublishDiagnosticsParams {
  uri: string;
  diagnostics: Diagnostic[];
}

export interface Diagnostic {
  range: Range;
  severity?: DiagnosticSeverity;
  code?: string | number;
  source?: string;
  message: string;
  tags?: DiagnosticTag[];
  relatedInformation?: DiagnosticRelatedInformation[];
  data?: any;
}

export enum DiagnosticSeverity {
  Error = 1,
  Warning = 2,
  Information = 3,
  Hint = 4
}

export enum DiagnosticTag {
  Unnecessary = 1,
  Deprecated = 2
}

export interface DiagnosticRelatedInformation {
  location: Location;
  message: string;
}

// Common Types
export interface Position {
  line: number;
  character: number;
}

export interface Range {
  start: Position;
  end: Position;
}

export interface TextEdit {
  range: Range;
  newText: string;
}

export interface MarkupContent {
  kind: MarkupKind;
  value: string;
}

export interface MarkedString {
  language: string;
  value: string;
}

// Capabilities
export interface DynamicRegistrationCapability {
  dynamicRegistration?: boolean;
}

export interface TextDocumentSyncCapability {
  dynamicRegistration?: boolean;
  willSave?: boolean;
  willSaveWaitUntil?: boolean;
}

export interface DidChangeWatchedFilesCapability {
  dynamicRegistration?: boolean;
  relativePatternSupport?: boolean;
}

export interface WorkspaceSymbolClientCapabilities {
  dynamicRegistration?: boolean;
  symbolKind?: {
    valueSet?: SymbolKind[];
  };
}

export interface ExecuteCommandClientCapabilities {
  dynamicRegistration?: boolean;
}

export interface WorkspaceEditClientCapabilities {
  dynamicRegistration?: boolean;
  resourceOperations?: ResourceOperationKind[];
  failureHandling?: FailureHandlingKind;
}

export interface ResourceOperationKind {
  create: boolean;
  rename: boolean;
  delete: boolean;
}

export interface FailureHandlingKind {
  abort: boolean;
  transactional: boolean;
  textOnlyTransactional: boolean;
  undo: boolean;
}

// Workspace
export interface WorkspaceFoldersServerCapabilities {
  supported: string[];
  changeNotifications?: string;
}

// Formatting
export interface DocumentFormattingOptions {
  dynamicRegistration?: boolean;
}

export interface DocumentRangeFormattingOptions {
  dynamicRegistration?: boolean;
}

export interface DocumentOnTypeFormattingOptions {
  dynamicRegistration?: boolean;
}

// Code Action
export interface CodeActionParams {
  textDocument: TextDocumentIdentifier;
  range?: Range;
  context: CodeActionContext;
}

export interface CodeActionContext {
  diagnostics: Diagnostic[];
  only?: string[];
  triggerKind?: CodeActionTriggerKind;
}

export enum CodeActionTriggerKind {
  Invoked = 1,
  Automatic = 2,
  Manual = 3
}

export interface CodeAction {
  title: string;
  kind?: CodeActionKind;
  diagnostics?: Diagnostic[];
  isPreferred?: boolean;
  edit?: WorkspaceEdit;
  command?: Command;
  data?: any;
}

export enum CodeActionKind {
  Empty = "",
  QuickFix = "quickfix",
  Refactor = "refactor",
  RefactorExtract = "refactor.extract",
  RefactorInline = "refactor.inline",
  RefactorRewrite = "refactor.rewrite",
  Source = "source",
  SourceOrganizeImports = "source.organizeImports"
}

export interface CodeActionOptions {
  codeActionKinds?: CodeActionKind[];
  resolveProvider?: boolean;
}

export interface Command {
  title: string;
  command: string;
  arguments?: any[];
}

// Renaming
export interface RenameParams {
  textDocument: TextDocumentIdentifier;
  position: Position;
  newName: string;
}

export interface RenameOptions {
  prepareProvider?: boolean;
}

// Generic types for extensibility
export interface WorkspaceEdit {
  changes: Record<string, TextDocumentEdit[]>;
  documentChanges?: TextDocumentEdit[];
}

export interface TextDocumentEdit {
  textDocument: VersionedTextDocumentIdentifier;
  edits: TextEdit[];
}

export interface VersionedTextDocumentIdentifier extends TextDocumentIdentifier {
  version: number;
}

// Helper types for Crystal LSP extensions
export interface CrystalLSPCapabilities {
  version: string;
  features: {
    ecrSupport: boolean;
    macroSupport: boolean;
    stdlibCoverage: "core" | "common" | "extended" | "complete";
    incrementalAnalysis: boolean;
  };
}

export interface CrystalLSPConfig {
  files: {
    include: string[];
    exclude: string[];
    maxFileSize: number;
    watchFiles: boolean;
  };
  analysis: {
    enableTypeChecking: boolean;
    enableDiagnostics: boolean;
    diagnosticDelay: number;
    enableIncremental: boolean;
  };
  performance: {
    maxConcurrentAnalyses: number;
    cacheSize: number;
    analysisTimeout: number;
  };
  stdlib: {
    coverageTier: "core" | "common" | "extended" | "complete";
    autoUpdate: boolean;
    customPaths: string[];
  };
  ecr: {
    enableAnalysis: boolean;
    inferOutputType: boolean;
    variableTracking: boolean;
  };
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