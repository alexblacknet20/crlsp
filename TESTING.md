# Testing Guide for Crystal Language Server

This guide provides comprehensive instructions for testing the Crystal Language Server implementation.

## Quick Start Testing

### Automated Testing

The easiest way to test the language server is using our automated test script:

```bash
# Build the simple server
npm run build:simple

# Run the automated tests
npm test
```

This will test all core LSP functionality:
- ✅ Server initialization
- ✅ Document opening and change handling
- ✅ Code completion
- ✅ Go-to-definition
- ✅ Hover information
- ✅ Document symbols
- ✅ Real-time validation

## Manual Testing in Editors

### 1. VS Code Integration

#### Setup Steps

1. **Install VS Code** if you haven't already

2. **Install the Crystal Extension**:
   ```
   Open VS Code → Extensions → Search "Crystal" → Install "Crystal Language" by Akihito Kondo
   ```

3. **Configure VS Code to use our server**:
   - Open VS Code settings (File → Preferences → Settings or `Ctrl+,`)
   - Add this to your `settings.json`:
   ```json
   {
     "crystal-lang.server.path": "/full/path/to/your/crlsp/dist/simple-server.js",
     "crystal-lang.server.enabled": true,
     "crystal-lang.trace.server": "verbose"
   }
   ```

4. **Restart VS Code**

#### Testing in VS Code

Create a test Crystal file (`test.cr`):

```crystal
class Person
  property name : String
  property age : Int32

  def initialize(@name : String, @age : Int32)
  end

  def greet
    "Hello, I'm #{@name}!"
  end
end

person = Person.new("Alice", 30)
puts person.greet
```

**Test these features:**

1. **Code Completion**:
   - Type `person.` and trigger completion (Ctrl+Space)
   - Should see: `greet`, `name`, `age`, `name=`, `age=`

2. **Go to Definition**:
   - Right-click on `Person` → "Go to Definition"
   - Should jump to the class definition

3. **Hover Information**:
   - Hover over `person`
   - Should show type information

4. **Document Symbols**:
   - Open Command Palette (Ctrl+Shift+P)
   - Type "Go to Symbol in File"
   - Should see `Person` class and `initialize`, `greet` methods

### 2. Neovim Integration

#### Setup Steps

1. **Install Neovim LSP client** (using nvim-lspconfig):

```lua
-- In your init.lua
local lspconfig = require('lspconfig')

lspconfig.crystalline.setup {
  cmd = { 'node', '/full/path/to/your/crlsp/dist/simple-server.js' },
  filetypes = { 'crystal' },
  root_dir = lspconfig.util.root_pattern('shard.yml', '.git'),
  settings = {}
}
```

Or if you prefer a custom setup:

```lua
-- Custom LSP configuration
local configs = require 'lspconfig/configs'
local util = require 'lspconfig.util'

configs.crystal_lsp = {
  default_config = {
    cmd = { 'node', '/full/path/to/your/crlsp/dist/simple-server.js' },
    filetypes = { 'crystal' },
    root_dir = function(fname)
      return util.root_pattern('shard.yml', '.git')(fname) or util.path.dirname(fname)
    end,
    settings = {},
  },
}

-- Setup the LSP
require 'lspconfig'.crystal_lsp.setup{}
```

2. **Add Crystal file detection**:
```lua
-- Add to your filetypes configuration
vim.cmd([[autocmd BufRead,BufNewFile *.cr set filetype=crystal]])
```

#### Testing in Neovim

1. **Code Completion**:
   - Open a `.cr` file
   - In Insert mode, press `Ctrl+X Ctrl+O`
   - Should see completion suggestions

2. **Go to Definition**:
   - Place cursor on a symbol
   - Type `gd` (go to definition)
   - Should jump to definition

3. **Hover**:
   - Place cursor on a symbol
   - Type `K` (hover)
   - Should show information

4. **Document Symbols**:
   - Type `:Telescope lsp_document_symbols`
   - Should list all symbols in the file

### 3. Manual LSP Testing (Command Line)

For direct LSP testing, you can use the command line:

```bash
# Start the server
npm run start:simple

# In another terminal, send LSP messages
echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"processId":1234,"rootUri":"file:///test","capabilities":{}}}' | nc localhost 0
```

