import {
  type ChangelogCardConfig,
  type FeatureRevealConfig,
  type MetricCounterConfig,
  type SceneConfig,
  sceneConfigSchema,
} from "./types";

export function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function wrapHyperFramesHtml(opts: {
  title: string;
  duration: number;
  bgColor: string;
  accentColor: string;
  textColor: string;
  extraStyles: string;
  stageBody: string;
  timelineScript: string;
}): string {
  const { title, duration, bgColor, accentColor, textColor, extraStyles, stageBody, timelineScript } =
    opts;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <title>${escapeHtml(title)}</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      :root {
        --bg: ${bgColor};
        --accent: ${accentColor};
        --accent-soft: ${hexToRgba(accentColor, 0.16)};
        --accent-border: ${hexToRgba(accentColor, 0.38)};
        --ink: ${textColor};
        --ink-muted: ${hexToRgba(textColor, 0.66)};
        --surface: ${hexToRgba(textColor, 0.045)};
        --surface-border: ${hexToRgba(textColor, 0.12)};
        --font-display: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      }
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }
      html,
      body {
        width: 100%;
        height: 100%;
        margin: 0;
        overflow: hidden;
        background: var(--bg);
        font-family: var(--font-display);
        color: var(--ink);
        -webkit-font-smoothing: antialiased;
      }
      #stage {
        position: relative;
        width: 1920px;
        height: 1080px;
        overflow: hidden;
        background: var(--bg);
        transform-origin: top left;
      }
      .grid-bg {
        position: absolute;
        inset: 0;
        background-image:
          linear-gradient(${hexToRgba(textColor, 0.04)} 1px, transparent 1px),
          linear-gradient(90deg, ${hexToRgba(textColor, 0.04)} 1px, transparent 1px);
        background-size: 72px 72px;
        mask-image: radial-gradient(circle at 50% 45%, black 35%, transparent 85%);
        pointer-events: none;
      }
      .glow-orb {
        position: absolute;
        width: 900px;
        height: 900px;
        border-radius: 9999px;
        background: radial-gradient(circle, ${hexToRgba(accentColor, 0.24)} 0%, transparent 68%);
        pointer-events: none;
        filter: blur(24px);
      }
      .progress-track {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 8px;
        background: ${hexToRgba(textColor, 0.08)};
      }
      .progress-fill {
        width: 100%;
        height: 100%;
        background: var(--accent);
        transform-origin: left center;
        transform: scaleX(0);
      }
${extraStyles}
    </style>
  </head>
  <body>
    <div
      id="stage"
      data-composition-id="main"
      data-start="0"
      data-duration="${duration}"
      data-width="1920"
      data-height="1080"
    >
      <div id="grid-bg" class="grid-bg" data-start="0" data-duration="${duration}" data-track-index="0"></div>
${stageBody}
      <div id="progress-track" class="progress-track" data-start="0" data-duration="${duration}" data-track-index="9">
        <div id="progress-fill" class="progress-fill"></div>
      </div>
    </div>
    <script>
      (function () {
        function fitStage() {
          var stage = document.getElementById("stage");
          if (!stage) return;
          if (window.innerWidth === 1920 && window.innerHeight === 1080) {
            stage.style.transform = "";
            return;
          }
          var scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
          var offsetX = (window.innerWidth - 1920 * scale) / 2;
          var offsetY = (window.innerHeight - 1080 * scale) / 2;
          stage.style.transform = "translate(" + offsetX + "px, " + offsetY + "px) scale(" + scale + ")";
        }
        fitStage();
        window.addEventListener("resize", fitStage);

        var DURATION = ${duration};
        var tl = gsap.timeline({ paused: true });
${timelineScript}
        tl.to("#progress-fill", { scaleX: 1, duration: DURATION, ease: "none" }, 0);
        // Ensure total timeline duration matches data-duration exactly
        tl.to({}, { duration: 0.001 }, Math.max(0, DURATION - 0.001));

        window.__timelines = window.__timelines || {};
        window.__timelines["main"] = tl;
        var isEmbedded = window.parent && window.parent !== window;
        tl.seek(isEmbedded ? Math.min(2.6, DURATION) : 0);

        // Live preview bridge for Studio iframe scrubber
        var rafId = null;
        function notifyParent(playing) {
          if (window.parent && window.parent !== window) {
            window.parent.postMessage(
              { type: "hf:timeupdate", time: tl.time(), duration: DURATION, playing: playing },
              "*"
            );
          }
        }
        function tick() {
          notifyParent(!tl.paused());
          if (!tl.paused()) {
            if (tl.time() >= DURATION - 0.01) {
              tl.pause();
              notifyParent(false);
              rafId = null;
              return;
            }
            rafId = requestAnimationFrame(tick);
          } else {
            rafId = null;
          }
        }
        window.addEventListener("message", function (event) {
          var data = event.data;
          if (!data || typeof data !== "object") return;
          if (data.type === "hf:seek" && typeof data.time === "number") {
            tl.pause();
            tl.seek(Math.max(0, Math.min(DURATION, data.time)));
            notifyParent(false);
          } else if (data.type === "hf:play") {
            if (tl.time() >= DURATION - 0.02) tl.seek(0);
            tl.play();
            if (!rafId) rafId = requestAnimationFrame(tick);
          } else if (data.type === "hf:pause") {
            tl.pause();
            notifyParent(false);
          }
        });
      })();
    </script>
  </body>
