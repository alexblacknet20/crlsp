/**
 * ECR Template Completion Provider for Crystal Language Server
 * Provides intelligent completion for Embedded Crystal (ECR) templates
 */

import { CompletionItem } from './completion-engine';
import { CompletionContext } from '../lsp/completion';
import { CrystalNode, NodeType, Position, Range } from '../../types/crystal';

export interface ECRCompletionOptions {
  enableOutputTypeInference?: boolean;
  enableVariableTracking?: boolean;
  includeHTMLTags?: boolean;
  includeCrystalFragments?: boolean;
  maxResults?: number;
}

export interface ECRContext {
  isInsideCrystalCode: boolean;
  isInsideOutput: boolean;
  currentFragment: string;
  availableVariables: string[];
  outputType?: string;
  templateType: 'html' | 'text' | 'json' | 'xml';
  nestingLevel: number;
}

export interface ECRVariable {
  name: string;
  type: string;
  isInstanceVar: boolean;
  isLocalVar: boolean;
  scope: string;
  position: Position;
}

export interface ECRFragment {
  type: 'output' | 'crystal' | 'control';
  content: string;
  range: Range;
  variables: ECRVariable[];
}

export class ECRCompletionProvider {
  private options: Required<ECRCompletionOptions>;

  constructor(options: ECRCompletionOptions = {}) {
    this.options = {
      enableOutputTypeInference: options.enableOutputTypeInference !== false,
      enableVariableTracking: options.enableVariableTracking !== false,
      includeHTMLTags: options.includeHTMLTags !== false,
      includeCrystalFragments: options.includeCrystalFragments !== false,
      maxResults: options.maxResults || 50
    };
  }

  /**
   * Get completions for ECR template context
   */
  getCompletions(document: any, context: CompletionContext): CompletionItem[] {
    const ecrContext = this.analyzeECRContext(document, context.position);
    const completions: CompletionItem[] = [];

    if (ecrContext.isInsideCrystalCode) {
      // Crystal code completions
      completions.push(...this.getCrystalCodeCompletions(ecrContext));
    } else {
      // Template completions
      completions.push(...this.getTemplateCompletions(ecrContext));
    }

    // ECR-specific completions
    completions.push(...this.getECRSpecificCompletions(ecrContext));

    return completions.slice(0, this.options.maxResults);
  }

  /**
   * Get completions for Crystal code fragments
   */
  getCrystalCodeCompletions(ecrContext: ECRContext): CompletionItem[] {
    const completions: CompletionItem[] = [];

    // ECR-specific Crystal methods and variables
    completions.push(...this.getECRVariableCompletions(ecrContext));

    // Crystal control structures for ECR
    completions.push(...this.getECRControlCompletions(ecrContext));

    // Output helpers
    completions.push(...this.getOutputHelperCompletions(ecrContext));

    return completions;
  }

  /**
   * Get completions for template sections
   */
  getTemplateCompletions(ecrContext: ECRContext): CompletionItem[] {
    const completions: CompletionItem[] = [];

    // HTML tag completions
    if (this.options.includeHTMLTags) {
      completions.push(...this.getHTMLTagCompletions(ecrContext));
    }

    // Template expression completions
    completions.push(...this.getTemplateExpressionCompletions(ecrContext));

    return completions;
  }

