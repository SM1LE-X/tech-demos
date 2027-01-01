import { NextRequest, NextResponse } from "next/server";
import { buildSnapshotOrderbook } from "@/lib/polymarket";
import { normalizeOrderbook } from "@/lib/quant/orderbook";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const tokenId = req.nextUrl.searchParams.get("tokenId")?.trim() || "";
  const fallbackMid = Number(req.nextUrl.searchParams.get("mid") || "0.55");

  if (!tokenId) {
    return NextResponse.json({ error: "Missing tokenId parameter" }, { status: 400 });
  }

  if (tokenId.startsWith("snap-")) {
    return NextResponse.json(buildSnapshotOrderbook(tokenId, fallbackMid));
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(
      `https://clob.polymarket.com/book?token_id=${encodeURIComponent(tokenId)}`,
      {
        headers: {
          Accept: "application/json",
          "User-Agent": "EdgeTerminal/1.0",
        },
        signal: controller.signal,
        cache: "no-store",
      }
    );
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`CLOB API HTTP ${res.status}`);
    }

    const raw = await res.json();
    const normalized = normalizeOrderbook({
      tokenId,
      bids: raw.bids,
      asks: raw.asks,
      timestamp: new Date().toISOString(),
      source: "live",
    });

    return NextResponse.json(normalized);
  } catch {
    return NextResponse.json(buildSnapshotOrderbook(tokenId, fallbackMid));
  }
}
