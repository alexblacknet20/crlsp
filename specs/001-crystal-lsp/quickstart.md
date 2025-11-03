# Quickstart Guide: Crystal Language Server Protocol

**Created**: 2025-11-03
**Purpose**: Guide for setting up and using the Crystal LSP server
**Target Users**: Crystal developers, editor extension developers

## Overview

The Crystal Language Server Protocol (LSP) provides intelligent code editing features for Crystal without requiring the Crystal compiler. This guide covers installation, configuration, and usage with popular editors.

## Features

- **Real-time error detection** - Syntax and type checking as you type
- **Intelligent code completion** - Context-aware suggestions with type information
- **Navigation and refactoring** - Go to definition, find references, safe renaming
- **Documentation display** - Hover information for standard library and project code
- **ECR template support** - Crystal code completion within ECR templates
- **High performance** - Handles projects with 1000+ files efficiently

## System Requirements

- **Operating System**: Windows 10+, macOS 10.15+, Linux (Ubuntu 18.04+)
- **Memory**: 512MB minimum, 1GB recommended for large projects
- **Storage**: 50MB for LSP server + stdlib database
- **Runtime**: No Crystal compiler required

## Installation

### Option 1: Download Pre-built Binary

1. **Download** the appropriate binary for your platform:
   - Windows: `crystal-lsp-win.exe`
   - macOS: `crystal-lsp-macos` or `crystal-lsp-macos-arm64`
   - Linux: `crystal-lsp-linux`

2. **Install** to a location in your PATH:
   ```bash
   # Linux/macOS
   sudo mv crystal-lsp-linux /usr/local/bin/crystal-lsp
   chmod +x /usr/local/bin/crystal-lsp

   # Windows (run as Administrator)
   move crystal-lsp-win.exe C:\Program Files\Crystal LSP\crystal-lsp.exe
   ```

3. **Verify installation**:
   ```bash
   crystal-lsp --version
   # Expected output: Crystal LSP Server v1.0.0
   ```

### Option 2: Build from Source (Advanced)

```bash
# Prerequisites: Node.js 21+, Bun 1.0+
git clone https://github.com/your-org/crystal-lsp.git
cd crystal-lsp
bun install
bun run build

# The binary will be in dist/crystal-lsp
```

## Editor Configuration

### Visual Studio Code

#### Option 1: Install Extension (Recommended)

1. **Install** the official "Crystal Language Server" extension from VS Code marketplace
2. **Open** a Crystal project
3. **Configure** settings as needed:

```json
{
  "crystal-lsp.files.exclude": [
    "**/lib/**",
    "**/build/**",
    "**/.crystal/**"
  ],
  "crystal-lsp.stdlib.coverageTier": "core",
  "crystal-lsp.analysis.enableTypeChecking": true,
  "crystal-lsp.ecr.enableAnalysis": true
}
```

#### Option 2: Manual Configuration

1. **Install** the extension or configure manually in `settings.json`:

```json
{
  "crystal-lsp.server.path": "/path/to/crystal-lsp",
  "crystal-lsp.trace.server": "messages",
  "crystal-lsp.files.include": ["**/*.cr", "**/*.ecr"],
  "crystal-lsp.files.exclude": ["**/node_modules/**", "**/.git/**"]
}
```

2. **Restart** VS Code to activate the LSP server

### Neovim

#### Using nvim-lspconfig (Recommended)

1. **Install** nvim-lspconfig:

```lua
use {
  'neovim/nvim-lspconfig',
  config = function()
    require('lspconfig').crystal_lsp.setup({
      settings = {
        crystal = {
          files = {
            exclude = {"**/lib/**", "**/build/**"},
            maxFileSize = 1048576, -- 1MB
          },
          stdlib = {
            coverageTier = "core"
          },
          ecr = {
            enableAnalysis = true
          }
        }
      }
    })
  end
}
```

2. **Configure** keybindings:

```lua
local opts = { noremap=true, silent=true }
vim.keymap.set('n', 'gD', '<cmd>lua vim.lsp.buf.declaration()<CR>', opts)
vim.keymap.set('n', 'gd', '<cmd>lua vim.lsp.buf.definition()<CR>', opts)
vim.keymap.set('n', 'K', '<cmd>lua vim.lsp.buf.hover()<CR>', opts)
vim.keymap.set('n', 'gi', '<cmd>lua vim.lsp.buf.implementation()<CR>', opts)
vim.keymap.set('n', '<C-k>', '<cmd>lua vim.lsp.buf.signature_help()<CR>', opts)
vim.keymap.set('n', '<space>wa', '<cmd>lua vim.lsp.buf.add_workspace_folder()<CR>', opts)
vim.keymap.set('n', '<space>wr', '<cmd>lua vim.lsp.buf.remove_workspace_folder()<CR>', opts)
vim.keymap.set('n', '<space>wl', '<cmd>lua print(vim.inspect(vim.lsp.buf.list_workspace_folders()))<CR>', opts)
vim.keymap.set('n', '<space>D', '<cmd>lua vim.lsp.buf.type_definition()<CR>', opts)
vim.keymap.set('n', '<space>rn', '<cmd>lua vim.lsp.buf.rename()<CR>', opts)
vim.keymap.set('n', '<space>ca', '<cmd>lua vim.lsp.buf.code_action()<CR>', opts)
vim.keymap.set('n', 'gr', '<cmd>lua vim.lsp.buf.references()<CR>', opts)
```

