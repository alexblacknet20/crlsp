/**
 * Crystal Token Types and Recognition Patterns
 * Defines token type categories and provides pattern matching utilities
 */

import { TokenType, CrystalToken } from '../../types/crystal';

export interface TokenPattern {
  type: TokenType;
  pattern: RegExp;
  description: string;
  precedence?: number;
  associativity?: 'left' | 'right' | 'none';
}

export interface TokenCategory {
  name: string;
  types: TokenType[];
  description: string;
}

export interface OperatorInfo {
  type: TokenType;
  precedence: number;
  associativity: 'left' | 'right' | 'none';
  isUnary?: boolean;
  isBinary?: boolean;
  isAssignment?: boolean;
}

/**
 * Token pattern definitions for Crystal language
 */
export const TOKEN_PATTERNS: TokenPattern[] = [
  // Whitespace
  {
    type: TokenType.WHITESPACE,
    pattern: /^[ \t\r]+/,
    description: 'Whitespace characters'
  },
  {
    type: TokenType.NEWLINE,
    pattern: /^\n/,
    description: 'Newline character'
  },

  // Comments
  {
    type: TokenType.COMMENT,
    pattern: /^#(?:\{.*?\}|.*)/,
    description: 'Single line or multiline comment'
  },

  // String literals
  {
    type: TokenType.STRING,
    pattern: /^"(?:[^"\\]|\\.)*"/,
    description: 'Double quoted string literal'
  },
  {
    type: TokenType.STRING,
    pattern: /^'(?:[^'\\]|\\.)*'/,
    description: 'Single quoted string literal'
  },

  // Character literals
  {
    type: TokenType.CHAR,
    pattern: /^\?(?:[^'\\]|\\.)/,
    description: 'Character literal'
  },

  // Number literals
  {
    type: TokenType.NUMBER,
    pattern: /^0b[01_]+(?:\.[01_]+)?(?:[eE][+-]?[0-9_]+)?[iufF]{0,3}/,
    description: 'Binary number literal'
  },
  {
    type: TokenType.NUMBER,
    pattern: /^0o[0-7_]+(?:\.[0-7_]+)?(?:[eE][+-]?[0-9_]+)?[iufF]{0,3}/,
    description: 'Octal number literal'
  },
  {
    type: TokenType.NUMBER,
    pattern: /^0x[0-9a-fA-F_]+(?:\.[0-9a-fA-F_]+)?(?:[pP][+-]?[0-9a-fA-F_]+)?[iufF]{0,3}/,
    description: 'Hexadecimal number literal'
  },
  {
    type: TokenType.NUMBER,
    pattern: /^[0-9][0-9_]*(?:\.[0-9_]+)?(?:[eE][+-]?[0-9_]+)?[iufF]{0,3}/,
    description: 'Decimal number literal'
  },

  // Symbol literals
  {
    type: TokenType.SYMBOL,
    pattern: /^:[a-zA-Z_][a-zA-Z0-9_!?]*[?!]?/,
    description: 'Symbol literal (identifier form)'
  },
  {
    type: TokenType.SYMBOL,
    pattern: /^:"(?:[^"\\]|\\.)*"/,
    description: 'Symbol literal (string form)'
  },
  {
    type: TokenType.SYMBOL,
    pattern: /^:'(?:[^'\\]|\\.)*'/,
    description: 'Symbol literal (single quoted form)'
  },

  // Keywords (handled separately by lookup table)

  // Identifiers
  {
    type: TokenType.IDENTIFIER,
    pattern: /^[a-zA-Z_][a-zA-Z0-9_!?]*[?!]?/,
    description: 'Identifier or method name'
  },

  // Instance variables
  {
    type: TokenType.IDENTIFIER, // Will be refined in lexer
    pattern: /^@[a-zA-Z_][a-zA-Z0-9_]*[?!]?/,
    description: 'Instance variable'
  },

  // Class variables
  {
    type: TokenType.IDENTIFIER, // Will be refined in lexer
    pattern: /^@@[a-zA-Z_][a-zA-Z0-9_]*[?!]?/,
    description: 'Class variable'
  },

  // Global variables
  {
    type: TokenType.IDENTIFIER, // Will be refined in lexer
    pattern: /^\$[a-zA-Z_][a-zA-Z0-9_]*[?!]?|\$[!@&\+`'~\\=/,.;<>_*?:$0-9]/,
    description: 'Global variable'
  },

  // Complex operators (multi-character)
  {
    type: TokenType.EQUALS_EQUALS_EQUALS,
    pattern: /^===/,
    description: 'Case equality operator',
    precedence: 9,
    associativity: 'none'
  },
  {
    type: TokenType.NOT_EQUALS_EQUALS,
    pattern: /^!==/,
    description: 'Case inequality operator',
    precedence: 9,
    associativity: 'none'
  },
  {
    type: TokenType.EQUALS_EQUALS,
    pattern: /^==/,
    description: 'Equality operator',
    precedence: 9,
    associativity: 'none'
  },
  {
    type: TokenType.NOT_EQUALS,
    pattern: /^!=/,
    description: 'Inequality operator',
    precedence: 9,
    associativity: 'none'
  },
  {
    type: TokenType.LESS_THAN_EQUALS,
    pattern: /^<=/,
    description: 'Less than or equal operator',
    precedence: 8,
    associativity: 'none'
  },
  {
    type: TokenType.GREATER_THAN_EQUALS,
    pattern: /^>=/,
    description: 'Greater than or equal operator',
    precedence: 8,
    associativity: 'none'
  },
  {
    type: TokenType.DOUBLE_ARROW,
    pattern: /^<=>/,
    description: 'Spaceship operator',
    precedence: 8,
    associativity: 'none'
  },
  {
    type: TokenType.ARROW,
    pattern: /^=>/,
    description: 'Hash rocket operator',
    precedence: 2,
    associativity: 'right'
  },
  {
    type: TokenType.DOUBLE_DOT,
    pattern: /^\.\./,
    description: 'Range operator (inclusive)',
    precedence: 7,
    associativity: 'none'
  },
  {
    type: TokenType.TRIPLE_DOT,
    pattern: /^\.\.\./,
    description: 'Range operator (exclusive)',
    precedence: 7,
    associativity: 'none'
  },
  {
    type: TokenType.DOUBLE_COLON,
    pattern: /^::/,
    description: 'Constant resolution operator',
    precedence: 14,
    associativity: 'left'
  },
  {
    type: TokenType.POWER,
    pattern: /^\*\*/,
    description: 'Exponentiation operator',
    precedence: 13,
    associativity: 'right'
  },
  {
    type: TokenType.PLUS_EQUALS,
    pattern: /^\+=/,
    description: 'Addition assignment operator',
    precedence: 2,
    associativity: 'right'
  },
  {
    type: TokenType.MINUS_EQUALS,
    pattern: /^-=/,
    description: 'Subtraction assignment operator',
    precedence: 2,
    associativity: 'right'
  },
  {
    type: TokenType.MULTIPLY_EQUALS,
    pattern: /^\*=/,
    description: 'Multiplication assignment operator',
    precedence: 2,
    associativity: 'right'
  },
  {
    type: TokenType.DIVIDE_EQUALS,
    pattern: /^\/=/,
    description: 'Division assignment operator',
    precedence: 2,
    associativity: 'right'
  },

  // Logical operators
  {
    type: TokenType.AMPERSAND_AMPERSAND,
    pattern: /^&&/,
    description: 'Logical AND operator',
    precedence: 5,
    associativity: 'left'
  },
  {
    type: TokenType.PIPE_PIPE,
    pattern: /^\|\|/,
    description: 'Logical OR operator',
    precedence: 4,
    associativity: 'left'
  },

  // Single character operators and punctuation
  {
    type: TokenType.EQUALS,
    pattern: /^=/,
    description: 'Assignment operator',
    precedence: 2,
    associativity: 'right',
    isAssignment: true
  },
  {
    type: TokenType.PLUS,
    pattern: /^\+/,
    description: 'Addition operator',
    precedence: 11,
    associativity: 'left',
    isBinary: true,
    isUnary: true
  },
  {
    type: TokenType.MINUS,
    pattern: /^-/,
    description: 'Subtraction operator',
    precedence: 11,
    associativity: 'left',
    isBinary: true,
    isUnary: true
  },
  {
    type: TokenType.MULTIPLY,
    pattern: /^\*/,
    description: 'Multiplication operator',
    precedence: 12,
    associativity: 'left'
  },
  {
    type: TokenType.DIVIDE,
    pattern: /^\//,
    description: 'Division operator',
    precedence: 12,
    associativity: 'left'
  },
  {
    type: TokenType.MODULO,
    pattern: /^%/,
    description: 'Modulo operator',
    precedence: 12,
    associativity: 'left'
  },
  {
    type: TokenType.LESS_THAN,
    pattern: /^</,
    description: 'Less than operator',
    precedence: 8,
    associativity: 'none'
  },
  {
    type: TokenType.GREATER_THAN,
    pattern: /^>/,
    description: 'Greater than operator',
    precedence: 8,
    associativity: 'none'
  },
  {
    type: TokenType.LEFT_PAREN,
    pattern: /^\(/,
    description: 'Left parenthesis'
  },
  {
    type: TokenType.RIGHT_PAREN,
    pattern: /^\)/,
    description: 'Right parenthesis'
  },
  {
    type: TokenType.LEFT_BRACKET,
    pattern: /^\[/,
    description: 'Left bracket'
  },
  {
    type: TokenType.RIGHT_BRACKET,
    pattern: /^\]/,
    description: 'Right bracket'
  },
  {
    type: TokenType.LEFT_BRACE,
    pattern: /^\{/,
    description: 'Left brace'
  },
  {
    type: TokenType.RIGHT_BRACE,
    pattern: /^\}/,
    description: 'Right brace'
  },
  {
    type: TokenType.DOT,
    pattern: /^\./,
    description: 'Dot operator'
  },
  {
    type: TokenType.COMMA,
    pattern: /^,/,
    description: 'Comma separator'
  },
  {
    type: TokenType.COLON,
    pattern: /^:/,
    description: 'Colon separator'
  },
  {
    type: TokenType.SEMICOLON,
    pattern: /^;/,
    description: 'Semicolon separator'
  },
  {
    type: TokenType.QUESTION,
    pattern: /^\?/,
    description: 'Question mark'
  },
  {
    type: TokenType.EXCLAMATION,
    pattern: /^!/,
    description: 'Exclamation mark'
  },
  {
    type: TokenType.AT,
    pattern: /^@/,
    description: 'At symbol'
  },
  {
    type: TokenType.DOLLAR,
    pattern: /^\$/,
    description: 'Dollar sign'
  },
  {
    type: TokenType.AMPERSAND,
    pattern: /^&/,
    description: 'Ampersand'
  },
  {
    type: TokenType.PIPE,
    pattern: /^\|/,
    description: 'Pipe symbol'
  },
  {
    type: TokenType.CARET,
    pattern: /^\^/,
    description: 'Caret symbol'
  },
  {
    type: TokenType.TILDE,
    pattern: /^~/,
    description: 'Tilde symbol'
  }
];

/**
 * Token categories for organization and analysis
 */
export const TOKEN_CATEGORIES: TokenCategory[] = [
  {
    name: 'Literals',
    types: [
      TokenType.NUMBER,
      TokenType.STRING,
      TokenType.CHAR,
      TokenType.SYMBOL,
      TokenType.BOOLEAN_LITERAL,
      TokenType.NIL_LITERAL
    ],
    description: 'Literal values that represent data'
  },
  {
    name: 'Identifiers',
    types: [
      TokenType.IDENTIFIER,
      TokenType.INSTANCE_VARIABLE,
      TokenType.CLASS_VARIABLE,
      TokenType.GLOBAL_VARIABLE,
      TokenType.CONSTANT
    ],
    description: 'Names that identify variables, methods, and types'
  },
  {
    name: 'Keywords',
    types: [
      TokenType.CLASS,
      TokenType.MODULE,
      TokenType.DEF,
      TokenType.END,
      TokenType.IF,
      TokenType.UNLESS,
      TokenType.ELSE,
      TokenType.ELSIF,
      TokenType.CASE,
      TokenType.WHEN,
      TokenType.THEN,
      TokenType.FOR,
      TokenType.WHILE,
      TokenType.UNTIL,
      TokenType.DO,
      TokenType.BREAK,
      TokenType.NEXT,
      TokenType.RETURN,
      TokenType.YIELD,
      TokenType.BEGIN,
      TokenType.RESCUE,
      TokenType.ENSURE,
      TokenType.INCLUDE,
      TokenType.EXTEND,
      TokenType.PRIVATE,
      TokenType.PROTECTED,
      TokenType.ABSTRACT,
      TokenType.SELECTOR,
      TokenType.STRUCT,
      TokenType.UNION,
      TokenType.TYPE,
      TokenType.ALIAS,
      TokenType.ENUM,
      TokenType.LIB,
      TokenType.FUN,
      TokenType.MACRO,
      TokenType.TRUE,
      TokenType.FALSE,
      TokenType.NIL
    ],
    description: 'Reserved words with special meaning in the language'
  },
  {
    name: 'Operators',
    types: [
      TokenType.EQUALS,
      TokenType.EQUALS_EQUALS,
      TokenType.EQUALS_EQUALS_EQUALS,
      TokenType.NOT_EQUALS,
      TokenType.NOT_EQUALS_EQUALS,
      TokenType.LESS_THAN,
      TokenType.GREATER_THAN,
      TokenType.LESS_THAN_EQUALS,
      TokenType.GREATER_THAN_EQUALS,
      TokenType.ARROW,
      TokenType.DOUBLE_ARROW,
      TokenType.PLUS,
      TokenType.MINUS,
      TokenType.MULTIPLY,
      TokenType.DIVIDE,
      TokenType.MODULO,
      TokenType.POWER,
      TokenType.PLUS_EQUALS,
      TokenType.MINUS_EQUALS,
      TokenType.MULTIPLY_EQUALS,
      TokenType.DIVIDE_EQUALS,
      TokenType.AMPERSAND,
      TokenType.PIPE,
      TokenType.CARET,
      TokenType.TILDE,
      TokenType.AMPERSAND_AMPERSAND,
      TokenType.PIPE_PIPE,
      TokenType.DOUBLE_DOT,
      TokenType.TRIPLE_DOT,
      TokenType.DOUBLE_COLON
    ],
    description: 'Operators for performing operations on values'
  },
  {
    name: 'Delimiters',
    types: [
      TokenType.LEFT_PAREN,
      TokenType.RIGHT_PAREN,
      TokenType.LEFT_BRACKET,
      TokenType.RIGHT_BRACKET,
      TokenType.LEFT_BRACE,
      TokenType.RIGHT_BRACE,
      TokenType.COMMA,
      TokenType.COLON,
      TokenType.SEMICOLON,
      TokenType.DOT
    ],
    description: 'Characters that separate and organize code structure'
  },
  {
    name: 'Special',
    types: [
      TokenType.QUESTION,
      TokenType.EXCLAMATION,
      TokenType.AT,
      TokenType.DOLLAR,
      TokenType.COMMENT,
      TokenType.WHITESPACE,
      TokenType.NEWLINE,
      TokenType.EOF,
      TokenType.UNKNOWN
    ],
    description: 'Special tokens with various purposes'
  }
];

/**
 * Operator precedence and associativity information
 */
export const OPERATORS: Map<string, OperatorInfo> = new Map([
  ['**', { type: TokenType.POWER, precedence: 13, associativity: 'right', isBinary: true }],
  ['*', { type: TokenType.MULTIPLY, precedence: 12, associativity: 'left', isBinary: true }],
  ['/', { type: TokenType.DIVIDE, precedence: 12, associativity: 'left', isBinary: true }],
  ['%', { type: TokenType.MODULO, precedence: 12, associativity: 'left', isBinary: true }],
  ['+', { type: TokenType.PLUS, precedence: 11, associativity: 'left', isBinary: true, isUnary: true }],
  ['-', { type: TokenType.MINUS, precedence: 11, associativity: 'left', isBinary: true, isUnary: true }],
  ['<<', { type: TokenType.LEFT_SHIFT, precedence: 10, associativity: 'left', isBinary: true }],
  ['>>', { type: TokenType.RIGHT_SHIFT, precedence: 10, associativity: 'left', isBinary: true }],
  ['&', { type: TokenType.AMPERSAND, precedence: 9, associativity: 'left', isBinary: true }],
  ['|', { type: TokenType.PIPE, precedence: 8, associativity: 'left', isBinary: true }],
  ['^', { type: TokenType.CARET, precedence: 7, associativity: 'left', isBinary: true }],
  ['<=', { type: TokenType.LESS_THAN_EQUALS, precedence: 6, associativity: 'none', isBinary: true }],
  ['>=', { type: TokenType.GREATER_THAN_EQUALS, precedence: 6, associativity: 'none', isBinary: true }],
  ['<', { type: TokenType.LESS_THAN, precedence: 6, associativity: 'none', isBinary: true }],
  ['>', { type: TokenType.GREATER_THAN, precedence: 6, associativity: 'none', isBinary: true }],
  ['<=>', { type: TokenType.DOUBLE_ARROW, precedence: 6, associativity: 'none', isBinary: true }],
  ['==', { type: TokenType.EQUALS_EQUALS, precedence: 5, associativity: 'none', isBinary: true }],
  ['!=', { type: TokenType.NOT_EQUALS, precedence: 5, associativity: 'none', isBinary: true }],
  ['===', { type: TokenType.EQUALS_EQUALS_EQUALS, precedence: 5, associativity: 'none', isBinary: true }],
  ['!==', { type: TokenType.NOT_EQUALS_EQUALS, precedence: 5, associativity: 'none', isBinary: true }],
  ['&&', { type: TokenType.AMPERSAND_AMPERSAND, precedence: 4, associativity: 'left', isBinary: true }],
  ['||', { type: TokenType.PIPE_PIPE, precedence: 3, associativity: 'left', isBinary: true }],
  ['..', { type: TokenType.DOUBLE_DOT, precedence: 2, associativity: 'none', isBinary: true }],
  ['...', { type: TokenType.TRIPLE_DOT, precedence: 2, associativity: 'none', isBinary: true }],
  ['=', { type: TokenType.EQUALS, precedence: 1, associativity: 'right', isAssignment: true }],
  ['+=', { type: TokenType.PLUS_EQUALS, precedence: 1, associativity: 'right', isAssignment: true }],
  ['-=', { type: TokenType.MINUS_EQUALS, precedence: 1, associativity: 'right', isAssignment: true }],
  ['*=', { type: TokenType.MULTIPLY_EQUALS, precedence: 1, associativity: 'right', isAssignment: true }],
  ['/=', { type: TokenType.DIVIDE_EQUALS, precedence: 1, associativity: 'right', isAssignment: true }],
  ['%=', { type: TokenType.MODULO_EQUALS, precedence: 1, associativity: 'right', isAssignment: true }],
  ['**=', { type: TokenType.POWER_EQUALS, precedence: 1, associativity: 'right', isAssignment: true }],
  ['&=', { type: TokenType.AMPERSAND_EQUALS, precedence: 1, associativity: 'right', isAssignment: true }],
  ['|=', { type: TokenType.PIPE_EQUALS, precedence: 1, associativity: 'right', isAssignment: true }],
  ['^=', { type: TokenType.CARET_EQUALS, precedence: 1, associativity: 'right', isAssignment: true }],
  ['<<=', { type: TokenType.LEFT_SHIFT_EQUALS, precedence: 1, associativity: 'right', isAssignment: true }],
  ['>>=', { type: TokenType.RIGHT_SHIFT_EQUALS, precedence: 1, associativity: 'right', isAssignment: true }],
  ['=>', { type: TokenType.ARROW, precedence: 0, associativity: 'right' }]
]);

/**
 * Token utilities and analysis functions
 */
export class TokenAnalyzer {
  /**
   * Check if a token type is a literal
   */
  static isLiteral(type: TokenType): boolean {
    const literals = TOKEN_CATEGORIES.find(cat => cat.name === 'Literals');
    return literals ? literals.types.includes(type) : false;
  }

  /**
   * Check if a token type is a keyword
   */
  static isKeyword(type: TokenType): boolean {
    const keywords = TOKEN_CATEGORIES.find(cat => cat.name === 'Keywords');
    return keywords ? keywords.types.includes(type) : false;
  }

  /**
   * Check if a token type is an operator
   */
  static isOperator(type: TokenType): boolean {
    const operators = TOKEN_CATEGORIES.find(cat => cat.name === 'Operators');
    return operators ? operators.types.includes(type) : false;
  }

  /**
   * Check if a token type is a delimiter
   */
  static isDelimiter(type: TokenType): boolean {
    const delimiters = TOKEN_CATEGORIES.find(cat => cat.name === 'Delimiters');
    return delimiters ? delimiters.types.includes(type) : false;
  }

  /**
   * Check if a token type is an identifier
   */
  static isIdentifier(type: TokenType): boolean {
    const identifiers = TOKEN_CATEGORIES.find(cat => cat.name === 'Identifiers');
    return identifiers ? identifiers.types.includes(type) : false;
  }

  /**
   * Get operator information for a token
   */
  static getOperatorInfo(token: CrystalToken): OperatorInfo | undefined {
    if (!this.isOperator(token.type)) {
      return undefined;
    }
    return OPERATORS.get(token.value);
  }

  /**
   * Check if a token can start an expression
   */
  static canStartExpression(type: TokenType): boolean {
    return this.isLiteral(type) ||
           this.isIdentifier(type) ||
           type === TokenType.LEFT_PAREN ||
           type === TokenType.LEFT_BRACKET ||
           type === TokenType.LEFT_BRACE ||
           type === TokenType.PLUS ||
           type === TokenType.MINUS ||
           type === TokenType.BANG ||
           type === TokenType.TILDE;
  }

  /**
   * Check if a token can end an expression
   */
  static canEndExpression(type: TokenType): boolean {
    return this.isLiteral(type) ||
           this.isIdentifier(type) ||
           type === TokenType.RIGHT_PAREN ||
           type === TokenType.RIGHT_BRACKET ||
           type === TokenType.RIGHT_BRACE;
  }

  /**
   * Get token category information
   */
  static getCategory(type: TokenType): TokenCategory | undefined {
    for (const category of TOKEN_CATEGORIES) {
      if (category.types.includes(type)) {
        return category;
      }
    }
    return undefined;
  }

  /**
   * Check if two tokens have the same precedence
   */
  static hasSamePrecedence(token1: CrystalToken, token2: CrystalToken): boolean {
    const info1 = this.getOperatorInfo(token1);
    const info2 = this.getOperatorInfo(token2);

    if (!info1 || !info2) return false;
    return info1.precedence === info2.precedence;
  }

  /**
   * Check if token1 has higher precedence than token2
   */
  static hasHigherPrecedence(token1: CrystalToken, token2: CrystalToken): boolean {
    const info1 = this.getOperatorInfo(token1);
    const info2 = this.getOperatorInfo(token2);

    if (!info1 || !info2) return false;
    return info1.precedence > info2.precedence;
  }

  /**
   * Analyze token sequence for syntax hints
   */
  static analyzeTokenSequence(tokens: CrystalToken[]): {
    hasAssignment: boolean;
    hasMethodCall: boolean;
    hasConditional: boolean;
    hasLoop: boolean;
    hasDefinition: boolean;
    complexity: number;
  } {
    let hasAssignment = false;
    let hasMethodCall = false;
    let hasConditional = false;
    let hasLoop = false;
    let hasDefinition = false;
    let complexity = 0;

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      const nextToken = tokens[i + 1];

      if (token.type === TokenType.EQUALS || this.isAssignmentOperator(token)) {
        hasAssignment = true;
        complexity += 1;
      }

      if (token.type === TokenType.IDENTIFIER && nextToken?.type === TokenType.LEFT_PAREN) {
        hasMethodCall = true;
        complexity += 2;
      }

      if (token.type === TokenType.IF || token.type === TokenType.UNLESS || token.type === TokenType.CASE) {
        hasConditional = true;
        complexity += 3;
      }

      if (token.type === TokenType.WHILE || token.type === TokenType.FOR || token.type === TokenType.UNTIL) {
        hasLoop = true;
        complexity += 3;
      }

      if (token.type === TokenType.DEF || token.type === TokenType.CLASS || token.type === TokenType.MODULE) {
        hasDefinition = true;
        complexity += 1;
      }
    }

    return {
      hasAssignment,
      hasMethodCall,
      hasConditional,
      hasLoop,
      hasDefinition,
      complexity
    };
  }

  private static isAssignmentOperator(token: CrystalToken): boolean {
    const info = this.getOperatorInfo(token);
    return info?.isAssignment || false;
  }
}