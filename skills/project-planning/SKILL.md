---
name: project-planning
description: Opinionated Bun + shadcn/ui single-user MVP project planner for Tech Demos.
---

# Project Planning Skill

Scope every tech demo as a tight, single-user MVP before writing code.

## Principles
1. **Single-user MVP first**: Solve one concrete workflow well. Explicitly list what is out of scope (no auth, no multi-tenant storage, no billing, no unnecessary infra).
2. **Bun runtime & package manager**: Always use `bun`, `bunx`, and `bun test`.
3. **Scaffold cleanly**: Use `bunx create-*` with `--skip-install` when available, then add `bunfig.toml` with:
   ```toml
   [install]
   minimumReleaseAge = 259200
   ```
   before running `bun install`.
4. **Minimalist shadcn/ui**: Initialize shadcn/ui with minimal defaults and pull only the components actually used by the demo.
5. **Vertical slices**: Organize tasks as 4–6 outcome-oriented vertical slices (each slice delivers a working capability end-to-end).
6. **Minimal verification**: Add focused unit tests (`bun test`), TypeScript typecheck, production build verification, and visual validation (screenshot + video).

## Required `PLAN.md` Sections
- **Goal**: One sentence describing the user outcome.
- **Single-user MVP**: Concrete in-scope list + explicit out-of-scope list.
- **Task List (Vertical Slices)**: Numbered end-to-end slices.
- **Stack**: Chosen tools with one-line rationale for each.
- **Deferred Items**: Ideas intentionally left out of the MVP and why.
