# Implementation Plan: [FEATURE]

**Branch**: `[###-feature-name]` | **Date**: [DATE] | **Spec**: [link]
**Input**: Feature specification from `/specs/[###-feature-name]/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/commands/plan.md` for the execution workflow.

## Summary

[Extract from feature spec: primary requirement + technical approach from research]

## Technical Context

<!--
  ACTION REQUIRED: Replace the content in this section with the technical details
  for the project. The structure here is presented in advisory capacity to guide
  the iteration process.
-->

**Language/Version**: TypeScript 5.x with strict mode (per Constitution II)
**Primary Dependencies**: bun (latest stable) + TypeScript-specific libraries (per Constitution II, V)
**Storage**: [if applicable, e.g., files, database, or N/A]
**Testing**: bun test framework with .test.ts extensions (per Constitution III)
**Target Platform**: [e.g., Node.js/bun runtime, WASM, or NEEDS CLARIFICATION]
**Project Type**: [single/web/cli - determines source structure]
**Performance Goals**: [domain-specific, e.g., fast startup, low memory usage, or NEEDS CLARIFICATION]
**Constraints**: [domain-specific, e.g., strict type checking, no implicit any, or NEEDS CLARIFICATION]
**Scale/Scope**: [domain-specific, e.g., small utilities, CLI tools, web apps, or NEEDS CLARIFICATION]

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Constitution Gates

- [ ] **Type-Safe Development**: All code uses TypeScript with strict types (Constitution I)
- [ ] **Modern Tooling**: Uses bun as package manager and runtime (Constitution II)
- [ ] **Test-First Development**: Tests written before implementation (Constitution III)
- [ ] **Performance & Simplicity**: No unnecessary dependencies, optimized solutions (Constitution IV)
- [ ] **Strict Dependency Management**: All deps declared in package.json (Constitution V)

## Project Structure

### Documentation (this feature)

```text
specs/[###-feature]/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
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
# [REMOVE IF UNUSED] Option 1: Single project (DEFAULT)
src/
├── models/
├── services/
├── cli/
└── lib/

tests/
├── contract/
├── integration/
└── unit/

# [REMOVE IF UNUSED] Option 2: Web application (when "frontend" + "backend" detected)
backend/
├── src/
│   ├── models/
│   ├── services/
│   └── api/
└── tests/

frontend/
├── src/
│   ├── components/
│   ├── pages/
│   └── services/
└── tests/

# [REMOVE IF UNUSED] Option 3: Mobile + API (when "iOS/Android" detected)
api/
└── [same as backend above]

ios/ or android/
└── [platform-specific structure: feature modules, UI flows, platform tests]
```

**Structure Decision**: [Document the selected structure and reference the real
directories captured above]

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| [e.g., 4th project] | [current need] | [why 3 projects insufficient] |
| [e.g., Repository pattern] | [specific problem] | [why direct DB access insufficient] |