  /**
   * Get ECR-specific completions
   */
  getECRSpecificCompletions(ecrContext: ECRContext): CompletionItem[] {
    const completions: CompletionItem[] = [];

    // ECR control tags
    completions.push(
      {
        label: '<%= %>',
        kind: 'snippet',
        detail: 'ECR output expression',
        documentation: 'Outputs the result of a Crystal expression as a string.',
        insertText: '<%= ${1:expression} %>',
        priority: 3,
        relevance: 0.9,
        source: 'ecr',
        data: {
          type: 'ecr_output',
          syntax: '<%= %>'
        }
      },
      {
        label: '<% %>',
        kind: 'snippet',
        detail: 'ECR code block',
        documentation: 'Executes Crystal code without outputting anything.',
        insertText: '<% ${1:code} %>',
        priority: 3,
        relevance: 0.8,
        source: 'ecr',
        data: {
          type: 'ecr_code',
          syntax: '<% %>'
        }
      },
      {
        label: '<%# %>',
        kind: 'snippet',
        detail: 'ECR if block',
        documentation: 'Conditional block that outputs content if the condition is true.',
        insertText: '<%# if ${1:condition} %>\n  ${2:content}\n<% end %>',
        priority: 3,
        relevance: 0.8,
        source: 'ecr',
        data: {
          type: 'ecr_if',
          syntax: '<%# %>'
        }
      },
      {
        label: '<%# %>',
        kind: 'snippet',
        detail: 'ECR unless block',
        documentation: 'Conditional block that outputs content if the condition is false.',
        insertText: '<%# unless ${1:condition} %>\n  ${2:content}\n<% end %>',
        priority: 3,
        relevance: 0.8,
        source: 'ecr',
        data: {
          type: 'ecr_unless',
          syntax: '<%# %>'
        }
      },
      {
        label: '<%# %>',
        kind: 'snippet',
        detail: 'ECR each block',
        documentation: 'Iterates over a collection and outputs content for each item.',
        insertText: '<%# ${1:collection}.each do |${2:item}| %>\n  ${3:content}\n<% end %>',
        priority: 3,
        relevance: 0.8,
        source: 'ecr',
        data: {
          type: 'ecr_each',
          syntax: '<%# %>'
        }
      }
    );

    // ECR comment
    completions.push({
      label: '<%# %>',
      kind: 'snippet',
      detail: 'ECR comment',
      documentation: 'Comment that is not included in the output.',
      insertText: '<%# ${1:comment} %>',
      priority: 2,
      relevance: 0.7,
      source: 'ecr',
      data: {
        type: 'ecr_comment',
        syntax: '<%# %>'
      }
    });

    return completions;
  }

  /**
   * Analyze ECR context from document and position
   */
  private analyzeECRContext(document: any, position: Position): ECRContext {
    const lines = document.content.split('\n');
    const lineIndex = position.line;
    const lineContent = lines[lineIndex] || '';
    const textUpToCursor = lineContent.substring(0, position.character);

    // Check if inside ECR tag
    const ecrState = this.getECRState(textUpToCursor, lines, lineIndex, position.character);

    return {
      isInsideCrystalCode: ecrState.type === 'crystal',
      isInsideOutput: ecrState.type === 'output',
      currentFragment: ecrState.currentFragment,
      availableVariables: ecrState.variables,
      outputType: ecrState.outputType,
      templateType: this.inferTemplateType(document),
      nestingLevel: ecrState.nestingLevel
    };
  }

  /**
   * Get current ECR state at position
   */
  private getECRState(textUpToCursor: string, lines: string[], lineIndex: number, charIndex: number): {
    type: 'crystal' | 'output' | 'text';
    currentFragment: string;
    variables: string[];
    outputType?: string;
    nestingLevel: number;
  } {
    // This is a simplified parser for ECR state
    // In practice, you'd want a more robust parser

    let type: 'crystal' | 'output' | 'text' = 'text';
    let nestingLevel = 0;
    let currentFragment = '';
    const variables: string[] = [];

    // Scan backwards from cursor to find ECR state
    for (let i = textUpToCursor.length - 1; i >= 0; i--) {
      const char = textUpToCursor[i];
      const twoChars = textUpToCursor.substring(i - 1, i + 1);
      const threeChars = i >= 2 ? textUpToCursor.substring(i - 2, i + 1) : '';

      if (threeChars === '<%#' || threeChars === '<% ') {
        // Opening ECR tag
        nestingLevel++;
        if (threeChars === '<% ') {
          type = 'crystal';
        } else {
          type = 'output';
        }
        currentFragment = '';
        break;
      } else if (twoChars === '%>') {
        // Closing ECR tag
        if (nestingLevel > 0) {
          nestingLevel--;
        } else {
          type = 'text';
          currentFragment = '';
        }
        break;
      } else if (char === '<' && i < textUpToCursor.length - 1) {
        // Potential start of ECR tag
        const remainingText = textUpToCursor.substring(i);
        if (remainingText.startsWith('<%') || remainingText.startsWith('<%#')) {
          // Inside an ECR tag
          if (remainingText.includes('%>')) {
            // Tag is closed
            type = 'text';
          } else {
            // Tag is open
            type = remainingText.includes('<% ') ? 'crystal' : 'output';
          }
          currentFragment = remainingText.substring(2);
          break;
        }
      }
    }

    // Extract variables from Crystal code (simplified)
    if (type === 'crystal' && currentFragment) {
      variables.push(...this.extractVariablesFromFragment(currentFragment));
    }

    return {
      type,
      currentFragment,
      variables,
      nestingLevel,
      outputType: undefined
    };
  }

