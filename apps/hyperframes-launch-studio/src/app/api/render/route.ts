import { spawn } from "node:child_process";
import { mkdir, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { compileSceneHtml } from "@/templates/compile";
import { sceneConfigSchema } from "@/templates/types";

const RENDER_ROOT = "/tmp/hyperframes-launch-studio";

const HYPERFRAMES_CONFIG = JSON.stringify(
  {
    $schema: "https://hyperframes.heygen.com/schema/hyperframes.json",
    paths: {
      blocks: "compositions",
      components: "compositions/components",
      assets: "assets",
    },
  },
  null,
  2
);

async function runCli(args: string[], cwd: string) {
  const env = {
    ...process.env,
    HYPERFRAMES_NO_TELEMETRY: "1",
  };

  if (typeof Bun !== "undefined") {
    const proc = Bun.spawn(args, {
      cwd,
      env,
      stdout: "pipe",
      stderr: "pipe",
    });

    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);

    return { exitCode, stdout, stderr };
  }

  return await new Promise<{ exitCode: number; stdout: string; stderr: string }>((resolve, reject) => {
    const child = spawn(args[0], args.slice(1), { cwd, env });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ exitCode: code ?? 1, stdout, stderr });
    });
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = sceneConfigSchema.safeParse(body?.config ?? body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid scene configuration", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const config = parsed.data;
    const id = crypto.randomUUID();
    const workDir = join(RENDER_ROOT, id);
    const outputPath = join(workDir, "output.mp4");

    await mkdir(workDir, { recursive: true });
    const html = compileSceneHtml(config);
    await Promise.all([
      writeFile(join(workDir, "index.html"), html, "utf8"),
      writeFile(join(workDir, "hyperframes.json"), HYPERFRAMES_CONFIG, "utf8"),
    ]);

    const lintRes = await runCli(["npx", "-y", "hyperframes", "lint", workDir], workDir);

    const renderRes = await runCli(
      ["npx", "-y", "hyperframes", "render", workDir, "--output", outputPath, "--fps", "30"],
      workDir
    );

    if (renderRes.exitCode !== 0) {
      return NextResponse.json(
        {
          error: "HyperFrames render failed",
          lintOutput: (lintRes.stdout + "\n" + lintRes.stderr).trim(),
          stdout: renderRes.stdout.slice(-2000),
          stderr: renderRes.stderr.slice(-2000),
        },
        { status: 500 }
      );
    }

    const fileStats = await stat(outputPath);
    const filename = `${config.templateId}-${id.slice(0, 8)}.mp4`;

    return NextResponse.json({
      id,
      videoUrl: `/api/render/${id}`,
      downloadUrl: `/api/render/${id}?download=1`,
      filename,
      sizeBytes: fileStats.size,
      duration: config.duration,
      resolution: "1920x1080",
      fps: 30,
      lintPassed: lintRes.exitCode === 0,
      lintOutput: (lintRes.stdout + "\n" + lintRes.stderr).trim().slice(0, 800),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected render error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
