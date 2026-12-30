# Tech Demos Monorepo

One sticky monorepo for daily X-scouted tech demos. Never create a separate GitHub repository per demo.

## Structure
- `apps/<slug>/` — self-contained single-user MVP app, runnable via `bun install && bun run dev`.
- `skills/project-planning/` — vendored project-planning skill for scoping each demo before building.
- `tracking/seen-bookmarks.json` — tracks proposed, approved, and built X bookmarks so picks are never repeated.

## Rules
1. **Stay in `apps/<slug>/`**: Demo PRs should only add or modify files under `apps/<slug>/` (and update `tracking/seen-bookmarks.json` when needed).
2. **Bun-first**: Use Bun as runtime, package manager, and test runner.
3. **Supply-chain guardrail**: Every app must include `bunfig.toml` with:
   ```toml
   [install]
   minimumReleaseAge = 259200
   ```
   Create `bunfig.toml` before running `bun install`.
4. **Minimalist UI**: Use shadcn/ui with a clean, minimalist setup and install only the components the app actually uses.
5. **Validation artifacts required**: Every demo PR must attach at least one screenshot and at least one video of the running app (or rendered output) as validation artifacts.
6. **Plan first**: Include `apps/<slug>/PLAN.md` following `skills/project-planning/SKILL.md`.