  /**
   * Extract variable names from Crystal code fragment
   */
  private extractVariablesFromFragment(fragment: string): string[] {
    const variables: string[] = [];

    // Simple regex to find variable names
    const variablePattern = /@(\w+)|\$[a-zA-Z_]\w*|(\w+)\s*[=:]/g;
    let match;

    while ((match = variablePattern.exec(fragment)) !== null) {
      if (match[1]) {
        // Instance variable (@var)
        variables.push(match[1]);
      } else if (match[2]) {
        // Global variable ($var) or assignment
        variables.push(match[2]);
      }
    }

    return [...new Set(variables)]; // Remove duplicates
  }

  /**
   * Infer template type from document content
   */
  private inferTemplateType(document: any): 'html' | 'text' | 'json' | 'xml' {
    const content = document.content.toLowerCase();

    if (content.includes('<!doctype html') || content.includes('<html')) {
      return 'html';
    } else if (content.includes('{') && content.includes('}')) {
      return 'json';
    } else if (content.includes('<?xml')) {
      return 'xml';
    }

    return 'text';
  }

  /**
   * Get ECR variable completions
   */
  private getECRVariableCompletions(ecrContext: ECRContext): CompletionItem[] {
    const completions: CompletionItem[] = [];

    // Instance variables
    for (const variable of ecrContext.availableVariables) {
      if (variable.startsWith('@')) {
        completions.push({
          label: variable,
          kind: 'field',
          detail: 'Instance variable',
          documentation: `Instance variable \`${variable}\` available in the template context.`,
          insertText: variable,
          priority: 2,
          relevance: 0.9,
          source: 'ecr',
          data: {
            type: 'ecr_variable',
            variableType: 'instance',
            name: variable
          }
        });
      } else if (variable.startsWith('$')) {
        completions.push({
          label: variable,
          kind: 'variable',
          detail: 'Global variable',
          documentation: `Global variable \`${variable}\` available in the template context.`,
          insertText: variable,
          priority: 2,
          relevance: 0.8,
          source: 'ecr',
          data: {
            type: 'ecr_variable',
            variableType: 'global',
            name: variable
          }
        });
      }
    }

    // Common ECR helper methods
    completions.push(
      {
        label: 'render',
        kind: 'method',
        detail: 'Render partial template',
        documentation: 'Renders a partial template with the given local variables.',
        insertText: 'render("${1:partial}", ${2:locals})',
        priority: 2,
        relevance: 0.7,
        source: 'ecr',
        data: {
          type: 'ecr_method',
          methodName: 'render'
        }
      },
      {
        label: 'content_tag',
        kind: 'method',
        detail: 'Content tag helper',
        documentation: 'Outputs content using a content tag if available.',
        insertText: 'content_tag("${1:name}")',
        priority: 2,
        relevance: 0.6,
        source: 'ecr',
        data: {
          type: 'ecr_method',
          methodName: 'content_tag'
        }
      }
    );

    return completions;
  }

