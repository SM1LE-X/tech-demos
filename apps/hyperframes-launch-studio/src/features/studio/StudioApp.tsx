"use client";

import {
  Check,
  Code2,
  Copy,
  Download,
  Film,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { compileSceneHtml } from "@/templates/compile";
import {
  COLOR_PALETTES,
  DEFAULT_PRESETS,
  type SceneConfig,
  sceneConfigSchema,
  type TemplateId,
} from "@/templates/types";

interface RenderResult {
  id: string;
  videoUrl: string;
  downloadUrl: string;
  filename: string;
  sizeBytes: number;
  duration: number;
  resolution: string;
  fps: number;
  lintPassed: boolean;
  lintOutput: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function StudioApp() {
  const [templateId, setTemplateId] = useState<TemplateId>("feature-reveal");
  const [configs, setConfigs] = useState<Record<TemplateId, SceneConfig>>(() =>
    structuredClone(DEFAULT_PRESETS)
  );
  const config = configs[templateId];

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [currentTime, setCurrentTime] = useState(2.6);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showHtml, setShowHtml] = useState(false);
  const [showJsonPanel, setShowJsonPanel] = useState(false);
  const [jsonDraft, setJsonDraft] = useState("");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  const [isRendering, setIsRendering] = useState(false);
  const [renderResult, setRenderResult] = useState<RenderResult | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);

  const compiledHtml = useMemo(() => {
    try {
      return compileSceneHtml(config);
    } catch {
      return compileSceneHtml(DEFAULT_PRESETS[templateId]);
    }
  }, [config, templateId]);

  const updateConfig = useCallback(
    (updater: (prev: SceneConfig) => SceneConfig) => {
      setConfigs((prev) => ({
        ...prev,
        [templateId]: updater(prev[templateId]),
      }));
    },
    [templateId]
  );

  const postToIframe = useCallback((msg: Record<string, unknown>) => {
    iframeRef.current?.contentWindow?.postMessage(msg, "*");
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (data && data.type === "hf:timeupdate") {
        setCurrentTime(Number(data.time.toFixed(2)));
        setIsPlaying(Boolean(data.playing));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const handleIframeLoad = useCallback(() => {
    // Seek to a representative mid-scene frame (or current scrub position) so preview is never blank
    const target = Math.min(currentTime, config.duration);
    setTimeout(() => {
      postToIframe({ type: "hf:seek", time: target });
    }, 80);
  }, [config.duration, currentTime, postToIframe]);

  const handlePlayToggle = () => {
    if (isPlaying) {
      postToIframe({ type: "hf:pause" });
      setIsPlaying(false);
    } else {
      postToIframe({ type: "hf:play" });
      setIsPlaying(true);
    }
  };

  const handleRestart = () => {
    setCurrentTime(0);
    postToIframe({ type: "hf:seek", time: 0 });
    setTimeout(() => {
      postToIframe({ type: "hf:play" });
      setIsPlaying(true);
    }, 30);
  };

  const handleScrub = (val: number | readonly number[]) => {
    const next = Array.isArray(val) ? val[0] : val;
    if (typeof next !== "number") return;
    setIsPlaying(false);
    setCurrentTime(next);
    postToIframe({ type: "hf:seek", time: next });
  };

  const handleTemplateChange = (val: string | number | null) => {
    if (val === "feature-reveal" || val === "metric-counter" || val === "changelog-card") {
      setTemplateId(val);
      setIsPlaying(false);
      setCurrentTime(2.6);
    }
  };

  const handleToggleJson = () => {
    if (!showJsonPanel) {
      setJsonDraft(JSON.stringify(config, null, 2));
      setJsonError(null);
    }
    setShowJsonPanel((s) => !s);
  };

  const handleApplyJson = () => {
    try {
      const raw = JSON.parse(jsonDraft);
      const parsed = sceneConfigSchema.safeParse(raw);
      if (!parsed.success) {
        setJsonError(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
        return;
      }
      setTemplateId(parsed.data.templateId);
      setConfigs((prev) => ({
        ...prev,
        [parsed.data.templateId]: parsed.data,
      }));
      setJsonError(null);
      setShowJsonPanel(false);
    } catch (e) {
      setJsonError(e instanceof Error ? e.message : "Invalid JSON");
    }
  };

  const handleCopyJson = async () => {
    await navigator.clipboard.writeText(JSON.stringify(config, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1800);
  };

  const handleResetPreset = () => {
    setConfigs((prev) => ({
      ...prev,
      [templateId]: structuredClone(DEFAULT_PRESETS[templateId]),
    }));
  };

  const handleRenderMp4 = async () => {
    setIsRendering(true);
    setRenderError(null);
    try {
      const res = await fetch("/api/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRenderError(data.error || "Render failed");
        return;
      }
      setRenderResult(data);
    } catch (err) {
      setRenderError(err instanceof Error ? err.message : "Network error during render");
    } finally {
      setIsRendering(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Top Studio Bar */}
      <header className="border-b bg-background/95 backdrop-blur sticky top-0 z-20">
        <div className="max-w-[1480px] mx-auto px-5 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-lg bg-foreground text-background flex items-center justify-center">
              <Film className="size-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-semibold tracking-tight">HyperFrames Launch Studio</h1>
                <Badge variant="secondary" className="font-mono text-[11px]">
                  1080p · HTML → MP4
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleToggleJson}>
              <SlidersHorizontal className="size-3.5 mr-1.5" />
              JSON Preset
            </Button>
            <Button size="sm" onClick={handleRenderMp4} disabled={isRendering}>
              {isRendering ? (
                <>
                  <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                  Rendering MP4...
                </>
              ) : (
                <>
                  <Sparkles className="size-3.5 mr-1.5" />
                  Render 1080p MP4
                </>
              )}
            </Button>
          </div>
        </div>
      </header>

      {/* Main Split-Screen Studio */}
      <main className="flex-1 max-w-[1480px] w-full mx-auto px-5 py-5 grid grid-cols-1 lg:grid-cols-[410px_1fr] gap-5 items-start">
        {/* Left Panel: Template Picker & Form Editor */}
        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Scene Configuration</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground"
                onClick={handleResetPreset}
              >
                <RotateCcw className="size-3 mr-1" />
                Reset
              </Button>
            </div>
            <Tabs value={templateId} onValueChange={handleTemplateChange} className="mt-2">
              <TabsList className="w-full grid grid-cols-3">
                <TabsTrigger value="feature-reveal" className="text-xs">
                  Feature
                </TabsTrigger>
                <TabsTrigger value="metric-counter" className="text-xs">
                  Metric
                </TabsTrigger>
                <TabsTrigger value="changelog-card" className="text-xs">
                  Changelog
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>

          <CardContent className="space-y-4">
            {showJsonPanel && (
              <div className="rounded-lg border bg-muted/40 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">Preset JSON (Import / Export)</span>
                  <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={handleCopyJson}>
                    {copiedJson ? (
                      <>
                        <Check className="size-3 mr-1" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="size-3 mr-1" /> Copy
                      </>
                    )}
                  </Button>
                </div>
                <Textarea
                  value={jsonDraft}
                  onChange={(e) => setJsonDraft(e.target.value)}
                  className="font-mono text-xs min-h-[150px] bg-background"
                />
                {jsonError && <p className="text-xs text-destructive">{jsonError}</p>}
                <div className="flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => setShowJsonPanel(false)}>
                    Cancel
                  </Button>
                  <Button size="sm" onClick={handleApplyJson}>
                    Apply JSON
                  </Button>
                </div>
              </div>
            )}

            {/* Common Brand Field */}
            <div className="space-y-1.5">
              <Label htmlFor="brand" className="text-xs">
                Brand Name
              </Label>
              <Input
                id="brand"
                value={config.brand}
                onChange={(e) => updateConfig((c) => ({ ...c, brand: e.target.value }))}
              />
            </div>

            {/* Template-Specific Fields */}
            {config.templateId === "feature-reveal" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="badge" className="text-xs">
                    Release Pill
                  </Label>
                  <Input
                    id="badge"
                    value={config.badge}
                    onChange={(e) =>
                      updateConfig((c) =>
                        c.templateId === "feature-reveal" ? { ...c, badge: e.target.value } : c
                      )
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="headline" className="text-xs">
                    Headline
                  </Label>
                  <Textarea
                    id="headline"
                    rows={2}
                    value={config.headline}
                    onChange={(e) =>
                      updateConfig((c) =>
                        c.templateId === "feature-reveal" ? { ...c, headline: e.target.value } : c
                      )
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="subtitle" className="text-xs">
                    Subtitle
                  </Label>
                  <Textarea
                    id="subtitle"
                    rows={2}
                    value={config.subtitle}
                    onChange={(e) =>
                      updateConfig((c) =>
                        c.templateId === "feature-reveal" ? { ...c, subtitle: e.target.value } : c
                      )
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Feature Highlights (3 cards)</Label>
                  <div className="space-y-2">
                    {config.highlights.map((item, idx) => (
                      <Input
                        key={idx}
                        value={item}
                        onChange={(e) =>
                          updateConfig((c) => {
                            if (c.templateId !== "feature-reveal") return c;
                            const next = [...c.highlights];
                            next[idx] = e.target.value;
                            return { ...c, highlights: next };
                          })
                        }
                      />
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ctaLabel" className="text-xs">
                    CLI / CTA Pill
                  </Label>
                  <Input
                    id="ctaLabel"
                    className="font-mono text-xs"
                    value={config.ctaLabel}
                    onChange={(e) =>
                      updateConfig((c) =>
                        c.templateId === "feature-reveal" ? { ...c, ctaLabel: e.target.value } : c
                      )
                    }
                  />
                </div>
              </>
            )}

            {config.templateId === "metric-counter" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="eyebrow" className="text-xs">
                    Eyebrow Label
                  </Label>
                  <Input
                    id="eyebrow"
                    value={config.eyebrow}
                    onChange={(e) =>
                      updateConfig((c) =>
                        c.templateId === "metric-counter" ? { ...c, eyebrow: e.target.value } : c
                      )
                    }
                  />
                </div>
                <div className="grid grid-cols-[72px_1fr_72px] gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="prefix" className="text-xs">
                      Prefix
                    </Label>
                    <Input
                      id="prefix"
                      value={config.metricPrefix}
                      onChange={(e) =>
                        updateConfig((c) =>
                          c.templateId === "metric-counter"
                            ? { ...c, metricPrefix: e.target.value }
                            : c
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="metricValue" className="text-xs">
                      Target Number
                    </Label>
                    <Input
                      id="metricValue"
                      type="number"
                      value={config.metricValue}
                      onChange={(e) =>
                        updateConfig((c) =>
                          c.templateId === "metric-counter"
                            ? { ...c, metricValue: Math.max(0, Number(e.target.value) || 0) }
                            : c
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="suffix" className="text-xs">
                      Suffix
                    </Label>
                    <Input
                      id="suffix"
                      value={config.metricSuffix}
                      onChange={(e) =>
                        updateConfig((c) =>
                          c.templateId === "metric-counter"
                            ? { ...c, metricSuffix: e.target.value }
                            : c
                        )
                      }
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="metricLabel" className="text-xs">
                    Caption
                  </Label>
                  <Textarea
                    id="metricLabel"
                    rows={2}
                    value={config.metricLabel}
                    onChange={(e) =>
                      updateConfig((c) =>
                        c.templateId === "metric-counter" ? { ...c, metricLabel: e.target.value } : c
                      )
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Supporting Stats</Label>
                  <div className="space-y-2">
                    {config.subMetrics.map((sm, idx) => (
                      <div key={idx} className="grid grid-cols-2 gap-2">
                        <Input
                          value={sm.label}
                          placeholder="Label"
                          onChange={(e) =>
                            updateConfig((c) => {
                              if (c.templateId !== "metric-counter") return c;
                              const next = c.subMetrics.map((item, i) =>
                                i === idx ? { ...item, label: e.target.value } : item
                              );
                              return { ...c, subMetrics: next };
                            })
                          }
                        />
                        <Input
                          value={sm.value}
                          placeholder="Value"
                          onChange={(e) =>
                            updateConfig((c) => {
                              if (c.templateId !== "metric-counter") return c;
                              const next = c.subMetrics.map((item, i) =>
                                i === idx ? { ...item, value: e.target.value } : item
                              );
                              return { ...c, subMetrics: next };
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {config.templateId === "changelog-card" && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="version" className="text-xs">
                      Version
                    </Label>
                    <Input
                      id="version"
                      className="font-mono text-xs"
                      value={config.version}
                      onChange={(e) =>
                        updateConfig((c) =>
                          c.templateId === "changelog-card" ? { ...c, version: e.target.value } : c
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="releaseDate" className="text-xs">
                      Release Date
                    </Label>
                    <Input
                      id="releaseDate"
                      value={config.releaseDate}
                      onChange={(e) =>
                        updateConfig((c) =>
                          c.templateId === "changelog-card"
                            ? { ...c, releaseDate: e.target.value }
                            : c
                        )
                      }
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="changelogTitle" className="text-xs">
                    Release Title
                  </Label>
                  <Input
                    id="changelogTitle"
                    value={config.title}
                    onChange={(e) =>
                      updateConfig((c) =>
                        c.templateId === "changelog-card" ? { ...c, title: e.target.value } : c
                      )
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Changelog Entries</Label>
                  <div className="space-y-2">
                    {config.items.map((item, idx) => (
                      <div key={idx} className="grid grid-cols-[74px_1fr] gap-2">
                        <select
                          aria-label={`Entry ${idx + 1} tag`}
                          value={item.tag}
                          onChange={(e) =>
                            updateConfig((c) => {
                              if (c.templateId !== "changelog-card") return c;
                              const next = c.items.map((row, i) =>
                                i === idx
                                  ? { ...row, tag: e.target.value as "NEW" | "FAST" | "FIX" }
                                  : row
                              );
                              return { ...c, items: next };
                            })
                          }
                          className="h-9 rounded-md border border-input bg-background px-2 text-xs font-mono"
                        >
                          <option value="NEW">NEW</option>
                          <option value="FAST">FAST</option>
                          <option value="FIX">FIX</option>
                        </select>
                        <Input
                          value={item.text}
                          onChange={(e) =>
                            updateConfig((c) => {
                              if (c.templateId !== "changelog-card") return c;
                              const next = c.items.map((row, i) =>
                                i === idx ? { ...row, text: e.target.value } : row
                              );
                              return { ...c, items: next };
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            <Separator />

            {/* Palette & Duration */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Theme Palette</Label>
                <div className="flex items-center gap-1.5">
                  {COLOR_PALETTES.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      title={p.name}
                      onClick={() =>
                        updateConfig((c) => ({
                          ...c,
                          bgColor: p.bgColor,
                          accentColor: p.accentColor,
                          textColor: p.textColor,
                        }))
                      }
                      className="size-5 rounded-full border border-border overflow-hidden flex items-center justify-center hover:scale-110 transition-transform"
                      style={{ background: p.bgColor }}
                    >
                      <span className="size-2.5 rounded-full" style={{ background: p.accentColor }} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ["bgColor", "Ground"],
                    ["accentColor", "Accent"],
                    ["textColor", "Ink"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field} className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">{label}</Label>
                    <div className="flex items-center gap-1.5 border rounded-md px-1.5 h-8 bg-background">
                      <input
                        type="color"
                        value={config[field]}
                        onChange={(e) => updateConfig((c) => ({ ...c, [field]: e.target.value }))}
                        className="size-4 rounded border-0 cursor-pointer bg-transparent p-0"
                      />
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {config[field]}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Scene Duration</Label>
                  <span className="font-mono text-xs text-muted-foreground">{config.duration}s</span>
                </div>
                <Slider
                  min={4}
                  max={12}
                  step={1}
                  value={[config.duration]}
                  onValueChange={(val) => {
                    const next = Array.isArray(val) ? val[0] : val;
                    if (typeof next === "number") {
                      updateConfig((c) => ({ ...c, duration: next }));
                    }
                  }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right Panel: Live Preview Player & Rendered MP4 Output */}
        <div className="space-y-4">
          <Card className="border-border/80 shadow-xs overflow-hidden">
            <CardHeader className="py-3 px-4 flex flex-row items-center justify-between border-b">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-medium">Live HyperFrames Composition</span>
                <span className="text-xs text-muted-foreground font-mono">1920×1080</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setShowHtml((s) => !s)}
              >
                <Code2 className="size-3.5 mr-1.5" />
                {showHtml ? "Show Preview" : "View HTML"}
              </Button>
            </CardHeader>

            <CardContent className="p-0">
              {showHtml ? (
                <pre className="p-4 text-xs font-mono bg-zinc-950 text-zinc-200 overflow-auto max-h-[480px] leading-relaxed">
                  {compiledHtml}
                </pre>
              ) : (
                <div className="relative w-full aspect-video bg-black">
                  <iframe
                    ref={iframeRef}
                    title="HyperFrames Live Preview"
                    srcDoc={compiledHtml}
                    sandbox="allow-scripts"
                    onLoad={handleIframeLoad}
                    className="absolute inset-0 w-full h-full border-0"
                  />
                </div>
              )}

              {/* Timeline Scrubber Bar */}
              <div className="px-4 py-3 border-t bg-muted/20 flex items-center gap-3">
                <Button variant="outline" size="icon" className="size-8 shrink-0" onClick={handlePlayToggle}>
                  {isPlaying ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                </Button>
                <Button variant="ghost" size="icon" className="size-8 shrink-0" onClick={handleRestart}>
                  <RotateCcw className="size-3.5" />
                </Button>
                <div className="flex-1 px-1">
                  <Slider
                    min={0}
                    max={config.duration}
                    step={0.05}
                    value={[Math.min(currentTime, config.duration)]}
                    onValueChange={handleScrub}
                  />
                </div>
                <span className="font-mono text-xs text-muted-foreground tabular-nums w-24 text-right">
                  {currentTime.toFixed(2)}s / {config.duration.toFixed(1)}s
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Render Output / Status Card */}
          {(isRendering || renderError || renderResult) && (
            <Card className="border-border/80 shadow-xs">
              <CardHeader className="py-3 px-4 flex flex-row items-center justify-between border-b">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-xs font-medium">HyperFrames MP4 Export</CardTitle>
                  {renderResult && (
                    <Badge variant="secondary" className="font-mono text-[11px]">
                      {renderResult.resolution} · {renderResult.fps}fps ·{" "}
                      {formatBytes(renderResult.sizeBytes)}
                    </Badge>
                  )}
                </div>
                {renderResult && (
                  <a href={renderResult.downloadUrl} download={renderResult.filename}>
                    <Button variant="outline" size="sm" className="h-7 text-xs">
                      <Download className="size-3.5 mr-1.5" />
                      Download MP4
                    </Button>
                  </a>
                )}
              </CardHeader>
              <CardContent className="p-4">
                {isRendering && (
                  <div className="flex items-center gap-3 text-sm text-muted-foreground py-6 justify-center">
                    <Loader2 className="size-4 animate-spin" />
                    Running <code className="font-mono text-xs">hyperframes lint</code> +{" "}
                    <code className="font-mono text-xs">hyperframes render</code> (1920×1080 @ 30fps)...
                  </div>
                )}
                {renderError && (
                  <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive">
                    {renderError}
                  </div>
                )}
                {renderResult && !isRendering && (
                  <div className="space-y-3">
                    <video
                      key={renderResult.id}
                      src={renderResult.videoUrl}
                      controls
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full rounded-lg border bg-black aspect-video"
                    />
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>
                        Lint:{" "}
                        <strong className={renderResult.lintPassed ? "text-emerald-600" : "text-amber-600"}>
                          {renderResult.lintPassed ? "Passed" : "Warnings"}
                        </strong>
                      </span>
                      <span className="font-mono">{renderResult.filename}</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
