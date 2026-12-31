# HyperFrames Launch Studio — MVP Plan

## Goal
Let one user pick a launch-video template, edit its copy, metrics, and brand colors in a form, scrub the live HTML/GSAP scene in-browser, and export a deterministic 1080p MP4 via HyperFrames.

## Single-user MVP
**In scope:**
- Three self-contained HyperFrames HTML/GSAP templates (`data-composition-id` + `window.__timelines`): **Feature Reveal**, **Metric Counter**, and **Changelog Card** (1920×1080, 6–8s each).
- Split-screen studio: template picker + live form editor on the left, instant sandboxed HTML preview with a play/scrub timeline bar on the right.
- One-click **Render MP4** button that writes the generated `index.html`, runs `npx hyperframes lint` + `npx hyperframes render`, and returns a playable/downloadable MP4.
- JSON preset export/import so a user can copy or tweak a scene config without touching code.

**Explicitly out of scope:**
- Auth, accounts, multi-user storage, or cloud/Lambda rendering.
- Multi-scene timeline dragging, audio/voiceover tracks, or video clip uploads.
- AI prompt-to-video generation or Figma imports.

## Task List (Vertical Slices)
1. **Scaffold & guardrails:** Scaffold Next.js App Router app with `--skip-install`, add `bunfig.toml` with `[install] minimumReleaseAge = 259200`, run `bun install`, and initialize minimalist shadcn/ui.
2. **Template engine & HTML compiler:** Build the 3 typed HyperFrames composition builders (`src/templates/`) with Zod schemas that output valid standalone `index.html` files with `data-composition-id`, `data-start`/`data-duration` attributes, and paused GSAP 3 timelines (`window.__timelines`).
3. **Live preview & scrubbable player:** Build the split-screen studio (`src/features/studio/`) with shadcn `Tabs`, `Card`, `Input`, `Slider`, and a sandboxed `iframe` preview wired to `postMessage` so scrubbing seeks the GSAP timeline frame-accurately.
4. **Local HyperFrames render endpoint:** Add `POST /api/render` and `GET /api/render/[id]` to validate payloads, write the composition to a temp folder, run `hyperframes lint` + `hyperframes render` via `Bun.spawn`, and serve the resulting `.mp4` back to the UI with inline playback and download.
5. **Minimal verification:** Unit tests (`bun test`) for HTML template generation, escaping, and Zod schema validation, plus TypeScript check, production build, screenshot, and rendered MP4 validation.

## Stack
- **Bun** — runtime, package manager, test runner, and `Bun.spawn` for running the HyperFrames CLI.
- **Next.js (App Router)** — single `bun run dev` serves both the studio UI and local `/api/render` routes with zero extra server wiring.
- **shadcn/ui (minimalist preset) + Tailwind CSS** — prebuilt studio controls (`Tabs`, `Slider`, `Input`, `Button`, `Card`, `Badge`, `Textarea`, `Separator`) pulled on demand.
- **HyperFrames CLI + GSAP 3** — deterministic HTML-to-MP4 rendering via headless Chrome and FFmpeg (requires Node 22.19+ and `ffmpeg` locally).
- **Zod** — validates template form inputs and API render payloads.

## Deferred Items
- **Audio & voiceover tracks** — adds asset management and FFmpeg sync complexity before the visual loop is proven.
- **Multi-scene sequencer** — single-scene templates already validate the core HTML-to-MP4 workflow.
- **Cloudflare Pages preview deploy** — HyperFrames rendering needs headless Chrome + FFmpeg, so live MP4 export stays local while a static preview mode can be split out later.
