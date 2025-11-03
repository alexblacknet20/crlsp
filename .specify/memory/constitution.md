<!--
Sync Impact Report:
Version change: none → 1.0.0 (initial constitution)
List of modified principles: All 5 principles defined for TypeScript/bun stack
Added sections: Technology Stack Requirements, Development Workflow, Governance
Removed sections: None
Templates requiring updates: ✅ plan-template.md (TypeScript/bun references), ✅ tasks-template.md (ts-node/bun patterns)
Follow-up TODOs: None
-->

# CRLSP Constitution

## Core Principles

### I. Type-Safe Development
All code MUST be written in TypeScript with strict type checking enabled; No implicit any types allowed; All function parameters and return types MUST be explicitly defined; Type definitions MUST be maintained alongside implementation.

### II. Modern Tooling
All code MUST use bun as the package manager and runtime; Bun's built-in test runner MUST be used for testing; Bun's bundler MUST be used for builds; All scripts MUST use bun shebang (#!/usr/bin/env bun) where applicable.

### III. Test-First Development (NON-NEGOTIABLE)
TDD mandatory: Tests written → User approved → Tests fail → Then implement; Red-Green-Refactor cycle strictly enforced; All tests MUST pass before any commit; Test files MUST use .test.ts extension with bun test framework.

### IV. Performance & Simplicity
Code MUST prioritize performance and bundle size optimization; Unnecessary dependencies MUST be avoided; Solutions MUST be simple and maintainable; Performance bottlenecks MUST be identified and addressed early.

### V. Strict Dependency Management
All dependencies MUST be explicitly declared in package.json; Dev dependencies MUST be separate from production dependencies; Dependency versions MUST be locked via bun.lockb; Security vulnerabilities MUST be addressed immediately.

## Technology Stack Requirements

**Runtime**: bun (latest stable)
**Language**: TypeScript 5.x with strict mode
**Testing**: bun test framework
**Package Manager**: bun (exclusive - no npm/yarn/pnpm)
**Linting**: ESLint with TypeScript rules
**Formatting**: Prettier with TypeScript support
**Build Tool**: bun build (no webpack/vite unless explicitly justified)
**Type Checking**: bun tsc (TypeScript compiler)

## Development Workflow

**Branch Strategy**: feature/[description] or fix/[description]
**Commit Format**: conventional commits (feat:, fix:, docs:, etc.)
**PR Requirements**: Must pass all tests, linting, and type checking
**Code Review**: At least one approval required
**Deployment**: Automated via bun scripts in package.json

### Mandatory Development Steps
1. bun tsc --noEmit (type check before commit)
2. bun test (all tests must pass)
3. bun run lint (code must pass linting)
4. Manual review of changes

## Governance

This constitution supersedes all other development practices; Amendments require documented justification and team consensus; All PRs and reviews must verify compliance with these principles; Complexity deviations must be explicitly justified in PR descriptions; Use this constitution as the single source of truth for all development decisions.

**Version**: 1.0.0 | **Ratified**: 2025-11-03 | **Last Amended**: 2025-11-03