</html>
`;
}

export function compileFeatureReveal(config: FeatureRevealConfig): string {
  const highlightsHtml = config.highlights
    .map(
      (item, idx) => `
        <div
          class="highlight-card"
          id="highlight-${idx}"
          data-start="${(1.5 + idx * 0.25).toFixed(2)}"
          data-duration="${(config.duration - (1.5 + idx * 0.25)).toFixed(2)}"
          data-track-index="${4 + idx}"
        >
          <span class="highlight-index">0${idx + 1}</span>
          <span class="highlight-text">${escapeHtml(item)}</span>
        </div>`
    )
    .join("");

  return wrapHyperFramesHtml({
    title: `${config.brand} — Feature Reveal`,
    duration: config.duration,
    bgColor: config.bgColor,
    accentColor: config.accentColor,
    textColor: config.textColor,
    extraStyles: `
      .orb-top { top: -320px; right: -160px; }
      .orb-bottom { bottom: -420px; left: -240px; opacity: 0.65; }
      .layout {
        position: relative;
        z-index: 2;
        height: 100%;
        padding: 96px 120px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .top-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .brand {
        font-size: 26px;
        font-weight: 700;
        letter-spacing: 0.16em;
        text-transform: uppercase;
        display: flex;
        align-items: center;
        gap: 16px;
      }
      .brand-dot {
        width: 14px;
        height: 14px;
        border-radius: 9999px;
        background: var(--accent);
        box-shadow: 0 0 24px var(--accent);
      }
      .badge {
        font-family: var(--font-mono);
        font-size: 22px;
        font-weight: 600;
        letter-spacing: 0.08em;
        color: var(--accent);
        background: var(--accent-soft);
        border: 1px solid var(--accent-border);
        padding: 12px 24px;
        border-radius: 9999px;
      }
      .hero {
        max-width: 1520px;
      }
      .headline {
        font-size: 104px;
        font-weight: 750;
        line-height: 1.04;
        letter-spacing: -0.04em;
        margin-bottom: 32px;
      }
      .subtitle {
        font-size: 36px;
        line-height: 1.4;
        color: var(--ink-muted);
        max-width: 1240px;
        font-weight: 450;
      }
      .bottom-row {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 40px;
      }
      .highlights {
        display: grid;
        grid-template-columns: repeat(${config.highlights.length}, minmax(0, 1fr));
        gap: 24px;
        flex: 1;
      }
      .highlight-card {
        background: var(--surface);
        border: 1px solid var(--surface-border);
        border-radius: 20px;
        padding: 28px 32px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .highlight-index {
        font-family: var(--font-mono);
        font-size: 20px;
        color: var(--accent);
        font-weight: 700;
      }
      .highlight-text {
        font-size: 26px;
        font-weight: 550;
        line-height: 1.25;
      }
      .cta-pill {
        font-family: var(--font-mono);
        font-size: 24px;
        font-weight: 600;
        color: var(--bg);
        background: var(--accent);
        padding: 24px 36px;
        border-radius: 16px;
        white-space: nowrap;
      }
    `,
    stageBody: `
      <div class="glow-orb orb-top" id="orb-1"></div>
      <div class="glow-orb orb-bottom" id="orb-2"></div>
      <div class="layout">
        <div class="top-bar" id="top-bar" data-start="0" data-duration="${config.duration}" data-track-index="1">
          <div class="brand"><span class="brand-dot"></span>${escapeHtml(config.brand)}</div>
          <div class="badge">${escapeHtml(config.badge)}</div>
        </div>
        <div class="hero">
          <h1 class="headline" id="headline" data-start="0.3" data-duration="${(config.duration - 0.3).toFixed(2)}" data-track-index="2">
            ${escapeHtml(config.headline)}
          </h1>
          <p class="subtitle" id="subtitle" data-start="0.9" data-duration="${(config.duration - 0.9).toFixed(2)}" data-track-index="3">
            ${escapeHtml(config.subtitle)}
          </p>
        </div>
        <div class="bottom-row">
          <div class="highlights">${highlightsHtml}</div>
          <div class="cta-pill" id="cta-pill" data-start="2.4" data-duration="${(config.duration - 2.4).toFixed(2)}" data-track-index="8">
            ${escapeHtml(config.ctaLabel)}
          </div>
        </div>
      </div>
    `,
    timelineScript: `
        tl.fromTo("#orb-1", { scale: 0.7, opacity: 0 }, { scale: 1.05, opacity: 1, duration: 1.4, ease: "power2.out" }, 0);
        tl.fromTo("#top-bar", { opacity: 0, y: -24 }, { opacity: 1, y: 0, duration: 0.55, ease: "power3.out" }, 0.05);
        tl.fromTo("#headline", { opacity: 0, y: 42, filter: "blur(10px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.75, ease: "power4.out" }, 0.3);
        tl.fromTo("#subtitle", { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.65, ease: "power3.out" }, 0.85);
        tl.fromTo(".highlight-card", { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: 0.55, stagger: 0.18, ease: "power3.out" }, 1.45);
        tl.fromTo("#cta-pill", { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.5, ease: "back.out(1.6)" }, 2.25);
    `,
  });
}

export function compileMetricCounter(config: MetricCounterConfig): string {
  const subMetricsHtml = config.subMetrics
    .map(
      (item, idx) => `
        <div
          class="sub-metric"
          id="sub-${idx}"
          data-start="${(2.1 + idx * 0.2).toFixed(2)}"
          data-duration="${(config.duration - (2.1 + idx * 0.2)).toFixed(2)}"
          data-track-index="${4 + idx}"
        >
          <div class="sub-label">${escapeHtml(item.label)}</div>
          <div class="sub-value">${escapeHtml(item.value)}</div>
        </div>`
    )
    .join("");

  return wrapHyperFramesHtml({
    title: `${config.brand} — Metric Counter`,
    duration: config.duration,
    bgColor: config.bgColor,
    accentColor: config.accentColor,
    textColor: config.textColor,
    extraStyles: `
      .orb-center { top: 50%; left: 50%; transform: translate(-50%, -55%); width: 1100px; height: 1100px; }
      .layout {
        position: relative;
        z-index: 2;
        height: 100%;
        padding: 96px 140px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        align-items: center;
        text-align: center;
      }
      .top-meta {
        display: flex;
        align-items: center;
        gap: 20px;
        font-family: var(--font-mono);
        font-size: 24px;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: var(--accent);
      }
      .divider-dot {
        width: 8px;
        height: 8px;
        border-radius: 9999px;
        background: var(--accent);
      }
      .metric-wrap {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 28px;
      }
      .metric-number {
        font-size: 224px;
        font-weight: 800;
        line-height: 0.95;
        letter-spacing: -0.05em;
        font-variant-numeric: tabular-nums;
      }
      .metric-accent {
        color: var(--accent);
      }
      .metric-rule {
        width: 180px;
        height: 6px;
        border-radius: 9999px;
        background: var(--accent);
      }
      .metric-label {
        font-size: 40px;
        line-height: 1.3;
        color: var(--ink-muted);
        max-width: 1180px;
        font-weight: 450;
      }
      .sub-metrics {
        width: 100%;
        display: grid;
        grid-template-columns: repeat(${config.subMetrics.length}, minmax(0, 1fr));
        gap: 28px;
      }
      .sub-metric {
        background: var(--surface);
        border: 1px solid var(--surface-border);
        border-radius: 20px;
        padding: 32px 36px;
        text-align: left;
      }
      .sub-label {
        font-family: var(--font-mono);
        font-size: 20px;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: var(--ink-muted);
        margin-bottom: 12px;
      }
      .sub-value {
        font-size: 36px;
        font-weight: 700;
        letter-spacing: -0.02em;
      }
    `,
    stageBody: `
      <div class="glow-orb orb-center" id="orb-center"></div>
      <div class="layout">
        <div class="top-meta" id="top-meta" data-start="0" data-duration="${config.duration}" data-track-index="1">
          <span>${escapeHtml(config.brand)}</span>
          <span class="divider-dot"></span>
          <span>${escapeHtml(config.eyebrow)}</span>
        </div>
        <div class="metric-wrap">
          <div class="metric-number" id="metric-box" data-start="0.3" data-duration="${(config.duration - 0.3).toFixed(2)}" data-track-index="2">
            <span class="metric-accent">${escapeHtml(config.metricPrefix)}</span><span id="counter-val">0</span><span class="metric-accent">${escapeHtml(config.metricSuffix)}</span>
          </div>
          <div class="metric-rule" id="metric-rule"></div>
          <p class="metric-label" id="metric-label" data-start="1.4" data-duration="${(config.duration - 1.4).toFixed(2)}" data-track-index="3">
            ${escapeHtml(config.metricLabel)}
          </p>
        </div>
        <div class="sub-metrics">${subMetricsHtml}</div>
      </div>
    `,
    timelineScript: `
        var counterObj = { val: 0 };
        var counterEl = document.getElementById("counter-val");
        var TARGET = ${config.metricValue};
        function renderNum() {
          if (counterEl) {
            counterEl.textContent = Math.round(counterObj.val).toLocaleString("en-US");
          }
        }
        tl.fromTo("#orb-center", { opacity: 0, scale: 0.75 }, { opacity: 1, scale: 1, duration: 1.4, ease: "power2.out" }, 0);
        tl.fromTo("#top-meta", { opacity: 0, y: -20 }, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }, 0.05);
        tl.fromTo("#metric-box", { opacity: 0, scale: 0.92, filter: "blur(8px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.6, ease: "power3.out" }, 0.25);
        tl.to(counterObj, { val: TARGET, duration: 1.85, ease: "power3.out", onUpdate: renderNum }, 0.35);
        tl.fromTo("#metric-rule", { scaleX: 0 }, { scaleX: 1, duration: 0.55, ease: "power3.out" }, 1.15);
        tl.fromTo("#metric-label", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }, 1.4);
        tl.fromTo(".sub-metric", { opacity: 0, y: 32 }, { opacity: 1, y: 0, duration: 0.55, stagger: 0.16, ease: "power3.out" }, 2.05);
    `,
  });
}

export function compileChangelogCard(config: ChangelogCardConfig): string {
  const tagColors: Record<"NEW" | "FAST" | "FIX", { bg: string; fg: string }> = {
    NEW: { bg: "var(--accent-soft)", fg: "var(--accent)" },
    FAST: { bg: "rgba(56, 189, 248, 0.16)", fg: "#38bdf8" },
    FIX: { bg: "rgba(167, 139, 250, 0.16)", fg: "#a78bfa" },
  };

  const rowsHtml = config.items
    .map(
      (item, idx) => `
        <div
          class="change-row"
          id="row-${idx}"
          data-start="${(1.25 + idx * 0.32).toFixed(2)}"
          data-duration="${(config.duration - (1.25 + idx * 0.32)).toFixed(2)}"
          data-track-index="${3 + idx}"
        >
          <span class="change-tag" style="background:${tagColors[item.tag].bg};color:${tagColors[item.tag].fg}">${item.tag}</span>
          <span class="change-text">${escapeHtml(item.text)}</span>
        </div>`
    )
    .join("");

  return wrapHyperFramesHtml({
    title: `${config.brand} ${config.version} — Changelog`,
    duration: config.duration,
    bgColor: config.bgColor,
    accentColor: config.accentColor,
    textColor: config.textColor,
    extraStyles: `
      .orb-left { top: -280px; left: -180px; }
      .layout {
        position: relative;
        z-index: 2;
        height: 100%;
        padding: 84px 128px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .card {
        width: 100%;
        background: var(--surface);
        border: 1px solid var(--surface-border);
        border-radius: 32px;
        padding: 68px 80px;
        display: flex;
        flex-direction: column;
        gap: 44px;
        box-shadow: 0 36px 120px rgba(0, 0, 0, 0.45);
      }
      .card-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 1px solid var(--surface-border);
        padding-bottom: 32px;
      }
      .header-left {
        display: flex;
        align-items: center;
        gap: 20px;
      }
      .version-pill {
        font-family: var(--font-mono);
        font-size: 26px;
        font-weight: 700;
        color: var(--bg);
        background: var(--accent);
        padding: 10px 24px;
        border-radius: 9999px;
      }
      .brand-name {
        font-size: 26px;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }
      .release-date {
        font-family: var(--font-mono);
        font-size: 24px;
        color: var(--ink-muted);
      }
      .card-title {
        font-size: 68px;
        font-weight: 750;
        line-height: 1.1;
        letter-spacing: -0.035em;
      }
      .rows {
        display: flex;
        flex-direction: column;
        gap: 22px;
      }
      .change-row {
        display: flex;
        align-items: center;
        gap: 28px;
        padding: 26px 32px;
        border-radius: 18px;
        background: rgba(255, 255, 255, 0.025);
        border: 1px solid var(--surface-border);
      }
      .change-tag {
        font-family: var(--font-mono);
        font-size: 20px;
        font-weight: 700;
        letter-spacing: 0.08em;
        padding: 8px 18px;
        border-radius: 10px;
        min-width: 96px;
        text-align: center;
      }
      .change-text {
        font-size: 32px;
        font-weight: 500;
        line-height: 1.3;
      }
    `,
    stageBody: `
      <div class="glow-orb orb-left" id="orb-left"></div>
      <div class="layout">
        <div class="card" id="changelog-card" data-start="0" data-duration="${config.duration}" data-track-index="1">
          <div class="card-header" id="card-header">
            <div class="header-left">
              <span class="version-pill">${escapeHtml(config.version)}</span>
              <span class="brand-name">${escapeHtml(config.brand)}</span>
            </div>
            <span class="release-date">${escapeHtml(config.releaseDate)}</span>
          </div>
          <h1 class="card-title" id="card-title" data-start="0.45" data-duration="${(config.duration - 0.45).toFixed(2)}" data-track-index="2">
            ${escapeHtml(config.title)}
          </h1>
          <div class="rows">${rowsHtml}</div>
        </div>
      </div>
    `,
    timelineScript: `
        tl.fromTo("#orb-left", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 1.2, ease: "power2.out" }, 0);
        tl.fromTo("#changelog-card", { opacity: 0, y: 36, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.65, ease: "power3.out" }, 0.05);
        tl.fromTo("#card-title", { opacity: 0, y: 24, filter: "blur(6px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.65, ease: "power3.out" }, 0.45);
        tl.fromTo(".change-row", { opacity: 0, x: -32 }, { opacity: 1, x: 0, duration: 0.55, stagger: 0.24, ease: "power3.out" }, 1.15);
    `,
  });
}

export function compileSceneHtml(rawConfig: SceneConfig): string {
  const config = sceneConfigSchema.parse(rawConfig);
  switch (config.templateId) {
    case "feature-reveal":
      return compileFeatureReveal(config);
    case "metric-counter":
      return compileMetricCounter(config);
    case "changelog-card":
      return compileChangelogCard(config);
  }
}
