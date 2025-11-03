# Implementation Plan: Standalone Crystal Language Server Protocol

**Branch**: `001-crystal-lsp` | **Date**: 2025-11-03 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/001-crystal-lsp/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/commands/plan.md` for the execution workflow.

## Summary

Create a standalone Language Server Protocol (LSP) server for Crystal language that provides real-time code analysis, intelligent completion, navigation, and refactoring support without requiring Crystal compiler installation. The server will parse .cr and .ecr files, implement Crystal-specific type inference, and support projects with 1000+ files while maintaining sub-2-second response times.

## Technical Context

<!--
  ACTION REQUIRED: Replace the content in this section with the technical details
  for the project. The structure here is presented in advisory capacity to guide
  the iteration process.
-->

**Language/Version**: TypeScript 5.x with strict mode (per Constitution II)
**Primary Dependencies**: bun (latest stable) + LSP server libraries + TypeScript-specific libraries (per Constitution II, V)
**Storage**: File system based project indexing, in-memory AST and type caches
**Testing**: bun test framework with .test.ts extensions (per Constitution III)
**Target Platform**: Node.js/bun runtime for cross-platform distribution
**Project Type**: CLI server application with library reusability
**Performance Goals**: Sub-500ms completion, <2s diagnostics, <30s startup for 1000+ files, <1GB memory usage
**Constraints**: No Crystal compiler dependency, self-contained executable distribution, Crystal 1.0+ compatibility
**Scale/Scope**: Enterprise-grade LSP supporting large Crystal projects (1000+ files) with incremental parsing

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Constitution Gates

- [x] **Type-Safe Development**: All code uses TypeScript with strict types (Constitution I) ✅
- [x] **Modern Tooling**: Uses bun as package manager and runtime (Constitution II) ✅
- [x] **Test-First Development**: Tests written before implementation (Constitution III) ✅
- [x] **Performance & Simplicity**: No unnecessary dependencies, optimized solutions (Constitution IV) ✅
- [x] **Strict Dependency Management**: All deps declared in package.json (Constitution V) ✅

**Status**: ✅ All constitution gates satisfied. No violations detected.

### Post-Phase 1 Re-evaluation

After completing Phase 1 design (data model, contracts, and architecture), the design continues to satisfy all constitution requirements:

- **Type-Safe Development**: Data model defines comprehensive TypeScript interfaces with strict typing ✅
- **Modern Tooling**: Architecture leverages bun for package management and LSP libraries ✅
- **Test-First Development**: Test structure defined with unit, integration, and contract test categories ✅
- **Performance & Simplicity**: Incremental parsing and caching strategies address performance goals ✅
- **Strict Dependency Management**: Clear dependency management and distribution approach defined ✅

**Final Status**: ✅ Constitution fully satisfied. Ready for implementation phase.

## Project Structure

### Documentation (this feature)

```text
specs/001-crystal-lsp/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
│   ├── lsp-api.md       # LSP method specifications
│   └── crystal-stdlib.md # Standard library signatures
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)
<!--
  ACTION REQUIRED: Replace the placeholder tree below with the concrete layout
  for this feature. Delete unused options and expand the chosen structure with
  real paths (e.g., apps/admin, packages/something). The delivered plan must
  not include Option labels.
-->

```text
# Crystal LSP Server Project
src/
├── core/
│   ├── parser/           # Crystal language parser
│   ├── analyzer/         # Semantic analyzer and type inference
│   ├── lsp/              # LSP protocol implementation
│   └── stdlib/           # Standard library database
├── server/
│   ├── connection.ts     # LSP server connection handling
│   └── index.ts          # Main server entry point
├── utils/
│   ├── cache.ts          # Content-based caching
│   └── config.ts         # Configuration management
└── types/
    ├── crystal.ts        # Crystal language type definitions
    └── lsp.ts            # LSP protocol type definitions

tests/
├── unit/
│   ├── parser/           # Parser unit tests
│   ├── analyzer/         # Analyzer unit tests
│   └── lsp/              # LSP protocol tests
├── integration/
│   ├── crystal-files/    # Test Crystal source files
│   └── end-to-end/       # Full LSP workflow tests
└── contract/
    └── lsp-compliance.ts # LSP standard compliance tests

contracts/
├── crystal-stdlib/       # Generated stdlib signatures
└── ecr-templates/        # ECR template test cases
```

**Structure Decision**: Single TypeScript project with modular architecture separating Crystal language parsing, LSP protocol handling, and server infrastructure. The structure supports incremental parsing, independent testing of components, and reusability as both a server and library.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| [e.g., 4th project] | [current need] | [why 3 projects insufficient] |
| [e.g., Repository pattern] | [specific problem] | [why direct DB access insufficient] |
