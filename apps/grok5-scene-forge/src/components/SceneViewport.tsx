"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  isSceneTelemetryMessage,
  prepareIframeSrcDoc,
  type SceneControlCommand,
} from "@/lib/sandbox";

export type ViewportState =
  | { phase: "booting" }
  | { phase: "ready"; fps: number | null; frameMs: number | null }
  | { phase: "error"; message: string; line?: number };

export type TimeScale = 0.25 | 1 | 2;

const TIME_SCALES: readonly TimeScale[] = [0.25, 1, 2];

interface SceneViewportProps {
  paneId: string;
  html: string;
  modelLabel: string;
  revisionLabel?: string;
  latencyMs?: number | null;
  fallbackNotice?: string | null;
  captureFileName?: string;
  paused?: boolean;
  timeScale?: TimeScale;
  resetSignal?: number;
  showControls?: boolean;
  fixingError?: boolean;
  onTogglePause?: () => void;
  onChangeTimeScale?: (scale: TimeScale) => void;
  onResetCamera?: () => void;
  onPromote?: () => void;
  onFixError?: (errorMessage: string) => void;
  onRuntimeError?: (message: string | null) => void;
}

export function SceneViewport({
  paneId,
  html,
  modelLabel,
  revisionLabel,
  latencyMs,
  fallbackNotice,
  captureFileName = "scene-forge-frame.png",
  paused = false,
  timeScale = 1,
  resetSignal = 0,
  showControls = true,
  fixingError = false,
  onTogglePause,
  onChangeTimeScale,
  onResetCamera,
  onPromote,
  onFixError,
  onRuntimeError,
}: SceneViewportProps) {
  const [origin, setOrigin] = useState<string>("");
  const [state, setState] = useState<ViewportState>({ phase: "booting" });
  const [dismissedError, setDismissedError] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const postCmd = useCallback((cmd: SceneControlCommand) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(cmd, "*");
    } catch {
      // Ignore cross-origin postMessage errors if iframe is tearing down
    }
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  // Reset booting state whenever HTML changes
  useEffect(() => {
    setState({ phase: "booting" });
    setDismissedError(false);
    onRuntimeError?.(null);
  }, [html, onRuntimeError]);

  // Push pause state into sandboxed iframe
  useEffect(() => {
    postCmd({ source: "grok5-scene-forge-cmd", type: "setPaused", paused });
  }, [paused, postCmd]);

  // Push timeScale (e.g. 0.25x Bullet-Time) into sandboxed iframe
  useEffect(() => {
    postCmd({ source: "grok5-scene-forge-cmd", type: "setTimeScale", timeScale });
  }, [timeScale, postCmd]);

  // Trigger camera reset when resetSignal increments
  useEffect(() => {
    if (resetSignal > 0) {
      postCmd({ source: "grok5-scene-forge-cmd", type: "resetCamera" });
    }
  }, [resetSignal, postCmd]);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (!isSceneTelemetryMessage(event.data)) return;
      if (event.data.paneId !== paneId) return;

      if (event.data.type === "ready") {
        // Re-sync playback state once iframe finishes booting
        postCmd({ source: "grok5-scene-forge-cmd", type: "setTimeScale", timeScale });
        postCmd({ source: "grok5-scene-forge-cmd", type: "setPaused", paused });
        setState((prev) =>
          prev.phase === "error"
            ? prev
            : {
                phase: "ready",
                fps: prev.phase === "ready" ? prev.fps : null,
                frameMs: prev.phase === "ready" ? prev.frameMs : null,
              }
        );
      } else if (event.data.type === "fps") {
        setState({
          phase: "ready",
          fps: event.data.fps,
          frameMs: event.data.frameMs,
        });
      } else if (event.data.type === "error") {
        setState({
          phase: "error",
          message: event.data.message,
          line: event.data.line,
        });
        setDismissedError(false);
        onRuntimeError?.(event.data.message);
      } else if (event.data.type === "capture" && event.data.dataUrl) {
        const link = document.createElement("a");
        link.href = event.data.dataUrl;
        link.download = captureFileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [paneId, onRuntimeError, postCmd, paused, timeScale, captureFileName]);

  const srcDoc = useMemo(() => {
    if (!origin) return "";
    return prepareIframeSrcDoc(html, { paneId, origin });
  }, [html, paneId, origin]);

  const handleCapturePng = useCallback(() => {
    postCmd({ source: "grok5-scene-forge-cmd", type: "capturePng" });
  }, [postCmd]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#090A0C]">
      {srcDoc ? (
        <iframe
          ref={iframeRef}
          key={`${paneId}-${srcDoc.length}`}
          title={`Three.js viewport (${modelLabel})`}
          sandbox="allow-scripts"
          srcDoc={srcDoc}
          className="h-full w-full border-0 block bg-[#090A0C]"
        />
      ) : null}

      {/* Minimal Floating Viewport Toolbar (Top-Right) */}
      {showControls ? (
        <div
          role="toolbar"
          aria-label="Viewport playback controls"
          className="absolute top-3 right-3 z-10 flex items-center gap-1 rounded-[8px] border border-white/[0.08] bg-[#111317]/92 p-1 shadow-[0_6px_20px_rgba(0,0,0,0.4),0_1px_4px_rgba(0,0,0,0.28)]"
        >
          {onTogglePause ? (
            <button
              type="button"
              onClick={onTogglePause}
              title={paused ? "Resume animation (Space)" : "Pause animation (Space)"}
              aria-label={paused ? "Resume animation" : "Pause animation"}
              aria-pressed={paused}
              className={`flex h-6 w-7 items-center justify-center rounded-[6px] ${
                paused
                  ? "bg-[#181B21] text-[#F59E0B]"
                  : "text-[#D1D5DB] hover:bg-[#181B21] hover:text-[#F3F4F6]"
              }`}
            >
              {paused ? (
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <path d="M3 2.2L10 6L3 9.8V2.2Z" fill="currentColor" />
                </svg>
              ) : (
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <rect x="2.5" y="2.2" width="2.4" height="7.6" rx="0.6" fill="currentColor" />
                  <rect x="7.1" y="2.2" width="2.4" height="7.6" rx="0.6" fill="currentColor" />
                </svg>
              )}
            </button>
          ) : null}

          {onChangeTimeScale ? (
            <div
              role="group"
              aria-label="Time scale"
              className="flex items-center border-l border-white/[0.08] pl-1"
            >
              {TIME_SCALES.map((scale) => {
                const active = timeScale === scale;
                return (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => onChangeTimeScale(scale)}
                    title={scale === 0.25 ? "Bullet-Time (0.25×)" : `Playback speed ${scale}×`}
                    aria-pressed={active}
                    className={`h-6 rounded-[6px] px-1.5 font-mono text-[12px] tabular-nums ${
                      active
                        ? "bg-[#181B21] text-[#F59E0B] font-medium"
                        : "text-[#9CA3AF] hover:text-[#F3F4F6]"
                    }`}
                  >
                    {scale}×
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className="flex items-center border-l border-white/[0.08] pl-1 gap-0.5">
            {onResetCamera ? (
              <button
                type="button"
                onClick={onResetCamera}
                title="Reset camera (R)"
                aria-label="Reset camera"
                className="flex h-6 items-center gap-1 rounded-[6px] px-1.5 text-[12px] text-[#9CA3AF] hover:bg-[#181B21] hover:text-[#F3F4F6]"
              >
                <span>Reset</span>
                <kbd className="font-mono text-[12px] text-[#6B7280]">R</kbd>
              </button>
            ) : null}

            <button
              type="button"
              onClick={handleCapturePng}
              title="Capture WebGL frame as PNG"
              aria-label="Capture PNG"
              className="flex h-6 items-center rounded-[6px] px-1.5 text-[12px] text-[#9CA3AF] hover:bg-[#181B21] hover:text-[#F3F4F6]"
            >
              PNG
            </button>
          </div>
        </div>
      ) : null}

      {/* Inline Runtime / WebGL Error Banner with One-Click Recovery */}
      {state.phase === "error" && !dismissedError ? (
        <div
          role="alert"
          className="absolute top-3 left-3 right-3 z-20 flex items-start justify-between gap-3 rounded-[8px] border border-[#F87171]/35 bg-[#111317]/95 px-3 py-2.5 text-[13px] text-[#F3F4F6] shadow-[0_8px_24px_rgba(0,0,0,0.45),0_2px_6px_rgba(0,0,0,0.3)]"
        >
          <div className="min-w-0">
            <div className="font-medium text-[#F87171]">
              Viewport runtime error{state.line ? ` (line ${state.line})` : ""}
            </div>
            <p className="mt-0.5 truncate font-mono text-[12px] text-[#D1D5DB]">
              {state.message}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {onFixError ? (
              <button
                type="button"
                disabled={fixingError}
                onClick={() => onFixError(state.message)}
                className="rounded-[6px] bg-[#F59E0B] px-2.5 py-1 text-[12px] font-semibold text-[#090A0C] hover:bg-[#FBBF24] disabled:opacity-50"
              >
                {fixingError ? "Fixing…" : "Fix with Grok"}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setDismissedError(true)}
              className="rounded-[6px] border border-white/10 px-2 py-1 text-[12px] text-[#9CA3AF] hover:border-white/20 hover:text-[#F3F4F6]"
            >
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

      {/* Quiet Bottom-Left Telemetry Readout */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-2">
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-[6px] border border-white/[0.08] bg-[#111317]/90 px-2.5 py-1 text-[12px] font-mono tabular-nums text-[#D1D5DB]">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              state.phase === "error"
                ? "bg-[#F87171]"
                : paused
                  ? "bg-[#F59E0B]"
                  : state.phase === "ready"
                    ? "bg-[#34D399]"
                    : "bg-[#6B7280]"
            }`}
            aria-hidden="true"
          />
          <span className="text-[#F3F4F6] font-medium">{modelLabel}</span>
          {revisionLabel ? (
            <span className="text-[#6B7280]">{revisionLabel}</span>
          ) : null}
          <span className="text-[#9CA3AF]">
            {paused
              ? "PAUSED"
              : state.phase === "ready" && state.fps !== null
                ? `${state.fps} FPS`
                : state.phase === "error"
                  ? "ERR"
                  : "INIT"}
          </span>
          {timeScale !== 1 ? (
            <span className="text-[#F59E0B]">{timeScale}×</span>
          ) : null}
          {typeof latencyMs === "number" ? (
            <span className="text-[#6B7280]">{latencyMs} ms</span>
          ) : null}
        </div>

        {fallbackNotice ? (
          <div className="rounded-[6px] border border-[#FBBF24]/25 bg-[#111317]/90 px-2.5 py-1 text-[12px] text-[#FBBF24]">
            {fallbackNotice}
          </div>
        ) : null}
      </div>

      {/* Optional Promote Action in Compare Mode */}
      {onPromote ? (
        <div className="absolute bottom-3 right-3 z-10">
          <button
            type="button"
            onClick={onPromote}
            className="rounded-[6px] border border-white/[0.12] bg-[#111317]/92 px-2.5 py-1 text-[12px] font-medium text-[#F3F4F6] hover:border-[#F59E0B]/60 hover:text-[#F59E0B] transition-colors duration-150"
          >
            Promote to Studio
          </button>
        </div>
      ) : null}
    </div>
  );
}