#### Manual Configuration

```lua
local lspconfig = require('lspconfig')

lspconfig.crystal_lsp.setup({
  cmd = {'crystal-lsp', '--stdio'},
  filetypes = {'crystal', 'ecr'},
  root_dir = lspconfig.util.root_pattern('shard.yml', '.git'),
  settings = {
    crystal = {
      analysis = {
        enableTypeChecking = true,
        diagnosticDelay = 300
      }
    }
  }
})
```

### Other Editors

#### Sublime Text
1. Install the LSP package via Package Control
2. Add to LSP settings:
```json
{
  "clients": {
    "crystal": {
      "enabled": true,
      "command": ["crystal-lsp"],
      "selector": "source.crystal",
      "initializationOptions": {
        "crystal": {
          "stdlib": {"coverageTier": "core"}
        }
      }
    }
  }
}
```

#### Emacs (eglot)
```elisp
(add-to-list 'eglot-server-programs
             '(crystal-mode . ("crystal-lsp")))
(add-hook 'crystal-mode-hook 'eglot-ensure)
```

## Configuration

### Project Configuration

Create a `.crystal-lsp.json` file in your project root:

```json
{
  "files": {
    "include": ["**/*.cr", "**/*.ecr"],
    "exclude": [
      "**/lib/**",
      "**/build/**",
      "**/.crystal/**",
      "**/node_modules/**"
    ],
    "maxFileSize": 1048576
  },
  "analysis": {
    "enableTypeChecking": true,
    "enableDiagnostics": true,
    "diagnosticDelay": 300,
    "enableIncremental": true
  },
  "performance": {
    "maxConcurrentAnalyses": 4,
    "cacheSize": 10000,
    "analysisTimeout": 30000
  },
  "stdlib": {
    "coverageTier": "core",
    "autoUpdate": true,
    "customPaths": []
  },
  "ecr": {
    "enableAnalysis": true,
    "inferOutputType": true,
    "variableTracking": true
  },
  "features": {
    "completion": {
      "enable": true,
      "includeStdlib": true,
      "includePrivate": false,
      "maxResults": 50
    },
    "hover": {
      "enable": true,
      "includeDocumentation": true,
      "includeTypeInfo": true
    },
    "navigation": {
      "enableDefinition": true,
      "enableReferences": true,
      "enableSymbolSearch": true
    }
  }
}
```

### Environment Variables

- `CRYSTAL_LSP_LOG_LEVEL`: Set logging level (`debug`, `info`, `warn`, `error`)
- `CRYSTAL_LSP_CACHE_DIR`: Custom cache directory
- `CRYSTAL_LSP_CONFIG_PATH`: Custom configuration file path

### Coverage Tiers

Configure the level of standard library support:

- `"core"`: Essential types (String, Array, Hash, Int32, etc.)
- `"common"`: Core + common operations (IO, collections, iteration)
- `"extended"`: Common + advanced features (HTTP, JSON, concurrency)
- `"complete"`: Full standard library with all modules

## Usage

### Basic Code Completion

```crystal
# Type 'arr.' and see completion suggestions
arr = [1, 2, 3]
arr.           # Shows: each, map, select, first, last, size, etc.

# Method signatures with types
arr.map do |x|
  x.           # Shows: to_s, to_i, etc. (inferred as Int32)
end

# Standard library completion
"hello".       # Shows: split, upcase, downcase, strip, size, etc.
```

### Error Detection

The LSP automatically detects and highlights:

```crystal
# Syntax errors
class MyClass     # Missing 'end'
  def method      # Missing 'end'

# Type errors
num = 42
num = "hello"     # Error: IncompatibleAssignment

# Undefined methods
arr = [1, 2, 3]
arr.unknown_method  # Error: UndefinedMethod

# Wrong argument counts
[1, 2, 3].first(5, 10)  # Error: WrongNumberOfArguments
```

### Navigation

- **Go to Definition**: `F12` or `Ctrl+Click` on symbol
- **Find References**: `Shift+F12` on symbol
- **Go to Symbol**: `Ctrl+Shift+O` (VS Code) or `:Telescope lsp_document_symbols` (Neovim)

### ECR Template Support

