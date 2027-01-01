"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SceneViewport, type TimeScale } from "@/components/SceneViewport";
import { Button } from "@/components/ui/button";
import { buildStandaloneExportHtml } from "@/lib/sandbox";
import { SHOWCASE_SCENES, type ShowcaseScene } from "@/lib/showcase";
import { COMPARE_MODELS, PRIMARY_MODEL } from "@/lib/xai";

type ViewMode = "single" | "compare";
type PromptAction = "refine" | "generate";
type GenerationPhase =
  | { status: "idle" }
  | { status: "generating"; target: "single" | "compare" | "fix" }
  | { status: "error"; message: string };

interface SceneRevision {
  id: string;
  version: number;
  prompt: string;
  action: PromptAction | "edit" | "preset" | "fix";
  html: string;
  model: string;
  latencyMs: number | null;
  fallbackReason?: string | null;
}

interface ComparePaneData {
  html: string;
  actualModel: string;
  latencyMs: number | null;
  fallbackReason?: string | null;
}

function makeInitialRevision(scene: ShowcaseScene): SceneRevision {
  return {
    id: `${scene.id}-v1`,
    version: 1,
    prompt: scene.prompt,
    action: "preset",
    html: scene.primaryHtml,
    model: PRIMARY_MODEL,
    latencyMs: null,
    fallbackReason: null,
  };
}

