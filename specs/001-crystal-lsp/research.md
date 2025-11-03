# Crystal Language Parsing Research for LSP Implementation

**Date**: 2025-11-03
**Purpose**: Research findings for implementing a standalone TypeScript-based Crystal language parser for LSP
**Scope**: Crystal 1.0+ language features, parsing challenges, and implementation considerations

## Executive Summary

Crystal is a statically-typed, compiled language with Ruby-like syntax that presents unique parsing challenges for LSP implementation. The language combines familiar Ruby syntax with powerful static typing, macros, and compile-time metaprogramming. Key considerations include macro expansion, type inference, union types, and ECR template parsing.

## 1. Crystal Language Grammar and Syntax Structure

### 1.1 Core Language Constructs

#### Class and Module Definitions
```crystal
# Class definition with inheritance
class MyClass < ParentClass
  # Instance variable declaration with type
  @instance_var : String

  # Property declaration with getter/setter
  property name : String

  # Constructor with type annotations
  def initialize(@name : String, @age : Int32 = 0)
  end

  # Method with return type annotation
  def method_name(param : Type) : ReturnType
    # Method body
  end
end

# Module definition
module MyModule
  # Module constants
  CONSTANT = 42

  # Module methods
  def self.module_method
  end
end
```

#### Method Definitions and Overloading
```crystal
# Basic method definition
def simple_method(param1, param2 = "default")
  # Method body
end

# Method with type annotations
def typed_method(param : String) : Int32
  param.length
end

# Method overloading by type
def overloaded_method(param : Int32)
  "Integer: #{param}"
end

def overloaded_method(param : String)
  "String: #{param}"
end

# Class methods
class << self
  def class_method
    # Class method implementation
  end
end

# Alternative class method syntax
def self.alternative_class_method
  # Alternative implementation
end
```

#### Visibility Modifiers
```crystal
class VisibilityExample
  # Public method (default)
  def public_method
  end

  # Private methods
  private def private_method
  end

  private

  def another_private_method
  end

  # Protected methods
  protected def protected_method
  end
end
```

### 1.2 Type System Grammar

#### Basic Types
```crystal
# Primitive types
Int32, Float64, String, Bool, Char, Symbol, Nil

# Array types
Array(String)          # Array of strings
Array(Int32 | String)  # Array of integers or strings

# Hash types
Hash(String, Int32)    # String keys, integer values

# Tuple types
{Int32, String, Bool}  # Fixed-size tuple

# Named tuple types
{name: String, age: Int32}  # Named tuple with typed fields
```

#### Union Types
```crystal
# Union type syntax
Int32 | String | Nil

# Union types in method signatures
def process(value : Int32 | String)
  # Method implementation
end

# Nilable types (shorthand for union with Nil)
String?  # Equivalent to String | Nil

# Complex unions
Array(Hash(String, Int32) | Array(String))
```

#### Generic Types
```crystal
# Generic class definition
class Container(T)
  @value : T

  def initialize(@value : T)
  end

  def get : T
    @value
  end
end

# Generic method definition
def generic_method[T](param : T) : T
  param
end

# Multiple type parameters
class MultiGeneric(K, V)
  def initialize(@key : K, @value : V)
  end
end

# Generic constraints
class Constrained(T)
  # T must respond to to_s
  def process(item : T)
    item.to_s
  end
end
```

#### Type Aliases
```crystal
# Simple type alias
alias UserID = Int32
alias StringOrInt = String | Int32

# Generic type alias
alias StringArray = Array(String)
alias NumberMap = Hash(String, Int32 | Float64)

# Complex type alias with nested generics
alias Processor = Proc(String, Int32)
```

### 1.3 Control Flow and Expressions

#### Conditionals
```crystal
# If expression
result = if condition
  "true branch"
else
  "false branch"
end

# Unless (negative if)
unless condition
  # executed when condition is false
end

# Case expression
case value
when 1, 2, 3
  "small number"
when 4..10
  "medium number"
when String
  "string value"
else
  "other"
end
```

#### Loops and Iteration
```crystal
# While loop
while condition
  # loop body
end

# Until loop (inverse of while)
until condition
  # loop body
end

# Each method (common iteration)
array.each do |item|
  # process item
end

# For loop (less common)
for item in array
  # process item
end
```

### 1.4 Exception Handling
```crystal
begin
  # Code that might raise exceptions
  risky_operation()
rescue ex : SpecificException
  # Handle specific exception
  puts "Error: #{ex.message}"
rescue ex : Exception
  # Handle any exception
  puts "Unexpected error: #{ex.message}"
ensure
  # Cleanup code (always executed)
  cleanup_resources()
end
```

## 2. Crystal 1.0+ Language Features and Compatibility

### 2.1 Language Evolution Considerations

