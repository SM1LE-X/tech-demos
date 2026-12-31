import { z } from "zod";

const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Must be a 6-digit hex color like #09090b");

const baseThemeSchema = z.object({
  brand: z.string().min(1, "Brand is required").max(40),
  bgColor: hexColorSchema,
  accentColor: hexColorSchema,
  textColor: hexColorSchema,
  duration: z.number().min(4).max(12),
});

export const featureRevealSchema = baseThemeSchema.extend({
  templateId: z.literal("feature-reveal"),
  badge: z.string().min(1).max(40),
  headline: z.string().min(1).max(90),
  subtitle: z.string().min(1).max(180),
  highlights: z.array(z.string().min(1).max(60)).min(1).max(3),
  ctaLabel: z.string().min(1).max(50),
});

export const metricCounterSchema = baseThemeSchema.extend({
  templateId: z.literal("metric-counter"),
  eyebrow: z.string().min(1).max(48),
  metricValue: z.number().min(0).max(999_999_999),
  metricPrefix: z.string().max(10),
  metricSuffix: z.string().max(16),
  metricLabel: z.string().min(1).max(90),
  subMetrics: z
    .array(
      z.object({
        label: z.string().min(1).max(40),
        value: z.string().min(1).max(24),
      })
    )
    .min(1)
    .max(3),
});

export const changelogCardSchema = baseThemeSchema.extend({
  templateId: z.literal("changelog-card"),
  version: z.string().min(1).max(24),
  releaseDate: z.string().min(1).max(32),
  title: z.string().min(1).max(80),
  items: z
    .array(
      z.object({
        tag: z.enum(["NEW", "FAST", "FIX"]),
        text: z.string().min(1).max(110),
      })
    )
    .min(1)
    .max(4),
});

export const sceneConfigSchema = z.discriminatedUnion("templateId", [
  featureRevealSchema,
  metricCounterSchema,
  changelogCardSchema,
]);

export type FeatureRevealConfig = z.infer<typeof featureRevealSchema>;
export type MetricCounterConfig = z.infer<typeof metricCounterSchema>;
export type ChangelogCardConfig = z.infer<typeof changelogCardSchema>;
export type SceneConfig = z.infer<typeof sceneConfigSchema>;
export type TemplateId = SceneConfig["templateId"];

export const DEFAULT_PRESETS: {
  "feature-reveal": FeatureRevealConfig;
  "metric-counter": MetricCounterConfig;
  "changelog-card": ChangelogCardConfig;
} = {
  "feature-reveal": {
    templateId: "feature-reveal",
    brand: "HYPERFRAMES",
    badge: "v0.10 RELEASE",
    headline: "Write HTML. Render deterministic 1080p MP4.",
    subtitle:
      "Every launch scene is plain HTML, CSS, and GSAP—edit a caption or metric without regenerating the clip.",
    highlights: [
      "Frame-accurate GSAP 3 timelines",
      "Headless Chrome + FFmpeg export",
      "Agent-editable plain HTML source",
    ],
    ctaLabel: "npx hyperframes render",
    bgColor: "#09090b",
    accentColor: "#22c55e",
    textColor: "#fafafa",
    duration: 6,
  },
  "metric-counter": {
    templateId: "metric-counter",
    brand: "HYPERFRAMES",
    eyebrow: "OPEN-SOURCE MOMENTUM",
    metricValue: 113400,
    metricPrefix: "",
    metricSuffix: "+",
    metricLabel: "GitHub stars from builders shipping code-first launch videos",
    subMetrics: [
      { label: "Render Target", value: "1080p · 30fps" },
      { label: "Scene Format", value: "Plain HTML" },
      { label: "Determinism", value: "100% Frame-Exact" },
    ],
    bgColor: "#090d16",
    accentColor: "#6366f1",
    textColor: "#f8fafc",
    duration: 6,
  },
  "changelog-card": {
    templateId: "changelog-card",
    brand: "LAUNCH STUDIO",
    version: "v0.10.82",
    releaseDate: "December 2026",
    title: "Faster deterministic renders & stricter lint checks",
    items: [
      {
        tag: "NEW",
        text: "Split-screen live HTML preview with frame-accurate timeline scrubbing",
      },
      {
        tag: "FAST",
        text: "Parallel Chrome headless frame capture cuts 1080p render time by 3×",
      },
      {
        tag: "FIX",
        text: "Deterministic font loading and CSS transition lint diagnostics",
      },
    ],
    bgColor: "#0c0a09",
    accentColor: "#f59e0b",
    textColor: "#fafaf9",
    duration: 7,
  },
};

export const COLOR_PALETTES = [
  { name: "Obsidian Emerald", bgColor: "#09090b", accentColor: "#22c55e", textColor: "#fafafa" },
  { name: "Midnight Indigo", bgColor: "#090d16", accentColor: "#6366f1", textColor: "#f8fafc" },
  { name: "Carbon Amber", bgColor: "#0c0a09", accentColor: "#f59e0b", textColor: "#fafaf9" },
  { name: "Slate Rose", bgColor: "#0f172a", accentColor: "#f43f5e", textColor: "#f8fafc" },
] as const;
