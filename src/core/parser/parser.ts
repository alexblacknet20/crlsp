/**
 * Crystal Language Parser
 * Parses Crystal source code into an Abstract Syntax Tree (AST)
 */

import { CrystalToken, TokenType, NodeType, CrystalNode, CrystalAST, Range, Location } from '../../types/crystal';
import { CrystalLexer } from './lexer';

export interface ParseOptions {
  trackComments?: boolean;
  trackTrivia?: boolean;
  strictMode?: boolean;
  maxErrors?: number;
}

export interface ParserError {
  message: string;
  location: Range;
  severity: 'error' | 'warning';
}

export interface ParserState {
  tokens: CrystalToken[];
  current: number;
  errors: ParserError[];
  warnings: ParserError[];
  ast: CrystalNode[];
  comments: any[];
}

export class CrystalParser {
  private options: Required<ParseOptions>;
  private state: ParserState;

  constructor(input: string, options: ParseOptions = {}) {
    this.options = {
      trackComments: options.trackComments || true,
      trackTrivia: options.trackTrivia || false,
      strictMode: options.strictMode || false,
      maxErrors: options.maxErrors || 100
    };

    const lexer = new CrystalLexer(input, {
      trackComments: this.options.trackComments,
      trackWhitespace: this.options.trackTrivia
    });

    this.state = {
      tokens: lexer.tokenize(),
      current: 0,
      errors: [],
      warnings: [],
      ast: [],
      comments: []
    };

    // Filter out whitespace and comments if not tracking trivia
    if (!this.options.trackTrivia) {
      this.state.tokens = this.state.tokens.filter(token =>
        token.type !== TokenType.WHITESPACE &&
        token.type !== TokenType.NEWLINE &&
        (!this.options.trackComments || token.type !== TokenType.COMMENT)
      );
    }
  }

  /**
   * Parse the entire input into an AST
   */
  parse(): CrystalAST {
    const statements: CrystalNode[] = [];

    while (!this.isAtEnd()) {
      const statement = this.parseStatement();
      if (statement) {
        statements.push(statement);
      }

      if (this.state.errors.length >= this.options.maxErrors) {
        break;
      }
    }

    const rootNode: CrystalNode = {
      id: this.generateNodeId(),
      type: NodeType.PROGRAM,
      location: {
        start: { line: 0, column: 0, index: 0 },
        end: this.getEndLocation()
      },
      children: statements,
      symbolReferences: [],
      data: {}
    };

    const ast: CrystalAST = {
      rootNode,
      nodeCount: this.countNodes(rootNode),
      depth: this.calculateDepth(rootNode),
      comments: this.state.comments,
      tokens: this.state.tokens
    };

    return ast;
  }

  /**
   * Get parse errors
   */
  getErrors(): ParserError[] {
    return this.state.errors;
  }

  /**
   * Get parse warnings
   */
  getWarnings(): ParserError[] {
    return this.state.warnings;
  }

  /**
   * Parse a statement
   */
  private parseStatement(): CrystalNode | null {
    if (this.isAtEnd()) return null;

    const token = this.peek();

    switch (token.type) {
      case TokenType.CLASS:
        return this.parseClassDefinition();

      case TokenType.MODULE:
        return this.parseModuleDefinition();

      case TokenType.STRUCT:
        return this.parseStructDefinition();

      case TokenType.DEF:
        return this.parseMethodDefinition();

      case TokenType.IF:
        return this.parseIfStatement();

      case TokenType.UNLESS:
        return this.parseUnlessStatement();

      case TokenType.CASE:
        return this.parseCaseStatement();

      case TokenType.WHILE:
        return this.parseWhileStatement();

      case TokenType.FOR:
        return this.parseForStatement();

      case TokenType.UNTIL:
        return this.parseUntilStatement();

      case TokenType.BEGIN:
        return this.parseBeginBlock();

      case TokenType.RETURN:
        return this.parseReturnStatement();

      case TokenType.NEXT:
        return this.parseNextStatement();

      case TokenType.BREAK:
        return this.parseBreakStatement();

      case TokenType.YIELD:
        return this.parseYieldStatement();

      default:
        // Expression statements
        return this.parseExpressionStatement();
    }
  }

