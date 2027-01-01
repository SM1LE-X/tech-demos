# Grok 5 Scene Forge — Project Plan & Taste Brief

## Goal
Turn a natural-language 3D scene or shader prompt into a live, sandboxed Three.js WebGL viewport powered by Grok 5 (`grok-5-beta`), with iterative refinement, live code editing, standalone HTML export, and side-by-side comparison against earlier Grok models.

---

## Concept & Taste Brief (Phase 1)

1. **Job**: A creative technologist or graphics engineer types a 3D scene prompt and iteratively sculpts, inspects, and compares live Three.js WebGL scenes rendered by Grok 5 vs earlier Grok models. The first thing they see is the live full-bleed 3D WebGL viewport running in real time—framed by quiet, precision studio chrome.
2. **Problem, not request**: Evaluating generative 3D/shader models normally requires copy-pasting HTML out of chat, opening local files, guessing why WebGL threw an error, and losing track of model-to-model differences. Scene Forge closes that loop inside one sandboxed viewport with live FPS/error telemetry, revision history, inline code editing, and side-by-side model comparison.
3. **Point of view**: **Precision Dark-Room 3D Instrument**—matte charcoal-graphite surfaces and 1px translucent hairlines recede completely so rendered WebGL light, reflections, fog, and custom GLSL shaders are the only color spectacle.
4. **References**:
   - **Shadertoy**: viewport-first geometry, tabular live FPS & resolution readout, toggleable split code pane.
   - **Blender / Spline Viewport**: compact single-row top instrument bar and bottom command dock with zero marketing chrome.
   - **Linear**: tight 4-size typographic scale, quiet neutral states, single semantic accent reserved for primary action and active selection.
5. **Tokens**:
   - **Type**: `IBM Plex Sans` (UI) + `IBM Plex Mono` (code, FPS, latency, revision indices). 4 sizes: `12px` (telemetry/shortcuts), `13px` (controls/tabs), `14px` (prompt & code), `16px` (studio title). `tabular-nums` on all live readouts.
   - **Color**: `#090A0C` base void, `#111317` panel surface, `#181B21` raised input/pill, `rgba(255,255,255,0.08)` hairlines, `#F3F4F6` primary text, `#9CA3AF` secondary, `#6B7280` muted. **Single accent**: `#F59E0B` (Signal Amber—primary action & active selection). Semantic state colors only: `#34D399` (ready), `#F87171` (runtime error), `#FBBF24` (model fallback notice).
   - **Space**: `4, 8, 12, 16, 24, 32` px scale. 44px top bar, 68px bottom prompt dock.
   - **Radius**: `8px` outer containers/buttons, `6px` concentric inner pills/inputs.
   - **Motion**: `150ms cubic-bezier(0.2, 0, 0, 1)` on `transform` and `opacity` only; zero animation on keyboard-initiated toggles (`E`, `C`, `1-4`, `⌘Enter`); honors `prefers-reduced-motion`.
6. **Scope cut (explicitly out)**:
   - No auth, user accounts, database, or cloud scene sharing.
   - No GLTF/asset uploader, visual node-graph editor, or multi-file bundler inside the iframe.
   - No external CDN dependency required to render scenes (local `three` + `OrbitControls` bundle served from `/vendor/three.bundle.js` and inlined on standalone HTML export).

---

## Single-User MVP

### In Scope
- Full-bleed sandboxed `<iframe sandbox="allow-scripts">` (no `allow-same-origin`) rendering Three.js / WebGL scenes with `postMessage` bridge for readiness, live FPS, and runtime/WebGL errors.
- Prompt bar for initial generation and iterative refinement (passes current HTML + follow-up instruction), plus clickable revision history strip.
- Toggleable split code editor (`E`) with `⌘Enter` live apply, inline runtime error banner, and one-click standalone **Export HTML**.
- Side-by-side **Compare Mode** (`C`) running `grok-5-beta` against a selectable baseline Grok model (`grok-4`, `grok-3`, `grok-3-mini`) with per-pane latency, FPS, and **Promote to Studio**.
- Server-side `POST /api/generate` reading `process.env.XAI_API_KEY`, calling `https://api.x.ai/v1/chat/completions`, with automatic graceful fallback to the latest available Grok model if `grok-5-beta` is unavailable on the key.
- Rich **Showcase Mode** (when `XAI_API_KEY` is absent) with 4 real-time procedural Three.js + custom GLSL scenes (*Neon Rain Alley*, *Noir Rooftop Shootout*, *Brutalist Orbital Monolith*, *Liquid Chrome Shader Field*), Compare Mode baselines, and local refinement presets.

### Out of Scope
- Multi-user collaboration, server persistence, billing, or user login.
- External texture/model asset hosting or server-side headless video rendering.

---

## Task List (Vertical Slices)
1. **Slice 1 — Local Three.js Runtime + Sandboxed Iframe Bridge**: Bundle `three` + `OrbitControls` into `public/vendor/three.bundle.js`; implement `src/lib/sandbox.ts` to inject the `postMessage` telemetry/error bridge and wrap standalone HTML for safe preview and offline export.
2. **Slice 2 — 4 Procedural Showcase Scenes + Compare Baselines**: Author 4 high-craft real-time Three.js / custom GLSL scenes plus simpler baseline counterparts and deterministic local refinement mutations in `src/lib/showcase.ts`.
3. **Slice 3 — Server-Side xAI API Route with Graceful Fallback**: Implement `POST /api/generate` (`src/app/api/generate/route.ts`) with Zod validation, `XAI_API_KEY` detection, `grok-5-beta` → latest Grok model fallback, HTML extraction, and Showcase Mode fallback metadata.
4. **Slice 4 — Studio UI (Single, Code Split, Compare, History, Keyboard)**: Build `src/features/studio/SceneForgeStudio.tsx` with explicit state machine, URL query sync, single/compare viewports, split code editor, revision strip, HTML export, and full keyboard shortcuts (`⌘Enter`, `C`, `E`, `1-4`).
5. **Slice 5 — Verification, Visual QA & Deletion Pass**: Unit tests (`bun test`), TypeScript check, production build, headless Chromium WebGL verification, 1440×900 screenshot + 8s H.264 MP4 capture, visual inspection, and chrome deletion pass.

---

## Stack
- **Next.js 16 (App Router) + React 19 + TypeScript**: Full-stack UI + secure server-side `/api/generate` route.
- **Bun**: Runtime, package manager (with `minimumReleaseAge = 259200`), bundler for `three.bundle.js`, and test runner.
- **Tailwind CSS v4 + minimalist shadcn/ui**: Precision dark-room design tokens and minimal accessible primitives.
- **Three.js (bundled locally)**: Deterministic offline-safe WebGL + custom GLSL rendering inside sandboxed iframes.
- **Zod**: Request/response schema validation for `/api/generate`.

---

## Deferred Items
- Persistent local IndexedDB library for saving custom scenes across browser sessions.
- Custom uniform sliders parsed automatically from GLSL `uniform` declarations.
- Multi-model 4-up grid comparison.
