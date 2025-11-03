# Crystal Language Server

A comprehensive Language Server Protocol implementation for the Crystal programming language, built with TypeScript and optimized for performance.

## Features

### ✅ User Story 1: Real-time Code Analysis and Error Detection
- Advanced AST parsing for Crystal syntax
- Real-time semantic analysis
- Comprehensive error detection and reporting
- Type inference and validation
- Symbol resolution and scope analysis

### ✅ User Story 2: Code Completion and Intelligent Assistance
- Context-aware code completion
- Method signature suggestions
- Type completion and inference
- Standard library integration with Tier 1 types and methods
- ECR (Embedded Crystal) template completion
- Completion ranking and learning system

### ✅ User Story 3: Navigation and Refactoring Support
- Go-to-definition functionality
- Find all references
- Document symbol navigation
- Workspace symbol search
- Rename refactoring with conflict detection
- Document highlighting
- Code formatting

### ✅ User Story 4: Performance Optimization
- Real-time performance monitoring
- Multi-tier intelligent caching system
- Incremental analysis and parsing
- Memory usage optimization
- Lazy loading of resources
- Asynchronous task processing

## Quick Start

### Prerequisites

- Node.js 18+ or Bun
- TypeScript 5+
- A code editor with LSP support (VS Code, Neovim, etc.)

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd crlsp

# Install dependencies
npm install
# or
bun install
```

### Building

```bash
# Build with TypeScript
npm run build

# Or build with Bun
npm run build:bun
```

### Testing the Language Server

#### Method 1: Using the Test Script

```bash
# Run the LSP test suite
npm test

# Or specifically test LSP functionality
npm run test:lsp
```

#### Method 2: Manual Testing

1. **Start the server:**
```bash
npm start
```

2. **Test with VS Code:**
   - Install the [Crystal Language](https://marketplace.visualstudio.com/items?itemName=crystal-lang-tools.crystal-lang) extension
   - Configure VS Code to use our server by adding to settings.json:
   ```json
   {
     "crystal-lang.server.path": "/path/to/crlsp/dist/server.js"
   }
   ```

3. **Test with Neovim:**
   ```lua
   -- In your init.lua or nvim config
   local lspconfig = require('lspconfig')
   lspconfig.crystalline.setup {
     cmd = { 'node', '/path/to/crlsp/dist/server.js' }
   }
   ```

#### Method 3: Using Node.js IPC

```bash
node -e "
const { spawn } = require('child_process');
const server = spawn('node', ['dist/server.js'], { stdio: 'pipe' });
// Send LSP messages via stdin
server.stdin.write(JSON.stringify({
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: { /* initialize params */ }
}) + '\\n');
"
```

## Testing Individual Features

### Code Completion Testing

Create a test Crystal file (`test.cr`):

```crystal
class TestClass
  def method_with_long_name(param : String)
    param.upcase
  end
end

test = TestClass.new
test.  # Trigger completion here
```

Test completion by placing your cursor after `test.` and triggering completion in your editor.

### Navigation Testing

```crystal
class MyClass
  def my_method
    "Hello"
  end
end

obj = MyClass.new
result = obj.my_method  # Go to definition on 'my_method'
puts result
```

- Place cursor on `MyClass` → Go to definition
- Place cursor on `my_method` → Find all references
- Place cursor on `obj.my_method` → Document highlights

### Error Detection Testing

```crystal
# This should trigger type errors
def add_numbers(a : Int32, b : Int32) : Int32
  a + b
end

# Type mismatch error
result = add_numbers("hello", 5)  # String instead of Int32

# Undefined method error
result.some_undefined_method  # Method doesn't exist on Int32
```

## Performance Testing

### Monitor Performance

The language server includes built-in performance monitoring:

```javascript
// Get performance statistics
const health = performanceManager.getSystemHealth();
console.log(`System Health: ${health.status} (${health.score}/100)`);
```

### Performance Features

- **Memory Optimization**: Automatic garbage collection and memory pressure monitoring
- **Caching**: Multi-tier caching with intelligent invalidation
- **Incremental Analysis**: Only reprocess changed portions of files
- **Lazy Loading**: Load resources on-demand to reduce startup time

## Configuration

### Server Configuration

The language server can be configured through initialization options:

```json
{
  "initializationOptions": {
    "performance": {
      "enableMonitoring": true,
      "enableCaching": true,
      "autoOptimization": true
    },
    "completion": {
      "enableSnippets": true,
      "maxResults": 50
    },
    "analysis": {
      "enableTypeChecking": true,
      "maxFileProcessingTime": 5000
    }
  }
}
```

### Client Configuration

Add to your editor's LSP configuration:

**VS Code (settings.json):**
```json
{
  "crystal-lsp.performance.enableMonitoring": true,
  "crystal-lsp.completion.maxResults": 30,
  "crystal-lsp.analysis.enableTypeChecking": true
}
```

## Architecture

```
src/
├── core/
│   ├── crystal/           # Crystal language parsing and analysis
│   ├── analysis/         # Semantic analysis and type inference
│   ├── lsp/             # LSP protocol handlers
│   ├── completion/      # Code completion system
│   ├── navigation/      # Go-to-definition, references, etc.
│   ├── stdlib/          # Standard library integration
│   └── performance/     # Performance optimization systems
├── server.ts            # Main server entry point
└── tests/              # Test files
```

## Development

### Running in Development Mode

```bash
# Development with hot reload
npm run dev
```

### Type Checking

```bash
# Type check without compilation
npm run type-check
```

### Linting

```bash
# Lint the code
npm run lint

# Fix linting issues
npm run lint:fix
```

### Formatting

```bash
# Format the code
npm run format
```

## Testing Examples

### Test Files

The `examples/` directory contains Crystal files for testing:

- `sample.cr` - Basic Crystal syntax and features
- `advanced_sample.cr` - Advanced Crystal features (generics, macros, etc.)

### Test Scenarios

1. **Basic Completion**:
   ```crystal
   str = "hello"
   str.  # Should suggest string methods like upcase, downcase, etc.
   ```

2. **Type Inference**:
   ```crystal
   number = 42
   number.  # Should suggest Int32 methods
   ```

3. **Module Completion**:
   ```crystal
   require "json"
   JSON.  # Should suggest JSON methods
   ```

4. **Error Detection**:
   ```crystal
   def expects_string(text : String)
     text.upcase
   end

   expects_string(123)  # Should show type error
   ```

## Troubleshooting

### Common Issues

1. **Server not starting**:
   - Check that Node.js/Bun is installed correctly
   - Verify the build completed successfully (`npm run build`)
   - Check console output for error messages

2. **LSP features not working**:
   - Ensure your editor is configured correctly
   - Check that the server is receiving messages
   - Verify the file has `.cr` extension

3. **Performance issues**:
   - Monitor memory usage with performance monitoring
   - Try increasing cache size in configuration
   - Check for memory leaks in long-running sessions

### Debug Mode

Enable debug logging:

```javascript
// In your client configuration
{
  "trace": "verbose",
  "initializationOptions": {
    "debug": true
  }
}
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Run the test suite
6. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

- Create an issue on GitHub for bug reports
- Check the troubleshooting section for common problems
- Review the examples for testing scenarios