  /**
   * Parse class definition
   */
  private parseClassDefinition(): CrystalNode {
    const startToken = this.advance(); // 'class'
    const startLocation = this.getTokenLocation(startToken);

    if (!this.check(TokenType.IDENTIFIER)) {
      this.error("Expected class name", startToken);
      return this.createErrorNode(NodeType.CLASS_DEFINITION, startLocation);
    }

    const nameToken = this.advance();
    const name = nameToken.value;

    // Parse inheritance
    let superClass: CrystalNode | undefined;
    if (this.match(TokenType.LESS_THAN)) {
      superClass = this.parseTypeExpression();
    }

    // Parse generic parameters
    let genericParams: CrystalNode[] = [];
    if (this.match(TokenType.LEFT_PAREN)) {
      genericParams = this.parseGenericParameters();
      this.consume(TokenType.RIGHT_PAREN, "Expected ')' after generic parameters");
    }

    // Parse class body
    const body = this.parseBlock();

    const endLocation = body.location.end;

    const node: CrystalNode = {
      id: this.generateNodeId(),
      type: NodeType.CLASS_DEFINITION,
      location: { start: startLocation.start, end: endLocation },
      children: [superClass, ...genericParams, body].filter(child => child !== undefined) as CrystalNode[],
      symbolReferences: [],
      data: {
        name,
        superClass: superClass?.data?.name,
        genericParams: genericParams.map(p => p.data?.name).filter(Boolean)
      }
    };

    return node;
  }

  /**
   * Parse module definition
   */
  private parseModuleDefinition(): CrystalNode {
    const startToken = this.advance(); // 'module'
    const startLocation = this.getTokenLocation(startToken);

    if (!this.check(TokenType.IDENTIFIER)) {
      this.error("Expected module name", startToken);
      return this.createErrorNode(NodeType.MODULE_DEFINITION, startLocation);
    }

    const nameToken = this.advance();
    const name = nameToken.value;

    const body = this.parseBlock();

    const node: CrystalNode = {
      id: this.generateNodeId(),
      type: NodeType.MODULE_DEFINITION,
      location: { start: startLocation.start, end: body.location.end },
      children: [body],
      symbolReferences: [],
      data: { name }
    };

    return node;
  }

  /**
   * Parse method definition
   */
  private parseMethodDefinition(): CrystalNode {
    const startToken = this.advance(); // 'def'
    const startLocation = this.getTokenLocation(startToken);

    let isStatic = false;
    let name: string;

    // Check for static method (self.method_name)
    if (this.match(TokenType.DOT) && this.check(TokenType.IDENTIFIER)) {
      isStatic = true;
      name = this.advance().value;
    } else if (this.check(TokenType.IDENTIFIER)) {
      name = this.advance().value;
    } else {
      this.error("Expected method name", startToken);
      return this.createErrorNode(NodeType.METHOD_DEFINITION, startLocation);
    }

    // Parse parameters
    let parameters: CrystalNode[] = [];
    if (this.match(TokenType.LEFT_PAREN)) {
      parameters = this.parseParameters();
      this.consume(TokenType.RIGHT_PAREN, "Expected ')' after parameters");
    }

    // Parse return type annotation
    let returnType: CrystalNode | undefined;
    if (this.match(TokenType.COLON)) {
      returnType = this.parseTypeExpression();
    }

    // Parse method body
    let body: CrystalNode;
    if (this.match(TokenType.EQUALS)) {
      // One-line method
      const expression = this.parseExpression();
      body = this.createBlockNode(expression.location, [expression]);
    } else {
      // Multi-line method
      body = this.parseBlock();
    }

    const node: CrystalNode = {
      id: this.generateNodeId(),
      type: NodeType.METHOD_DEFINITION,
      location: { start: startLocation.start, end: body.location.end },
      children: [...parameters, returnType, body].filter(child => child !== undefined) as CrystalNode[],
      symbolReferences: [],
      data: {
        name,
        isStatic,
        parameters: parameters.map(p => p.data),
        returnType: returnType?.data?.name
      }
    };

    return node;
  }

