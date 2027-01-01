import { NormalizedOrderbook, normalizeOrderbook } from "./quant/orderbook";

export type MarketCategory = "All" | "Sports" | "Politics" | "Crypto" | "Macro/Tech";

export interface MarketItem {
  id: string;
  question: string;
  slug: string;
  category: Exclude<MarketCategory, "All">;
  outcomeA: string;
  outcomeB: string;
  priceA: number;
  priceB: number;
  tokenIdA: string;
  tokenIdB: string;
  volume24hr: number;
  liquidity: number;
  spreadBps: number;
  oneDayChange: number;
  endDate: string;
  url: string;
}

export interface MarketsPayload {
  source: "live" | "snapshot";
  fetchedAt: string;
  markets: MarketItem[];
  note?: string;
}

export function categorizeMarket(
  question: string,
  slug = "",
  eventTitle = ""
): Exclude<MarketCategory, "All"> {
  const text = `${question} ${slug} ${eventTitle}`.toLowerCase();

  if (
    /\b(nba|nfl|nhl|mlb|ufc|mma|ncaa|f1|formula 1|champions league|premier league|la liga|serie a|bundesliga|fc\b|vs\.|spread:|o\/u|over\/under|moneyline|super bowl|world cup|playoffs|spurs|wizards|lakers|celtics|notre dame|iowa|chiefs|eagles|leeds united|arsenal|chelsea|liverpool|barcelona|real madrid|boxing|tennis|golf|pga|atp|wta)\b/.test(
      text
    )
  ) {
    return "Sports";
  }

  if (
    /\b(bitcoin|btc|ethereum|eth\b|solana|sol\b|xrp|doge|crypto|defi|memecoin|binance|coinbase|hyperliquid|token|airdrop|fdv|stablecoin|tether|usdc|polymarket token)\b/.test(
      text
    )
  ) {
    return "Crypto";
  }

  if (
    /\b(fed\b|fomc|interest rate|bps|inflation|cpi\b|gdp|recession|tariff|treasury|s&p 500|nasdaq|nvidia|nvda|apple|tesla|openai|anthropic|grok|xai|gpt|claude|gemini|ipo|ai\b|semiconductor|millennium prize|spacex|starship|microstrategy)\b/.test(
      text
    )
  ) {
    return "Macro/Tech";
  }

  return "Politics";
}

export const SNAPSHOT_MARKETS: MarketItem[] = [
  {
    id: "snap-spurs-wizards",
    question: "Spurs vs. Wizards",
    slug: "nba-spurs-vs-wizards",
    category: "Sports",
    outcomeA: "Spurs",
    outcomeB: "Wizards",
    priceA: 0.825,
    priceB: 0.175,
    tokenIdA: "snap-token-spurs-yes",
    tokenIdB: "snap-token-spurs-no",
    volume24hr: 336122,
    liquidity: 146255,
    spreadBps: 100,
    oneDayChange: 0.032,
    endDate: "2027-01-03T03:00:00Z",
    url: "https://polymarket.com",
  },
  {
    id: "snap-notre-dame-spread",
    question: "Spread: Notre Dame (-10.5)",
    slug: "cfb-spread-notre-dame",
    category: "Sports",
    outcomeA: "Notre Dame",
    outcomeB: "Iowa",
    priceA: 0.615,
    priceB: 0.385,
    tokenIdA: "snap-token-nd-yes",
    tokenIdB: "snap-token-nd-no",
    volume24hr: 282091,
    liquidity: 52344,
    spreadBps: 100,
    oneDayChange: 0.018,
    endDate: "2027-01-02T21:00:00Z",
    url: "https://polymarket.com",
  },
  {
    id: "snap-fed-jan",
    question: "Will the Fed hold interest rates steady at the January 2027 FOMC meeting?",
    slug: "fed-january-2027-hold",
    category: "Macro/Tech",
    outcomeA: "Yes",
    outcomeB: "No",
    priceA: 0.885,
    priceB: 0.115,
    tokenIdA: "snap-token-fed-yes",
    tokenIdB: "snap-token-fed-no",
    volume24hr: 1482000,
    liquidity: 1514529,
    spreadBps: 60,
    oneDayChange: 0.005,
    endDate: "2027-01-29T19:00:00Z",
    url: "https://polymarket.com",
  },
  {
    id: "snap-btc-150k",
    question: "Will Bitcoin reach $150,000 before June 30, 2027?",
    slug: "btc-150k-h1-2027",
    category: "Crypto",
    outcomeA: "Yes",
    outcomeB: "No",
    priceA: 0.412,
    priceB: 0.588,
    tokenIdA: "snap-token-btc-yes",
    tokenIdB: "snap-token-btc-no",
    volume24hr: 915400,
    liquidity: 620100,
    spreadBps: 80,
    oneDayChange: 0.041,
    endDate: "2027-06-30T23:59:00Z",
    url: "https://polymarket.com",
  },
  {
    id: "snap-leeds",
    question: "Will Leeds United FC win on 2027-01-01?",
    slug: "epl-leeds-united-win",
    category: "Sports",
    outcomeA: "Yes",
    outcomeB: "No",
    priceA: 0.525,
    priceB: 0.475,
    tokenIdA: "snap-token-leeds-yes",
    tokenIdB: "snap-token-leeds-no",
    volume24hr: 196775,
    liquidity: 914557,
    spreadBps: 100,
    oneDayChange: -0.015,
    endDate: "2027-01-02T00:00:00Z",
    url: "https://polymarket.com",
  },
  {
    id: "snap-vance-2028",
    question: "Will JD Vance win the 2028 US Presidential Election?",
    slug: "jd-vance-2028",
    category: "Politics",
    outcomeA: "Yes",
    outcomeB: "No",
    priceA: 0.285,
    priceB: 0.715,
    tokenIdA: "snap-token-vance-yes",
    tokenIdB: "snap-token-vance-no",
    volume24hr: 215144,
    liquidity: 808837,
    spreadBps: 40,
    oneDayChange: -0.004,
    endDate: "2028-11-07T23:59:00Z",
    url: "https://polymarket.com",
  },
];

