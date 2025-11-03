/**
 * Simple Crystal Language Server for Testing
 * A minimal LSP implementation to demonstrate core functionality
 */

import {
  createConnection,
  ProposedFeatures,
  InitializeParams,
  TextDocuments,
  TextDocumentSyncKind,
  InitializeResult,
  CompletionItem,
  TextDocumentPositionParams,
  Location,
  TextDocumentItem,
  TextDocumentChangeEvent
} from 'vscode-languageserver/node';

import { TextDocument } from 'vscode-languageserver-textdocument';

// Create a connection for the server
const connection = createConnection(ProposedFeatures.all);

// Create a simple text document manager
const documents = new TextDocuments(TextDocument);

// Simple completion data for Crystal
const CRYSTAL_KEYWORDS = [
  'class', 'module', 'def', 'end', 'if', 'unless', 'else', 'elsif',
  'case', 'when', 'then', 'while', 'until', 'for', 'break', 'next',
  'return', 'yield', 'begin', 'rescue', 'ensure', 'do', 'retry',
  'super', 'self', 'true', 'false', 'nil', 'private', 'protected',
  'public', 'abstract', 'struct', 'union', 'enum', 'annotation'
];

const CRYSTAL_TYPES = [
  'Int8', 'Int16', 'Int32', 'Int64', 'UInt8', 'UInt16', 'UInt32', 'UInt64',
  'Float32', 'Float64', 'String', 'Char', 'Bool', 'Array', 'Hash', 'Set',
  'Tuple', 'NamedTuple', 'Proc', 'Class', 'Module', 'Regex', 'Time', 'File'
];

const CRYSTAL_METHODS = [
  'to_s', 'to_i', 'to_f', 'to_a', 'to_h', 'each', 'map', 'select', 'reject',
  'find', 'find_all', 'first', 'last', 'size', 'length', 'empty?', 'includes?',
  'contains?', 'start_with?', 'end_with?', 'upcase', 'downcase', 'capitalize',
  'reverse', 'split', 'join', 'strip', 'chomp', 'gsub', 'sub'
];

// Document cache
const documentCache = new Map<string, any>();

// Initialize the server
connection.onInitialize((params: InitializeParams): InitializeResult => {
  console.log('Crystal Language Server (Simple) initialized');

  return {
    capabilities: {
      textDocumentSync: TextDocumentSyncKind.Incremental,
      completionProvider: {
        resolveProvider: false,
        triggerCharacters: ['.', ':', '(', '[', '"', "'", '@']
      },
      definitionProvider: true,
      hoverProvider: true,
      documentSymbolProvider: true
    }
  };
});

// Handle document changes
documents.onDidChangeContent((change) => {
  console.log(`Document changed: ${change.document.uri}`);
  validateDocument(change.document);
});

// Handle document opens
documents.onDidOpen((event) => {
  console.log(`Document opened: ${event.document.uri}`);
  validateDocument(event.document);
});

// Completion handler
connection.onCompletion(
  (params: TextDocumentPositionParams): CompletionItem[] => {
    const doc = documents.get(params.textDocument.uri);
    if (!doc) {
      return [];
    }

    const text = doc.getText();
    const position = params.position;
    const offset = doc.offsetAt(position);
    const prefix = getPrefix(text, offset);

    console.log(`Completion requested at line ${position.line}, col ${position.character}`);
    console.log(`Prefix: "${prefix}"`);

    const completions: CompletionItem[] = [];

    // Add keyword completions
    for (const keyword of CRYSTAL_KEYWORDS) {
      if (keyword.startsWith(prefix)) {
        completions.push({
          label: keyword,
          kind: 14, // Keyword
          data: { type: 'keyword' }
        });
      }
    }

    // Add type completions
    for (const type of CRYSTAL_TYPES) {
      if (type.startsWith(prefix)) {
        completions.push({
          label: type,
          kind: 7, // Class
          data: { type: 'class' }
        });
      }
    }

    // Add method completions (if after a dot)
    const charBefore = text.charAt(offset - 1);
    if (charBefore === '.') {
      for (const method of CRYSTAL_METHODS) {
        completions.push({
          label: method,
          kind: 6, // Method
          data: { type: 'method' }
        });
      }
    }

    console.log(`Returning ${completions.length} completions`);
    return completions;
  }
);

// Definition handler
connection.onDefinition((params): Location[] | undefined => {
  console.log(`Definition requested for ${params.textDocument.uri}`);

  // For now, return empty - a real implementation would parse the document
  return undefined;
});

// Hover handler
connection.onHover((params) => {
  console.log(`Hover requested for ${params.textDocument.uri}`);

  // For now, return empty
  return {
    contents: { kind: 'markdown', value: 'Crystal documentation placeholder' }
  };
});

// Document symbols handler
connection.onDocumentSymbol((params) => {
  console.log(`Document symbols requested for ${params.textDocument.uri}`);

  // For now, return empty
  return [];
});

// Simple validation function
function validateDocument(doc: TextDocument) {
  const text = doc.getText();
  const lines = text.split('\n');
  const diagnostics = [];

  // Simple syntax checks
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check for unmatched class/module
    if (line.trim().startsWith('class ') || line.trim().startsWith('module ')) {
      const hasEnd = checkForEnd(lines, i);
      if (!hasEnd) {
        diagnostics.push({
          severity: 2, // Warning
          range: {
            start: { line: i, character: 0 },
            end: { line: i, character: line.length }
          },
          message: 'Class/module might be missing "end"',
          source: 'crystal-lsp'
        });
      }
    }
  }

  // Send diagnostics
  connection.sendDiagnostics({
    uri: doc.uri,
    diagnostics
  });
}

function checkForEnd(lines: string[], startIndex: number): boolean {
  let depth = 0;

  for (let i = startIndex; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line.startsWith('class ') || line.startsWith('module ') || line.startsWith('def ')) {
      depth++;
    } else if (line === 'end') {
      depth--;
      if (depth === 0) {
        return true;
      }
    }
  }

  return false;
}

function getPrefix(text: string, offset: number): string {
  let start = offset;
  while (start > 0 && /[a-zA-Z0-9_]/.test(text.charAt(start - 1))) {
    start--;
  }
  return text.substring(start, offset);
}

// Start the server
connection.listen();

// Make the text document manager listen on the connection
documents.listen(connection);

console.log('Crystal Language Server (Simple) started');