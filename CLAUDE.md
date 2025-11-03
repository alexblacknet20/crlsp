# Claude Code Context: CRLSP Project

## Project Overview

**Project Name**: CRLSP (Crystal Language Server Protocol)
**Mission**: Create a standalone TypeScript-based Language Server Protocol for Crystal that provides intelligent code editing features without requiring Crystal compiler installation.

## Technology Stack

### Core Technologies
- **Language**: TypeScript 5.x with strict mode (per Constitution I)
- **Runtime**: bun (latest stable) for package management and execution (per Constitution II)
- **Testing**: bun test framework with .test.ts extensions (per Constitution III)
- **Architecture**: CLI server application with library reusability

### Key Dependencies
- **LSP Protocol**: vscode-languageserver-node for protocol compliance
- **Performance**: p-queue, lru-cache, chokidar for optimization
- **Crystal Support**: Custom Crystal parser and type system implementation
- **Distribution**: Self-contained executable with minimal dependencies

## Project Structure

```
crlsp/
├── src/
│   ├── core/
│   │   ├── parser/           # Crystal language parser
│   │   ├── analyzer/         # Semantic analyzer and type inference
│   │   ├── lsp/              # LSP protocol implementation
│   │   └── stdlib/           # Standard library database
│   ├── server/
│   │   ├── connection.ts     # LSP server connection handling
│   │   └── index.ts          # Main server entry point
│   ├── utils/
│   │   ├── cache.ts          # Content-based caching
│   │   └── config.ts         # Configuration management
│   └── types/
│       ├── crystal.ts        # Crystal language type definitions
│       └── lsp.ts            # LSP protocol type definitions
├── tests/
│   ├── unit/                 # Unit tests for core components
│   ├── integration/          # End-to-end LSP workflow tests
│   └── contract/             # LSP standard compliance tests
└── contracts/
    ├── crystal-stdlib/       # Generated stdlib signatures
    └── ecr-templates/        # ECR template test cases
```

## Feature Specifications

### Current Feature: 001-crystal-lsp

**Status**: Planning Complete → Ready for Implementation
**Priority**: Core Infrastructure (Language Server for Crystal)

### Key Requirements
- Parse Crystal source files (.cr) and ECR templates (.ecr) without Crystal compiler
- Support Crystal 1.0+ with backward compatibility
- Implement tiered standard library coverage (core → common → extended → complete)
- Provide real-time diagnostics with sub-2-second response times
- Support projects with 1000+ files with incremental parsing
- Cross-platform distribution as self-contained executable

### Success Criteria
- Developers receive diagnostics within 2 seconds of changes
- Code completion appears within 500ms for projects up to 1000 files
- 95% of valid Crystal code parsed successfully without compiler
- LSP server starts in under 30 seconds for large projects
- Memory usage remains under 1GB during extended use

## Crystal Language Features Supported

### Core Constructs
- Classes, modules, methods with inheritance and inclusion
- Generic types: `Array(T)`, `Hash(K, V)`, unions: `Int32 | String | Nil`
- Type aliases: `alias UserID = Int32`
- Visibility modifiers: public, private, protected
- Method overloading with type-specific resolution

### Advanced Features
- ECR template parsing: `<% %>` for code, `<%= %>` for output
- Macro pattern recognition and simulation
- Flow-sensitive type inference with union narrowing
- Instance variable tracking in templates

### Standard Library Integration
- **Tier 1 (Core)**: String, Array, Hash, Int32, Float64, Bool, Nil, basic operations
- **Tier 2 (Common)**: Set, Deque, Range, Enumerable, functional methods
- **Tier 3 (Extended)**: IO, File, HTTP, JSON, YAML, Regex
- **Tier 4 (Advanced)**: Fiber, Channel, Time, concurrency primitives

## Development Workflow

### Constitution Compliance
1. **Type-Safe Development**: All TypeScript with strict types, no implicit any
2. **Modern Tooling**: Use bun for package management, testing, and builds
3. **Test-First Development**: TDD with Red-Green-Refactor cycle
4. **Performance & Simplicity**: Optimize for sub-second response times
5. **Strict Dependency Management**: Explicit dependencies, locked versions

### Quality Gates
- All tests must pass before commits
- TypeScript strict mode compilation
- Performance benchmarks for large projects
- LSP protocol compliance verification

## Performance Requirements

### Response Time Targets
- **Completion**: <100ms (cache hit), <300ms (cache miss)
- **Diagnostics**: <2 seconds, debounced 300ms
- **Navigation**: <200ms for definition, <300ms for references
- **Startup**: <30 seconds for 1000+ file projects

### Resource Constraints
- **Memory**: <1GB for large projects
- **Concurrent Analyses**: Maximum 4 parallel file analyses
- **Cache Size**: 10,000 entries with LRU eviction
- **File Size Limit**: 1MB per file analysis

## Integration Points

### Editor Support
- **VS Code**: Official extension with standard LSP configuration
- **Neovim**: nvim-lspconfig integration
- **Other Editors**: Generic LSP client support

### Configuration
- Project-level `.crystal-lsp.json` configuration files
- Environment variables for logging and cache directory
- Tiered stdlib coverage selection
- File inclusion/exclusion patterns

## Implementation Progress

### Phase 0: Research ✅ COMPLETE
- Crystal language parsing strategies
- LSP server implementation patterns
- Standard library integration approaches
- Performance optimization techniques

### Phase 1: Design ✅ COMPLETE
- Data model for Crystal AST and type system
- LSP API specification
- Standard library database structure
- Quickstart guide and documentation

### Next Phase: Implementation (Ready)
- Core Crystal parser implementation
- LSP server foundation
- Standard library tier 1 integration
- Basic diagnostics and completion

## Testing Strategy

### Unit Tests
- Crystal parser with comprehensive syntax coverage
- Type inference algorithm with edge cases
- LSP protocol compliance verification
- Performance benchmarks and regression tests

### Integration Tests
- End-to-end LSP workflow testing
- Multi-file project analysis
- ECR template mixed syntax parsing
- Large project performance validation

### Contract Tests
- LSP 3.17 protocol compliance
- Crystal language specification adherence
- Cross-platform distribution testing
- Editor integration compatibility

## Deployment and Distribution

### Build Process
- TypeScript compilation with strict mode
- Bun bundling for optimized distribution
- Cross-platform binary generation
- Standard library database packaging

### Distribution Channels
- GitHub releases with platform-specific binaries
- npm package for Node.js-based distribution
- VS Code marketplace extension
- Package manager repositories (Homebrew, apt, etc.)

## Contributing Guidelines

### Code Standards
- Follow TypeScript strict mode conventions
- Use bun for all package management tasks
- Implement comprehensive test coverage
- Document complex algorithms and design decisions

### Review Process
- All changes require constitution compliance check
- Performance impact assessment for new features
- LSP protocol compatibility verification
- Cross-platform testing requirements

---

**Last Updated**: 2025-11-03
**Next Milestone**: Begin implementation Phase 2 - Core Parser Development