---

description: "Task list template for feature implementation"
---

# Tasks: Standalone Crystal Language Server Protocol

**Input**: Design documents from `/specs/001-crystal-lsp/`
**Prerequisites**: plan.md (required), spec.md (required), data-model.md, contracts/, research.md, quickstart.md

**Tests**: Unit tests required for core components, integration tests for LSP workflows, contract tests for protocol compliance

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3, US4)
- Include exact file paths in descriptions

## Path Conventions

- **Crystal LSP Server**: `src/core/`, `src/server/`, `src/utils/`, `src/types/`
- **Tests**: `tests/unit/`, `tests/integration/`, `tests/contract/`
- **Contracts**: `contracts/crystal-stdlib/`
- **Configuration**: Root level config files

<!--
  ============================================================================
  IMPORTANT: The tasks below are organized by user story for independent
  implementation and testing. Each user story can be developed and tested
  independently, enabling incremental delivery.

  User Stories:
  - US1: Real-time Code Analysis and Error Detection (P1)
  - US2: Code Completion and Intelligent Assistance (P1)
  - US3: Project Navigation and Refactoring Support (P2)
  - US4: High-Performance Large Project Support (P2)
  ============================================================================
-->

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [x] T001 Create project structure per implementation plan
- [x] T002 Initialize TypeScript project with bun dependencies
- [x] T003 [P] Configure TypeScript strict mode and build system
- [x] T004 [P] Set up bun test framework with .test.ts extensions
- [x] T005 [P] Configure ESLint and Prettier for code quality
- [x] T006 Create package.json with LSP server dependencies
- [x] T007 Set up development environment with debugging configuration
- [x] T008 Create initial TypeScript type definitions directory structure

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Core Language Infrastructure
- [x] T009 Create Crystal language token definitions in src/types/crystal.ts
- [x] T010 [P] Create Crystal AST node type definitions in src/types/crystal.ts
- [x] T011 [P] Create Crystal type system interfaces in src/types/crystal.ts
- [x] T012 [P] Create LSP protocol type definitions in src/types/lsp.ts
- [x] T013 [P] Create diagnostic error type definitions in src/types/crystal.ts

### LSP Server Foundation
- [ ] T014 Create LSP server connection handler in src/server/connection.ts
- [ ] T015 Create main LSP server entry point in src/server/index.ts
- [ ] T016 [P] Implement basic LSP message handling infrastructure
- [ ] T017 [P] Create document manager for file tracking in src/core/document-manager.ts
- [ ] T018 [P] Implement configuration management in src/utils/config.ts

### Performance and Caching Infrastructure
- [ ] T019 [P] Create content-based cache system in src/utils/cache.ts
- [ ] T020 [P] Implement dependency tracking for incremental analysis in src/core/dependency-tracker.ts
- [ ] T021 [P] Create project-wide index infrastructure in src/core/project-index.ts

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - Real-time Code Analysis and Error Detection (Priority: P1) 🎯 MVP

**Goal**: Provide immediate syntax and semantic error detection without Crystal compiler

**Independent Test**: Open Crystal file with intentional errors and verify diagnostics appear within 2 seconds

### Crystal Parser Foundation (US1)
- [ ] T022 [P] [US1] Create Crystal lexer in src/core/parser/lexer.ts
- [ ] T023 [P] [US1] Implement Crystal syntax parser in src/core/parser/parser.ts
- [ ] T024 [P] [US1] Create AST builder utilities in src/core/parser/ast-builder.ts
- [ ] T025 [US1] Implement Crystal token types and recognition patterns in src/core/parser/token-types.ts

### Semantic Analysis (US1)
- [ ] T026 [P] [US1] Create symbol table implementation in src/core/analyzer/symbol-table.ts
- [ ] T027 [P] [US1] Implement basic type inference engine in src/core/analyzer/type-inference.ts
- [ ] T028 [P] [US1] Create diagnostic engine for error detection in src/core/analyzer/diagnostic-engine.ts
- [ ] T029 [US1] Implement syntax error detection in src/core/analyzer/syntax-analyzer.ts