export function buildSnapshotOrderbook(tokenId: string, midPrice = 0.55): NormalizedOrderbook {
  const p = Math.min(0.95, Math.max(0.05, midPrice));
  const bids = Array.from({ length: 10 }, (_, i) => ({
    price: Math.max(0.01, Number((p - 0.005 - i * 0.008).toFixed(3))),
    size: Math.round(1400 + i * 950 + (i % 3) * 600),
  }));
  const asks = Array.from({ length: 10 }, (_, i) => ({
    price: Math.min(0.99, Number((p + 0.005 + i * 0.008).toFixed(3))),
    size: Math.round(1250 + i * 880 + (i % 2) * 700),
  }));
  return normalizeOrderbook({
    tokenId,
    bids,
    asks,
    source: "snapshot",
  });
}

export interface ArbPreset {
  id: string;
  label: string;
  category: string;
  event: string;
  sideALabel: string;
  sideBLabel: string;
  polyYesPrice: number;
  polyNoPrice: number;
  bookAmericanA: number;
  bookAmericanB: number;
  totalStake: number;
  note: string;
}

export const ARB_PRESETS: ArbPreset[] = [
  {
    id: "nba-arb",
    label: "NBA Cross-Venue Arb",
    category: "Sports",
    event: "Spurs vs. Wizards — Moneyline",
    sideALabel: "Spurs",
    sideBLabel: "Wizards",
    polyYesPrice: 0.785,
    polyNoPrice: 0.215,
    bookAmericanA: -430,
    bookAmericanB: 410,
    totalStake: 5000,
    note: "Polymarket Spurs 78.5¢ + Sportsbook Wizards +410 (19.6%) = 98.1% combined implied (+1.93% risk-free arb).",
  },
  {
    id: "ufc-ev",
    label: "UFC Main Event +EV",
    category: "Sports",
    event: "UFC Championship Bout — Moneyline",
    sideALabel: "Challenger",
    sideBLabel: "Champion",
    polyYesPrice: 0.365,
    polyNoPrice: 0.635,
    bookAmericanA: 145,
    bookAmericanB: -165,
    totalStake: 2500,
    note: "Sharp sportsbook de-vig prices Challenger at ~39.9% fair vs 36.5¢ on Polymarket (+9.3% EV).",
  },
  {
    id: "ucl-tight",
    label: "Champions League Edge",
    category: "Sports",
    event: "Arsenal vs. Bayern — To Advance",
    sideALabel: "Arsenal",
    sideBLabel: "Bayern",
    polyYesPrice: 0.515,
    polyNoPrice: 0.485,
    bookAmericanA: -125,
    bookAmericanB: 108,
    totalStake: 5000,
    note: "Pinnacle-style tight 2.1% hold favors Arsenal at 53.7% fair; Polymarket lags at 51.5¢.",
  },
  {
    id: "fed-macro",
    label: "Fed Rate Decision",
    category: "Macro",
    event: "FOMC January 2027 — 25bps Hike",
    sideALabel: "Hike 25bps",
    sideBLabel: "Hold / Cut",
    polyYesPrice: 0.085,
    polyNoPrice: 0.915,
    bookAmericanA: 1150,
    bookAmericanB: -1600,
    totalStake: 10000,
    note: "Power de-vig strips heavy longshot vig on +1150/-1600 lines to isolate true tail probability.",
  },
];