## Testing Scenarios

### Basic Completion Tests

Test these completion scenarios:

```crystal
# Test 1: Method completion after dot
str = "hello"
str.  # Should suggest upcase, downcase, capitalize, etc.

# Test 2: Type completion
class My  # Should suggest class, module keywords

# Test 3: Property completion
class Test
  @property name : String

  def test
    @name.  # Should suggest String methods
  end
end
```

### Error Detection Tests

Test these error scenarios:

```crystal
# Should show type error
def add(a : Int32, b : Int32) : Int32
  a + b
end

result = add("hello", 5)  # String instead of Int32

# Should show undefined method error
number = 42
number.some_undefined_method  # Method doesn't exist on Int32

# Should show missing 'end' error
class TestClass
  def test_method
    # Missing 'end' keyword
```

### Navigation Tests

Test these navigation scenarios:

```crystal
class NavigationTest
  def self.class_method
    "Class method"
  end

  def instance_method
    "Instance method"
  end
end

obj = NavigationTest.new
result = obj.instance_method  # Test go-to-definition
NavigationTest.class_method  # Test go-to-definition
```

## Performance Testing

### Monitoring Performance

The language server includes performance monitoring. To enable detailed logging:

```json
{
  "initializationOptions": {
    "performance": {
      "enableMonitoring": true,
      "enableAlerts": true
    }
  }
}
```

### Stress Testing

Create large Crystal files to test performance:

```crystal
# Large class with many methods
class StressTest
  {% for i in 0..100 %}
    def method_{{i}}(param : String)
      param.upcase + "_{{i}}"
    end
  {% end %}
end

# Deep inheritance
class A < String; end
class B < A; end
class C < B; end
class D < C; end
class E < D; end
```

## Troubleshooting

### Common Issues

1. **Server won't start**:
   ```bash
   # Check Node.js version
   node --version  # Should be 18+

   # Check if server is built
   ls -la dist/simple-server.js

   # Try building manually
   npm run build:simple
   ```

2. **LSP features not working in editor**:
   - Verify the server path is correct in editor configuration
   - Check editor console for error messages
   - Ensure `.cr` files are recognized as Crystal files

3. **Performance issues**:
   - Monitor memory usage: Check console logs for performance alerts
   - Try restarting the language server
   - Reduce workspace size if testing large codebases

4. **Completion not showing**:
   - Ensure Crystal files have `.cr` extension
   - Check if server is running (look for process in task manager)
   - Verify editor LSP client is configured correctly

### Debug Mode

Enable debug logging:

```json
{
  "trace": "verbose",
  "initializationOptions": {
    "debug": true
  }
}
```

Check logs in:
- **VS Code**: View → Output → Select "Crystal Language"
- **Neovim**: `:LspLog`
- **Command Line**: Server stdout/stderr

## Advanced Testing

### Testing with Real Crystal Projects

1. **Clone a Crystal project**:
   ```bash
   git clone https://github.com/crystal-lang/crystal.git
   cd crystal
   ```

2. **Open in editor with our LSP**:
   - Test completion with Crystal's own codebase
   - Test navigation in large codebase
   - Test performance with many files

### Integration Testing

Test these integration scenarios:

1. **Multiple files**: Test navigation across multiple Crystal files
2. **Dependencies**: Test with `require` statements and module loading
3. **Shard projects**: Test with Crystal shard.yml projects
4. **Large files**: Test performance with files 1000+ lines

## Expected Results

### Working Features

✅ **Code Completion**: Should show Crystal keywords, types, and methods
✅ **Go to Definition**: Should navigate to class/method definitions
✅ **Hover**: Should show type information and documentation
✅ **Document Symbols**: Should list classes, methods, and modules
✅ **Error Detection**: Should find type errors and syntax issues
✅ **Real-time Updates**: Should update as you type

### Performance Characteristics

- **Startup time**: < 2 seconds for simple server
- **Completion response**: < 100ms for basic completion
- **Memory usage**: < 50MB for typical workloads
- **Large files**: Should handle 1000+ line files without issues

If you encounter issues that don't match these expectations, please check the troubleshooting section above.