  /**
   * Get ECR control structure completions
   */
  private getECRControlCompletions(ecrContext: ECRContext): CompletionItem[] {
    const completions: CompletionItem[] = [];

    // Control structures
    completions.push(
      {
        label: 'if',
        kind: 'keyword',
        detail: 'ECR if condition',
        documentation: 'Conditional block - outputs content if condition is true.',
        insertText: '<% if ${1:condition} %>',
        priority: 2,
        relevance: 0.8,
        source: 'ecr',
        data: {
          type: 'ecr_control',
          controlType: 'if'
        }
      },
      {
        label: 'unless',
        kind: 'keyword',
        detail: 'ECR unless condition',
        documentation: 'Conditional block - outputs content if condition is false.',
        insertText: '<% unless ${1:condition} %>',
        priority: 2,
        relevance: 0.8,
        source: 'ecr',
        data: {
          type: 'ecr_control',
          controlType: 'unless'
        }
      },
      {
        label: 'else',
        kind: 'keyword',
        detail: 'ECR else block',
        documentation: 'Else block for conditional statements.',
        insertText: '<% else %>',
        priority: 2,
        relevance: 0.7,
        source: 'ecr',
        data: {
          type: 'ecr_control',
          controlType: 'else'
        }
      },
      {
        label: 'elsif',
        kind: 'keyword',
        detail: 'ECR elsif block',
        documentation: 'Elsif block for conditional statements.',
        insertText: '<% elsif ${1:condition} %>',
        priority: 2,
        relevance: 0.7,
        source: 'ecr',
        data: {
          type: 'ecr_control',
          controlType: 'elsif'
        }
      },
      {
        label: 'case',
        kind: 'keyword',
        detail: 'ECR case statement',
        documentation: 'Case statement for multiple condition checking.',
        insertText: '<% case ${1:expression} %>\n<% when ${2:value} %>\n  ${3:content}\n<% end %>',
        priority: 2,
        relevance: 0.7,
        source: 'ecr',
        data: {
          type: 'ecr_control',
          controlType: 'case'
        }
      },
      {
        label: 'when',
        kind: 'keyword',
        detail: 'ECR when clause',
        documentation: 'When clause for case statements.',
        insertText: '<% when ${1:value} %>',
        priority: 2,
        relevance: 0.7,
        source: 'ecr',
        data: {
          type: 'ecr_control',
          controlType: 'when'
        }
      },
      {
        label: 'each',
        kind: 'keyword',
        detail: 'ECR each loop',
        documentation: 'Iterates over a collection and outputs content for each item.',
        insertText: '<% ${1:collection}.each do |${2:item}| %>\n  ${3:content}\n<% end %>',
        priority: 2,
        relevance: 0.8,
        source: 'ecr',
        data: {
          type: 'ecr_control',
          controlType: 'each'
        }
      },
      {
        label: 'for',
        kind: 'keyword',
        detail: 'ECR for loop',
        documentation: 'For loop with range or collection iteration.',
        insertText: '<% for ${1:item} in ${2:collection} %>\n  ${3:content}\n<% end %>',
        priority: 2,
        relevance: 0.8,
        source: 'ecr',
        data: {
          type: 'ecr_control',
          controlType: 'for'
        }
      },
      {
        label: 'while',
        kind: 'keyword',
        detail: 'ECR while loop',
        documentation: 'While loop that continues while condition is true.',
        insertText: '<% while ${1:condition} %>\n  ${2:content}\n<% end %>',
        priority: 2,
        relevance: 0.7,
        source: 'ecr',
        data: {
          type: 'ecr_control',
          controlType: 'while'
        }
      },
      {
        label: 'until',
        kind: 'keyword',
        detail: 'ECR until loop',
        documentation: 'Until loop that continues until condition is true.',
        insertText: '<% until ${1:condition} %>\n  ${2:content}\n<% end %>',
        priority: 2,
        relevance: 0.7,
        source: 'ecr',
        data: {
          type: 'ecr_control',
          controlType: 'until'
        }
      },
      {
        label: 'break',
        kind: 'keyword',
        detail: 'ECR break statement',
        documentation: 'Breaks out of the current loop.',
        insertText: '<% break %>',
        priority: 2,
        relevance: 0.6,
        source: 'ecr',
        data: {
          type: 'ecr_control',
          controlType: 'break'
        }
      },
      {
        label: 'next',
        kind: 'keyword',
        detail: 'ECR next statement',
        documentation: 'Skips to the next iteration of the loop.',
        insertText: '<% next %>',
        priority: 2,
        relevance: 0.6,
        source: 'ecr',
        data: {
          type: 'ecr_control',
          controlType: 'next'
        }
      }
    );

    return completions;
  }

