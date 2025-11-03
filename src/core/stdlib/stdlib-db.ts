/**
 * Standard Library Database for Crystal Language Server
 * Provides comprehensive information about Crystal standard library types and methods
 */

export interface StdlibType {
  name: string;
  module: string;
  kind: 'class' | 'struct' | 'module' | 'enum';
  documentation?: string;
  methods: StdlibMethod[];
  constants: StdlibConstant[];
  inherits?: string[];
  includes?: string[];
  extends?: string;
  examples?: string[];
  seeAlso?: string[];
}

export interface StdlibMethod {
  name: string;
  signature: string;
  parameters: StdlibParameter[];
  returnType?: string;
  documentation?: string;
  examples?: string[];
  isClassMethod?: boolean;
  isInstanceMethod?: boolean;
  isPrivate?: boolean;
  isDeprecated?: boolean;
  source?: string;
  overloadIndex?: number;
}

export interface StdlibParameter {
  name: string;
  type?: string;
  defaultValue?: string;
  description?: string;
  isOptional?: boolean;
  isSplat?: boolean;
  isBlock?: boolean;
}

export interface StdlibConstant {
  name: string;
  type: string;
  value: string;
  documentation?: string;
}

export interface StdlibSearchOptions {
  includePrivate?: boolean;
  includeDeprecated?: boolean;
  types?: string[];
  modules?: string[];
  kind?: string[];
}

export interface StdlibSearchResult {
  types: StdlibType[];
  methods: StdlibMethod[];
  constants: StdlibConstant[];
  total: number;
  query: string;
  options: StdlibSearchOptions;
}

export class StdlibDatabase {
  private types = new Map<string, StdlibType>();
  private methods = new Map<string, StdlibMethod[]>();
  private constants = new Map<string, StdlibConstant>();
  private aliases = new Map<string, string>();
  private isLoaded = false;

  constructor() {
    this.initializeBuiltinTypes();
  }

  /**
   * Initialize the database with built-in types
   */
  async initialize(): Promise<void> {
    if (this.isLoaded) {
      return;
    }

    console.log('[StdlibDB] Initializing standard library database...');

    await this.loadCoreTypes();
    await this.loadCommonTypes();
    await this.loadExtendedTypes();

    this.isLoaded = true;
    console.log(`[StdlibDB] Loaded ${this.types.size} types, ${this.getTotalMethods()} methods`);
  }

  /**
   * Search the standard library
   */
  search(query: string, options: StdlibSearchOptions = {}): StdlibSearchResult {
    const opts: Required<StdlibSearchOptions> = {
      includePrivate: options.includePrivate || false,
      includeDeprecated: options.includeDeprecated || false,
      types: options.types || [],
      modules: options.modules || [],
      kind: options.kind || []
    };

    const normalizedQuery = query.toLowerCase();
    const results: StdlibSearchResult = {
      types: [],
      methods: [],
      constants: [],
      total: 0,
      query,
      options: opts
    };

    // Search types
    for (const [name, type] of this.types) {
      if (this.matchesSearchCriteria(type, normalizedQuery, opts)) {
        results.types.push(type);
      }
    }

    // Search methods
    for (const [name, methods] of this.methods) {
      for (const method of methods) {
        if (this.matchesSearchCriteria(method, normalizedQuery, opts)) {
          results.methods.push(method);
        }
      }
    }

    // Search constants
    for (const [name, constant] of this.constants) {
      if (this.matchesSearchCriteria(constant, normalizedQuery, opts)) {
        results.constants.push(constant);
      }
    }

    results.total = results.types.length + results.methods.length + results.constants.length;
    return results;
  }

  /**
   * Look up a type by name
   */
  lookupType(name: string): StdlibType | undefined {
    // Check aliases first
    const actualName = this.aliases.get(name) || name;
    return this.types.get(actualName);
  }