#### Crystal 1.0 Stability Features
- **Stable AST Structure**: Crystal 1.0 established a stable Abstract Syntax Tree format
- **Type System Consolidation**: Major type system features were solidified
- **Standard Library API**: Core standard library APIs became stable
- **Compile-time Features**: Macro system became mature and stable

#### Backward Compatibility Strategy
- **Minor Version Compatibility**: Crystal maintains backward compatibility within minor versions (1.x)
- **Deprecation Warnings**: Deprecated features show warnings before removal
- **Feature Flags**: Some new features can be enabled/disabled via compiler flags
- **Standard Library Evolution**: New stdlib additions don't break existing APIs

### 2.2 Key Language Features for LSP

#### Type Inference
```crystal
# Local variable type inference
name = "Crystal"  # Inferred as String
numbers = [1, 2, 3]  # Inferred as Array(Int32)

# Method return type inference
def calculate(a, b)
  a + b  # Inferred from expression types
end

# Complex inference with generics
def process(items)
  items.map { |item| item.to_s }  # Inferred as Array(String)
end
```

#### Nil Safety
```crystal
# Nilable variables
name : String? = nil

# Safe navigation
user&.address&.street  # Returns nil if any part is nil

# Nil assertion
user!.address  # Raises if user is nil

# Nil coalescing
name ||= "default"  # Use "default" if name is nil
```

#### Method Visibility and Encapsulation
```crystal
class Encapsulation
  # Private class methods
  private def self.private_class_method
  end

  # Protected instance methods
  protected def protected_method
  end

  # Constant visibility
  PUBLIC_CONSTANT = "visible"
  private_constant PRIVATE_CONSTANT = "hidden"
end
```

## 3. Crystal-Specific Parsing Challenges

### 3.1 Macro System

#### Macro Definitions and Expansion
```crystal
# Basic macro definition
macro define_method(name, return_type)
  def {{name}} : {{return_type}}
    # Generated method body
    {{return_type}}.new
  end
end

# Usage: define_method(create_user, User)

# Macro with conditional code generation
macro debug_if(condition, code)
  {% if condition %}
    puts "Debug: {{code}}"
    {{code}}
  {% end %}
end

# Macro for class generation
macro define_struct(name, *fields)
  struct {{name}}
    {% for field in fields %}
      property {{field}} : Int32
    {% end %}
  end
end
```

#### Macro Parsing Challenges
1. **AST Manipulation**: Macros operate on AST nodes, not text
2. **Compile-time Execution**: Macro code runs at compile time
3. **Code Generation**: Macros generate valid Crystal code
4. **Scope Resolution**: Macros need access to compile-time scope information
5. **Type Information**: Macros can access and manipulate type information

#### LSP Implications
- **Static Analysis**: Need to simulate macro expansion for type checking
- **Code Completion**: Must consider macro-generated methods and types
- **Navigation**: Need to resolve macro-generated symbols
- **Diagnostics**: Must detect macro-related errors

### 3.2 Type Inference Complexity

#### Complex Type Scenarios
```crystal
# Chained method calls with inference
result = items
  .select { |x| x > 0 }
  .map { |x| x.to_s }
  .first?  # Inferred as String?

# Generic method inference
def process[T](items : Array(T)) : Array(String)
  items.map(&.to_s)
end

# Union type narrowing
def handle_value(value : Int32 | String)
  case value
  when Int32
    value.abs  # value is Int32 here
  when String
    value.upcase  # value is String here
  end
end
```

#### Type Inference Challenges
1. **Flow Sensitivity**: Types change based on control flow
2. **Generic Resolution**: Complex generic type resolution
3. **Union Narrowing**: Type narrowing in conditional branches
4. **Method Overload Resolution**: Selecting correct method overload
5. **Instance Variable Types**: Inferring types from assignments

### 3.3 Method Overloading and Dispatch

#### Overload Resolution Rules
```crystal
# Method overloads by type
def process(value : Int32)
  "Processing integer: #{value}"
end

def process(value : String)
  "Processing string: #{value}"
end

def process(value : Int32 | String)
  "Processing union type: #{value}"
end

# Generic overloads
def process[T](value : Array(T))
  "Processing array of #{T}"
end

# Variadic methods
def sum(*values : Int32)
  values.sum
end
```

#### Dispatch Challenges
1. **Multiple Applicable Overloads**: Resolving ambiguous overloads
2. **Generic vs Specific**: Choosing generic vs specific overloads
3. **Union Type Matching**: Matching union types to overloads
4. **Inheritance Hierarchies**: Method resolution with inheritance
5. **Module Include**: Method resolution with module inclusion

### 3.4 Constants and Compilation Units

