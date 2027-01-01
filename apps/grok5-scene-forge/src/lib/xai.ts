export const PRIMARY_MODEL = "grok-5-beta";

export const COMPARE_MODELS = [
  { id: "grok-4", label: "Grok 4" },
  { id: "grok-3", label: "Grok 3" },
  { id: "grok-3-mini", label: "Grok 3 Mini" },
] as const;

export const FALLBACK_MODEL_CHAIN = [
  "grok-4",
  "grok-3",
  "grok-3-latest",
  "grok-2-latest",
] as const;

export const SCENE_SYSTEM_PROMPT = `You are an elite real-time graphics engineer and creative coder specializing in Three.js, WebGL, and custom GLSL shaders.
Return ONLY a single complete, self-contained HTML5 document (<!DOCTYPE html>...</html>) with zero markdown commentary outside the HTML.

Hard requirements:
1. Place <!-- THREE_RUNTIME --> inside <head>. Assume window.THREE (Three.js r188) and window.OrbitControls are loaded synchronously before your inline <script>.
2. Do NOT import external scripts, fonts, images, or remote textures—generate all textures procedurally via <canvas> or custom GLSL shaders.
3. Fill 100vw x 100vh with overflow: hidden and background: #050608. Handle window resize cleanly.
4. Configure THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }), set renderer.toneMapping = THREE.ACESFilmicToneMapping and tuned toneMappingExposure (1.1-1.35), clamp pixel ratio to Math.min(window.devicePixelRatio, 2), and run a smooth requestAnimationFrame loop.
5. Studio control contract: expose window.__GROK_SCENE__ = { scene, camera, controls, renderer, timeScale: 1.0, resetCamera: function() { ... } } and multiply your frame delta by (window.__GROK_SCENE__.timeScale || 1.0) * ((window.__GROK_CTRL__ && window.__GROK_CTRL__.timeScale) || 1.0) so studio bullet-time (0.25x / 1x / 2x), pause, camera reset, and PNG capture work seamlessly.
6. Aim for art-directed cinema-grade composition: layered emissive glow sprites or volumetric cones, purposeful lighting contrast, rich silhouettes or custom ShaderMaterial, atmospheric depth, and damped OrbitControls.
7. Never use alert(), prompt(), confirm(), or network fetch().`;

export function isModelUnavailableError(status: number, bodyText: string): boolean {
  if (status === 404 || status === 403) return true;
  if (status === 400) {
    const lower = bodyText.toLowerCase();
    return (
      lower.includes("model") &&
      (lower.includes("not found") ||
        lower.includes("does not exist") ||
        lower.includes("unavailable") ||
        lower.includes("access") ||
        lower.includes("permission") ||
        lower.includes("invalid"))
    );
  }
  return false;
}

export interface XaiCompletionResult {
  content: string;
  requestedModel: string;
  actualModel: string;
  fallbackReason?: string;
  latencyMs: number;
}

async function callXaiChat(
  apiKey: string,
  model: string,
  messages: { role: "system" | "user"; content: string }[]
): Promise<{ ok: boolean; status: number; text: string; content?: string }> {
  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      messages,
    }),
  });

  const text = await res.text();
  if (!res.ok) {
    return { ok: false, status: res.status, text };
  }

  try {
    const parsed = JSON.parse(text) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = parsed.choices?.[0]?.message?.content;
    if (!content) {
      return { ok: false, status: 502, text: "Empty completion from xAI" };
    }
    return { ok: true, status: res.status, text, content };
  } catch {
    return { ok: false, status: 502, text: "Malformed JSON from xAI" };
  }
}

async function discoverFirstAvailableModel(apiKey: string): Promise<string | null> {
  try {
    const res = await fetch("https://api.x.ai/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { data?: { id?: string }[] };
    const ids = (data.data ?? [])
      .map((m) => m.id)
      .filter((id): id is string => typeof id === "string" && id.startsWith("grok") && !id.includes("vision") && !id.includes("image"));
    return ids[0] ?? null;
  } catch {
    return null;
  }
}

export async function generateWithXaiFallback(options: {
  apiKey: string;
  requestedModel: string;
  messages: { role: "system" | "user"; content: string }[];
}): Promise<XaiCompletionResult> {
  const started = Date.now();
  const tried = new Set<string>();
  const candidates = [
    options.requestedModel,
    ...FALLBACK_MODEL_CHAIN.filter((m) => m !== options.requestedModel),
  ];

  let lastError = "Unknown xAI API error";
  let unavailableReason: string | undefined;

  for (const model of candidates) {
    if (tried.has(model)) continue;
    tried.add(model);

    const attempt = await callXaiChat(options.apiKey, model, options.messages);
    if (attempt.ok && attempt.content) {
      return {
        content: attempt.content,
        requestedModel: options.requestedModel,
        actualModel: model,
        fallbackReason:
          model !== options.requestedModel
            ? unavailableReason ?? `${options.requestedModel} unavailable on this key; fell back to ${model}`
            : undefined,
        latencyMs: Date.now() - started,
      };
    }

    lastError = `xAI API (${model}) returned ${attempt.status}: ${attempt.text.slice(0, 200)}`;
    if (isModelUnavailableError(attempt.status, attempt.text)) {
      if (model === options.requestedModel) {
        unavailableReason = `${options.requestedModel} unavailable on this key (${attempt.status}); fell back`;
      }
      continue;
    }

    throw new Error(lastError);
  }

  const discovered = await discoverFirstAvailableModel(options.apiKey);
  if (discovered && !tried.has(discovered)) {
    const attempt = await callXaiChat(options.apiKey, discovered, options.messages);
    if (attempt.ok && attempt.content) {
      return {
        content: attempt.content,
        requestedModel: options.requestedModel,
        actualModel: discovered,
        fallbackReason: `${options.requestedModel} unavailable; fell back to ${discovered}`,
        latencyMs: Date.now() - started,
      };
    }
  }

  throw new Error(lastError);
}
