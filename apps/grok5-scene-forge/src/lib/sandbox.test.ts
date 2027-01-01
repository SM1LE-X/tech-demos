import { describe, expect, test } from "bun:test";
import {
  buildStandaloneExportHtml,
  extractHtmlFromModelOutput,
  isSceneTelemetryMessage,
  prepareIframeSrcDoc,
  THREE_RUNTIME_MARKER,
} from "./sandbox";
import {
  applyShowcaseRefinement,
  matchShowcaseScene,
  repairShowcaseHtml,
  SHOWCASE_SCENES,
} from "./showcase";

describe("sandbox HTML preparation & bidirectional bridge", () => {
  test("extractHtmlFromModelOutput strips markdown fences and prose", () => {
    const raw = `Here is your scene:\n\`\`\`html\n<!DOCTYPE html><html><head></head><body>ok</body></html>\n\`\`\`\nEnjoy!`;
    expect(extractHtmlFromModelOutput(raw)).toBe(
      "<!DOCTYPE html><html><head></head><body>ok</body></html>"
    );
  });

  test("prepareIframeSrcDoc injects local Three.js runtime and playback/capture bridge", () => {
    const input = `<!DOCTYPE html><html><head>${THREE_RUNTIME_MARKER}</head><body></body></html>`;
    const out = prepareIframeSrcDoc(input, {
      paneId: "single-primary",
      origin: "http://127.0.0.1:3000",
    });
    expect(out).toContain('src="http://127.0.0.1:3000/vendor/three.bundle.js"');
    expect(out).toContain('data-grok-bridge="true"');
    expect(out).toContain("grok5-scene-forge-cmd");
    expect(out).toContain("capturePng");
    expect(out).toContain("setTimeScale");
  });

  test("buildStandaloneExportHtml inlines Three.js bundle when provided", () => {
    const input = `<!DOCTYPE html><html><head>${THREE_RUNTIME_MARKER}</head><body></body></html>`;
    const out = buildStandaloneExportHtml(input, "window.THREE={};");
    expect(out).toContain("<script>window.THREE={};</script>");
    expect(out).not.toContain(THREE_RUNTIME_MARKER);
  });

  test("isSceneTelemetryMessage validates fps, error, and capture messages", () => {
    expect(
      isSceneTelemetryMessage({
        source: "grok5-scene-forge",
        paneId: "single-primary",
        type: "fps",
        fps: 60,
        frameMs: 16.6,
      })
    ).toBe(true);
    expect(
      isSceneTelemetryMessage({
        source: "grok5-scene-forge",
        paneId: "single-primary",
        type: "capture",
        dataUrl: "data:image/png;base64,abc",
      })
    ).toBe(true);
    expect(isSceneTelemetryMessage({ source: "other", paneId: "x", type: "fps" })).toBe(false);
  });
});

describe("showcase scenes, refinements & error auto-repair", () => {
  test("ships 4 complete showcase scenes with ACES tone mapping and resetCamera contract", () => {
    expect(SHOWCASE_SCENES).toHaveLength(4);
    for (const s of SHOWCASE_SCENES) {
      expect(s.primaryHtml).toContain(THREE_RUNTIME_MARKER);
      expect(s.primaryHtml).toContain("ACESFilmicToneMapping");
      expect(s.primaryHtml).toContain("resetCamera");
      expect(s.baselineHtml).toContain(THREE_RUNTIME_MARKER);
    }
  });

  test("matchShowcaseScene picks Max Payne rooftop for noir shooter prompt", () => {
    const scene = matchShowcaseScene("Max Payne bullet time rooftop shootout in rain");
    expect(scene.id).toBe("noir-rooftop-shootout");
  });

  test("applyShowcaseRefinement supports bullet time, cyberpunk palette, heavy fog, bloom, and more rain", () => {
    const refined = applyShowcaseRefinement(
      SHOWCASE_SCENES[0].primaryHtml,
      "Bullet time with cyberpunk palette, heavy fog, bloom, and more rain"
    );
    expect(refined).toContain('data-grok-refine="true"');
    expect(refined).toContain("g.timeScale = 0.25;");
    expect(refined).toContain("0xff3b9a");
    expect(refined).toContain("0.085");
    expect(refined).toContain("toneMappingExposure = 1.62");
  });

  test("repairShowcaseHtml restores clean scene when user breaks main HTML", () => {
    const broken = "<html><body><script>const x = ;;;;</script></body></html>";
    const repaired = repairShowcaseHtml(broken, "neon-rain-alley", "primary");
    expect(repaired).toBe(SHOWCASE_SCENES[0].primaryHtml);
  });
});
