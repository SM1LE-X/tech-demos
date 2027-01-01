import { EdgeTerminal } from "@/components/EdgeTerminal";
import {
  categorizeMarket,
  MarketItem,
  MarketsPayload,
  SNAPSHOT_MARKETS,
} from "@/lib/polymarket";

export const dynamic = "force-dynamic";

function parseJsonArray(val: string | string[] | undefined): string[] {
  if (!val) return [];
  if (Array.isArray(val)) return val.map(String);
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

async function getInitialMarkets(): Promise<MarketsPayload> {
  const fetchedAt = new Date().toISOString();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(
      "https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=60&order=volume24hr&ascending=false",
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
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = await res.json();
    const markets: MarketItem[] = [];

    for (const m of raw) {
      if (m.acceptingOrders === false) continue;
      const outcomes = parseJsonArray(m.outcomes);
      const prices = parseJsonArray(m.outcomePrices).map(Number);
      const tokenIds = parseJsonArray(m.clobTokenIds);
      if (
        outcomes.length < 2 ||
        prices.length < 2 ||
        tokenIds.length < 2 ||
        !Number.isFinite(prices[0]) ||
        !Number.isFinite(prices[1])
      ) {
        continue;
      }
      if (prices[0] <= 0.005 || prices[0] >= 0.995) continue;

      const eventTitle = m.events?.[0]?.title ?? "";
      const eventSlug = m.events?.[0]?.slug ?? m.slug ?? "";
      const question = m.question ?? "Untitled Market";
      const spreadNum = Number(m.spread);

      markets.push({
        id: String(m.id),
        question,
        slug: m.slug || String(m.id),
        category: categorizeMarket(question, m.slug, eventTitle),
        outcomeA: outcomes[0] || "Yes",
        outcomeB: outcomes[1] || "No",
        priceA: prices[0],
        priceB: prices[1],
        tokenIdA: tokenIds[0],
        tokenIdB: tokenIds[1],
        volume24hr: Number(m.volume24hr) || 0,
        liquidity: Number(m.liquidityNum ?? m.liquidity) || 0,
        spreadBps: Number.isFinite(spreadNum) ? Math.round(spreadNum * 10000) : 100,
        oneDayChange: Number(m.oneDayPriceChange) || 0,
        endDate: m.endDate || "",
        url: eventSlug
          ? `https://polymarket.com/event/${eventSlug}`
          : "https://polymarket.com",
      });
    }

    if (markets.length === 0) throw new Error("Empty live list");
    return { source: "live", fetchedAt, markets };
  } catch (err) {
    return {
      source: "snapshot",
      fetchedAt,
      markets: SNAPSHOT_MARKETS,
      note: err instanceof Error ? err.message : "Upstream unavailable",
    };
  }
}

export default async function HomePage() {
  const initialData = await getInitialMarkets();
  return <EdgeTerminal initialData={initialData} />;
}
