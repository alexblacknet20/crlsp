# Crystal Standard Library Database Specification

**Created**: 2025-11-03
**Purpose**: Define standard library coverage and signature database structure
**Version Support**: Crystal 1.0+ with backward compatibility

## Coverage Strategy

### Tiered Coverage Approach

Based on research findings, implement tiered coverage to balance development effort with user value:

#### Tier 1: Core Foundation (Immediate - Weeks 1-4)
**Usage Frequency**: 95%+ of Crystal code
**Implementation Priority**: Essential

**Types and Classes**:
- `Object` - Base class for all objects
- `String` - Text handling and manipulation
- `Int32`, `Int64` - Integer types
- `Float32`, `Float64` - Floating point types
- `Bool` - Boolean type
- `Nil` - Nil type
- `Symbol` - Symbol type
- `Array(T)` - Generic array collections
- `Hash(K, V)` - Key-value mappings
- `Range(T)` - Range operations
- `Tuple` - Fixed-size collections
- `Proc` - Function/procedure types

**Essential Methods**:
- String: `split`, `join`, `sub`, `gsub`, `upcase`, `downcase`, `strip`, `empty?`, `size`
- Array: `each`, `map`, `select`, `reject`, `find`, `first`, `last`, `push`, `pop`, `size`
- Hash: `[]`, `[]=`, `each`, `keys`, `values`, `has_key?`, `delete`, `merge`
- Range: `each`, `begin`, `end`, `step`, `includes?`
- Object: `class`, `to_s`, `hash`, `===`

#### Tier 2: Collections and Iteration (Weeks 5-8)
**Usage Frequency**: 80%+ of Crystal code
**Implementation Priority**: High

**Additional Collections**:
- `Set(T)` - Unique element collections
- `Deque(T)` - Double-ended queues
- `NamedTuple` - Hash-like with fixed keys
- `Enumerable(T)` - Collection iteration module
- `Indexable(T)` - Index-based access
- `Iterator(T)` - Lazy iteration

**Iteration and Functional Methods**:
- `Enumerable`: `map`, `select`, `reject`, `find`, `all?`, `any?`, `count`, `group_by`
- `Indexable`: `[]`, `[]=`, `size`, `unsafe_fetch`, `unsafe_put`
- `Iterator`: `next`, `rewind`, `map`, `select`, `reject`

#### Tier 3: IO and File Operations (Weeks 9-12)
**Usage Frequency**: 60%+ of Crystal applications
**Implementation Priority**: High

**IO Module**:
- `IO` - Base IO operations
- `File` - File system operations
- `Dir` - Directory operations
- `File::Info` - File metadata
- `IO::Memory` - In-memory IO
- `IO::STDOUT`, `IO::STDERR`, `IO::STDIN` - Standard streams

**Core Methods**:
- File: `read`, `write`, `open`, `delete`, `exists?`, `size`, `each_line`
- Dir: `entries`, `mkdir`, `rmdir`, `exists?`, `glob`
- IO: `puts`, `print`, `gets`, `read`, `write`, `flush`, `close`

#### Tier 4: Data Formats and Serialization (Future)
**Usage Frequency**: 40%+ of applications
**Implementation Priority**: Medium

**Serialization Modules**:
- `JSON` - JSON parsing and generation
- `YAML` - YAML support
- `HTTP` - HTTP client and server
- `URI` - URI parsing
- `Regex` - Regular expressions

#### Tier 5: Advanced Features (Future)
**Usage Frequency**: 20%+ of applications
**Implementation Priority**: Low

**Advanced Modules**:
- `Fiber` - Lightweight concurrency
- `Channel` - Communication between fibers
- `Mutex` - Mutual exclusion
- `Time` - Date/time operations
- `Random` - Random number generation
- `Digest` - Cryptographic hashes

## Database Structure

### Module Definition Format

```typescript
interface StdLibModule {
  name: string;                    // Module name (e.g., "Array")
  fullName: string;                // Full path (e.g., "Array")
  documentation: string;           // Module documentation
  version: string;                 // Crystal version
  tier: StdLibTier;                // Coverage tier

  // Type information
  types: Map<string, StdLibType>;  // Types defined in this module

  // Methods
  methods: Map<string, StdLibMethod>; // Instance methods
  classMethods: Map<string, StdLibMethod>; // Class methods

  // Constants and class variables
  constants: Map<string, StdLibConstant>;
  classVariables: Map<string, StdLibVariable>;

  // Inclusion/Extension
  includes: string[];              // Included modules
  extends: string[];               // Extended modules

  // Relationships
  superClass?: string;             // Superclass name
  subClasses: string[];            // Subclass names
}
```

