/**
 * Rename Refactoring Support for Crystal Language Server
 * Provides comprehensive rename functionality with conflict detection
 */

import { CrystalDocument } from '../crystal/crystal-document';
import { SymbolTable, Symbol } from '../analysis/symbol-table';
import { SymbolResolutionEngine, ResolutionContext, ResolutionResult } from './symbol-resolution';
import { ReferencesFinder, ReferencesResult } from './references-finder';
import { Position, Location, Range, WorkspaceEdit, TextEdit } from 'vscode-languageserver-protocol';

/**
 * Rename options
 */
export interface RenameOptions {
  searchWorkspace?: boolean;
  includeDependencies?: boolean;
  includeComments?: boolean;
  includeStrings?: boolean;
  validateOnly?: boolean;
  generatePreview?: boolean;
  maxFiles?: number;
  maxChangesPerFile?: number;
}

/**
 * Default rename options
 */
const DEFAULT_RENAME_OPTIONS: Required<RenameOptions> = {
  searchWorkspace: true,
  includeDependencies: false,
  includeComments: false,
  includeStrings: false,
  validateOnly: false,
  generatePreview: false,
  maxFiles: 50,
  maxChangesPerFile: 100
};

/**
 * Rename conflict
 */
export interface RenameConflict {
  location: Location;
  conflictType: 'symbol_exists' | 'keyword' | 'invalid_name' | 'access_violation';
  message: string;
  severity: 'error' | 'warning';
}

/**
 * Rename change
 */
export interface RenameChange {
  location: Location;
  oldName: string;
  newName: string;
  changeType: 'symbol' | 'comment' | 'string';
  context: string;
  confidence: number;
}

/**
 * File rename changes
 */
export interface FileRenameChanges {
  uri: string;
  changes: RenameChange[];
  totalCount: number;
  conflicts: RenameConflict[];
}

/**
 * Rename result
 */
export interface RenameResult {
  changes: FileRenameChanges[];
  totalFiles: number;
  totalChanges: number;
  conflicts: RenameConflict[];
  canRename: boolean;
  message?: string;
  preview?: string;
}

/**
 * Crystal Rename Refactoring Support
 */
export class RenameRefactoringSupport {
  private symbolTable: SymbolTable;
  private symbolResolver: SymbolResolutionEngine;
  private referencesFinder: ReferencesFinder;

  constructor(
    symbolTable: SymbolTable,
    symbolResolver: SymbolResolutionEngine,
    referencesFinder: ReferencesFinder
  ) {
    this.symbolTable = symbolTable;
    this.symbolResolver = symbolResolver;
    this.referencesFinder = referencesFinder;
  }

  /**
   * Prepare rename (check if rename is possible)
   */
  async prepareRename(
    document: CrystalDocument,
    position: Position
  ): Promise<{ range: Range; placeholder: string } | null> {
    try {
      const resolutionContext: ResolutionContext = {
        document,
        position,
        searchWorkspace: false
      };

      const resolution = await this.symbolResolver.resolveSymbol(resolutionContext);
      if (!resolution.symbol || !this.canRenameSymbol(resolution.symbol)) {
        return null;
      }

      const range = resolution.symbol.location?.range;
      if (!range) {
        return null;
      }

      return {
        range,
        placeholder: resolution.symbol.name
      };
    } catch (error) {
      console.error('Error preparing rename:', error);
      return null;
    }
  }

