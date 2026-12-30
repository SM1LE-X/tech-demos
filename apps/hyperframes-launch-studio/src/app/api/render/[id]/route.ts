import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";

const RENDER_ROOT = "/tmp/hyperframes-launch-studio";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid render id" }, { status: 400 });
  }

  const filePath = join(RENDER_ROOT, id, "output.mp4");
  try {
    const info = await stat(filePath);
    const data = await readFile(filePath);
    const url = new URL(req.url);
    const isDownload = url.searchParams.get("download") === "1";

    const headers: Record<string, string> = {
      "Content-Type": "video/mp4",
      "Content-Length": String(info.size),
      "Cache-Control": "private, max-age=3600",
    };

    if (isDownload) {
      headers["Content-Disposition"] = `attachment; filename="hyperframes-${id.slice(0, 8)}.mp4"`;
    }

    return new NextResponse(data, { status: 200, headers });
  } catch {
    return NextResponse.json({ error: "Rendered video not found" }, { status: 404 });
  }
}