### Type Definition Format

```typescript
interface StdLibType {
  name: string;                    // Type name
  module: string;                  // Owning module
  documentation: string;           // Type documentation
  tier: StdLibTier;

  // Generic parameters
  genericParams?: GenericParam[];

  // Instance methods
  methods: Map<string, StdLibMethod>;

  // Class methods
  classMethods: Map<string, StdLibMethod>;

  // Properties
  properties: Map<string, StdLibProperty>;

  // Constants
  constants: Map<string, StdLibConstant>;

  // Type relationships
  superClass?: string;
  includes: string[];
  extends: string[];

  // Metadata
  abstract?: boolean;              // Abstract class
  struct?: boolean;                // Struct type
  enum?: boolean;                  // Enum type
  alias?: boolean;                 // Type alias
}
```

### Method Signature Format

```typescript
interface StdLibMethod {
  name: string;                    // Method name
  module: string;                  // Owning module/type
  documentation: string;           // Method documentation
  tier: StdLibTier;

  // Method properties
  visibility: Visibility;          // public, private, protected
  isStatic?: boolean;              // Class method
  isAbstract?: boolean;            // Abstract method
  isOverride?: boolean;            // Override method
  visibility: Visibility;

  // Overloads
  overloads: MethodSignature[];

  // Block parameters
  acceptsBlock?: boolean;          // Accepts block parameter
  blockParam?: BlockParam;         // Block parameter definition

  // Performance hints
  performance?: {
    complexity?: string;           // Big-O complexity
    memoryUsage?: string;          // Memory usage characteristics
    alternatives?: string[];       // Alternative methods
  };

  // Examples
  examples?: MethodExample[];
}

interface MethodSignature {
  // Parameters
  parameters: Parameter[];

  // Return type
  returnType: CrystalType;

  // Constraints
  constraints?: TypeConstraint[];

  // Documentation
  documentation?: string;

  // Examples for this signature
  examples?: MethodExample[];

  // Performance for this signature
  performance?: {
    timeComplexity?: string;
    spaceComplexity?: string;
  };
}

interface Parameter {
  name: string;                    // Parameter name
  type: CrystalType;               // Parameter type
  default?: string;                // Default value expression
  splat?: boolean;                 // Splat parameter (*args)
  doubleSplat?: boolean;           // Double splat (**kwargs)
  block?: boolean;                 // Block parameter (&block)
  external?: string;               // External name (for mapping)

  // Documentation
  documentation?: string;
}

interface BlockParam {
  name: string;                    // Block parameter name
  parameters: Parameter[];         // Block parameters
  returnType: CrystalType;         // Block return type
}
```

### Crystal Type System

```typescript
interface CrystalType {
  kind: TypeKind;
  name: string;

  // Generic information
  genericParams?: GenericParam[];
  typeArguments?: CrystalType[];

  // Constraints
  constraints?: TypeConstraint[];

  // Union types
  unionMembers?: CrystalType[];

  // Documentation
  documentation?: string;

  // Source information
  module?: string;                 // Defining module
  sourceLocation?: string;         // Source file location
}

interface GenericParam {
  name: string;                    // Type parameter name
  variance?: 'invariant' | 'covariant' | 'contravariant';
  defaultType?: CrystalType;       // Default type
  constraints?: TypeConstraint[];  // Type constraints
}

interface TypeConstraint {
  type: 'upper_bound' | 'lower_bound' | 'implementation';
  typeRef: CrystalType;            // Constraint type
}
```

## Standard Library Content

### Tier 1: Core Types Example

#### String Class
```typescript
const stringClass: StdLibType = {
  name: "String",
  module: "String",
  documentation: "String represents immutable text.",
  tier: StdLibTier.Core,

  methods: new Map([
    ["size", {
      name: "size",
      module: "String",
      documentation: "Returns the number of characters in this string.",
      tier: StdLibTier.Core,
      visibility: Visibility.Public,
      overloads: [{
        parameters: [],
        returnType: { kind: TypeKind.Primitive, name: "Int32" },
        documentation: "Returns the length of the string."
      }],
      examples: [{
        code: `"hello".size # => 5`,
        result: "5"
      }]
    }],

    ["split", {
      name: "split",
      module: "String",
      documentation: "Returns an array of substrings divided by a separator.",
      tier: StdLibTier.Core,
      visibility: Visibility.Public,
      overloads: [
        {
          parameters: [{
            name: "separator",
            type: { kind: TypeKind.Primitive, name: "String" }
          }],
          returnType: {
            kind: TypeKind.Generic,
            name: "Array",
            typeArguments: [{ kind: TypeKind.Primitive, name: "String" }]
          },
          documentation: "Split by string separator."
        },
        {
          parameters: [{
            name: "separator",
            type: { kind: TypeKind.Class, name: "Regex" }
          }],
          returnType: {
            kind: TypeKind.Generic,
            name: "Array",
            typeArguments: [{ kind: TypeKind.Primitive, name: "String" }]
          },
          documentation: "Split by regex separator."
        }
      ]
    }]
  ])
};
```

#### Array(T) Class
```typescript
const arrayClass: StdLibType = {
  name: "Array",
  module: "Array",
  documentation: "Array is a generic collection type.",
  tier: StdLibTier.Core,
  genericParams: [{
    name: "T",
    variance: 'invariant'
  }],

  methods: new Map([
    ["each", {
      name: "each",
      module: "Array",
      documentation: "Iterates over array elements.",
      tier: StdLibTier.Core,
      visibility: Visibility.Public,
      acceptsBlock: true,
      overloads: [{
        parameters: [],
        returnType: { kind: TypeKind.Class, name: "Array" },
        blockParam: {
          name: "block",
          parameters: [{
            name: "item",
            type: { kind: TypeKind.GenericParam, name: "T" }
          }],
          returnType: { kind: TypeKind.Primitive, name: "Nil" }
        }
      }]
    }],

    ["map", {
      name: "map",
      module: "Array",
      documentation: "Returns a new array with transformed elements.",
      tier: StdLibTier.Core,
      visibility: Visibility.Public,
      acceptsBlock: true,
      overloads: [{
        parameters: [],
        returnType: {
          kind: TypeKind.Generic,
          name: "Array",
          typeArguments: [{ kind: TypeKind.GenericParam, name: "U" }]
        },
        genericParams: [{
          name: "U",
          variance: 'invariant'
        }],
        blockParam: {
          name: "block",
          parameters: [{
            name: "item",
            type: { kind: TypeKind.GenericParam, name: "T" }
          }],
          returnType: { kind: TypeKind.GenericParam, name: "U" }
        }
      }]
    }]
  ])
};
```

## Database Maintenance

### Automated Updates

1. **CI Pipeline Integration**:
   - Monitor Crystal repository for stdlib changes
   - Extract method signatures from Crystal compiler
   - Validate against API documentation
   - Generate updated database files

2. **Version Management**:
   - Maintain separate databases for Crystal versions
   - Backward compatibility checking
   - Migration scripts for version updates

3. **Quality Assurance**:
   - Signature validation against Crystal compiler
   - Documentation completeness checks
   - Type consistency validation
   - Performance regression testing

### Manual Curation

1. **Documentation Enhancement**:
   - Add practical examples for common use cases
   - Include performance characteristics
   - Add usage patterns and best practices

2. **Error Handling**:
   - Document common error conditions
   - Provide troubleshooting guidance
   - Include edge case behavior

## Integration Points

### LSP Integration

1. **Code Completion**:
   - Filter by visibility and context
   - Provide parameter hints
   - Include generic type suggestions
   - Show documentation snippets

2. **Type Information**:
   - Display type signatures in hover
   - Show generic parameter constraints
   - Include inheritance information

3. **Error Detection**:
   - Validate method calls against signatures
   - Check parameter types and counts
   - Validate generic type arguments

### Editor Integration

1. **VS Code Extension**:
   - Syntax highlighting for stdlib types
   - IntelliSense for standard methods
   - Parameter information tooltips
   - Documentation on hover

2. **Neovim Integration**:
   - nvim-cmp completion sources
   - LSP configuration for Crystal
   - Type information display

## Performance Considerations

### Loading Strategy

1. **Lazy Loading**:
   - Load Tier 1 types on startup
   - Load other tiers on-demand
   - Cache frequently accessed types
   - Preload based on project analysis

2. **Memory Management**:
   - Compressed storage for type information
   - LRU cache for recently used types
   - Memory-mapped file access for large databases

3. **Indexing**:
   - Fast symbol lookup tables
   - Prefix-based search indexes
   - Type hierarchy caching

## Future Expansion

### Community Libraries

1. **Popular Libraries Support**:
   - Kemal (web framework)
   - Crecto (ORM)
   - Ameba (linter)
   - Shard ecosystem integration

2. **User-Defined Libraries**:
   - Configuration for custom library paths
   - Automated signature extraction
   - Documentation parsing from source

### Advanced Features

1. **Macro Database**:
   - Common macro patterns
   - Expansion examples
   - Type inference for generated code

2. **Example Database**:
   - Usage patterns for stdlib methods
   - Best practices examples
   - Performance benchmarks