```ecr
<%# app/views/index.ecr %>
<h1>Welcome, <%= @user.name %>!</h1>

<% @posts.each do |post| %>
  <article>
    <h2><%= post.title %></h2>
    <p><%= post.content %></p>
  </article>
<% end %>

<%# Crystal completion works inside these blocks %>
<% @user.  # Shows user methods: name, email, etc. %>
```

### Hover Information

Hover over symbols to see:
- Type information
- Method signatures
- Documentation
- Source location

## Performance Tips

### For Large Projects

1. **Configure exclude patterns** to ignore non-source files:
```json
{
  "files": {
    "exclude": [
      "**/lib/**",
      "**/build/**",
      "**/node_modules/**",
      "**/coverage/**"
    ]
  }
}
```

2. **Adjust performance settings**:
```json
{
  "performance": {
    "maxConcurrentAnalyses": 2,    // Reduce for older machines
    "cacheSize": 5000,             // Limit memory usage
    "analysisTimeout": 15000       // Shorter timeout
  }
}
```

3. **Use appropriate coverage tier**:
```json
{
  "stdlib": {
    "coverageTier": "core"        // Start with core, upgrade as needed
  }
}
```

### Optimizing Startup Time

1. **Use solid-state storage** for cache directory
2. **Exclude large binary files** from analysis
3. **Limit concurrent analyses** on systems with limited RAM

## Troubleshooting

### Common Issues

#### Server Won't Start

1. **Check binary permissions**:
```bash
# Linux/macOS
chmod +x /usr/local/bin/crystal-lsp

# Verify installation
crystal-lsp --version
```

2. **Check editor configuration**:
- Ensure correct path to crystal-lsp binary
- Verify file type associations (.cr, .ecr)
- Check LSP client logs

#### No IntelliSense/Autocompletion

1. **Verify file associations**:
- Ensure `.cr` files are detected as Crystal
- Check that `.ecr` files are included

2. **Check project detection**:
- Ensure you're in a directory with Crystal files
- Try opening a `.cr` file directly

3. **Review configuration**:
```json
{
  "features": {
    "completion": {
      "enable": true,
      "includeStdlib": true
    }
  }
}
```

#### Slow Performance

1. **Adjust configuration**:
```json
{
  "performance": {
    "maxConcurrentAnalyses": 2,
    "diagnosticDelay": 500
  }
}
```

2. **Exclude unnecessary files**:
```json
{
  "files": {
    "exclude": [
      "**/large-data/**",
      "**/generated/**"
    ]
  }
}
```

3. **Clear cache**:
```bash
# Remove cache directory
rm -rf ~/.cache/crystal-lsp
```

#### Incorrect Type Information

1. **Check stdlib coverage**:
```json
{
  "stdlib": {
    "coverageTier": "core"  // Try "common" for more coverage
  }
}
```

2. **Restart LSP server** in your editor

3. **Check for Crystal version compatibility**:
- Ensure your code matches Crystal 1.0+ syntax
- Some newer features may not be fully supported

### Debug Mode

Enable debug logging for troubleshooting:

```bash
# Set environment variable
export CRYSTAL_LSP_LOG_LEVEL=debug

# Or in configuration
{
  "logging": {
    "level": "debug",
    "file": "/tmp/crystal-lsp.log"
  }
}
```

### Getting Help

1. **Check logs** in your editor's LSP output panel
2. **Visit** the project GitHub repository for known issues
3. **File an issue** with:
   - Operating system and editor version
   - Crystal LSP version (`crystal-lsp --version`)
   - Configuration file contents
   - Example code that reproduces the issue
   - LSP log output (with debug mode enabled)

## Advanced Usage

### Custom Standard Library Paths

Add additional Crystal library paths:

```json
{
  "stdlib": {
    "customPaths": [
      "/opt/crystal/lib",
      "~/crystal-libs",
      "./vendor/crystal"
    ]
  }
}
```

### Integration with Build Tools

Configure for specific Crystal project structures:

```json
{
  "files": {
    "include": [
      "src/**/*.cr",
      "spec/**/*.cr",
      "lib/**/*.cr",
      "views/**/*.ecr"
    ],
    "exclude": [
      "lib/**/build/**",
      "**/.crystal/**"
    ]
  }
}
```

### Workspace Folders

For multi-root workspaces, configure each folder separately:

```json
{
  "workspaceFolders": [
    {
      "uri": "file:///path/to/backend",
      "name": "Backend API"
    },
    {
      "uri": "file:///path/to/frontend",
      "name": "Frontend"
    }
  ]
}
```

## Contributing

The Crystal LSP project welcomes contributions! See the project repository for:
- Bug reports and feature requests
- Development setup instructions
- Code contribution guidelines
- Documentation improvements

## License

The Crystal Language Server Protocol is licensed under the MIT License. See the LICENSE file for details.