  /**
   * Parse if statement
   */
  private parseIfStatement(): CrystalNode {
    const startToken = this.advance(); // 'if'
    const startLocation = this.getTokenLocation(startToken);

    const condition = this.parseExpression();
    const thenBranch = this.parseBlock();

    let elseBranch: CrystalNode | undefined;
    if (this.match(TokenType.ELSE)) {
      elseBranch = this.parseBlock();
    } else if (this.match(TokenType.ELSIF)) {
      // Handle elsif as nested if
      elseBranch = this.parseIfStatement();
    }

    const endLocation = elseBranch?.location.end || thenBranch.location.end;

    const node: CrystalNode = {
      id: this.generateNodeId(),
      type: NodeType.IF_STATEMENT,
      location: { start: startLocation.start, end: endLocation },
      children: [condition, thenBranch, elseBranch].filter(child => child !== undefined) as CrystalNode[],
      symbolReferences: [],
      data: {}
    };

    return node;
  }

  /**
   * Parse unless statement
   */
  private parseUnlessStatement(): CrystalNode {
    const startToken = this.advance(); // 'unless'
    const startLocation = this.getTokenLocation(startToken);

    const condition = this.parseExpression();
    const thenBranch = this.parseBlock();

    let elseBranch: CrystalNode | undefined;
    if (this.match(TokenType.ELSE)) {
      elseBranch = this.parseBlock();
    }

    const endLocation = elseBranch?.location.end || thenBranch.location.end;

    const node: CrystalNode = {
      id: this.generateNodeId(),
      type: NodeType.UNLESS_STATEMENT,
      location: { start: startLocation.start, end: endLocation },
      children: [condition, thenBranch, elseBranch].filter(child => child !== undefined) as CrystalNode[],
      symbolReferences: [],
      data: {}
    };

    return node;
  }

  /**
   * Parse case statement
   */
  private parseCaseStatement(): CrystalNode {
    const startToken = this.advance(); // 'case'
    const startLocation = this.getTokenLocation(startToken);

    const expression = this.parseExpression();
    const whenBranches: CrystalNode[] = [];

    while (this.match(TokenType.WHEN)) {
      const patterns = this.parseWhenPatterns();
      const body = this.parseBlock();

      const whenNode: CrystalNode = {
        id: this.generateNodeId(),
        type: NodeType.CASE_STATEMENT,
        location: { start: patterns[0].location.start, end: body.location.end },
        children: [...patterns, body],
        symbolReferences: [],
        data: { isWhenBranch: true }
      };

      whenBranches.push(whenNode);
    }

    let elseBranch: CrystalNode | undefined;
    if (this.match(TokenType.ELSE)) {
      elseBranch = this.parseBlock();
    }

    this.consume(TokenType.END, "Expected 'end' after case statement");

    const endLocation = elseBranch?.location.end ||
                       whenBranches[whenBranches.length - 1]?.location.end ||
                       expression.location.end;

    const node: CrystalNode = {
      id: this.generateNodeId(),
      type: NodeType.CASE_STATEMENT,
      location: { start: startLocation.start, end: endLocation },
      children: [expression, ...whenBranches, elseBranch].filter(child => child !== undefined) as CrystalNode[],
      symbolReferences: [],
      data: {}
    };

    return node;
  }

  /**
   * Parse expression
   */
  private parseExpression(): CrystalNode {
    return this.parseAssignmentExpression();
  }

