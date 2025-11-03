# Feature Specification: Standalone Crystal Language Server Protocol

**Feature Branch**: `001-crystal-lsp`
**Created**: 2025-11-03
**Status**: Draft
**Input**: User description: "Создать полностью автономную реализацию сервера Language Server Protocol для языка Crystal, не зависящую от компилятора Crystal и его инструментов. Сервер должен анализировать исходные файлы .cr и .ecr, выполнять синтаксическую и семантическую проверку, осуществлять вывод и проверку типов, выдавать подсказки сигнатур и документацию для всех встроенных методов, классов и типов стандартной библиотеки Crystal, а также индексировать типы и методы проекта для завершения кода, навигации и рефакторингов. Поддержать стандартные LSP-методы: textDocument/publishDiagnostics (диагностика синтаксиса и модули, классы, include/extend, alias, generics, объединения (union), Nil, self, константы, enum, псевдонимы типов, rescue/ensure, замыкания и yield, а также ECR-шаблоны. Встроить базу сигнатур и перегрузок встроенных методов и методов stdlib с точными типами аргументов, возвращаемыми типами и документацией; индексировать типы и методы проекта для завершения, определений, поиска ссылок и переименования. Генерировать диагностики для ошибок и предупреждений, включая UndefinedMethod, UndefinedLocalVariable, WrongNumberOfArguments, IncompatibleAssignment, CannotInstantiateAbstract, MainCantBeNil, UnreachableCode, UnknownAttribute, InvalidGenericType, MismatchedReturnType, InvalidNilAssignment, Unsuppoсходникам, включение/исключение файлов и каталогов, уровень логирования, включение/отключение проверки типов при изменении, стратегия форматирования, включение inlay hints, таймауты и лимиты, режим инкрементальной индексации. Обеспечить устойчивую производительность при больших проектах за счет инкрементального парсинга, ленивого вычисления AST и типов, кэша по хэшам содержимого, асинхронной очереди задач, приоритетов документов по активности, дебаунса изменений, ограничения количества одновременно обрабатываемых файлов и возможности включения/отключекта и скриптами для CI, примеры интеграции с популярными редакторами (VS Code: расширение и настройка; Neovim: конфигурация nvim-lspconfig или native клиента), а также способ повторного использования (например, библиотека/ассет) для встраивания анализатора в другие инструменты без компилятора Crystal."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Real-time Code Analysis and Error Detection (Priority: P1)

Crystal developers write code in their preferred editor and receive instant feedback about syntax errors, type mismatches, undefined methods, and other issues as they type, without waiting for the Crystal compiler.

**Why this priority**: This provides the core value of an LSP - immediate feedback that significantly improves developer productivity and code quality.

**Independent Test**: Can be tested by opening a Crystal file with intentional errors and verifying that diagnostics appear in real-time in the editor without requiring compilation.

**Acceptance Scenarios**:

1. **Given** a Crystal developer opens a .cr file in an editor, **When** they introduce a syntax error, **Then** the error is highlighted and diagnosed within 2 seconds without running crystal compiler
2. **Given** a developer references an undefined method, **When** they type the method call, **Then** the LSP immediately shows an "UndefinedMethod" diagnostic
3. **Given** a developer assigns an incompatible type to a variable, **When** they complete the assignment, **Then** an "IncompatibleAssignment" diagnostic appears
4. **Given** a developer opens multiple Crystal files, **When** they make changes, **Then** diagnostics appear for all open files and affected project files

---

### User Story 2 - Code Completion and Intelligent Assistance (Priority: P1)

Crystal developers receive context-aware code completion suggestions including method signatures, type information, and documentation while writing code.

**Why this priority**: Code completion is a fundamental LSP feature that dramatically speeds up development and reduces errors.

**Independent Test**: Can be tested by typing code in an editor and verifying that completion suggestions appear with appropriate signatures and documentation.

**Acceptance Scenarios**:

1. **Given** a developer types a class name followed by a dot, **When** they request completion, **Then** all available methods and properties are listed with their signatures
2. **Given** a developer starts typing a method name, **When** completion is triggered, **Then** matching methods from the current class and included modules are suggested
3. **Given** a developer requests completion for a built-in Crystal method, **When** they select an option, **Then** the method signature and documentation are displayed
4. **Given** a developer is working in an ECR template file, **When** they request completion, **Then** Crystal-specific completions are available within ECR syntax

---

### User Story 3 - Project Navigation and Refactoring Support (Priority: P2)

Crystal developers can efficiently navigate through large codebases, find definitions, locate references, and perform safe refactoring operations.

**Why this priority**: Navigation and refactoring capabilities enable developers to work effectively on large Crystal projects.

**Independent Test**: Can be tested by performing "go to definition" and "find references" operations on various code elements across multiple files.

**Acceptance Scenarios**:

