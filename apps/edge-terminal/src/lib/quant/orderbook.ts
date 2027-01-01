export interface RawBookLevel {
  price: string | number;
  size: string | number;
}

export interface BookLevel {
  price: number;
  size: number;
  notionalUsd: number;
  cumulativeShares: number;
  cumulativeUsd: number;
}

export interface NormalizedOrderbook {
  tokenId: string;
  bids: BookLevel[];
  asks: BookLevel[];
  bestBid: number | null;
  bestAsk: number | null;
  midPrice: number | null;
  spreadCents: number | null;
  spreadBps: number | null;
  totalBidUsd: number;
  totalAskUsd: number;
  timestamp: string;
  source: "live" | "snapshot";
}

export interface SweepSimulation {
  requestedUsd: number;
  filledUsd: number;
  unfilledUsd: number;
  fullyFilled: boolean;
  totalShares: number;
  vwap: number | null;
  impliedProb: number | null;
  bestAsk: number | null;
  worstFillPrice: number | null;
  slippageBps: number;
  maxPayout: number;
  netProfitIfWin: number;
  levelsConsumed: number;
}

function parseLevels(raw: RawBookLevel[] | undefined, descending: boolean): BookLevel[] {
  if (!Array.isArray(raw)) return [];
  const parsed = raw
    .map((l) => ({
      price: Number(l.price),
      size: Number(l.size),
    }))
    .filter((l) => Number.isFinite(l.price) && Number.isFinite(l.size) && l.price > 0 && l.price < 1 && l.size > 0);

  parsed.sort((a, b) => (descending ? b.price - a.price : a.price - b.price));

  let cumShares = 0;
  let cumUsd = 0;
  return parsed.map((l) => {
    const notionalUsd = l.price * l.size;
    cumShares += l.size;
    cumUsd += notionalUsd;
    return {
      price: l.price,
      size: l.size,
      notionalUsd,
      cumulativeShares: cumShares,
      cumulativeUsd: cumUsd,
    };
  });
}

export function normalizeOrderbook(params: {
  tokenId: string;
  bids?: RawBookLevel[];
  asks?: RawBookLevel[];
  timestamp?: string;
  source?: "live" | "snapshot";
}): NormalizedOrderbook {
  // Polymarket CLOB returns bids ascending and asks descending — normalize strictly.
  const bids = parseLevels(params.bids, true);
  const asks = parseLevels(params.asks, false);

  const bestBid = bids[0]?.price ?? null;
  const bestAsk = asks[0]?.price ?? null;
  const midPrice =
    bestBid !== null && bestAsk !== null
      ? (bestBid + bestAsk) / 2
      : bestAsk ?? bestBid;
  const spreadCents =
    bestBid !== null && bestAsk !== null ? (bestAsk - bestBid) * 100 : null;
  const spreadBps =
    bestBid !== null && bestAsk !== null ? (bestAsk - bestBid) * 10000 : null;

  return {
    tokenId: params.tokenId,
    bids,
    asks,
    bestBid,
    bestAsk,
    midPrice,
    spreadCents,
    spreadBps,
    totalBidUsd: bids.length > 0 ? bids[bids.length - 1].cumulativeUsd : 0,
    totalAskUsd: asks.length > 0 ? asks[asks.length - 1].cumulativeUsd : 0,
    timestamp: params.timestamp || new Date().toISOString(),
    source: params.source || "live",
  };
}

export function simulateOrderSweep(asks: BookLevel[], usdNotional: number): SweepSimulation {
  const requested = Math.max(0, usdNotional);
  if (asks.length === 0 || requested === 0) {
    return {
      requestedUsd: requested,
      filledUsd: 0,
      unfilledUsd: requested,
      fullyFilled: requested === 0,
      totalShares: 0,
      vwap: null,
      impliedProb: null,
      bestAsk: asks[0]?.price ?? null,
      worstFillPrice: null,
      slippageBps: 0,
      maxPayout: 0,
      netProfitIfWin: 0,
      levelsConsumed: 0,
    };
  }

  let remainingUsd = requested;
  let filledUsd = 0;
  let totalShares = 0;
  let levelsConsumed = 0;
  let worstFillPrice = asks[0].price;

  for (const level of asks) {
    if (remainingUsd <= 1e-9) break;
    const levelUsd = level.price * level.size;
    levelsConsumed += 1;
    worstFillPrice = level.price;

    if (levelUsd >= remainingUsd) {
      const sharesBought = remainingUsd / level.price;
      totalShares += sharesBought;
      filledUsd += remainingUsd;
      remainingUsd = 0;
      break;
    } else {
      totalShares += level.size;
      filledUsd += levelUsd;
      remainingUsd -= levelUsd;
    }
  }

  const vwap = totalShares > 0 ? filledUsd / totalShares : null;
  const bestAsk = asks[0].price;
  const slippageBps = vwap !== null ? Math.max(0, (vwap - bestAsk) * 10000) : 0;

  return {
    requestedUsd: requested,
    filledUsd,
    unfilledUsd: Math.max(0, remainingUsd),
    fullyFilled: remainingUsd <= 1e-6,
    totalShares,
    vwap,
    impliedProb: vwap,
    bestAsk,
    worstFillPrice,
    slippageBps,
    maxPayout: totalShares,
    netProfitIfWin: totalShares - filledUsd,
    levelsConsumed,
  };
}