  /**
   * Get output helper completions
   */
  private getOutputHelperCompletions(ecrContext: ECRContext): CompletionItem[] {
    const completions: CompletionItem[] = [];

    // Common output methods
    completions.push(
      {
        label: 'json',
        kind: 'function',
        detail: 'JSON output helper',
        documentation: 'Outputs JSON representation of an object.',
        insertText: '${1:object}.to_json',
        priority: 2,
        relevance: 0.7,
        source: 'ecr',
        data: {
          type: 'ecr_output_helper',
          methodName: 'to_json'
        }
      },
      {
        label: 'inspect',
        kind: 'function',
        detail: 'Debug output helper',
        documentation: 'Outputs debug representation of an object.',
        insertText: '${1:object}.inspect',
        priority: 2,
        relevance: 0.7,
        source: 'ecr',
        data: {
          type: 'ecr_output_helper',
          methodName: 'inspect'
        }
      },
      {
        label: 'pluralize',
        kind: 'function',
        detail: 'Pluralization helper',
        documentation: 'Returns plural form of a string.',
        insertText: '${1:string}.pluralize',
        priority: 2,
        relevance: 0.6,
        source: 'ecr',
        data: {
          type: 'ecr_output_helper',
          methodName: 'pluralize'
        }
      },
      {
        label: 'camelize',
        kind: 'function',
        detail: 'Camel case helper',
        documentation: 'Converts string to camel case.',
        insertText: '${1:string}.camelize',
        priority: 2,
        relevance: 0.6,
        source: 'ecr',
        data: {
          type: 'ecr_output_helper',
          methodName: 'camelize'
        }
      },
      {
        label: 'underscore',
        kind: 'function',
        detail: 'Snake case helper',
        documentation: 'Converts string to snake case.',
        insertText: '${1:string}.underscore',
        priority: 2,
        relevance: 0.6,
        source: 'ecr',
        data: {
          type: 'ecr_output_helper',
          methodName: 'underscore'
        }
      },
      {
        label: 'upcase',
        kind: 'function',
        detail: 'Uppercase helper',
        documentation: 'Converts string to uppercase.',
        insertText: '${1:string}.upcase',
        priority: 2,
        relevance: 0.6,
        source: 'ecr',
        data: {
          type: 'ecr_output_helper',
          methodName: 'upcase'
        }
      },
      {
        label: 'downcase',
        kind: 'function',
        detail: 'Lowercase helper',
        documentation: 'Converts string to lowercase.',
        insertText: '${1:string}.downcase',
        priority: 2,
        relevance: 0.6,
        source: 'ecr',
        data: {
          type: 'ecr_output_helper',
          methodName: 'downcase'
        }
      }
    );

    return completions;
  }

  /**
   * Get HTML tag completions
   */
  private getHTMLTagCompletions(ecrContext: ECRContext): CompletionItem[] {
    if (ecrContext.templateType !== 'html') {
      return [];
    }

    const completions: CompletionItem[] = [];

    // Common HTML tags
    const htmlTags = [
      'div', 'span', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'ul', 'ol', 'li', 'dl', 'dt', 'dd',
      'table', 'thead', 'tbody', 'tr', 'th', 'td',
      'form', 'input', 'button', 'select', 'option', 'textarea',
      'a', 'img', 'br', 'hr', 'link', 'script', 'style', 'meta'
    ];

    for (const tag of htmlTags) {
      completions.push({
        label: `<${tag}>`,
        kind: 'snippet',
        detail: `HTML ${tag} tag`,
        documentation: `HTML ${tag} element.`,
        insertText: `<${tag}>$0</${tag}>`,
        priority: 1,
        relevance: 0.5,
        source: 'ecr',
        data: {
          type: 'ecr_html_tag',
          tagName: tag
        }
      });
    }

    // HTML attributes
    const htmlAttributes = [
      { name: 'class', description: 'CSS class names' },
      { name: 'id', description: 'Unique identifier' },
      { name: 'style', description: 'Inline CSS styles' },
      { name: 'href', description: 'Link URL' },
      { name: 'src', description: 'Source URL' },
      { name: 'alt', description: 'Alternative text' },
      { name: 'title', description: 'Tooltip text' },
      { name: 'data-*', description: 'Custom data attributes' }
    ];

    for (const attr of htmlAttributes) {
      completions.push({
        label: attr.name,
        kind: 'field',
        detail: `HTML ${attr.name} attribute`,
        documentation: attr.description,
        insertText: `${attr.name}="${1:value}"`,
        priority: 1,
        relevance: 0.4,
        source: 'ecr',
        data: {
          type: 'ecr_html_attribute',
          attributeName: attr.name
        }
      });
    }

    return completions;
  }

  /**
   * Get template expression completions
   */
  private getTemplateExpressionCompletions(ecrContext: ECRContext): CompletionItem[] {
    const completions: CompletionItem[] = [];

    // Template expressions
    completions.push(
      {
        label: 'date',
        kind: 'function',
        detail: 'Current date helper',
        documentation: 'Outputs the current date/time.',
        insertText: 'Time.now.to_s("%Y-%m-%d")',
        priority: 2,
        relevance: 0.6,
        source: 'ecr',
        data: {
          type: 'ecr_template_function',
          functionName: 'date'
        }
      },
      {
        label: 'now',
        kind: 'function',
        detail: 'Current time helper',
        documentation: 'Outputs the current time.',
        insertText: 'Time.now.to_s("%H:%M")',
        priority: 2,
        relevance: 0.6,
        source: 'ecr',
        data: {
          type: 'ecr_template_function',
          functionName: 'now'
        }
      }
    );

    return completions;
  }
}