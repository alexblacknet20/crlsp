/**
 * Code Formatting Provider for Crystal Language Server
 * Provides intelligent code formatting with customizable rules
 */

import { CrystalDocument } from '../crystal/crystal-document';
import { ASTNode, ASTVisitor } from '../crystal/ast';
import { FormattingOptions, TextEdit, Range, Position } from 'vscode-languageserver-protocol';

/**
 * Formatting options
 */
export interface CrystalFormattingOptions {
  indentSize?: number;
  useSpaces?: boolean;
  maxLineLength?: number;
  alignChainedCalls?: boolean;
  alignMethodParameters?: boolean;
  alignHashValues?: boolean;
  trailingComma?: 'never' | 'always' | 'multiline';
  braceStyle?: 'same_line' | 'next_line';
  blankLinesAroundMethods?: boolean;
  blankLinesAroundClasses?: boolean;
  sortRequires?: boolean;
  removeUnusedRequires?: boolean;
  formatComments?: boolean;
}

/**
 * Default formatting options
 */
const DEFAULT_FORMATTING_OPTIONS: Required<CrystalFormattingOptions> = {
  indentSize: 2,
  useSpaces: true,
  maxLineLength: 120,
  alignChainedCalls: true,
  alignMethodParameters: false,
  alignHashValues: true,
  trailingComma: 'multiline',
  braceStyle: 'same_line',
  blankLinesAroundMethods: true,
  blankLinesAroundClasses: true,
  sortRequires: true,
  removeUnusedRequires: false,
  formatComments: true
};

/**
 * Formatting result
 */
export interface FormattingResult {
  edits: TextEdit[];
  message?: string;
  formatted: string;
  lineChanges: number;
  characterChanges: number;
}

/**
 * Crystal Code Formatting Provider
 */
export class CodeFormattingProvider {
  private defaultOptions: Required<CrystalFormattingOptions>;

  constructor(defaultOptions: CrystalFormattingOptions = {}) {
    this.defaultOptions = { ...DEFAULT_FORMATTING_OPTIONS, ...defaultOptions };
  }

  /**
   * Format entire document
   */
  async formatDocument(
    document: CrystalDocument,
    options?: FormattingOptions,
    customOptions?: CrystalFormattingOptions
  ): Promise<FormattingResult> {
    const formatOptions = this.mergeFormattingOptions(customOptions);
    const lspOptions = options || { tabSize: formatOptions.indentSize, insertSpaces: formatOptions.useSpaces };

    const result: FormattingResult = {
      edits: [],
      formatted: '',
      lineChanges: 0,
      characterChanges: 0
    };

    try {
      const originalContent = document.getText();
      const formattedContent = await this.formatContent(originalContent, document.uri, formatOptions);

      // Create full document replacement edit
      if (formattedContent !== originalContent) {
        const fullRange = {
          start: { line: 0, character: 0 },
          end: {
            line: document.lineCount - 1,
            character: this.getLineLength(document, document.lineCount - 1)
          }
        };

        result.edits.push({
          range: fullRange,
          newText: formattedContent
        });

        result.lineChanges = this.calculateLineChanges(originalContent, formattedContent);
        result.characterChanges = Math.abs(formattedContent.length - originalContent.length);
      }

      result.formatted = formattedContent;
      result.message = this.createFormattingMessage(result);
    } catch (error) {
      console.error('Error formatting document:', error);
      result.message = `Error formatting document: ${error instanceof Error ? error.message : 'Unknown error'}`;
      result.formatted = document.getText();
    }

    return result;
  }

