"use client";

import { useEffect, useMemo, useState } from "react";
import {
  isSceneTelemetryMessage,
  prepareIframeSrcDoc,
} from "@/lib/sandbox";

export type ViewportState =
  | { phase: "booting" }
  | { phase: "ready"; fps: number | null; frameMs: number | null }
  | { phase: "error"; message: string; line?: number };

interface SceneViewportProps {
  paneId: string;
  html: string;
  modelLabel: string;
  revisionLabel?: string;
  latencyMs?: number | null;
  fallbackNotice?: string | null;
  onPromote?: () => void;
  onRuntimeError?: (message: string | null) => void;
}

export function SceneViewport({
  paneId,
  html,
  modelLabel,
  revisionLabel,
  latencyMs,
  fallbackNotice,
  onPromote,
  onRuntimeError,
}: SceneViewportProps) {
  const [origin, setOrigin] = useState<string>("");
  const [state, setState] = useState<ViewportState>({ phase: "booting" });
  const [dismissedError, setDismissedError] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  // Reset booting state whenever HTML changes
  useEffect(() => {
    setState({ phase: "booting" });
    setDismissedError(false);
    onRuntimeError?.(null);
  }, [html, onRuntimeError]);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (!isSceneTelemetryMessage(event.data)) return;
      if (event.data.paneId !== paneId) return;

      if (event.data.type === "ready") {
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
      }
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [paneId, onRuntimeError]);

  const srcDoc = useMemo(() => {
    if (!origin) return "";
    return prepareIframeSrcDoc(html, { paneId, origin });
  }, [html, paneId, origin]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#090A0C]">
      {srcDoc ? (
        <iframe
          key={`${paneId}-${srcDoc.length}`}
          title={`Three.js viewport (${modelLabel})`}
          sandbox="allow-scripts"
          srcDoc={srcDoc}
          className="h-full w-full border-0 block bg-[#090A0C]"
        />
      ) : null}

      {/* Inline Runtime / WebGL Error Banner */}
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
          <button
            type="button"
            onClick={() => setDismissedError(true)}
            className="shrink-0 rounded-[6px] border border-white/10 px-2 py-1 text-[12px] text-[#9CA3AF] hover:border-white/20 hover:text-[#F3F4F6]"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Quiet Bottom-Left Telemetry Readout */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-2">
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-[6px] border border-white/[0.08] bg-[#111317]/90 px-2.5 py-1 text-[12px] font-mono tabular-nums text-[#D1D5DB]">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              state.phase === "error"
                ? "bg-[#F87171]"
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
            {state.phase === "ready" && state.fps !== null
              ? `${state.fps} FPS`
              : state.phase === "error"
                ? "ERR"
                : "INIT"}
          </span>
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