1. **Given** a developer right-clicks on a method name, **When** they select "Go to Definition", **Then** the editor navigates to the method implementation
2. **Given** a developer selects "Find References" on a class, **Then** all usages of that class are listed across the project
3. **Given** a developer renames a method using the refactoring tool, **Then** all references to that method are updated automatically
4. **Given** a developer uses "Go to Symbol" to search for a specific type, **Then** they can quickly navigate to any class, module, or method in the project

---

### User Story 4 - High-Performance Large Project Support (Priority: P2)

Teams working on large Crystal codebases (1000+ files) experience responsive LSP performance without significant delays or resource consumption.

**Why this priority**: Performance is critical for adoption in enterprise environments where slow tools hinder productivity.

**Independent Test**: Can be tested by opening a large Crystal project and measuring response times for various operations.

**Acceptance Scenarios**:

1. **Given** a project with 1000+ Crystal files, **When** the LSP server starts, **Then** it becomes ready for use within 30 seconds
2. **Given** a developer makes changes in a large project, **When** they type code, **Then** diagnostics and completions appear within 2 seconds
3. **Given** multiple developers work on the same project simultaneously, **When** they request LSP operations, **Then** response times remain under 3 seconds
4. **Given** the LSP server runs for extended periods, **When** monitoring memory usage, **Then** it remains stable without significant memory leaks

---

### Edge Cases

- What happens when Crystal source files contain invalid UTF-8 encoding?
- How does system handle extremely large single files (>10,000 lines)?
- How does system respond when project contains circular dependencies or complex include chains?
- What happens when ECR template files contain invalid Crystal syntax mixed with template syntax?
- How does system handle Crystal projects with missing or invalid shard.yml dependencies?

## Clarifications

### Session 2025-11-03

- Q: What Crystal language version compatibility strategy should the LSP support? → A: Crystal 1.0+ with backward compatibility focus
- Q: What deployment and distribution strategy should the LSP server use? → A: Self-contained executable with minimal dependencies
- Q: What standard library coverage scope should the LSP implement? → A: Core stdlib priority with tiered coverage approach
- Q: What level of configuration granularity should the LSP support? → A: Essential configuration options with smart defaults
- Q: What depth of ECR template analysis should the LSP provide? → A: Crystal code analysis within ECR with template structure awareness

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST parse Crystal source files (.cr) and ECR template files (.ecr) without requiring Crystal compiler installation, supporting Crystal 1.0+ with backward compatibility focus
- **FR-002**: System MUST perform syntax analysis and identify syntax errors with accurate line and column information
- **FR-003**: System MUST implement semantic analysis including type inference, method resolution, and module/include tracking
- **FR-004**: System MUST provide real-time diagnostics via textDocument/publishDiagnostics for all error types (UndefinedMethod, WrongNumberOfArguments, IncompatibleAssignment, etc.)
- **FR-005**: System MUST support code completion for methods, properties, types, and constants with signature information
- **FR-006**: System MUST include comprehensive database of Crystal standard library methods with accurate type signatures and documentation, using core stdlib priority with tiered coverage approach (core > common > extended)
- **FR-007**: System MUST support "Go to Definition" navigation for classes, modules, methods, and constants
- **FR-008**: System MUST support "Find References" to locate all usages of symbols across the project
- **FR-009**: System MUST support project-wide symbol search to find classes, methods, and other declarations
- **FR-010**: System MUST implement incremental parsing to only reprocess changed files and their dependencies
- **FR-011**: System MUST support configuration for include/exclude patterns, file watching, and performance settings, providing essential configuration options with smart defaults
- **FR-012**: System MUST provide integration examples for VS Code and Neovim editors
- **FR-013**: System MUST be usable as a standalone library for embedding in other tools and deployable as a self-contained executable with minimal dependencies
- **FR-014**: System MUST support ECR template syntax recognition and Crystal code analysis within templates, providing Crystal code analysis within ECR with template structure awareness
- **FR-015**: System MUST handle Crystal language features including generics, unions, type aliases, and advanced constructs

### Key Entities

- **Crystal Document**: Represents a single .cr or .ecr file with its parsed AST, types, and diagnostics
- **Project Index**: Global index of all symbols, types, and relationships across the entire project
- **Type System**: Crystal type inference engine handling unions, generics, and type checking
- **Diagnostic Engine**: Generates error and warning messages with precise location information
- **Standard Library Database**: Pre-built knowledge base of Crystal stdlib signatures and documentation
- **Configuration Manager**: Handles user settings for file patterns, performance tuning, and feature toggles

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Developers receive code diagnostics within 2 seconds of making changes to Crystal files
- **SC-002**: Code completion suggestions appear within 500ms of triggering completion in projects up to 1000 files
- **SC-003**: System successfully parses and analyzes 95% of valid Crystal code without compiler dependency
- **SC-004**: LSP server startup time is under 30 seconds for projects with 1000+ files
- **SC-005**: Memory usage remains stable and under 1GB for large projects during extended use
- **SC-006**: 99% of standard library methods are available in completion with accurate signatures
- **SC-007**: Navigation operations (go to definition, find references) complete within 1 second for project symbols
- **SC-008**: System can be integrated with VS Code and Neovim with standard configuration patterns