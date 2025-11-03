/**
 * Crystal Language Lexer
 * Tokenizes Crystal source code into a stream of tokens
 */

import { CrystalToken, TokenType, KEYWORDS, OPERATORS } from '../../types/crystal';

export interface LexerOptions {
  trackComments?: boolean;
  trackWhitespace?: boolean;
  enableUnicode?: boolean;
}

export interface LexerState {
  position: number;
  line: number;
  column: number;
  tokens: CrystalToken[];
  errors: string[];
}

export class CrystalLexer {
  private input: string;
  private options: Required<LexerOptions>;
  private state: LexerState;

  constructor(input: string, options: LexerOptions = {}) {
    this.input = input;
    this.options = {
      trackComments: options.trackComments || true,
      trackWhitespace: options.trackWhitespace || false,
      enableUnicode: options.enableUnicode || true
    };

    this.state = {
      position: 0,
      line: 0,
      column: 0,
      tokens: [],
      errors: []
    };
  }

  /**
   * Tokenize the entire input
   */
  tokenize(): CrystalToken[] {
    while (!this.isAtEnd()) {
      this.tokenizeNext();
    }

    // Add EOF token
    this.addToken(TokenType.EOF, '');

    return this.state.tokens;
  }

  /**
   * Get current position in input
   */
  getPosition(): { position: number; line: number; column: number } {
    return {
      position: this.state.position,
      line: this.state.line,
      column: this.state.column
    };
  }

  /**
   * Get lexer errors
   */
  getErrors(): string[] {
    return this.state.errors;
  }

  /**
   * Tokenize the next token
   */
  private tokenizeNext(): void {
    const start = this.state.position;
    const startLine = this.state.line;
    const startColumn = this.state.column;

    if (this.isAtEnd()) {
      this.addToken(TokenType.EOF, '');
      return;
    }

    const char = this.advance();

    switch (char) {
      // Whitespace
      case ' ':
      case '\t':
      case '\r':
        if (this.options.trackWhitespace) {
          this.addToken(TokenType.WHITESPACE, char, start, startLine, startColumn);
        }
        break;

      case '\n':
        if (this.options.trackWhitespace) {
          this.addToken(TokenType.NEWLINE, char, start, startLine, startColumn);
        }
        this.state.line++;
        this.state.column = 0;
        break;

      // Comments
      case '#':
        this.tokenizeComment(start, startLine, startColumn);
        break;

      // String literals
      case '"':
      case "'":
        this.tokenizeString(char, start, startLine, startColumn);
        break;

      // Character literals
      case '?':
        this.tokenizeCharacter(start, startLine, startColumn);
        break;

      // Number literals
      case '0':
      case '1':
      case '2':
      case '3':
      case '4':
      case '5':
      case '6':
      case '7':
      case '8':
      case '9':
        this.tokenizeNumber(char, start, startLine, startColumn);
        break;

      // Identifiers and keywords
      default:
        if (this.isIdentifierStart(char)) {
          this.tokenizeIdentifierOrKeyword(char, start, startLine, startColumn);
        } else if (this.isOperatorStart(char)) {
          this.tokenizeOperator(char, start, startLine, startColumn);
        } else {
          this.state.errors.push(`Unexpected character '${char}' at line ${startLine + 1}, column ${startColumn + 1}`);
          this.addToken(TokenType.UNKNOWN, char, start, startLine, startColumn);
        }
    }
  }

  /**
   * Tokenize comments
   */
  private tokenizeComment(start: number, startLine: number, startColumn: number): void {
    let content = '#';
    let isMultiline = false;

    // Check for multiline comment start
    if (this.match('{')) {
      isMultiline = true;
      content += '{';
    }

    if (isMultiline) {
      // Multiline comment: #{ ... }
      while (!this.isAtEnd() && !(this.peek() === '}')) {
        const char = this.advance();
        content += char;

        if (char === '\n') {
          this.state.line++;
          this.state.column = 0;
        }
      }

      if (this.match('}')) {
        content += '}';
      } else {
        this.state.errors.push(`Unterminated multiline comment starting at line ${startLine + 1}`);
      }
    } else {
      // Single line comment
      while (!this.isAtEnd() && this.peek() !== '\n') {
        content += this.advance();
      }
    }

    if (this.options.trackComments) {
      this.addToken(TokenType.COMMENT, content, start, startLine, startColumn);
    }
  }

  /**
   * Tokenize string literals
   */
  private tokenizeString(quote: string, start: number, startLine: number, startColumn: number): void {
    let content = '';
    let value = quote;
    let escaped = false;

    while (!this.isAtEnd()) {
      const char = this.advance();
      value += char;

      if (escaped) {
        escaped = false;
        content += this.parseEscapeSequence(char);
        continue;
      }

      if (char === '\\') {
        escaped = true;
        continue;
      }

      if (char === quote) {
        // String closed
        this.addToken(TokenType.STRING, value, start, startLine, startColumn);
        return;
      }

      content += char;

      if (char === '\n') {
        this.state.line++;
        this.state.column = 0;
      }
    }

    this.state.errors.push(`Unterminated string starting at line ${startLine + 1}`);
    this.addToken(TokenType.STRING, value, start, startLine, startColumn);
  }

  /**
   * Tokenize character literals
   */
  private tokenizeCharacter(start: number, startLine: number, startColumn: number): void {
    if (this.isAtEnd()) {
      this.state.errors.push(`Unexpected end of input in character literal at line ${startLine + 1}`);
      return;
    }

    let value = '?';
    let content = '';
    let escaped = false;

    const char = this.advance();
    value += char;

    if (escaped) {
      content = this.parseEscapeSequence(char);
    } else if (char === '\\') {
      escaped = true;
      if (!this.isAtEnd()) {
        const escapedChar = this.advance();
        value += escapedChar;
        content = this.parseEscapeSequence(escapedChar);
      }
    } else {
      content = char;
    }

    this.addToken(TokenType.CHAR, value, start, startLine, startColumn);
  }

  /**
   * Tokenize number literals
   */
  private tokenizeNumber(firstChar: string, start: number, startLine: number, startColumn: number): void {
    let value = firstChar;
    let isFloat = false;
    let isBinary = false;
    let isOctal = false;
    let isHex = false;

    // Check for different bases
    if (firstChar === '0') {
      if (this.match('b')) {
        isBinary = true;
        value += 'b';
      } else if (this.match('o')) {
        isOctal = true;
        value += 'o';
      } else if (this.match('x')) {
        isHex = true;
        value += 'x';
      }
    }

    while (!this.isAtEnd() && this.isNumericChar(this.peek(), isBinary, isOctal, isHex)) {
      const char = this.advance();
      value += char;

      if (char === '.' && !isFloat) {
        isFloat = true;
      }
    }

    // Check for exponent
    if ((this.match('e') || this.match('E')) && !isBinary && !isOctal && !isHex) {
      value += this.peek(-1);

      // Optional sign
      if (this.match('+') || this.match('-')) {
        value += this.peek(-1);
      }

      while (!this.isAtEnd() && this.isDigit(this.peek())) {
        value += this.advance();
      }
    }

    // Check for type suffixes
    if (this.match('i') || this.match('u') || this.match('f')) {
      value += this.peek(-1);

      // Optional size
      while (!this.isAtEnd() && this.isDigit(this.peek())) {
        value += this.advance();
      }
    }

    this.addToken(TokenType.NUMBER, value, start, startLine, startColumn);
  }

  /**
   * Tokenize identifiers and keywords
   */
  private tokenizeIdentifierOrKeyword(firstChar: string, start: number, startLine: number, startColumn: number): void {
    let value = firstChar;

    while (!this.isAtEnd() && this.isIdentifierChar(this.peek())) {
      value += this.advance();
    }

    // Check if it's a keyword
    const keywordType = KEYWORDS.get(value);
    if (keywordType) {
      this.addToken(keywordType, value, start, startLine, startColumn);
    } else {
      this.addToken(TokenType.IDENTIFIER, value, start, startLine, startColumn);
    }
  }

  /**
   * Tokenize operators and punctuation
   */
  private tokenizeOperator(firstChar: string, start: number, startLine: number, startColumn: number): void {
    let value = firstChar;

    // Check for multi-character operators
    if (!this.isAtEnd()) {
      const nextChar = this.peek();
      const twoCharOp = value + nextChar;
      const threeCharOp = value + nextChar + (this.peekAt(this.state.position + 2) || '');

      if (OPERATORS.has(threeCharOp)) {
        value += this.advance() + this.advance();
      } else if (OPERATORS.has(twoCharOp)) {
        value += this.advance();
      }
    }

    // Determine token type
    let tokenType = OPERATORS.get(value);
    if (!tokenType) {
      tokenType = this.getSingleCharTokenType(firstChar);
    }

    this.addToken(tokenType, value, start, startLine, startColumn);
  }

