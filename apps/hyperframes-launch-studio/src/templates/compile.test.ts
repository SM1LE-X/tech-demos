import { describe, expect, test } from "bun:test";
import { compileSceneHtml, escapeHtml } from "./compile";
import { DEFAULT_PRESETS, sceneConfigSchema, type TemplateId } from "./types";

describe("HyperFrames template compiler", () => {
  const templateIds: TemplateId[] = ["feature-reveal", "metric-counter", "changelog-card"];

  for (const id of templateIds) {
    test(`compiles valid standalone HyperFrames HTML for ${id}`, () => {
      const preset = DEFAULT_PRESETS[id];
      const html = compileSceneHtml(preset);

      expect(html).toContain("<!doctype html>");
      expect(html).toContain('data-composition-id="main"');
      expect(html).toContain('data-width="1920"');
      expect(html).toContain('data-height="1080"');
      expect(html).toContain('data-start="0"');
      expect(html).toContain(`data-duration="${preset.duration}"`);
      expect(html).toContain("data-track-index=");
      expect(html).toContain('window.__timelines["main"] = tl;');
      expect(html).toContain("gsap.min.js");
    });
  }

  test("escapes HTML special characters in user inputs", () => {
    expect(escapeHtml('<script>alert("xss") & \'test\'</script>')).toBe(
      "&lt;script&gt;alert(&quot;xss&quot;) &amp; &#39;test&#39;&lt;/script&gt;"
    );

    const html = compileSceneHtml({
      ...DEFAULT_PRESETS["feature-reveal"],
      templateId: "feature-reveal",
      headline: 'Ship <fast> & "deterministic"',
    });

    expect(html).toContain("Ship &lt;fast&gt; &amp; &quot;deterministic&quot;");
    expect(html).not.toContain("<fast>");
  });

  test("rejects invalid hex colors and out-of-range durations via Zod", () => {
    const badColor = sceneConfigSchema.safeParse({
      ...DEFAULT_PRESETS["feature-reveal"],
      bgColor: "red",
    });
    expect(badColor.success).toBe(false);

    const badDuration = sceneConfigSchema.safeParse({
      ...DEFAULT_PRESETS["metric-counter"],
      duration: 99,
    });
    expect(badDuration.success).toBe(false);

    const badTemplate = sceneConfigSchema.safeParse({
      ...DEFAULT_PRESETS["changelog-card"],
      templateId: "unknown-template",
    });
    expect(badTemplate.success).toBe(false);
  });
});