  /**
   * Look up a method by name
   */
  lookupMethod(name: string, receiverType?: string): StdlibMethod[] {
    if (receiverType) {
      const type = this.lookupType(receiverType);
      return type ? type.methods.filter(m => m.name === name) : [];
    }

    return this.methods.get(name) || [];
  }

  /**
   * Get methods for a type
   */
  getMethodsForType(typeName: string, methodName?: string): StdlibMethod[] {
    const type = this.lookupType(typeName);
    if (!type) {
      return [];
    }

    let methods = type.methods;

    if (methodName) {
      methods = methods.filter(m => m.name === methodName);
    }

    return methods;
  }

  /**
   * Get all types
   */
  getAllTypes(): StdlibType[] {
    return Array.from(this.types.values());
  }

  /**
   * Get types by kind
   */
  getTypesByKind(kind: StdlibType['kind']): StdlibType[] {
    return this.getAllTypes().filter(type => type.kind === kind);
  }

  /**
   * Get types by module
   */
  getTypesByModule(module: string): StdlibType[] {
    return this.getAllTypes().filter(type => type.module === module);
  }

  /**
   * Get database statistics
   */
  getStats(): {
    totalTypes: number;
    totalMethods: number;
    totalConstants: number;
    typesByKind: Record<string, number>;
    modules: string[];
    isLoaded: boolean;
  } {
    const typesByKind: Record<string, number> = {};
    const modules = new Set<string>();

    for (const type of this.types.values()) {
      typesByKind[type.kind] = (typesByKind[type.kind] || 0) + 1;
      modules.add(type.module);
    }

    return {
      totalTypes: this.types.size,
      totalMethods: this.getTotalMethods(),
      totalConstants: this.constants.size,
      typesByKind,
      modules: Array.from(modules),
      isLoaded: this.isLoaded
    };
  }

  /**
   * Add a custom type to the database
   */
  addType(type: StdlibType): void {
    this.types.set(type.name, type);

    // Index methods
    for (const method of type.methods) {
      if (!this.methods.has(method.name)) {
        this.methods.set(method.name, []);
      }
      this.methods.get(method.name)!.push(method);
    }

    // Index constants
    for (const constant of type.constants) {
      this.constants.set(constant.name, constant);
    }
  }

  /**
   * Add an alias for a type
   */
  addAlias(alias: string, actualName: string): void {
    this.aliases.set(alias, actualName);
  }

  /**
   * Clear the database
   */
  clear(): void {
    this.types.clear();
    this.methods.clear();
    this.constants.clear();
    this.aliases.clear();
    this.isLoaded = false;
  }

  /**
   * Private helper methods
   */