  /**
   * Parse assignment expressions
   */
  private parseAssignmentExpression(): CrystalNode {
    const expr = this.parseLogicalOrExpression();

    if (this.match(TokenType.EQUALS) || this.match(TokenType.PLUS_EQUALS) ||
        this.match(TokenType.MINUS_EQUALS) || this.match(TokenType.MULTIPLY_EQUALS) ||
        this.match(TokenType.DIVIDE_EQUALS)) {
      const operator = this.previous();
      const right = this.parseAssignmentExpression();

      const node: CrystalNode = {
        id: this.generateNodeId(),
        type: NodeType.ASSIGNMENT_EXPRESSION,
        location: { start: expr.location.start, end: right.location.end },
        children: [expr, right],
        symbolReferences: [],
        data: { operator: operator.value }
      };

      return node;
    }

    return expr;
  }

  /**
   * Parse logical OR expressions
   */
  private parseLogicalOrExpression(): CrystalNode {
    let expr = this.parseLogicalAndExpression();

    while (this.match(TokenType.PIPE_PIPE)) {
      const operator = this.previous();
      const right = this.parseLogicalAndExpression();

      expr = {
        id: this.generateNodeId(),
        type: NodeType.BINARY_EXPRESSION,
        location: { start: expr.location.start, end: right.location.end },
        children: [expr, right],
        symbolReferences: [],
        data: { operator: operator.value }
      };
    }

    return expr;
  }

  /**
   * Parse logical AND expressions
   */
  private parseLogicalAndExpression(): CrystalNode {
    let expr = this.parseEqualityExpression();

    while (this.match(TokenType.AMPERSAND_AMPERSAND)) {
      const operator = this.previous();
      const right = this.parseEqualityExpression();

      expr = {
        id: this.generateNodeId(),
        type: NodeType.BINARY_EXPRESSION,
        location: { start: expr.location.start, end: right.location.end },
        children: [expr, right],
        symbolReferences: [],
        data: { operator: operator.value }
      };
    }

    return expr;
  }

  /**
   * Parse equality expressions
   */
  private parseEqualityExpression(): CrystalNode {
    let expr = this.parseRelationalExpression();

    while (this.match(TokenType.EQUALS_EQUALS) || this.match(TokenType.NOT_EQUALS)) {
      const operator = this.previous();
      const right = this.parseRelationalExpression();

      expr = {
        id: this.generateNodeId(),
        type: NodeType.BINARY_EXPRESSION,
        location: { start: expr.location.start, end: right.location.end },
        children: [expr, right],
        symbolReferences: [],
        data: { operator: operator.value }
      };
    }

    return expr;
  }

  /**
   * Parse relational expressions
   */
  private parseRelationalExpression(): CrystalNode {
    let expr = this.parseAdditiveExpression();

    while (this.match(TokenType.LESS_THAN) || this.match(TokenType.LESS_THAN_EQUALS) ||
           this.match(TokenType.GREATER_THAN) || this.match(TokenType.GREATER_THAN_EQUALS)) {
      const operator = this.previous();
      const right = this.parseAdditiveExpression();

      expr = {
        id: this.generateNodeId(),
        type: NodeType.BINARY_EXPRESSION,
        location: { start: expr.location.start, end: right.location.end },
        children: [expr, right],
        symbolReferences: [],
        data: { operator: operator.value }
      };
    }

    return expr;
  }

  /**
   * Parse additive expressions
   */
  private parseAdditiveExpression(): CrystalNode {
    let expr = this.parseMultiplicativeExpression();

    while (this.match(TokenType.PLUS) || this.match(TokenType.MINUS)) {
      const operator = this.previous();
      const right = this.parseMultiplicativeExpression();

      expr = {
        id: this.generateNodeId(),
        type: NodeType.BINARY_EXPRESSION,
        location: { start: expr.location.start, end: right.location.end },
        children: [expr, right],
        symbolReferences: [],
        data: { operator: operator.value }
      };
    }

    return expr;
  }