  /**
   * Format range in document
   */
  async formatRange(
    document: CrystalDocument,
    range: Range,
    options?: FormattingOptions,
    customOptions?: CrystalFormattingOptions
  ): Promise<FormattingResult> {
    const formatOptions = this.mergeFormattingOptions(customOptions);
    const lspOptions = options || { tabSize: formatOptions.indentSize, insertSpaces: formatOptions.useSpaces };

    const result: FormattingResult = {
      edits: [],
      formatted: '',
      lineChanges: 0,
      characterChanges: 0
    };

    try {
      const originalContent = document.getText();
      const rangeContent = document.getText(range);

      // Format the selected range
      const formattedRangeContent = await this.formatContent(rangeContent, document.uri, formatOptions);

      if (formattedRangeContent !== rangeContent) {
        result.edits.push({
          range,
          newText: formattedRangeContent
        });

        result.characterChanges = Math.abs(formattedRangeContent.length - rangeContent.length);
      }

      result.formatted = formattedRangeContent;
      result.message = this.createFormattingMessage(result);
    } catch (error) {
      console.error('Error formatting range:', error);
      result.message = `Error formatting range: ${error instanceof Error ? error.message : 'Unknown error'}`;
      result.formatted = document.getText(range);
    }

    return result;
  }

  /**
   * Format on type (triggered by specific characters)
   */
  async formatOnType(
    document: CrystalDocument,
    position: Position,
    ch: string,
    options?: FormattingOptions,
    customOptions?: CrystalFormattingOptions
  ): Promise<FormattingResult> {
    const formatOptions = this.mergeFormattingOptions(customOptions);

    const result: FormattingResult = {
      edits: [],
      formatted: '',
      lineChanges: 0,
      characterChanges: 0
    };

    try {
      // Only format on specific characters
      if (!this.shouldFormatOnType(ch)) {
        result.message = 'No formatting applied for character';
        return result;
      }

      const edits = await this.generateOnTypeEdits(document, position, ch, formatOptions);
      result.edits = edits;
      result.formatted = document.getText(); // Return original content
      result.message = this.createFormattingMessage(result);
    } catch (error) {
      console.error('Error formatting on type:', error);
      result.message = `Error formatting on type: ${error instanceof Error ? error.message : 'Unknown error'}`;
      result.formatted = document.getText();
    }

    return result;
  }

  /**
   * Get formatting options for document
   */
  getFormattingOptions(document: CrystalDocument): Required<CrystalFormattingOptions> {
    // In a real implementation, this would read from configuration files
    // For now, return default options
    return this.defaultOptions;
  }

  /**
   * Convert LSP formatting options to Crystal formatting options
   */
  convertLSPFormattingOptions(lspOptions: FormattingOptions): CrystalFormattingOptions {
    return {
      indentSize: lspOptions.tabSize || this.defaultOptions.indentSize,
      useSpaces: lspOptions.insertSpaces ?? this.defaultOptions.useSpaces,
      maxLineLength: this.defaultOptions.maxLineLength,
      alignChainedCalls: this.defaultOptions.alignChainedCalls,
      alignMethodParameters: this.defaultOptions.alignMethodParameters,
      alignHashValues: this.defaultOptions.alignHashValues,
      trailingComma: this.defaultOptions.trailingComma,
      braceStyle: this.defaultOptions.braceStyle,
      blankLinesAroundMethods: this.defaultOptions.blankLinesAroundMethods,
      blankLinesAroundClasses: this.defaultOptions.blankLinesAroundClasses,
      sortRequires: this.defaultOptions.sortRequires,
      removeUnusedRequires: this.defaultOptions.removeUnusedRequires,
      formatComments: this.defaultOptions.formatComments
    };
  }

  /**
   * Private helper methods
   */

  private mergeFormattingOptions(customOptions?: CrystalFormattingOptions): Required<CrystalFormattingOptions> {
    return { ...this.defaultOptions, ...customOptions };
  }

  private async formatContent(content: string, uri: string, options: Required<CrystalFormattingOptions>): Promise<string> {
    try {
      // Parse the content into AST
      // For now, use a simplified line-based formatting
      const lines = content.split('\n');
      const formattedLines = await this.formatLines(lines, options);

      return formattedLines.join('\n');
    } catch (error) {
      console.error('Error formatting content:', error);
      return content; // Return original content on error
    }
  }

  private async formatLines(lines: string[], options: Required<CrystalFormattingOptions>): Promise<string[]> {
    const formattedLines: string[] = [];
    let indentLevel = 0;
    let inMultilineString = false;
    let inMultilineComment = false;

    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      const originalLine = line;

      // Skip multiline strings and comments
      if (line.includes('%{')) {
        inMultilineString = !inMultilineString;
      }
      if (line.includes('#{{')) {
        inMultilineComment = !inMultilineComment;
      }

      if (inMultilineString || inMultilineComment) {
        formattedLines.push(line);
        continue;
      }

      // Remove leading/trailing whitespace
      line = line.trim();

      // Handle special cases
      if (this.isBlankLine(line)) {
        formattedLines.push('');
        continue;
      }

      if (this.isCommentLine(line)) {
        formattedLines.push(this.formatComment(line, indentLevel, options));
        continue;
      }

      // Calculate indent level based on line content
      const newIndentLevel = this.calculateIndentLevel(line, indentLevel, formattedLines, options);

      // Adjust for closing braces/keywords
      if (this.isClosingLine(line)) {
        indentLevel = Math.max(0, indentLevel - 1);
      }

      // Apply indentation
      const indent = this.createIndent(indentLevel, options);
      const formattedLine = indent + line;

      formattedLines.push(formattedLine);

      // Update indent level for next line
      if (this.isOpeningLine(line)) {
        indentLevel = newIndentLevel + 1;
      } else {
        indentLevel = newIndentLevel;
      }
    }