  private async loadCoreTypes(): Promise<void> {
    // Load fundamental Crystal types

    // String
    this.addType({
      name: 'String',
      module: 'core',
      kind: 'class',
      documentation: 'String class provides methods and functionality for working with text data.',
      methods: [
        {
          name: 'new',
          signature: 'new(capacity = 64)',
          parameters: [
            { name: 'capacity', type: 'Int32', defaultValue: '64', description: 'Initial capacity of the string buffer' }
          ],
          returnType: 'String',
          documentation: 'Creates a new empty string with the given capacity.',
          isClassMethod: true,
          isInstanceMethod: false
        },
        {
          name: 'size',
          signature: 'size',
          parameters: [],
          returnType: 'Int32',
          documentation: 'Returns the number of characters in the string.',
          isClassMethod: false,
          isInstanceMethod: true
        },
        {
          name: 'upcase',
          signature: 'upcase',
          parameters: [],
          returnType: 'String',
          documentation: 'Returns a new string with all characters converted to uppercase.',
          isClassMethod: false,
          isInstanceMethod: true
        },
        {
          name: 'downcase',
          signature: 'downcase',
          parameters: [],
          returnType: 'String',
          documentation: 'Returns a new string with all characters converted to lowercase.',
          isClassMethod: false,
          isInstanceMethod: true
        },
        {
          name: 'split',
          signature: 'split(separator, limit = nil)',
          parameters: [
            { name: 'separator', type: 'String | Char | Regex', description: 'The separator to split on' },
            { name: 'limit', type: 'Int32?', defaultValue: 'nil', description: 'Maximum number of splits' }
          ],
          returnType: 'Array(String)',
          documentation: 'Splits the string by the separator and returns an array of substrings.',
          isClassMethod: false,
          isInstanceMethod: true
        }
      ],
      constants: []
    });

    // Array
    this.addType({
      name: 'Array',
      module: 'core',
      kind: 'class',
      documentation: 'Array class provides a dynamically-sized array implementation.',
      methods: [
        {
          name: 'new',
          signature: 'new(size = 0, value = nil)',
          parameters: [
            { name: 'size', type: 'Int32', defaultValue: '0', description: 'Initial size of the array' },
            { name: 'value', type: 'T?', defaultValue: 'nil', description: 'Value to fill the array with' }
          ],
          returnType: 'Array(T)',
          documentation: 'Creates a new array with the given size and initial value.',
          isClassMethod: true,
          isInstanceMethod: false
        },
        {
          name: 'size',
          signature: 'size',
          parameters: [],
          returnType: 'Int32',
          documentation: 'Returns the number of elements in the array.',
          isClassMethod: false,
          isInstanceMethod: true
        },
        {
          name: 'push',
          signature: 'push(value : T)',
          parameters: [
            { name: 'value', type: 'T', description: 'Value to add to the array' }
          ],
          returnType: 'self',
          documentation: 'Adds a value to the end of the array.',
          isClassMethod: false,
          isInstanceMethod: true
        },
        {
          name: 'pop',
          signature: 'pop',
          parameters: [],
          returnType: 'T?',
          documentation: 'Removes and returns the last element of the array.',
          isClassMethod: false,
          isInstanceMethod: true
        },
        {
          name: 'each',
          signature: 'each(&block)',
          parameters: [
            { name: 'block', type: 'T -> U', isBlock: true, description: 'Block to execute for each element' }
          ],
          returnType: 'self',
          documentation: 'Calls the given block for each element in the array.',
          isClassMethod: false,
          isInstanceMethod: true
        }
      ],
      constants: []
    });

    // Hash
    this.addType({
      name: 'Hash',
      module: 'core',
      kind: 'class',
      documentation: 'Hash class provides a key-value mapping data structure.',
      methods: [
        {
          name: 'new',
          signature: 'new(default_value = nil, &block)',
          parameters: [
            { name: 'default_value', type: 'V?', defaultValue: 'nil', description: 'Default value for missing keys' },
            { name: 'block', type: 'K -> V', isBlock: true, description: 'Block to compute default values' }
          ],
          returnType: 'Hash(K, V)',
          documentation: 'Creates a new hash with optional default value or block.',
          isClassMethod: true,
          isInstanceMethod: false
        },
        {
          name: 'size',
          signature: 'size',
          parameters: [],
          returnType: 'Int32',
          documentation: 'Returns the number of key-value pairs in the hash.',
          isClassMethod: false,
          isInstanceMethod: true
        },
        {
          name: '[]',
          signature: '[](key)',
          parameters: [
            { name: 'key', type: 'K', description: 'Key to look up' }
          ],
          returnType: 'V?',
          documentation: 'Returns the value associated with the given key, or nil if not found.',
          isClassMethod: false,
          isInstanceMethod: true
        },
        {
          name: '[]=',
          signature: '[]=(key, value)',
          parameters: [
            { name: 'key', type: 'K', description: 'Key to set' },
            { name: 'value', type: 'V', description: 'Value to set' }
          ],
          returnType: 'V',
          documentation: 'Sets the value for the given key and returns it.',
          isClassMethod: false,
          isInstanceMethod: true
        },
        {
          name: 'keys',
          signature: 'keys',
          parameters: [],
          returnType: 'Array(K)',
          documentation: 'Returns an array of all keys in the hash.',
          isClassMethod: false,
          isInstanceMethod: true
        }
      ],
      constants: []
    });

    // Numeric types
    this.addNumericTypes();
  }