  /**
   * Parse multiplicative expressions
   */
  private parseMultiplicativeExpression(): CrystalNode {
    let expr = this.parseUnaryExpression();

    while (this.match(TokenType.MULTIPLY) || this.match(TokenType.DIVIDE) || this.match(TokenType.MODULO)) {
      const operator = this.previous();
      const right = this.parseUnaryExpression();

      expr = {
        id: this.generateNodeId(),
        type: NodeType.BINARY_EXPRESSION,
        location: { start: expr.location.start, end: right.location.end },
        children: [expr, right],
        symbolReferences: [],
        data: { operator: operator.value }
      };
    }

    return expr;
  }

  /**
   * Parse unary expressions
   */
  private parseUnaryExpression(): CrystalNode {
    if (this.match(TokenType.BANG) || this.match(TokenType.MINUS)) {
      const operator = this.previous();
      const right = this.parseUnaryExpression();

      return {
        id: this.generateNodeId(),
        type: NodeType.UNARY_EXPRESSION,
        location: { start: this.getTokenLocation(operator).start, end: right.location.end },
        children: [right],
        symbolReferences: [],
        data: { operator: operator.value }
      };
    }

    return this.parseCallExpression();
  }

  /**
   * Parse call expressions
   */
  private parseCallExpression(): CrystalNode {
    let expr = this.parsePrimaryExpression();

    while (true) {
      if (this.match(TokenType.LEFT_PAREN)) {
        const args = this.parseArguments();
        this.consume(TokenType.RIGHT_PAREN, "Expected ')' after arguments");

        expr = {
          id: this.generateNodeId(),
          type: NodeType.CALL_EXPRESSION,
          location: { start: expr.location.start, end: this.getTokenLocation(this.previous()).end },
          children: [expr, ...args],
          symbolReferences: [],
          data: { args: args.length }
        };
      } else if (this.match(TokenType.DOT)) {
        if (!this.check(TokenType.IDENTIFIER)) {
          this.error("Expected property name after '.'", this.peek());
          break;
        }

        const property = this.advance();
        const propertyNode = {
          id: this.generateNodeId(),
          type: NodeType.IDENTIFIER,
          location: this.getTokenLocation(property),
          children: [],
          symbolReferences: [],
          data: { name: property.value }
        };

        expr = {
          id: this.generateNodeId(),
          type: NodeType.MEMBER_EXPRESSION,
          location: { start: expr.location.start, end: this.getTokenLocation(property).end },
          children: [expr, propertyNode],
          symbolReferences: [],
          data: { property: property.value }
        };
      } else {
        break;
      }
    }

    return expr;
  }