export function SceneForgeStudio() {
  const initialScene = SHOWCASE_SCENES[0];

  const [activeSceneId, setActiveSceneId] = useState<string>(initialScene.id);
  const [viewMode, setViewMode] = useState<ViewMode>("single");
  const [codeOpen, setCodeOpen] = useState<boolean>(false);
  const [baselineModel, setBaselineModel] = useState<string>(COMPARE_MODELS[1].id);
  const [liveApiConfigured, setLiveApiConfigured] = useState<boolean | null>(null);

  // Playback & camera controls plumbed to sandboxed iframes via postMessage
  const [paused, setPaused] = useState<boolean>(false);
  const [timeScale, setTimeScale] = useState<TimeScale>(1);
  const [resetSignal, setResetSignal] = useState<number>(0);

  const [revisions, setRevisions] = useState<SceneRevision[]>(() => [
    makeInitialRevision(initialScene),
  ]);
  const [activeRevisionIndex, setActiveRevisionIndex] = useState<number>(0);

  const [comparePrimary, setComparePrimary] = useState<ComparePaneData>(() => ({
    html: initialScene.primaryHtml,
    actualModel: PRIMARY_MODEL,
    latencyMs: null,
    fallbackReason: null,
  }));
  const [compareBaseline, setCompareBaseline] = useState<ComparePaneData>(() => ({
    html: initialScene.baselineHtml,
    actualModel: COMPARE_MODELS[1].id,
    latencyMs: null,
    fallbackReason: null,
  }));

  const [promptAction, setPromptAction] = useState<PromptAction>("refine");
  const [promptText, setPromptText] = useState<string>("");
  const [codeDraft, setCodeDraft] = useState<string>(initialScene.primaryHtml);
  const [codeDirty, setCodeDirty] = useState<boolean>(false);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [generation, setGeneration] = useState<GenerationPhase>({ status: "idle" });

  const promptInputRef = useRef<HTMLInputElement>(null);
  const codeEditorRef = useRef<HTMLTextAreaElement>(null);
  const lineGutterRef = useRef<HTMLDivElement>(null);
  const threeBundleCacheRef = useRef<string | null>(null);

  const activeRevision = revisions[activeRevisionIndex] ?? revisions[0];
  const activeScene =
    SHOWCASE_SCENES.find((s) => s.id === activeSceneId) ?? SHOWCASE_SCENES[0];

  // Hydrate URL query state on mount + check server API status
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlScene = params.get("scene");
    const urlMode = params.get("mode");
    const urlCode = params.get("code");
    const urlBaseline = params.get("baseline");

    if (urlScene) {
      const matched = SHOWCASE_SCENES.find((s) => s.id === urlScene);
      if (matched) {
        setActiveSceneId(matched.id);
        const rev = makeInitialRevision(matched);
        setRevisions([rev]);
        setActiveRevisionIndex(0);
        setCodeDraft(matched.primaryHtml);
        setCodeDirty(false);
        setComparePrimary({
          html: matched.primaryHtml,
          actualModel: PRIMARY_MODEL,
          latencyMs: null,
          fallbackReason: null,
        });
        setCompareBaseline({
          html: matched.baselineHtml,
          actualModel: urlBaseline || COMPARE_MODELS[1].id,
          latencyMs: null,
          fallbackReason: null,
        });
      }
    }
    if (urlMode === "compare" || urlMode === "single") {
      setViewMode(urlMode);
    }
    if (urlCode === "1") {
      setCodeOpen(true);
    }
    if (urlBaseline && COMPARE_MODELS.some((m) => m.id === urlBaseline)) {
      setBaselineModel(urlBaseline);
    }

    fetch("/api/generate")
      .then((r) => r.json())
      .then((d: { liveApiConfigured?: boolean }) => {
        setLiveApiConfigured(Boolean(d.liveApiConfigured));
      })
      .catch(() => setLiveApiConfigured(false));
  }, []);

  // Sync non-private UI state into URL
  useEffect(() => {
    const params = new URLSearchParams();
    params.set("scene", activeSceneId);
    params.set("mode", viewMode);
    if (codeOpen) params.set("code", "1");
    if (viewMode === "compare") params.set("baseline", baselineModel);
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, "", nextUrl);
  }, [activeSceneId, viewMode, codeOpen, baselineModel]);

  const selectShowcaseScene = useCallback(
    (scene: ShowcaseScene) => {
      setActiveSceneId(scene.id);
      const rev = makeInitialRevision(scene);
      setRevisions([rev]);
      setActiveRevisionIndex(0);
      setCodeDraft(scene.primaryHtml);
      setCodeDirty(false);
      setRuntimeError(null);
      setPaused(false);
      setGeneration({ status: "idle" });
      setComparePrimary({
        html: scene.primaryHtml,
        actualModel: PRIMARY_MODEL,
        latencyMs: null,
        fallbackReason: null,
      });
      setCompareBaseline({
        html: scene.baselineHtml,
        actualModel: baselineModel,
        latencyMs: null,
        fallbackReason: null,
      });
    },
    [baselineModel]
  );

  const selectRevision = useCallback(
    (index: number) => {
      const target = revisions[index];
      if (!target) return;
      setActiveRevisionIndex(index);
      setCodeDraft(target.html);
      setCodeDirty(false);
      setRuntimeError(null);
    },
    [revisions]
  );

  const applyCodeDraft = useCallback(() => {
    if (!codeDraft.trim()) return;
    const nextVersion = revisions.length + 1;
    const nextRev: SceneRevision = {
      id: `edit-${Date.now()}`,
      version: nextVersion,
      prompt: "Manual code edit",
      action: "edit",
      html: codeDraft,
      model: activeRevision.model,
      latencyMs: null,
      fallbackReason: activeRevision.fallbackReason,
    };
    setRevisions((prev) => [...prev, nextRev]);
    setActiveRevisionIndex(revisions.length);
    setCodeDirty(false);
    setRuntimeError(null);
  }, [codeDraft, revisions.length, activeRevision.model, activeRevision.fallbackReason]);

  const resetCodeDraft = useCallback(() => {
    setCodeDraft(activeRevision.html);
    setCodeDirty(false);
  }, [activeRevision.html]);

  const handleExportHtml = useCallback(async () => {
    const htmlSource = codeDirty ? codeDraft : activeRevision.html;
    let bundle = threeBundleCacheRef.current;
    if (!bundle) {
      try {
        const res = await fetch("/vendor/three.bundle.js");
        if (res.ok) {
          bundle = await res.text();
          threeBundleCacheRef.current = bundle;
        }
      } catch {
        bundle = null;
      }
    }
    const standalone = buildStandaloneExportHtml(htmlSource, bundle ?? undefined);
    const blob = new Blob([standalone], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeSceneId}-v${activeRevision.version}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [codeDirty, codeDraft, activeRevision.html, activeRevision.version, activeSceneId]);

  const handleFixRuntimeError = useCallback(
    async (errorMessage: string) => {
      if (generation.status === "generating") return;
      setGeneration({ status: "generating", target: "fix" });
      try {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: `Fix runtime error: ${errorMessage}`,
            errorMessage,
            model: PRIMARY_MODEL,
            mode: "fix",
            currentHtml: codeDirty ? codeDraft : activeRevision.html,
            sceneId: activeSceneId,
            variant: "primary",
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Could not repair scene.");
        }
        const nextRev: SceneRevision = {
          id: `fix-${Date.now()}`,
          version: revisions.length + 1,
          prompt: `Fixed: ${errorMessage.slice(0, 60)}`,
          action: "fix",
          html: data.html,
          model: data.actualModel,
          latencyMs: data.latencyMs,
          fallbackReason: data.source === "xai" ? data.fallbackReason : null,
        };
        setRevisions((prev) => [...prev, nextRev]);
        setActiveRevisionIndex(revisions.length);
        setCodeDraft(data.html);
        setCodeDirty(false);
        setRuntimeError(null);
        setGeneration({ status: "idle" });
      } catch (err) {
        setGeneration({
          status: "error",
          message: err instanceof Error ? err.message : "Could not repair scene.",
        });
      }
    },
    [generation.status, codeDirty, codeDraft, activeRevision.html, activeSceneId, revisions.length]
  );

  const runPrompt = useCallback(
    async (explicitPrompt?: string, explicitAction?: PromptAction) => {
      const text = (explicitPrompt ?? promptText).trim();
      const action = explicitAction ?? promptAction;
      if (!text || generation.status === "generating") return;

      setGeneration({ status: "generating", target: viewMode });
      setRuntimeError(null);

      try {
        if (viewMode === "compare") {
          const [resPrimary, resBaseline] = await Promise.all([
            fetch("/api/generate", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                prompt: text,
                model: PRIMARY_MODEL,
                mode: action,
                currentHtml: action === "refine" ? comparePrimary.html : undefined,
                sceneId: activeSceneId,
                variant: "primary",
              }),
            }),
            fetch("/api/generate", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                prompt: text,
                model: baselineModel,
                mode: action,
                currentHtml: action === "refine" ? compareBaseline.html : undefined,
                sceneId: activeSceneId,
                variant: "baseline",
              }),
            }),
          ]);

          const dataPrimary = await resPrimary.json();
          const dataBaseline = await resBaseline.json();

          if (!resPrimary.ok) {
            throw new Error(dataPrimary.error || "Primary generation failed.");
          }
          if (!resBaseline.ok) {
            throw new Error(dataBaseline.error || "Baseline generation failed.");
          }

          setComparePrimary({
            html: dataPrimary.html,
            actualModel: dataPrimary.actualModel,
            latencyMs: dataPrimary.latencyMs,
            fallbackReason:
              dataPrimary.source === "xai" ? dataPrimary.fallbackReason : null,
          });
          setCompareBaseline({
            html: dataBaseline.html,
            actualModel: dataBaseline.actualModel,
            latencyMs: dataBaseline.latencyMs,
            fallbackReason:
              dataBaseline.source === "xai" ? dataBaseline.fallbackReason : null,
          });
          setPromptText("");
          setGeneration({ status: "idle" });
          return;
        }

        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: text,
            model: PRIMARY_MODEL,
            mode: action,
            currentHtml: action === "refine" ? activeRevision.html : undefined,
            sceneId: activeSceneId,
            variant: "primary",
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Scene generation failed.");
        }

        const nextRev: SceneRevision = {
          id: `rev-${Date.now()}`,
          version: revisions.length + 1,
          prompt: text,
          action,
          html: data.html,
          model: data.actualModel,
          latencyMs: data.latencyMs,
          fallbackReason: data.source === "xai" ? data.fallbackReason : null,
        };
        setRevisions((prev) => [...prev, nextRev]);
        setActiveRevisionIndex(revisions.length);
        setCodeDraft(data.html);
        setCodeDirty(false);
        setComparePrimary({
          html: data.html,
          actualModel: data.actualModel,
          latencyMs: data.latencyMs,
          fallbackReason: data.source === "xai" ? data.fallbackReason : null,
        });
        setPromptText("");
        setGeneration({ status: "idle" });
      } catch (err) {
        setGeneration({
          status: "error",
          message:
            err instanceof Error ? err.message : "Could not generate scene.",
        });
      }
    },
    [
      promptText,
      promptAction,
      generation.status,
      viewMode,
      comparePrimary.html,
      compareBaseline.html,
      activeSceneId,
      baselineModel,
      activeRevision.html,
      revisions.length,
    ]
  );

  const promoteToStudio = useCallback(
    (pane: ComparePaneData) => {
      const nextRev: SceneRevision = {
        id: `promote-${Date.now()}`,
        version: revisions.length + 1,
        prompt: `Promoted from ${pane.actualModel}`,
        action: "preset",
        html: pane.html,
        model: pane.actualModel,
        latencyMs: pane.latencyMs,
        fallbackReason: pane.fallbackReason,
      };
      setRevisions((prev) => [...prev, nextRev]);
      setActiveRevisionIndex(revisions.length);
      setCodeDraft(pane.html);
      setCodeDirty(false);
      setViewMode("single");
    },
    [revisions.length]
  );

  // Keyboard shortcuts: Cmd+Enter, C, E, Space, R, 1-4 (zero animation on keyboard actions)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        if (target === codeEditorRef.current) {
          applyCodeDraft();
        } else {
          runPrompt();
        }
        return;
      }

      if (isInput || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        setResetSignal((n) => n + 1);
      } else if (e.key === "c" || e.key === "C") {
        e.preventDefault();
        setViewMode((m) => (m === "single" ? "compare" : "single"));
      } else if (e.key === "e" || e.key === "E") {
        e.preventDefault();
        setViewMode("single");
        setCodeOpen((o) => !o);
      } else if (e.key === "1" || e.key === "2" || e.key === "3" || e.key === "4") {
        e.preventDefault();
        const found = SHOWCASE_SCENES.find((s) => s.key === e.key);
        if (found) selectShowcaseScene(found);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [applyCodeDraft, runPrompt, selectShowcaseScene]);

  const codeLines = codeDraft.split("\n");
  const codeLineCount = codeLines.length;

  return (
    <div className="flex h-screen w-screen flex-col bg-[#090A0C] text-[#F3F4F6]">
      {/* Top Studio Instrument Bar (44px) */}
      <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#111317] px-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-2">
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className="shrink-0 text-[#F59E0B]"
            >
              <path
                d="M8 1.5L14 5V11L8 14.5L2 11V5L8 1.5Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M8 8V14.5M8 8L14 5M8 8L2 5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
            <h1 className="text-[16px] font-semibold tracking-[-0.015em] text-[#F3F4F6] whitespace-nowrap">
              Scene Forge
            </h1>
          </div>

          {liveApiConfigured === false ? (
            <span
              title="Set XAI_API_KEY in .env.local to call live Grok 5"
              className="hidden sm:inline-flex items-center rounded-[6px] border border-white/[0.08] bg-[#181B21] px-2 py-0.5 text-[12px] text-[#9CA3AF] whitespace-nowrap"
            >
              Showcase Mode · Add XAI_API_KEY for live Grok 5
            </span>
          ) : liveApiConfigured === true ? (
            <span className="hidden sm:inline-flex items-center rounded-[6px] border border-[#34D399]/25 bg-[#181B21] px-2 py-0.5 text-[12px] font-mono text-[#34D399] whitespace-nowrap">
              {PRIMARY_MODEL}
            </span>
          ) : null}
        </div>

        {/* Center: 4 Showcase Scene Switcher (Keys 1-4) */}
        <nav
          aria-label="Showcase scenes"
          className="hidden lg:flex items-center gap-1 rounded-[8px] border border-white/[0.08] bg-[#090A0C] p-0.5"
        >
          {SHOWCASE_SCENES.map((scene) => {
            const active = scene.id === activeSceneId;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => selectShowcaseScene(scene)}
                className={`flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[13px] whitespace-nowrap ${
                  active
                    ? "bg-[#181B21] text-[#F3F4F6] font-medium"
                    : "text-[#9CA3AF] hover:text-[#F3F4F6]"
                }`}
              >
                <span className="font-mono text-[12px] text-[#6B7280] tabular-nums">
                  {scene.key}
                </span>
                <span>{scene.shortTitle}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: View Mode, Code Toggle, Export HTML */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div
            role="group"
            aria-label="Viewport layout"
            className="flex items-center rounded-[8px] border border-white/[0.08] bg-[#090A0C] p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode("single")}
              className={`rounded-[6px] px-2.5 py-1 text-[13px] ${
                viewMode === "single"
                  ? "bg-[#181B21] text-[#F3F4F6] font-medium"
                  : "text-[#9CA3AF] hover:text-[#F3F4F6]"
              }`}
            >
              Single
            </button>
            <button
              type="button"
              onClick={() => setViewMode("compare")}
              className={`flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[13px] ${
                viewMode === "compare"
                  ? "bg-[#181B21] text-[#F3F4F6] font-medium"
                  : "text-[#9CA3AF] hover:text-[#F3F4F6]"
              }`}
            >
              <span>Compare</span>
              <kbd className="font-mono text-[12px] text-[#6B7280]">C</kbd>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setViewMode("single");
              setCodeOpen((o) => !o);
            }}
            aria-pressed={codeOpen && viewMode === "single"}
            className={`flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1 text-[13px] ${
              codeOpen && viewMode === "single"
                ? "border-[#F59E0B]/50 bg-[#181B21] text-[#F59E0B] font-medium"
                : "border-white/[0.08] bg-transparent text-[#9CA3AF] hover:border-white/[0.14] hover:text-[#F3F4F6]"
            }`}
          >
            <span>Code</span>
            <kbd className="font-mono text-[12px] opacity-60">E</kbd>
          </button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleExportHtml}
            className="h-7 rounded-[8px] border border-white/[0.08] bg-transparent px-2.5 text-[13px] font-normal text-[#D1D5DB] hover:border-white/[0.16] hover:bg-transparent hover:text-[#F3F4F6]"
          >
            Export HTML
          </Button>
        </div>
      </header>

      {/* Main Stage (>80% viewport height) */}
      <main className="relative flex flex-1 min-h-0 overflow-hidden">
        {viewMode === "single" ? (
          <div className="flex h-full w-full min-h-0">
            <div className="relative flex-1 min-w-0 h-full">
              <SceneViewport
                paneId="single-primary"
                html={activeRevision.html}
                modelLabel={activeRevision.model}
                revisionLabel={`v${activeRevision.version}`}
                latencyMs={activeRevision.latencyMs}
                fallbackNotice={activeRevision.fallbackReason}
                captureFileName={`${activeSceneId}-v${activeRevision.version}.png`}
                paused={paused}
                timeScale={timeScale}
                resetSignal={resetSignal}
                fixingError={generation.status === "generating" && generation.target === "fix"}
                onTogglePause={() => setPaused((p) => !p)}
                onChangeTimeScale={setTimeScale}
                onResetCamera={() => setResetSignal((n) => n + 1)}
                onFixError={handleFixRuntimeError}
                onRuntimeError={setRuntimeError}
              />
            </div>

            {codeOpen ? (
              <aside
                aria-label="Live HTML and Three.js source editor"
                className="flex h-full w-[42%] min-w-[340px] max-w-[680px] shrink-0 flex-col border-l border-white/[0.08] bg-[#111317]"
              >
                <div className="flex h-10 shrink-0 items-center justify-between border-b border-white/[0.08] px-3">
                  <div className="flex items-center gap-2 text-[13px]">
                    <span className="font-medium text-[#F3F4F6]">scene.html</span>
                    <span className="font-mono text-[12px] text-[#6B7280] tabular-nums">
                      {codeLineCount} lines
                    </span>
                    {codeDirty ? (
                      <span className="text-[12px] text-[#F59E0B]">Modified</span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {codeDirty ? (
                      <button
                        type="button"
                        onClick={resetCodeDraft}
                        className="rounded-[6px] border border-white/[0.08] px-2 py-1 text-[12px] text-[#9CA3AF] hover:border-white/[0.16] hover:text-[#F3F4F6]"
                      >
                        Reset
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={applyCodeDraft}
                      disabled={!codeDirty}
                      className={`rounded-[6px] px-2.5 py-1 text-[12px] font-medium ${
                        codeDirty
                          ? "bg-[#181B21] border border-[#F59E0B]/50 text-[#F59E0B] hover:bg-[#1f232b]"
                          : "border border-white/[0.08] text-[#6B7280] cursor-not-allowed"
                      }`}
                    >
                      Apply ⌘↵
                    </button>
                  </div>
                </div>

                {runtimeError ? (
                  <div className="flex items-center justify-between gap-2 border-b border-[#F87171]/25 bg-[#F87171]/10 px-3 py-1.5">
                    <span className="truncate font-mono text-[12px] text-[#F87171]">
                      {runtimeError}
                    </span>
                    <button
                      type="button"
                      disabled={generation.status === "generating"}
                      onClick={() => handleFixRuntimeError(runtimeError)}
                      className="shrink-0 rounded-[6px] bg-[#F59E0B] px-2 py-0.5 text-[12px] font-semibold text-[#090A0C] hover:bg-[#FBBF24] disabled:opacity-50"
                    >
                      Fix with Grok
                    </button>
                  </div>
                ) : null}

                {/* Code Editor with Synchronized Line Numbers */}
                <div className="relative flex flex-1 min-h-0 bg-[#0D0F13]">
                  <div
                    ref={lineGutterRef}
                    aria-hidden="true"
                    className="w-11 shrink-0 select-none overflow-hidden border-r border-white/[0.06] bg-[#0B0D11] py-3 pr-2.5 text-right font-mono text-[12px] leading-[1.6] text-[#4B5563] tabular-nums"
                  >
                    {codeLines.map((_, idx) => (
                      <div key={idx}>{idx + 1}</div>
                    ))}
                  </div>
                  <textarea
                    ref={codeEditorRef}
                    value={codeDraft}
                    onScroll={(e) => {
                      if (lineGutterRef.current) {
                        lineGutterRef.current.scrollTop = e.currentTarget.scrollTop;
                      }
                    }}
                    onChange={(e) => {
                      setCodeDraft(e.target.value);
                      setCodeDirty(e.target.value !== activeRevision.html);
                    }}
                    spellCheck={false}
                    aria-label="Scene HTML source code"
                    className="flex-1 w-full resize-none bg-transparent py-3 px-3 font-mono text-[13px] leading-[1.6] text-[#D1D5DB] focus:outline-none whitespace-pre overflow-auto"
                  />
                </div>
              </aside>
            ) : null}
          </div>
        ) : (
          /* Side-by-Side Compare View */
          <div className="grid h-full w-full grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/[0.08]">
            <section className="relative flex flex-col min-h-0">
              <div className="flex h-9 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#111317] px-3 text-[13px]">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#F59E0B]" aria-hidden="true" />
                  <span className="font-mono font-medium text-[#F3F4F6]">
                    {comparePrimary.actualModel}
                  </span>
                  <span className="text-[12px] text-[#6B7280]">Target</span>
                </div>
                {comparePrimary.latencyMs !== null ? (
                  <span className="font-mono text-[12px] text-[#9CA3AF] tabular-nums">
                    {comparePrimary.latencyMs} ms
                  </span>
                ) : null}
              </div>
              <div className="relative flex-1 min-h-0">
                <SceneViewport
                  paneId="compare-primary"
                  html={comparePrimary.html}
                  modelLabel={comparePrimary.actualModel}
                  latencyMs={comparePrimary.latencyMs}
                  fallbackNotice={comparePrimary.fallbackReason}
                  captureFileName={`${activeSceneId}-grok5.png`}
                  paused={paused}
                  timeScale={timeScale}
                  resetSignal={resetSignal}
                  onTogglePause={() => setPaused((p) => !p)}
                  onChangeTimeScale={setTimeScale}
                  onResetCamera={() => setResetSignal((n) => n + 1)}
                  onPromote={() => promoteToStudio(comparePrimary)}
                />
              </div>
            </section>

            <section className="relative flex flex-col min-h-0">
              <div className="flex h-9 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#111317] px-3 text-[13px]">
                <div className="flex items-center gap-2">
                  <label htmlFor="baseline-model-select" className="text-[12px] text-[#6B7280]">
                    Baseline
                  </label>
                  <select
                    id="baseline-model-select"
                    value={baselineModel}
                    onChange={(e) => {
                      const next = e.target.value;
                      setBaselineModel(next);
                      setCompareBaseline((prev) => ({
                        ...prev,
                        actualModel: next,
                      }));
                    }}
                    className="rounded-[6px] border border-white/[0.1] bg-[#181B21] px-2 py-0.5 font-mono text-[12px] text-[#F3F4F6]"
                  >
                    {COMPARE_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label} ({m.id})
                      </option>
                    ))}
                  </select>
                </div>
                {compareBaseline.latencyMs !== null ? (
                  <span className="font-mono text-[12px] text-[#9CA3AF] tabular-nums">
                    {compareBaseline.latencyMs} ms
                  </span>
                ) : null}
              </div>
              <div className="relative flex-1 min-h-0">
                <SceneViewport
                  paneId="compare-baseline"
                  html={compareBaseline.html}
                  modelLabel={compareBaseline.actualModel}
                  latencyMs={compareBaseline.latencyMs}
                  fallbackNotice={compareBaseline.fallbackReason}
                  captureFileName={`${activeSceneId}-${compareBaseline.actualModel}.png`}
                  paused={paused}
                  timeScale={timeScale}
                  resetSignal={resetSignal}
                  showControls={false}
                  onPromote={() => promoteToStudio(compareBaseline)}
                />
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Bottom Command & Revision Dock */}
      <footer className="shrink-0 border-t border-white/[0.08] bg-[#111317] px-3 py-2">
        <div className="mb-2 flex items-center justify-between gap-3 overflow-x-auto">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[12px] text-[#6B7280] mr-1">History</span>
            {revisions.map((rev, idx) => {
              const active = idx === activeRevisionIndex;
              return (
                <button
                  key={rev.id}
                  type="button"
                  title={rev.prompt}
                  onClick={() => selectRevision(idx)}
                  className={`rounded-[6px] border px-2 py-0.5 font-mono text-[12px] tabular-nums ${
                    active
                      ? "border-[#F59E0B]/50 bg-[#181B21] text-[#F59E0B] font-medium"
                      : "border-white/[0.08] bg-transparent text-[#9CA3AF] hover:border-white/[0.16] hover:text-[#F3F4F6]"
                  }`}
                >
                  v{rev.version}
                </button>
              );
            })}
          </div>

          <div className="hidden md:flex items-center gap-1.5 shrink-0">
            {activeScene.refinementSuggestions.slice(0, 2).map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => {
                  setPromptAction("refine");
                  runPrompt(suggestion, "refine");
                }}
                disabled={generation.status === "generating"}
                className="rounded-[6px] border border-white/[0.08] bg-[#181B21]/60 px-2 py-0.5 text-[12px] text-[#9CA3AF] hover:border-white/[0.16] hover:text-[#F3F4F6] disabled:opacity-50"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runPrompt();
          }}
          className="flex items-center gap-2"
        >
          <div
            role="group"
            aria-label="Prompt mode"
            className="flex shrink-0 items-center rounded-[8px] border border-white/[0.08] bg-[#090A0C] p-0.5"
          >
            <button
              type="button"
              onClick={() => setPromptAction("refine")}
              className={`rounded-[6px] px-2.5 py-1.5 text-[13px] ${
                promptAction === "refine"
                  ? "bg-[#181B21] text-[#F3F4F6] font-medium"
                  : "text-[#9CA3AF] hover:text-[#F3F4F6]"
              }`}
            >
              Refine
            </button>
            <button
              type="button"
              onClick={() => setPromptAction("generate")}
              className={`rounded-[6px] px-2.5 py-1.5 text-[13px] ${
                promptAction === "generate"
                  ? "bg-[#181B21] text-[#F3F4F6] font-medium"
                  : "text-[#9CA3AF] hover:text-[#F3F4F6]"
              }`}
            >
              New
            </button>
          </div>

          <input
            ref={promptInputRef}
            type="text"
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            placeholder={
              promptAction === "refine"
                ? `Refine ${activeScene.title} (e.g. "bullet time, cyberpunk palette, heavy fog, bloom")…`
                : "Describe a Three.js scene or GLSL shader to generate…"
            }
            aria-label="Scene prompt"
            className="h-9 flex-1 min-w-0 rounded-[8px] border border-white/[0.08] bg-[#181B21] px-3 text-[14px] text-[#F3F4F6] placeholder:text-[#6B7280] focus:border-[#F59E0B]/60 focus:outline-none"
          />

          <button
            type="submit"
            disabled={generation.status === "generating" || !promptText.trim()}
            className="flex h-9 shrink-0 items-center gap-2 rounded-[8px] bg-[#F59E0B] px-4 text-[13px] font-semibold text-[#090A0C] hover:bg-[#FBBF24] disabled:opacity-45 disabled:cursor-not-allowed transition-colors duration-150"
          >
            <span>
              {generation.status === "generating"
                ? viewMode === "compare"
                  ? "Comparing…"
                  : "Rendering…"
                : promptAction === "refine"
                  ? "Refine"
                  : "Generate"}
            </span>
            <kbd className="font-mono text-[12px] opacity-75">⌘↵</kbd>
          </button>
        </form>

        {generation.status === "error" ? (
          <p role="alert" className="mt-1.5 text-[12px] text-[#F87171]">
            {generation.message}
          </p>
        ) : null}
      </footer>
    </div>
  );
}
