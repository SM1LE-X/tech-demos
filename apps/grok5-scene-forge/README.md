# Grok 5 Scene Forge

Prompt-to-live Three.js & WebGL shader studio built for exploring Grok 5 (`grok-5-beta`) 3D scene generation, iterative refinement, live code editing, offline HTML export, and side-by-side comparison against earlier Grok models.

## Features
- **Sandboxed Live WebGL Viewport**: Renders self-contained Three.js HTML scenes inside `<iframe sandbox="allow-scripts">` (no `allow-same-origin`) with a `postMessage` telemetry bridge for live FPS, readiness, and runtime/shader error capture.
- **Iterative Refinement & Revision History**: Refine lighting, camera, shaders, or motion against the current HTML and jump back to any prior revision (`v1`, `v2`, …).
- **Split Code Panel + Offline HTML Export**: Toggle the live HTML/Three.js source editor (`E`), apply edits live with `⌘Enter`, and export a standalone `.html` file with Three.js bundled inline.
- **Side-by-Side Model Comparison (`C`)**: Compare `grok-5-beta` against `grok-4`, `grok-3`, or `grok-3-mini` on the same prompt with per-pane latency, live FPS, and one-click **Promote to Studio**.
- **Server-Side xAI API + Graceful Fallback**: `POST /api/generate` reads `XAI_API_KEY` strictly on the server and automatically falls back to the latest available Grok model if `grok-5-beta` is unavailable on the key.
- **Built-In Showcase Mode**: Runs out of the box with 4 procedural Three.js + GLSL scenes (*Neon Rain Alley*, *Noir Rooftop Shootout*, *Brutalist Orbital Monolith*, *Liquid Chrome Shader Field*) when `XAI_API_KEY` is unset.

## Run Locally
```bash
bun install
cp .env.example .env.local   # Optional: add XAI_API_KEY for live Grok 5
bun run dev
```

## Keyboard Shortcuts
- `⌘Enter` / `Ctrl+Enter` — Run prompt or apply code edits
- `C` — Toggle Single / Compare mode
- `E` — Toggle Split Code editor
- `1`–`4` — Switch showcase scenes

## Validation
- `bun test`
- `bunx tsc --noEmit`
- `bun run build`
- Visual artifacts in `validation/studio-screenshot.png` and `validation/studio-demo.mp4`
