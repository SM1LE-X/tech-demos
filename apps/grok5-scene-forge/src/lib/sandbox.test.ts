import { describe, expect, test } from "bun:test";
import {
  buildStandaloneExportHtml,
  extractHtmlFromModelOutput,
  isSceneTelemetryMessage,
  prepareIframeSrcDoc,
  THREE_RUNTIME_MARKER,
} from "./sandbox";
import { applyShowcaseRefinement, matchShowcaseScene, SHOWCASE_SCENES } from "./showcase";

describe("sandbox HTML preparation", () => {
  test("extractHtmlFromModelOutput strips markdown fences and prose", () => {
    const raw = `Here is your scene:\n\`\`\`html\n<!DOCTYPE html><html><head></head><body>ok</body></html>\n\`\`\`\nEnjoy!`;
    expect(extractHtmlFromModelOutput(raw)).toBe(
      "<!DOCTYPE html><html><head></head><body>ok</body></html>"
    );
  });

  test("prepareIframeSrcDoc replaces THREE_RUNTIME_MARKER with local vendor bundle and injects bridge", () => {
    const input = `<!DOCTYPE html><html><head>${THREE_RUNTIME_MARKER}</head><body></body></html>`;
    const out = prepareIframeSrcDoc(input, {
      paneId: "single-primary",
      origin: "http://127.0.0.1:3000",
    });
    expect(out).toContain('src="http://127.0.0.1:3000/vendor/three.bundle.js"');
    expect(out).toContain('data-grok-bridge="true"');
    expect(out).toContain('"single-primary"');
  });

  test("buildStandaloneExportHtml inlines Three.js bundle when provided", () => {
    const input = `<!DOCTYPE html><html><head>${THREE_RUNTIME_MARKER}</head><body></body></html>`;
    const out = buildStandaloneExportHtml(input, "window.THREE={};");
    expect(out).toContain("<script>window.THREE={};</script>");
    expect(out).not.toContain(THREE_RUNTIME_MARKER);
  });

  test("isSceneTelemetryMessage validates structured messages", () => {
    expect(
      isSceneTelemetryMessage({
        source: "grok5-scene-forge",
        paneId: "single-primary",
        type: "fps",
        fps: 60,
        frameMs: 16.6,
      })
    ).toBe(true);
    expect(isSceneTelemetryMessage({ source: "other", paneId: "x", type: "fps" })).toBe(false);
  });
});

describe("showcase scenes & local refinement", () => {
  test("ships 4 complete showcase scenes with primary and baseline HTML", () => {
    expect(SHOWCASE_SCENES).toHaveLength(4);
    for (const s of SHOWCASE_SCENES) {
      expect(s.primaryHtml).toContain(THREE_RUNTIME_MARKER);
      expect(s.baselineHtml).toContain(THREE_RUNTIME_MARKER);
    }
  });

  test("matchShowcaseScene picks Max Payne rooftop for noir shooter prompt", () => {
    const scene = matchShowcaseScene("Max Payne bullet time rooftop shootout in rain");
    expect(scene.id).toBe("noir-rooftop-shootout");
  });

  test("applyShowcaseRefinement injects deterministic scene mutation", () => {
    const refined = applyShowcaseRefinement(
      SHOWCASE_SCENES[0].primaryHtml,
      "Switch to crimson fog and wireframe"
    );
    expect(refined).toContain('data-grok-refine="true"');
    expect(refined).toContain("wireframe = true");
    expect(refined).toContain("0x140508");
  });
});