    return formattedLines;
  }

  private createIndent(level: number, options: Required<CrystalFormattingOptions>): string {
    if (options.useSpaces) {
      return ' '.repeat(level * options.indentSize);
    } else {
      return '\t'.repeat(level);
    }
  }

  private calculateIndentLevel(
    line: string,
    currentLevel: number,
    previousLines: string[],
    options: Required<CrystalFormattingOptions>
  ): number {
    let level = currentLevel;

    // Decrease indent for closing keywords
    if (this.isClosingLine(line)) {
      level = Math.max(0, level - 1);
    }

    // Adjust for special cases
    if (line.startsWith('end') || line.startsWith('elsif') || line.startsWith('else') || line.startsWith('when')) {
      // These should align with their opening constructs
      level = Math.max(0, level - 1);
    }

    return level;
  }

  private isOpeningLine(line: string): boolean {
    return line.includes('do') ||
           line.includes('{') ||
           line.startsWith('class ') ||
           line.startsWith('module ') ||
           line.startsWith('def ') ||
           line.startsWith('if ') ||
           line.startsWith('unless ') ||
           line.startsWith('case ') ||
           line.startsWith('while ') ||
           line.startsWith('until ') ||
           line.startsWith('for ') ||
           line.startsWith('begin ') ||
           line.startsWith('rescue ') ||
           line.startsWith('ensure ');
  }

  private isClosingLine(line: string): boolean {
    return line.startsWith('end') ||
           line.includes('}') && !line.includes('=>') ||
           line.includes(')') && this.isMethodCallWithMultilineParams(line);
  }

  private isMethodCallWithMultilineParams(line: string): boolean {
    // Simplified check - in reality would need to parse the full context
    return line.includes('.') && line.includes('(') && !line.includes(')');
  }

  private isBlankLine(line: string): boolean {
    return line.trim() === '';
  }

  private isCommentLine(line: string): boolean {
    return line.trim().startsWith('#');
  }

  private formatComment(line: string, indentLevel: number, options: Required<CrystalFormattingOptions>): string {
    if (!options.formatComments) {
      return line;
    }

    const indent = this.createIndent(indentLevel, options);
    const content = line.trim().substring(1).trim(); // Remove '#' and trim

    return indent + '# ' + content;
  }

  private shouldFormatOnType(ch: string): boolean {
    // Characters that trigger on-type formatting
    return ['\n', ';', '}', ')', ']'].includes(ch);
  }

  private async generateOnTypeEdits(
    document: CrystalDocument,
    position: Position,
    ch: string,
    options: Required<CrystalFormattingOptions>
  ): Promise<TextEdit[]> {
    const edits: TextEdit[] = [];

    try {
      const line = document.getText({
        start: { line: position.line, character: 0 },
        end: { line: position.line, character: this.getLineLength(document, position.line) }
      });

      // Handle different formatting scenarios
      if (ch === '\n') {
        // Auto-indent new line
        const newLineEdit = this.handleNewLineFormatting(document, position, options);
        if (newLineEdit) {
          edits.push(newLineEdit);
        }
      } else if (ch === '}') {
        // Auto-format closing brace
        const braceEdit = this.handleClosingBraceFormatting(document, position, options);
        if (braceEdit) {
          edits.push(braceEdit);
        }
      } else if (ch === ')') {
        // Auto-format closing parenthesis
        const parenEdit = this.handleClosingParenFormatting(document, position, options);
        if (parenEdit) {
          edits.push(parenEdit);
        }
      }
    } catch (error) {
      console.error('Error generating on-type edits:', error);
    }

    return edits;
  }

  private handleNewLineFormatting(
    document: CrystalDocument,
    position: Position,
    options: Required<CrystalFormattingOptions>
  ): TextEdit | null {
    // Calculate appropriate indentation for new line
    const previousLine = position.line > 0 ?
      document.getText({
        start: { line: position.line - 1, character: 0 },
        end: { line: position.line - 1, character: this.getLineLength(document, position.line - 1) }
      }) : '';

    const indentLevel = this.calculateIndentForNewLine(previousLine, options);
    const indent = this.createIndent(indentLevel, options);

    return {
      range: {
        start: { line: position.line, character: 0 },
        end: { line: position.line, character: position.character }
      },
      newText: indent
    };
  }

  private handleClosingBraceFormatting(
    document: CrystalDocument,
    position: Position,
    options: Required<CrystalFormattingOptions>
  ): TextEdit | null {
    // Format closing brace position
    return null; // Placeholder
  }

  private handleClosingParenFormatting(
    document: CrystalDocument,
    position: Position,
    options: Required<CrystalFormattingOptions>
  ): TextEdit | null {
    // Format closing parenthesis position
    return null; // Placeholder
  }

  private calculateIndentForNewLine(previousLine: string, options: Required<CrystalFormattingOptions>): number {
    const trimmedLine = previousLine.trim();

    // If previous line ends with opening constructs, increase indent
    if (trimmedLine.endsWith('do') ||
        trimmedLine.endsWith('{') ||
        trimmedLine.includes('do |') ||
        trimmedLine.includes('def ') ||
        trimmedLine.startsWith('class ') ||
        trimmedLine.startsWith('module ') ||
        trimmedLine.startsWith('if ') ||
        trimmedLine.startsWith('unless ') ||
        trimmedLine.startsWith('while ') ||
        trimmedLine.startsWith('until ') ||
        trimmedLine.startsWith('for ')) {
      return this.getIndentLevel(previousLine, options) + 1;
    }

    return this.getIndentLevel(previousLine, options);
  }

  private getIndentLevel(line: string, options: Required<CrystalFormattingOptions>): number {
    if (options.useSpaces) {
      return (line.match(/^ */)?.[0]?.length || 0) / options.indentSize;
    } else {
      return (line.match(/^\t*/)?.[0]?.length || 0);
    }
  }

  private getLineLength(document: CrystalDocument, lineNumber: number): number {
    const line = document.getText({
      start: { line: lineNumber, character: 0 },
      end: { line: lineNumber, character: Number.MAX_SAFE_INTEGER }
    });
    return line.length;
  }

  private calculateLineChanges(original: string, formatted: string): number {
    const originalLines = original.split('\n');
    const formattedLines = formatted.split('\n');
    return Math.abs(formattedLines.length - originalLines.length);
  }

  private createFormattingMessage(result: FormattingResult): string {
    if (result.edits.length === 0) {
      return 'No formatting changes needed';
    }

    return `Applied ${result.edits.length} formatting change(s) (${result.lineChanges} line(s), ${result.characterChanges} character(s))`;
  }
}