  /**
   * Helper methods
   */

  private isAtEnd(): boolean {
    return this.state.position >= this.input.length;
  }

  private advance(): string {
    const char = this.input[this.state.position];
    this.state.position++;
    this.state.column++;
    return char;
  }

  private peek(offset: number = 0): string {
    const pos = this.state.position + offset;
    return pos < this.input.length ? this.input[pos] : '';
  }

  private peekAt(position: number): string {
    return position < this.input.length ? this.input[position] : '';
  }

  private match(expected: string): boolean {
    if (this.isAtEnd() || this.peek() !== expected) {
      return false;
    }
    this.advance();
    return true;
  }

  private addToken(type: TokenType, text: string, start?: number, startLine?: number, startColumn?: number): void {
    const token: CrystalToken = {
      type,
      value: text,
      line: startLine ?? this.state.line,
      column: startColumn ?? this.state.column - text.length,
      index: start ?? this.state.position - text.length,
      text
    };

    this.state.tokens.push(token);
  }

  private isIdentifierStart(char: string): boolean {
    return /[a-zA-Z_]/.test(char) || (this.options.enableUnicode && /[\p{L}_]/u.test(char));
  }

  private isIdentifierChar(char: string): boolean {
    return /[a-zA-Z0-9_!?]/.test(char) || (this.options.enableUnicode && /[\p{L}\p{N}_!?]/u.test(char));
  }

  private isOperatorStart(char: string): boolean {
    return /[+\-*/%=<>!&|^~?:.,;(){}[\]$@]/.test(char);
  }

  private isDigit(char: string): boolean {
    return /[0-9]/.test(char);
  }

  private isNumericChar(char: string, isBinary: boolean, isOctal: boolean, isHex: boolean): boolean {
    if (isBinary) return /[01]/.test(char);
    if (isOctal) return /[0-7]/.test(char);
    if (isHex) return /[0-9a-fA-F]/.test(char);
    return /[0-9.]/.test(char);
  }

  private parseEscapeSequence(char: string): string {
    switch (char) {
      case 'n': return '\n';
      case 't': return '\t';
      case 'r': return '\r';
      case 'b': return '\b';
      case 'f': return '\f';
      case 'v': return '\v';
      case 'e': return '\u001b';
      case '"': return '"';
      case "'": return "'";
      case '\\': return '\\';
      default: return char;
    }
  }

  private getSingleCharTokenType(char: string): TokenType {
    switch (char) {
      case '(': return TokenType.LEFT_PAREN;
      case ')': return TokenType.RIGHT_PAREN;
      case '[': return TokenType.LEFT_BRACKET;
      case ']': return TokenType.RIGHT_BRACKET;
      case '{': return TokenType.LEFT_BRACE;
      case '}': return TokenType.RIGHT_BRACE;
      case ',': return TokenType.COMMA;
      case '.': return TokenType.DOT;
      case ':': return TokenType.COLON;
      case ';': return TokenType.SEMICOLON;
      case '@': return TokenType.AT;
      case '$': return TokenType.DOLLAR;
      case '&': return TokenType.AMPERSAND;
      case '|': return TokenType.PIPE;
      case '^': return TokenType.CARET;
      case '~': return TokenType.TILDE;
      case '?': return TokenType.QUESTION;
      case '!': return TokenType.EXCLAMATION;
      case '+': return TokenType.PLUS;
      case '-': return TokenType.MINUS;
      case '*': return TokenType.MULTIPLY;
      case '/': return TokenType.DIVIDE;
      case '%': return TokenType.MODULO;
      case '<': return TokenType.LESS_THAN;
      case '>': return TokenType.GREATER_THAN;
      case '=': return TokenType.EQUALS;
      default: return TokenType.UNKNOWN;
    }
  }
}

/**
 * Convenience function to tokenize Crystal code
 */
export function tokenizeCrystal(code: string, options?: LexerOptions): CrystalToken[] {
  const lexer = new CrystalLexer(code, options);
  return lexer.tokenize();
}