  private async loadCommonTypes(): Promise<void> {
    // File and I/O types
    this.addType({
      name: 'File',
      module: 'file',
      kind: 'class',
      documentation: 'File class provides methods for working with files and directories.',
      methods: [
        {
          name: 'read',
          signature: 'read(path)',
          parameters: [
            { name: 'path', type: 'String', description: 'Path to the file to read' }
          ],
          returnType: 'String',
          documentation: 'Reads the entire contents of a file and returns it as a string.',
          isClassMethod: true,
          isInstanceMethod: false
        },
        {
          name: 'write',
          signature: 'write(path, content)',
          parameters: [
            { name: 'path', type: 'String', description: 'Path to the file to write' },
            { name: 'content', type: 'String', description: 'Content to write to the file' }
          ],
          returnType: 'Int32',
          documentation: 'Writes the given content to a file and returns the number of bytes written.',
          isClassMethod: true,
          isInstanceMethod: false
        },
        {
          name: 'exists?',
          signature: 'exists?(path)',
          parameters: [
            { name: 'path', type: 'String', description: 'Path to check' }
          ],
          returnType: 'Bool',
          documentation: 'Returns true if the file or directory exists.',
          isClassMethod: true,
          isInstanceMethod: false
        }
      ],
      constants: []
    });

    // Time types
    this.addType({
      name: 'Time',
      module: 'time',
      kind: 'struct',
      documentation: 'Time struct represents a point in time.',
      methods: [
        {
          name: 'now',
          signature: 'now',
          parameters: [],
          returnType: 'Time',
          documentation: 'Returns the current time.',
          isClassMethod: true,
          isInstanceMethod: false
        },
        {
          name: 'to_s',
          signature: 'to_s(format = "%F %T")',
          parameters: [
            { name: 'format', type: 'String', defaultValue: '"%F %T"', description: 'Format string for time representation' }
          ],
          returnType: 'String',
          documentation: 'Returns a string representation of the time.',
          isClassMethod: false,
          isInstanceMethod: true
        }
      ],
      constants: []
    });
  }

  private async loadExtendedTypes(): Promise<void> {
    // JSON support
    this.addType({
      name: 'JSON',
      module: 'json',
      kind: 'module',
      documentation: 'JSON module provides parsing and generation of JSON data.',
      methods: [
        {
          name: 'parse',
          signature: 'parse(string)',
          parameters: [
            { name: 'string', type: 'String', description: 'JSON string to parse' }
          ],
          returnType: 'JSON::Any',
          documentation: 'Parses a JSON string and returns the corresponding Crystal object.',
          isClassMethod: true,
          isInstanceMethod: false
        },
        {
          name: 'generate',
          signature: 'generate(object)',
          parameters: [
            { name: 'object', type: 'JSON::Any', description: 'Object to serialize to JSON' }
          ],
          returnType: 'String',
          documentation: 'Serializes a Crystal object to a JSON string.',
          isClassMethod: true,
          isInstanceMethod: false
        }
      ],
      constants: []
    });

    // HTTP support
    this.addType({
      name: 'HTTP::Client',
      module: 'http',
      kind: 'class',
      documentation: 'HTTP::Client provides functionality for making HTTP requests.',
      methods: [
        {
          name: 'get',
          signature: 'get(url)',
          parameters: [
            { name: 'url', type: 'String', description: 'URL to make GET request to' }
          ],
          returnType: 'HTTP::Client::Response',
          documentation: 'Makes an HTTP GET request to the specified URL.',
          isClassMethod: true,
          isInstanceMethod: false
        },
        {
          name: 'post',
          signature: 'post(url, body = nil)',
          parameters: [
            { name: 'url', type: 'String', description: 'URL to make POST request to' },
            { name: 'body', type: 'String?', defaultValue: 'nil', description: 'Request body' }
          ],
          returnType: 'HTTP::Client::Response',
          documentation: 'Makes an HTTP POST request to the specified URL.',
          isClassMethod: true,
          isInstanceMethod: false
        }
      ],
      constants: []
    });
  }