### LSP Integration for Diagnostics (US1)
- [ ] T030 [P] [US1] Implement textDocument/publishDiagnostics handler in src/core/lsp/diagnostics.ts
- [ ] T031 [P] [US1] Create real-time file change processing in src/core/document-processor.ts
- [ ] T032 [P] [US1] Implement debounced diagnostic publishing in src/core/lsp/diagnostics-publisher.ts
- [ ] T033 [US1] Connect parser output to diagnostic generation in src/core/analyzer/analysis-pipeline.ts

### Core Error Detection (US1)
- [ ] T034 [P] [US1] Implement undefined method detection in src/core/analyzer/method-resolution.ts
- [ ] T035 [P] [US1] Create type mismatch detection in src/core/analyzer/type-checker.ts
- [ ] T036 [P] [US1] Implement wrong number of arguments detection in src/core/analyzer/parameter-checker.ts
- [ ] T037 [US1] Create unreachable code detection in src/core/analyzer/control-flow.ts

**Checkpoint**: User Story 1 should be fully functional and testable independently

---

## Phase 4: User Story 2 - Code Completion and Intelligent Assistance (Priority: P1)

**Goal**: Provide context-aware code completion with method signatures and documentation

**Independent Test**: Type code in editor and verify completion suggestions appear with appropriate signatures

### Completion Infrastructure (US2)
- [ ] T038 [P] [US2] Create completion provider in src/core/lsp/completion.ts
- [ ] T039 [P] [US2] Implement context-aware completion engine in src/core/completion/completion-engine.ts
- [ ] T040 [P] [US2] Create method signature resolution in src/core/completion/signature-resolver.ts
- [ ] T041 [P] [US2] Implement completion ranking and filtering in src/core/completion/completion-ranker.ts

### Standard Library Integration (US2)
- [ ] T042 [P] [US2] Create standard library database in src/core/stdlib/stdlib-db.ts
- [ ] T043 [P] [US2] Implement tier 1 stdlib types (String, Array, Hash, Int32, etc.) in contracts/crystal-stdlib/tier1-types.ts
- [ ] T044 [P] [US2] Create stdlib method signatures for core types in contracts/crystal-stdlib/tier1-methods.ts
- [ ] T045 [P] [US2] Implement stdlib completion provider in src/core/completion/stdlib-completion.ts

### Project Symbol Completion (US2)
- [ ] T046 [P] [US2] Implement project-wide symbol indexing in src/core/indexing/symbol-indexer.ts
- [ ] T047 [P] [US2] Create class and module completion in src/core/completion/symbol-completion.ts
- [ ] T048 [P] [US2] Implement method completion with type awareness in src/core/completion/method-completion.ts
- [ ] T049 [P] [US2] Create variable and constant completion in src/core/completion/variable-completion.ts

### ECR Template Completion (US2)
- [ ] T050 [P] [US2] Implement ECR template parser in src/core/parser/ecr-parser.ts
- [ ] T051 [P] [US2] Create ECR Crystal code region detection in src/core/parser/ecr-region-detector.ts
- [ ] T052 [P] [US2] Implement ECR variable tracking in src/core/analyzer/ecr-variable-tracker.ts
- [ ] T053 [P] [US2] Create ECR-specific completion provider in src/core/completion/ecr-completion.ts

**Checkpoint**: User Stories 1 AND 2 should both work independently

---

## Phase 5: User Story 3 - Project Navigation and Refactoring Support (Priority: P2)

**Goal**: Enable efficient navigation and safe refactoring across Crystal codebases

**Independent Test**: Perform "go to definition" and "find references" operations across multiple files

### Navigation Infrastructure (US3)
- [ ] T054 [P] [US3] Create definition provider in src/core/lsp/definition.ts
- [ ] T055 [P] [US3] Implement references provider in src/core/lsp/references.ts
- [ ] T056 [P] [US3] Create workspace symbol provider in src/core/lsp/workspace-symbols.ts
- [ ] T057 [P] [US3] Implement document symbol provider in src/core/lsp/document-symbols.ts