  /**
   * Perform rename operation
   */
  async performRename(
    document: CrystalDocument,
    position: Position,
    newName: string,
    options: RenameOptions = {}
  ): Promise<RenameResult> {
    const opts = { ...DEFAULT_RENAME_OPTIONS, ...options };

    const result: RenameResult = {
      changes: [],
      totalFiles: 0,
      totalChanges: 0,
      conflicts: [],
      canRename: false
    };

    try {
      // Validate new name
      const nameValidation = this.validateNewName(newName);
      if (!nameValidation.isValid) {
        result.conflicts.push(...nameValidation.conflicts);
        result.message = `Invalid name: ${nameValidation.reason}`;
        return result;
      }

      // Resolve symbol at position
      const resolutionContext: ResolutionContext = {
        document,
        position,
        searchWorkspace: opts.searchWorkspace,
        includeDependencies: opts.includeDependencies
      };

      const resolution = await this.symbolResolver.resolveSymbol(resolutionContext);
      if (!resolution.symbol) {
        result.conflicts.push({
          location: { uri: document.uri, range: { start: position, end: position } },
          conflictType: 'symbol_exists',
          message: 'No symbol found at position',
          severity: 'error'
        });
        result.message = 'No symbol found at position';
        return result;
      }

      // Check if symbol can be renamed
      if (!this.canRenameSymbol(resolution.symbol)) {
        result.conflicts.push({
          location: { uri: document.uri, range: resolution.symbol.location?.range || { start: position, end: position } },
          conflictType: 'access_violation',
          message: `Cannot rename ${resolution.symbol.kind} "${resolution.symbol.name}"`,
          severity: 'error'
        });
        result.message = `Cannot rename ${resolution.symbol.kind} "${resolution.symbol.name}"`;
        return result;
      }

      // Find all references
      const referencesResult = await this.referencesFinder.findReferences(
        document,
        position,
        undefined,
        {
          includeDeclaration: true,
          includeReadReferences: true,
          includeWriteReferences: true,
          searchWorkspace: opts.searchWorkspace,
          includeDependencies: opts.includeDependencies,
          groupByFile: true
        }
      );

      // Check for conflicts
      const conflicts = await this.detectRenameConflicts(resolution.symbol, newName, referencesResult, opts);
      result.conflicts.push(...conflicts);

      // Check for blocking conflicts
      const blockingConflicts = conflicts.filter(c => c.severity === 'error');
      if (blockingConflicts.length > 0 && !opts.validateOnly) {
        result.message = `Rename blocked by ${blockingConflicts.length} conflict(s)`;
        return result;
      }

      // Generate rename changes
      const renameChanges = await this.generateRenameChanges(
        resolution.symbol,
        newName,
        referencesResult,
        opts
      );

      result.changes = renameChanges;
      result.totalFiles = renameChanges.length;
      result.totalChanges = renameChanges.reduce((sum, file) => sum + file.totalCount, 0);
      result.canRename = blockingConflicts.length === 0;

      // Generate preview if requested
      if (opts.generatePreview) {
        result.preview = await this.generateRenamePreview(renameChanges, newName);
      }

      if (opts.validateOnly) {
        result.message = this.createValidationMessage(result, newName);
      } else {
        result.message = this.createRenameMessage(resolution.symbol, result, newName);
      }
    } catch (error) {
      console.error('Error performing rename:', error);
      result.conflicts.push({
        location: { uri: document.uri, range: { start: position, end: position } },
        conflictType: 'symbol_exists',
        message: `Error performing rename: ${error instanceof Error ? error.message : 'Unknown error'}`,
        severity: 'error'
      });
      result.message = `Error performing rename: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Validate rename operation without performing it
   */
  async validateRename(
    document: CrystalDocument,
    position: Position,
    newName: string,
    options: RenameOptions = {}
  ): Promise<RenameResult> {
    const validateOptions = { ...options, validateOnly: true };
    return this.performRename(document, position, newName, validateOptions);
  }

  /**
   * Get rename statistics
   */
  async getRenameStatistics(
    document: CrystalDocument,
    position: Position,
    newName: string
  ): Promise<{
    estimatedChanges: number;
    estimatedFiles: number;
    hasConflicts: boolean;
    complexity: 'simple' | 'moderate' | 'complex';
  }> {
    try {
      const result = await this.validateRename(document, position, newName, {
        searchWorkspace: true,
        includeDependencies: false
      });

      const complexity = this.calculateRenameComplexity(result);

      return {
        estimatedChanges: result.totalChanges,
        estimatedFiles: result.totalFiles,
        hasConflicts: result.conflicts.some(c => c.severity === 'error'),
        complexity
      };
    } catch (error) {
      console.error('Error getting rename statistics:', error);
      return {
        estimatedChanges: 0,
        estimatedFiles: 0,
        hasConflicts: true,
        complexity: 'simple'
      };
    }
  }

  /**
   * Convert rename result to LSP workspace edit
   */
  toWorkspaceEdit(result: RenameResult): WorkspaceEdit | null {
    if (!result.canRename || result.changes.length === 0) {
      return null;
    }

    const workspaceEdit: WorkspaceEdit = {
      changes: {}
    };

    for (const fileChanges of result.changes) {
      const textEdits: TextEdit[] = [];

      for (const change of fileChanges.changes) {
        textEdits.push({
          range: change.location.range,
          newText: change.newName
        });
      }

      workspaceEdit.changes![fileChanges.uri] = textEdits;
    }

    return workspaceEdit;
  }

  /**
   * Private helper methods
   */

  private canRenameSymbol(symbol: Symbol): boolean {
    // Check if symbol can be renamed
    const nonRenamableKinds = ['keyword', 'builtin', 'operator'];
    const reservedNames = ['self', 'initialize', 'new', 'allocate'];

    return !nonRenamableKinds.includes(symbol.kind) &&
           !reservedNames.includes(symbol.name) &&
           symbol.name !== symbol.name.toUpperCase(); // Constants
  }

  private validateNewName(name: string): {
    isValid: boolean;
    reason?: string;
    conflicts: RenameConflict[];
  } {
    const conflicts: RenameConflict[] = [];

    // Check if name is empty
    if (!name.trim()) {
      return {
        isValid: false,
        reason: 'Name cannot be empty',
        conflicts: [{
          location: { uri: '', range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } } },
          conflictType: 'invalid_name',
          message: 'Name cannot be empty',
          severity: 'error'
        }]
      };
    }

    // Check if name is a valid Crystal identifier
    if (!/^[a-zA-Z_][a-zA-Z0-9_!?]*$/.test(name)) {
      conflicts.push({
        location: { uri: '', range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } } },
        conflictType: 'invalid_name',
        message: `"${name}" is not a valid Crystal identifier`,
        severity: 'error'
      });
    }

    // Check if name is a Crystal keyword
    const keywords = ['class', 'module', 'def', 'end', 'if', 'unless', 'else', 'elsif', 'case', 'when', 'while', 'until', 'for', 'break', 'next', 'return', 'yield', 'begin', 'rescue', 'ensure', 'do', 'then', 'true', 'false', 'nil'];

    if (keywords.includes(name)) {
      conflicts.push({
        location: { uri: '', range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } } },
        conflictType: 'keyword',
        message: `"${name}" is a Crystal keyword`,
        severity: 'error'
      });
    }

    return {
      isValid: conflicts.length === 0,
      reason: conflicts.length > 0 ? conflicts[0].message : undefined,
      conflicts
    };
  }

  private async detectRenameConflicts(
    symbol: Symbol,
    newName: string,
    referencesResult: ReferencesResult,
    options: Required<RenameOptions>
  ): Promise<RenameConflict[]> {
    const conflicts: RenameConflict[] = [];

    try {
      // Check if new name already exists in the same scope
      const existingSymbols = this.symbolTable.getAllSymbols();
      for (const existingSymbol of existingSymbols) {
        if (existingSymbol.name === newName &&
            this.areSymbolsInSameScope(symbol, existingSymbol)) {
          conflicts.push({
            location: existingSymbol.location || { uri: '', range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } } },
            conflictType: 'symbol_exists',
            message: `Symbol "${newName}" already exists`,
            severity: 'warning'
          });
        }
      }

      // Check for conflicts in each file
      for (const fileGroup of referencesResult.fileGroups) {
        const fileConflicts = await this.detectFileConflicts(
          fileGroup,
          symbol,
          newName,
          options
        );
        conflicts.push(...fileConflicts);
      }
    } catch (error) {
      console.error('Error detecting rename conflicts:', error);
    }

    return conflicts;
  }

  private async detectFileConflicts(
    fileGroup: any,
    symbol: Symbol,
    newName: string,
    options: Required<RenameOptions>
  ): Promise<RenameConflict[]> {
    const conflicts: RenameConflict[] = [];

    // This would analyze the file content to detect conflicts
    // For now, return empty conflicts
    return conflicts;
  }

  private async generateRenameChanges(
    symbol: Symbol,
    newName: string,
    referencesResult: ReferencesResult,
    options: Required<RenameOptions>
  ): Promise<FileRenameChanges[]> {
    const fileChanges: FileRenameChanges[] = [];

    try {
      for (const fileGroup of referencesResult.fileGroups) {
        const changes: RenameChange[] = [];

        for (const reference of fileGroup.references) {
          const change: RenameChange = {
            location: reference.location,
            oldName: symbol.name,
            newName,
            changeType: 'symbol',
            context: reference.lineContent,
            confidence: reference.confidence
          };

          changes.push(change);
        }

        // Add comment and string changes if requested
        if (options.includeComments) {
          const commentChanges = await this.findCommentChanges(fileGroup.uri, symbol.name, newName);
          changes.push(...commentChanges);
        }

        if (options.includeStrings) {
          const stringChanges = await this.findStringChanges(fileGroup.uri, symbol.name, newName);
          changes.push(...stringChanges);
        }

        // Limit changes per file
        const limitedChanges = changes.slice(0, options.maxChangesPerFile);

        fileChanges.push({
          uri: fileGroup.uri,
          changes: limitedChanges,
          totalCount: limitedChanges.length,
          conflicts: []
        });
      }

      // Limit total files
      return fileChanges.slice(0, options.maxFiles);
    } catch (error) {
      console.error('Error generating rename changes:', error);
      return [];
    }
  }

  private async findCommentChanges(
    uri: string,
    oldName: string,
    newName: string
  ): Promise<RenameChange[]> {
    // Placeholder for finding comment changes
    // This would analyze comments and suggest changes
    return [];
  }

  private async findStringChanges(
    uri: string,
    oldName: string,
    newName: string
  ): Promise<RenameChange[]> {
    // Placeholder for finding string changes
    // This would analyze string literals and suggest changes
    return [];
  }

  private async generateRenamePreview(
    changes: FileRenameChanges[],
    newName: string
  ): Promise<string> {
    let preview = `Rename preview for "${newName}":\n\n`;

    for (const fileChange of changes) {
      preview += `${fileChange.uri} (${fileChange.totalCount} changes)\n`;

      for (const change of fileChange.changes.slice(0, 5)) { // Show first 5 changes
        const line = change.location.range.start.line + 1;
        preview += `  Line ${line}: "${change.oldName}" → "${change.newName}"\n`;
      }

      if (fileChange.changes.length > 5) {
        preview += `  ... and ${fileChange.changes.length - 5} more changes\n`;
      }

      preview += '\n';
    }

    return preview;
  }

  private calculateRenameComplexity(result: RenameResult): 'simple' | 'moderate' | 'complex' {
    if (result.totalFiles === 1 && result.totalChanges <= 5) {
      return 'simple';
    }

    if (result.totalFiles <= 5 && result.totalChanges <= 20) {
      return 'moderate';
    }

    return 'complex';
  }

  private areSymbolsInSameScope(symbol1: Symbol, symbol2: Symbol): boolean {
    // Check if two symbols are in the same scope
    // This is a simplified check
    return symbol1.scope === symbol2.scope ||
           symbol1.container === symbol2.container;
  }

  private createValidationMessage(result: RenameResult, newName: string): string {
    if (result.conflicts.some(c => c.severity === 'error')) {
      const errorCount = result.conflicts.filter(c => c.severity === 'error').length;
      return `Rename validation failed: ${errorCount} error(s) found`;
    }

    if (result.conflicts.some(c => c.severity === 'warning')) {
      const warningCount = result.conflicts.filter(c => c.severity === 'warning').length;
      return `Rename validation passed with ${warningCount} warning(s)`;
    }

    return `Rename validation passed: ${result.totalChanges} change(s) across ${result.totalFiles} file(s)`;
  }

  private createRenameMessage(symbol: Symbol, result: RenameResult, newName: string): string {
    if (!result.canRename) {
      return `Cannot rename "${symbol.name}" to "${newName}"`;
    }

    let message = `Renamed "${symbol.name}" to "${newName}": `;

    message += `${result.totalChanges} change(s) across ${result.totalFiles} file(s)`;

    if (result.conflicts.length > 0) {
      const warningCount = result.conflicts.filter(c => c.severity === 'warning').length;
      message += ` (${warningCount} warning(s))`;
    }

    return message;
  }
}