  /**
   * Parse primary expressions
   */
  private parsePrimaryExpression(): CrystalNode {
    const token = this.peek();

    if (this.match(TokenType.NUMBER)) {
      const numberToken = this.previous();
      return {
        id: this.generateNodeId(),
        type: NodeType.NUMBER_LITERAL,
        location: this.getTokenLocation(numberToken),
        children: [],
        symbolReferences: [],
        data: { value: numberToken.value }
      };
    }

    if (this.match(TokenType.STRING)) {
      const stringToken = this.previous();
      return {
        id: this.generateNodeId(),
        type: NodeType.STRING_LITERAL,
        location: this.getTokenLocation(stringToken),
        children: [],
        symbolReferences: [],
        data: { value: stringToken.value }
      };
    }

    if (this.match(TokenType.CHAR)) {
      const charToken = this.previous();
      return {
        id: this.generateNodeId(),
        type: NodeType.CHAR_LITERAL,
        location: this.getTokenLocation(charToken),
        children: [],
        symbolReferences: [],
        data: { value: charToken.value }
      };
    }

    if (this.match(TokenType.IDENTIFIER)) {
      const identifierToken = this.previous();
      return {
        id: this.generateNodeId(),
        type: NodeType.IDENTIFIER,
        location: this.getTokenLocation(identifierToken),
        children: [],
        symbolReferences: [],
        data: { name: identifierToken.value }
      };
    }

    if (this.match(TokenType.LEFT_PAREN)) {
      const expr = this.parseExpression();
      this.consume(TokenType.RIGHT_PAREN, "Expected ')' after expression");
      return expr;
    }

    if (this.match(TokenType.TRUE) || this.match(TokenType.FALSE) || this.match(TokenType.NIL)) {
      const literalToken = this.previous();
      const nodeType = literalToken.type === TokenType.TRUE || literalToken.type === TokenType.FALSE
        ? NodeType.BOOLEAN_LITERAL
        : NodeType.NIL_LITERAL;

      return {
        id: this.generateNodeId(),
        type: nodeType,
        location: this.getTokenLocation(literalToken),
        children: [],
        symbolReferences: [],
        data: { value: literalToken.value }
      };
    }

    this.error(`Unexpected token '${token.value}'`, token);
    return this.createErrorNode(NodeType.UNKNOWN, this.getTokenLocation(token));
  }

  /**
   * Parse a block of statements
   */
  private parseBlock(): CrystalNode {
    const startToken = this.peek();
    const statements: CrystalNode[] = [];

    // If we don't see an immediate end, parse statements
    while (!this.check(TokenType.END) && !this.check(TokenType.ELSIF) && !this.check(TokenType.ELSE) && !this.isAtEnd()) {
      const statement = this.parseStatement();
      if (statement) {
        statements.push(statement);
      }
    }

    // Consume the 'end' token if present
    const endToken = this.peek();
    if (this.check(TokenType.END)) {
      this.advance();
    }

    return this.createBlockNode(
      this.getTokenLocation(startToken),
      statements
    );
  }

  /**
   * Parse expression statement
   */
  private parseExpressionStatement(): CrystalNode {
    const expr = this.parseExpression();

    return {
      id: this.generateNodeId(),
      type: NodeType.EMPTY_STATEMENT, // Temporary, will be refined
      location: expr.location,
      children: [expr],
      symbolReferences: [],
      data: {}
    };
  }

  /**
   * Helper methods
   */

  private match(type: TokenType): boolean {
    if (this.check(type)) {
      this.advance();
      return true;
    }
    return false;
  }

  private check(type: TokenType): boolean {
    if (this.isAtEnd()) return false;
    return this.peek().type === type;
  }

  private advance(): CrystalToken {
    if (!this.isAtEnd()) this.state.current++;
    return this.previous();
  }

  private isAtEnd(): boolean {
    return this.peek().type === TokenType.EOF;
  }

  private peek(): CrystalToken {
    return this.state.tokens[this.state.current];
  }

  private previous(): CrystalToken {
    return this.state.tokens[this.state.current - 1];
  }

  private consume(type: TokenType, message: string): CrystalToken {
    if (this.check(type)) return this.advance();

    const errorToken = this.peek();
    this.error(message, errorToken);
    return errorToken;
  }

  private error(message: string, token: CrystalToken): void {
    this.state.errors.push({
      message: `${message} at line ${token.line + 1}, column ${token.column + 1}`,
      location: this.getTokenLocation(token),
      severity: 'error'
    });
  }

  private createErrorNode(nodeType: NodeType, location: Range): CrystalNode {
    return {
      id: this.generateNodeId(),
      type: nodeType,
      location,
      children: [],
      symbolReferences: [],
      data: { isError: true }
    };
  }

  private createBlockNode(location: Range, statements: CrystalNode[]): CrystalNode {
    return {
      id: this.generateNodeId(),
      type: NodeType.BLOCK,
      location,
      children: statements,
      symbolReferences: [],
      data: {}
    };
  }