### Symbol Resolution (US3)
- [ ] T058 [P] [US3] Create cross-file symbol resolution in src/core/analyzer/cross-file-resolver.ts
- [ ] T059 [P] [US3] Implement reference tracking and indexing in src/core/indexing/reference-indexer.ts
- [ ] T060 [P] [US3] Create symbol definition mapping in src/core/indexing/definition-indexer.ts
- [ ] T061 [P] [US3] Implement module and include path resolution in src/core/analyzer/module-resolver.ts

### Refactoring Support (US3)
- [ ] T062 [P] [US3] Create rename provider in src/core/lsp/rename.ts
- [ ] T063 [P] [US3] Implement safe rename with reference updates in src/core/refactoring/rename-engine.ts
- [ ] T064 [P] [US3] Create cross-file rename validation in src/core/refactoring/rename-validator.ts
- [ ] T065 [P] [US3] Implement symbol occurrence finder in src/core/refactoring/occurrence-finder.ts

### Advanced Navigation (US3)
- [ ] T066 [P] [US3] Create inheritance hierarchy navigation in src/core/navigation/inheritance-navigator.ts
- [ ] T067 [P] [US3] Implement module include/extend navigation in src/core/navigation/module-navigator.ts
- [ ] T068 [P] [US3] Create type definition navigation in src/core/navigation/type-navigator.ts

**Checkpoint**: All user stories should now be independently functional

---

## Phase 6: User Story 4 - High-Performance Large Project Support (Priority: P2)

**Goal**: Ensure responsive performance for projects with 1000+ files

**Independent Test**: Open large Crystal project and verify sub-2-second response times

### Performance Optimization (US4)
- [ ] T069 [P] [US4] Implement incremental parsing engine in src/core/parser/incremental-parser.ts
- [ ] T070 [P] [US4] Create lazy AST evaluation system in src/core/parser/lazy-ast.ts
- [ ] T071 [P] [US4] Implement content-based cache invalidation in src/utils/cache/content-cache.ts
- [ ] T072 [P] [US4] Create memory pool for AST nodes in src/utils/memory/ast-pool.ts

### Concurrent Processing (US4)
- [ ] T073 [P] [US4] Implement asynchronous task queue in src/utils/async/task-queue.ts
- [ ] T074 [P] [US4] Create document priority manager in src/core/priority/document-priority.ts
- [ ] T075 [P] [US4] Implement debounced change processing in src/utils/debounce/change-debouncer.ts
- [ ] T076 [P] [US4] Create concurrent file analysis worker in src/core/workers/analysis-worker.ts

### Resource Management (US4)
- [ ] T077 [P] [US4] Implement memory usage monitoring in src/utils/memory/memory-monitor.ts
- [ ] T078 [P] [US4] Create cache size management in src/utils/cache/cache-manager.ts
- [ ] T079 [P] [US4] Implement performance metrics collection in src/utils/performance/metrics-collector.ts
- [ ] T080 [P] [US4] Create automatic memory cleanup in src/utils/memory/memory-cleaner.ts

### Scalability Features (US4)
- [ ] T081 [P] [US4] Implement project-level indexing strategy in src/core/indexing/project-indexer.ts
- [ ] T082 [P] [US4] Create large project initialization optimization in src/core/init/project-init.ts
- [ ] T083 [P] [US4] Implement background analysis for non-active files in src/core/background/background-analyzer.ts
- [ ] T084 [P] [US4] Create performance profiling tools in src/utils/profiling/performance-profiler.ts

**Checkpoint**: Large project performance requirements met across all user stories

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

### Error Handling and Resilience
- [ ] T085 [P] Implement comprehensive error handling in src/core/errors/error-handler.ts
- [ ] T086 [P] Create graceful degradation for parse failures in src/core/errors/parse-fallback.ts
- [ ] T087 [P] Implement recovery mechanisms for analysis errors in src/core/errors/analysis-recovery.ts
- [ ] T088 [P] Create user-friendly error messages in src/core/errors/error-messages.ts

### Configuration and Customization
- [ ] T089 [P] Implement configuration file loading in src/utils/config/config-loader.ts
- [ ] T090 [P] Create user preference management in src/utils/config/user-preferences.ts
- [ ] T091 [P] Implement workspace-specific configuration in src/utils/config/workspace-config.ts
- [ ] T092 [P] Create configuration validation in src/utils/config/config-validator.ts