#### Constant Resolution
```crystal
# File-level constants
FILE_CONSTANT = "value"

# Class-level constants
class MyClass
  CLASS_CONSTANT = 42

  def method
    CLASS_CONSTANT  # Accessible within class
  end
end

# Constant lookup path
module A
  module B
    C = "nested constant"
  end
end

# Usage: A::B::C
```

#### Compilation Challenges
1. **Cross-file Dependencies**: Constants and types across files
2. **Circular Dependencies**: Handling circular require relationships
3. **Constant Visibility**: Scope and visibility rules
4. **Type Forward Declarations**: References before definitions
5. **Shard Dependencies**: External library dependencies

## 4. ECR Template Syntax and Crystal Code Embedding

### 4.1 ECR Template Structure

#### Basic ECR Syntax
```ecr
<%# ECR template example %>
<!DOCTYPE html>
<html>
<head>
  <title><%= @title %></title>
</head>
<body>
  <% if @user %>
    <h1>Welcome, <%= @user.name %>!</h1>

    <% @posts.each do |post| %>
      <article>
        <h2><%= post.title %></h2>
        <p><%= post.content %></p>
      </article>
    <% end %>
  <% else %>
    <h1>Please log in</h1>
    <%= render_login_form %>
  <% end %>
</body>
</html>
```

#### ECR Control Structures
```ecr
<%# Conditionals in ECR %>
<% if condition %>
  <p>Condition is true</p>
<% elsif other_condition %>
  <p>Other condition is true</p>
<% else %>
  <p>All conditions are false</p>
<% end %>

<%# Loops in ECR %>
<% items.each do |item| %>
  <li><%= item.name %>: <%= item.value %></li>
<% end %>

<%# Case statements in ECR %>
<% case type %>
<% when "user" %>
  <div class="user"><%= content %></div>
<% when "admin" %>
  <div class="admin"><%= content %></div>
<% end %>
```

### 4.2 Crystal Code in ECR Templates

#### Embedded Crystal Expressions
```ecr
<%# Variable assignment and manipulation %>
<%
total = 0
@items.each do |item|
  total += item.price * item.quantity
end
%>

<p>Total: <%= total.format(currency: true) %></p>

<%# Method calls with blocks %>
<%
formatted_items = @items.map do |item|
  {
    name: item.name.capitalize,
    price: item.price.round(2),
    available: item.in_stock?
  }
end
%>

<%# Complex logic %>
<%
if @user&.admin?
  @sections = Section.all
else
  @sections = Section.where(published: true)
end
%>
```

#### ECR Parsing Challenges
1. **Mixed Syntax**: HTML/template syntax mixed with Crystal code
2. **Context Switching**: Parsing between template and code contexts
3. **Variable Scope**: Variable availability and scoping in templates
4. **Output Encoding**: Proper handling of output escaping
5. **Error Reporting**: Mapping errors to correct line numbers

### 4.3 LSP Considerations for ECR

#### Template-specific Features
- **Crystal Code Completion**: Within `<% ... %>` and `<%= ... %>` blocks
- **Type Inference**: Based on instance variables (@var) available in template
- **Error Detection**: Syntax errors in embedded Crystal code
- **Navigation**: Go-to-definition for methods called in templates
- **Documentation**: Show method docs for Crystal code in templates

#### Implementation Strategy
- **Dual Mode Parsing**: Parse template structure and embedded Crystal code
- **Context Awareness**: Track template context for completion suggestions
- **Instance Variable Tracking**: Infer available instance variables
- **Mixed Diagnostics**: Report both template and Crystal errors

## 5. Parser Implementation Recommendations

### 5.1 Parsing Strategy

#### Multi-Phase Parsing Approach
1. **Lexical Analysis**: Tokenize Crystal source code
2. **Syntax Parsing**: Build Abstract Syntax Tree (AST)
3. **Semantic Analysis**: Type checking and inference
4. **Symbol Resolution**: Build symbol table and resolve references
5. **Macro Expansion**: Simulate macro expansion for analysis

#### Parser Architecture
```typescript
// Simplified parser architecture
interface CrystalParser {
  // Lexical analysis
  tokenize(source: string): Token[]

  // Syntax parsing
  parse(tokens: Token[]): ASTNode

  // Semantic analysis
  analyze(ast: ASTNode): SemanticInfo

  // Type inference
  inferTypes(ast: ASTNode, context: TypeContext): TypeMap
}
```

### 5.2 Grammar Definition

#### Key Grammar Rules (EBNF-like notation)
```ebnf
# Class definitions
class_def = "class" identifier [("<" identifier)] class_body
class_body = "{" {class_member} "}"
class_member = method_def | property_def | constant_def

# Method definitions
method_def = [visibility] "def" identifier [type_params] parameters [":" type_expr] method_body
parameters = "(" [parameter {"," parameter}] ")"
parameter = identifier [":" type_expr] ["=" default_expr]

# Type expressions
type_expr = simple_type ["|" type_expr]  ; Union types
simple_type = identifier [type_args]
type_args = "[" type_expr {"," type_expr} "]"

# Generics
type_params = "[" identifier {"," identifier} "]"

# Macro definitions
macro_def = "macro" identifier parameters macro_body
macro_body = "{" {macro_stmt} "}"
```

### 5.3 Type System Implementation

#### Type Representation
```typescript
interface Type {
  kind: 'primitive' | 'class' | 'module' | 'union' | 'generic' | 'tuple'
  name: string
  typeArgs?: Type[]
  methods?: Method[]
}

interface UnionType extends Type {
  kind: 'union'
  types: Type[]
}

interface GenericType extends Type {
  kind: 'generic'
  typeParams: string[]
  baseType: Type
}
```

#### Type Inference Algorithm
1. **Local Variable Inference**: Track assignments and usage
2. **Method Return Inference**: Analyze return statements
3. **Generic Type Resolution**: Resolve generic type arguments
4. **Union Type Handling**: Narrow union types based on usage
5. **Method Overload Selection**: Choose appropriate method overload

### 5.4 Macro Handling Strategy

#### Macro Simulation Approach
1. **Parse Macro Definitions**: Extract macro signatures and bodies
2. **AST-level Simulation**: Simulate macro expansion on AST nodes
3. **Type-aware Expansion**: Consider types during macro expansion
4. **Generated Code Analysis**: Analyze macro-generated code
5. **Symbol Integration**: Integrate macro-generated symbols

#### Limitations and Workarounds
- **Static Analysis Only**: Cannot execute arbitrary Crystal code
- **Macro Patterns**: Recognize common macro patterns
- **Pre-defined Macros**: Handle standard library macros
- **User Macro Hints**: Allow users to provide macro information

### 5.5 Performance Considerations

#### Incremental Parsing
- **File-level Caching**: Cache parsed ASTs per file
- **Dependency Tracking**: Track file dependencies
- **Change Detection**: Only reparse changed files
- **Partial Reanalysis**: Reanalyze only affected parts

#### Memory Management
- **AST Node Pooling**: Reuse AST nodes to reduce memory
- **Symbol Table Optimization**: Efficient symbol lookup
- **Type Cache**: Cache inferred types
- **Garbage Collection**: Proper cleanup of unused data

### 5.6 Error Handling and Diagnostics

#### Error Categories
1. **Syntax Errors**: Invalid Crystal syntax
2. **Type Errors**: Type mismatches and inference failures
3. **Semantic Errors**: Undefined symbols, invalid operations
4. **Macro Errors**: Macro expansion issues
5. **Standard Library Errors**: Missing stdlib information

#### Diagnostic Information
```typescript
interface Diagnostic {
  severity: 'error' | 'warning' | 'info'
  message: string
  range: Range
  code: string
  related?: DiagnosticRelatedInformation[]
}
```

## 6. Implementation Roadmap

### Phase 1: Core Parser (Weeks 1-4)
- Basic lexical analysis
- Syntax parsing for core constructs
- Simple AST representation
- Basic error reporting

### Phase 2: Type System (Weeks 5-8)
- Type representation system
- Basic type inference
- Union type handling
- Generic type support

### Phase 3: Semantic Analysis (Weeks 9-12)
- Symbol resolution
- Method overload resolution
- Scope and visibility handling
- Advanced type checking

### Phase 4: Macro Support (Weeks 13-16)
- Macro parsing and simulation
- Common macro pattern handling
- Standard library macro support
- Macro-generated code analysis

### Phase 5: ECR Template Support (Weeks 17-20)
- ECR syntax parsing
- Mixed content handling
- Template-specific completion
- ECR error reporting

## 7. Conclusion

Implementing a standalone Crystal parser for LSP requires addressing several unique challenges:

1. **Macro System**: Crystal's compile-time metaprogramming requires simulation and pattern recognition
2. **Type Inference**: Complex type inference with union types and generics needs sophisticated algorithms
3. **ECR Templates**: Mixed syntax parsing requires dual-mode analysis
4. **Performance**: Large project support needs incremental parsing and caching
5. **Standard Library**: Comprehensive stdlib knowledge is essential for useful completion

The recommended approach uses a multi-phase parsing strategy with careful attention to Crystal's unique features. By implementing incremental parsing, comprehensive type inference, and macro simulation, we can create a robust LSP server that provides excellent developer experience for Crystal programming.

## 8. References and Resources

- Crystal Language Documentation: https://crystal-lang.org/reference/
- Crystal Standard Library API: https://crystal-lang.org/api/
- Crystal Compiler Source: https://github.com/crystal-lang/crystal
- LSP Specification: https://microsoft.github.io/language-server-protocol/
- ECR Template Documentation: Crystal standard library references