  private getTokenLocation(token: CrystalToken): Range {
    return {
      start: { line: token.line, column: token.column, index: token.index },
      end: { line: token.line, column: token.column + token.value.length, index: token.index + token.value.length }
    };
  }

  private generateNodeId(): string {
    return `node_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private getEndLocation(): Location {
    const lastToken = this.state.tokens[this.state.tokens.length - 1];
    return {
      line: lastToken.line,
      column: lastToken.column + lastToken.value.length,
      index: lastToken.index + lastToken.value.length
    };
  }

  private countNodes(node: CrystalNode): number {
    let count = 1;
    for (const child of node.children) {
      count += this.countNodes(child);
    }
    return count;
  }

  private calculateDepth(node: CrystalNode): number {
    if (node.children.length === 0) {
      return 1;
    }
    return 1 + Math.max(...node.children.map(child => this.calculateDepth(child)));
  }

  // Placeholder implementations for complex parsing scenarios
  private parseStructDefinition(): CrystalNode { /* Implementation similar to class */ return this.createErrorNode(NodeType.STRUCT_DEFINITION, { start: { line: 0, column: 0, index: 0 }, end: { line: 0, column: 0, index: 0 } }); }
  private parseWhileStatement(): CrystalNode { /* Implementation */ return this.createErrorNode(NodeType.WHILE_STATEMENT, { start: { line: 0, column: 0, index: 0 }, end: { line: 0, column: 0, index: 0 } }); }
  private parseForStatement(): CrystalNode { /* Implementation */ return this.createErrorNode(NodeType.FOR_STATEMENT, { start: { line: 0, column: 0, index: 0 }, end: { line: 0, column: 0, index: 0 } }); }
  private parseUntilStatement(): CrystalNode { /* Implementation */ return this.createErrorNode(NodeType.UNTIL_STATEMENT, { start: { line: 0, column: 0, index: 0 }, end: { line: 0, column: 0, index: 0 } }); }
  private parseBeginBlock(): CrystalNode { /* Implementation */ return this.createErrorNode(NodeType.BEGIN_BLOCK, { start: { line: 0, column: 0, index: 0 }, end: { line: 0, column: 0, index: 0 } }); }
  private parseReturnStatement(): CrystalNode { /* Implementation */ return this.createErrorNode(NodeType.RETURN, { start: { line: 0, column: 0, index: 0 }, end: { line: 0, column: 0, index: 0 } }); }
  private parseNextStatement(): CrystalNode { /* Implementation */ return this.createErrorNode(NodeType.NEXT, { start: { line: 0, column: 0, index: 0 }, end: { line: 0, column: 0, index: 0 } }); }
  private parseBreakStatement(): CrystalNode { /* Implementation */ return this.createErrorNode(NodeType.BREAK, { start: { line: 0, column: 0, index: 0 }, end: { line: 0, column: 0, index: 0 } }); }
  private parseYieldStatement(): CrystalNode { /* Implementation */ return this.createErrorNode(NodeType.YIELD, { start: { line: 0, column: 0, index: 0 }, end: { line: 0, column: 0, index: 0 } }); }
  private parseParameters(): CrystalNode[] { /* Implementation */ return []; }
  private parseGenericParameters(): CrystalNode[] { /* Implementation */ return []; }
  private parseArguments(): CrystalNode[] { /* Implementation */ return []; }
  private parseTypeExpression(): CrystalNode { /* Implementation */ return this.createErrorNode(NodeType.TYPE_ANNOTATION, { start: { line: 0, column: 0, index: 0 }, end: { line: 0, column: 0, index: 0 } }); }
  private parseWhenPatterns(): CrystalNode[] { /* Implementation */ return []; }
}

/**
 * Convenience function to parse Crystal code
 */
export function parseCrystal(code: string, options?: ParseOptions): CrystalAST {
  const parser = new CrystalParser(code, options);
  return parser.parse();
}