### Logging and Observability
- [ ] T093 [P] Implement structured logging system in src/utils/logging/logger.ts
- [ ] T094 [P] Create performance monitoring dashboard in src/utils/monitoring/performance-monitor.ts
- [ ] T095 [P] Implement debug mode with verbose output in src/utils/debug/debug-mode.ts
- [ ] T096 [P] Create telemetry collection for usage analytics in src/utils/telemetry/telemetry.ts

### Testing Infrastructure
- [ ] T097 [P] Create unit test framework setup in tests/unit/setup.ts
- [ ] T098 [P] Implement integration test helpers in tests/integration/helpers.ts
- [ ] T099 [P] Create LSP contract test suite in tests/contract/lsp-contracts.ts
- [ ] T100 [P] Implement performance benchmark tests in tests/performance/benchmarks.ts

### Documentation and Distribution
- [ ] T101 [P] Create API documentation generation in scripts/docs/generate-docs.ts
- [ ] T102 [P] Implement build system for distribution in scripts/build/build.ts
- [ ] T103 [P] Create cross-platform packaging in scripts/package/package.ts
- [ ] T104 [P] Set up continuous integration pipeline in .github/workflows/ci.yml

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3-6)**: All depend on Foundational phase completion
  - User stories can proceed in parallel (US1/US2 first, then US3/US4)
  - Each user story should be independently testable
- **Polish (Phase 7)**: Depends on all user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational - No dependencies on other stories
- **User Story 2 (P1)**: Can start after Foundational - May reuse components from US1
- **User Story 3 (P2)**: Can start after Foundational - Depends on indexing from US1/US2
- **User Story 4 (P2)**: Can start after Foundational - Enhances performance of all stories

### Within Each User Story

- Core infrastructure tasks marked [P] can run in parallel
- Parser tasks must complete before analyzer tasks
- Analyzer tasks must complete before LSP integration
- LSP integration tasks can proceed in parallel
- Performance optimizations can be applied incrementally

### Parallel Opportunities

- **All Setup tasks (T001-T008)** marked [P] can run in parallel
- **All Foundational tasks (T009-T021)** marked [P] can run in parallel
- **Within User Story 1**: Parser tasks (T022-T025) can run in parallel
- **Within User Story 2**: Stdb and project symbol tasks can run in parallel
- **Within User Story 3**: Navigation and refactoring tasks can run in parallel
- **Within User Story 4**: Performance optimization tasks can run in parallel

---

## Parallel Example: User Story 1

```bash
# Launch all parser tasks for User Story 1 together:
Task: "Create Crystal lexer in src/core/parser/lexer.ts"
Task: "Create Crystal AST node type definitions in src/types/crystal.ts"
Task: "Create Crystal language token definitions in src/types/crystal.ts"
Task: "Implement Crystal syntax parser in src/core/parser/parser.ts"

# Launch all semantic analysis tasks together:
Task: "Create symbol table implementation in src/core/analyzer/symbol-table.ts"
Task: "Implement basic type inference engine in src/core/analyzer/type-inference.ts"
Task: "Create diagnostic engine for error detection in src/core/analyzer/diagnostic-engine.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test User Story 1 independently
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently → Deploy/Demo
4. Add User Story 3 → Test independently → Deploy/Demo
5. Add User Story 4 → Test independently → Deploy/Demo
6. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Story 1 (Parser + Analysis)
   - Developer B: User Story 2 (Completion + Stdlib)
   - Developer C: User Story 3 (Navigation + Refactoring)
   - Developer D: User Story 4 (Performance + Optimization)
3. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Performance requirements (US4) should be considered throughout all stories
- ECR template support should be integrated into relevant completion and analysis tasks
- Standard library integration should follow tiered approach (core → common → extended)
- All TypeScript code must follow strict mode and constitutional requirements
- Tests should use bun test framework with .test.ts extensions
- Verify tests fail before implementing (TDD approach where applicable)
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence