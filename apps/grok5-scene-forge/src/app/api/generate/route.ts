import { NextResponse } from "next/server";
import { z } from "zod";
import { extractHtmlFromModelOutput } from "@/lib/sandbox";
import {
  applyShowcaseRefinement,
  matchShowcaseScene,
  repairShowcaseHtml,
} from "@/lib/showcase";
import {
  COMPARE_MODELS,
  PRIMARY_MODEL,
  SCENE_SYSTEM_PROMPT,
  generateWithXaiFallback,
} from "@/lib/xai";

const generateRequestSchema = z.object({
  prompt: z.string().trim().min(1, "Enter a prompt to generate or refine a scene.").max(2000),
  model: z.string().trim().min(1).default(PRIMARY_MODEL),
  mode: z.enum(["generate", "refine", "fix"]).default("generate"),
  currentHtml: z.string().max(300_000).optional(),
  errorMessage: z.string().max(1000).optional(),
  sceneId: z.string().optional(),
  variant: z.enum(["primary", "baseline"]).default("primary"),
});

export async function GET() {
  const liveApiConfigured = Boolean(process.env.XAI_API_KEY?.trim());
  return NextResponse.json({
    liveApiConfigured,
    defaultModel: PRIMARY_MODEL,
    compareModels: COMPARE_MODELS,
  });
}

export async function POST(request: Request) {
  const started = Date.now();
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsed = generateRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid generation request.",
      },
      { status: 400 }
    );
  }

  const { prompt, model, mode, currentHtml, errorMessage, sceneId, variant } = parsed.data;
  const apiKey = process.env.XAI_API_KEY?.trim();

  if (apiKey) {
    try {
      let userContent: string;
      if (mode === "fix" && currentHtml) {
        userContent = `Fix the runtime/WebGL error in this Three.js HTML scene.\nError: "${errorMessage ?? prompt}"\n\nReturn the complete repaired HTML5 document with no syntax or WebGL errors.\n\nBroken HTML:\n${currentHtml}`;
      } else if (mode === "refine" && currentHtml) {
        userContent = `Refine the following Three.js HTML scene according to this instruction: "${prompt}".\n\nReturn the complete updated HTML5 document.\n\nCurrent HTML:\n${currentHtml}`;
      } else {
        userContent = `Build a live interactive Three.js / WebGL scene for this prompt: "${prompt}".`;
      }

      const completion = await generateWithXaiFallback({
        apiKey,
        requestedModel: model,
        messages: [
          { role: "system", content: SCENE_SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
      });

      const html = extractHtmlFromModelOutput(completion.content);
      if (!html || html.length < 60) {
        return NextResponse.json(
          { error: "Model returned empty or incomplete HTML. Try rephrasing the prompt." },
          { status: 502 }
        );
      }

      return NextResponse.json({
        html,
        requestedModel: completion.requestedModel,
        actualModel: completion.actualModel,
        fallbackReason: completion.fallbackReason,
        latencyMs: completion.latencyMs,
        source: "xai" as const,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "xAI API request failed.";
      return NextResponse.json({ error: message }, { status: 502 });
    }
  }

  // Built-in Showcase Mode when XAI_API_KEY is unset
  const matched = matchShowcaseScene(prompt, sceneId);
  const baseHtml =
    variant === "baseline" ? matched.baselineHtml : matched.primaryHtml;

  let html: string;
  if (mode === "fix") {
    html = repairShowcaseHtml(currentHtml ?? "", matched.id, variant);
  } else if (mode === "refine" && currentHtml) {
    html = applyShowcaseRefinement(currentHtml, prompt);
  } else {
    html = baseHtml;
  }

  const latencyMs = Math.max(12, Date.now() - started);

  return NextResponse.json({
    html,
    requestedModel: model,
    actualModel: model,
    fallbackReason: "Showcase Mode · Add XAI_API_KEY for live Grok 5",
    latencyMs,
    source: "showcase" as const,
    matchedSceneId: matched.id,
  });
}