  private addNumericTypes(): void {
    const numericTypes = [
      { name: 'Int8', documentation: '8-bit signed integer type.' },
      { name: 'Int16', documentation: '16-bit signed integer type.' },
      { name: 'Int32', documentation: '32-bit signed integer type.' },
      { name: 'Int64', documentation: '64-bit signed integer type.' },
      { name: 'UInt8', documentation: '8-bit unsigned integer type.' },
      { name: 'UInt16', documentation: '16-bit unsigned integer type.' },
      { name: 'UInt32', documentation: '32-bit unsigned integer type.' },
      { name: 'UInt64', documentation: '64-bit unsigned integer type.' },
      { name: 'Float32', documentation: '32-bit floating point number type.' },
      { name: 'Float64', documentation: '64-bit floating point number type.' }
    ];

    for (const typeInfo of numericTypes) {
      this.addType({
        name: typeInfo.name,
        module: 'core',
        kind: 'struct',
        documentation: typeInfo.documentation,
        methods: [
          {
            name: 'abs',
            signature: 'abs',
            parameters: [],
            returnType: typeInfo.name,
            documentation: `Returns the absolute value of a ${typeInfo.name}.`,
            isClassMethod: false,
            isInstanceMethod: true
          },
          {
            name: 'zero',
            signature: 'zero',
            parameters: [],
            returnType: typeInfo.name,
            documentation: `Returns the zero value for ${typeInfo.name}.`,
            isClassMethod: true,
            isInstanceMethod: false
          }
        ],
        constants: []
      });
    }
  }

  private initializeBuiltinTypes(): void {
    // Add basic types without full implementation
    this.addType({
      name: 'Bool',
      module: 'core',
      kind: 'struct',
      documentation: 'Boolean type representing true or false values.',
      methods: [],
      constants: []
    });

    this.addType({
      name: 'Char',
      module: 'core',
      kind: 'struct',
      documentation: 'Character type representing single Unicode characters.',
      methods: [],
      constants: []
    });

    this.addType({
      name: 'Nil',
      module: 'core',
      kind: 'struct',
      documentation: 'Nil type representing the absence of a value.',
      methods: [],
      constants: []
    });
  }

  private matchesSearchCriteria(
    item: StdlibType | StdlibMethod | StdlibConstant,
    query: string,
    options: Required<StdlibSearchOptions>
  ): boolean {
    // Check name match
    const nameMatch = item.name.toLowerCase().includes(query);
    if (!nameMatch) {
      return false;
    }

    // Check privacy
    if ('isPrivate' in item && item.isPrivate && !options.includePrivate) {
      return false;
    }

    // Check deprecation
    if ('isDeprecated' in item && item.isDeprecated && !options.includeDeprecated) {
      return false;
    }

    // Check types filter
    if (options.types.length > 0 && 'module' in item) {
      if (!options.types.includes(item.module)) {
        return false;
      }
    }

    // Check modules filter
    if (options.modules.length > 0 && 'module' in item) {
      if (!options.modules.includes(item.module)) {
        return false;
      }
    }

    // Check kind filter
    if (options.kind.length > 0 && 'kind' in item) {
      if (!options.kind.includes(item.kind)) {
        return false;
      }
    }

    return true;
  }

  private getTotalMethods(): number {
    let total = 0;
    for (const methods of this.methods.values()) {
      total += methods.length;
    }
    return total;
  }
}