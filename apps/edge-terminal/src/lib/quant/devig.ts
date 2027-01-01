import { clampProb, impliedToAmerican, impliedToDecimal } from "./odds";

export type DeVigMethod = "proportional" | "power";

export interface DeVigResult {
  method: DeVigMethod;
  impA: number;
  impB: number;
  overroundPct: number;
  holdPct: number;
  fairA: number;
  fairB: number;
  fairAmericanA: number;
  fairAmericanB: number;
  fairDecimalA: number;
  fairDecimalB: number;
  powerExponent?: number;
}

export interface EdgeEvaluation {
  fairProb: number;
  marketPrice: number;
  evPct: number;
  edgeBps: number;
  fairAmerican: number;
  marketAmerican: number;
}

export interface CrossVenueArbResult {
  isArb: boolean;
  direction: "poly-yes+book-b" | "poly-no+book-a";
  leg1Label: string;
  leg2Label: string;
  leg1Implied: number;
  leg2Implied: number;
  combinedImplied: number;
  roiPct: number;
  totalStake: number;
  stakeLeg1: number;
  stakeLeg2: number;
  guaranteedPayout: number;
  netProfit: number;
}

export function deVigProportional(impA: number, impB: number): DeVigResult {
  const a = clampProb(impA);
  const b = clampProb(impB);
  const sum = a + b;
  const fairA = a / sum;
  const fairB = b / sum;
  return {
    method: "proportional",
    impA: a,
    impB: b,
    overroundPct: (sum - 1) * 100,
    holdPct: (1 - 1 / sum) * 100,
    fairA,
    fairB,
    fairAmericanA: impliedToAmerican(fairA),
    fairAmericanB: impliedToAmerican(fairB),
    fairDecimalA: impliedToDecimal(fairA),
    fairDecimalB: impliedToDecimal(fairB),
  };
}

/**
 * Power (Shin-family) de-vig solves impA^k + impB^k = 1 for k > 0.
 * Removes proportionally more vig from longshots than favorites.
 */
export function deVigPower(impA: number, impB: number): DeVigResult {
  const a = clampProb(impA);
  const b = clampProb(impB);
  const sum = a + b;

  let lo = 0.01;
  let hi = 20;
  // f(k) = a^k + b^k is strictly decreasing in k since a, b in (0,1).
  for (let i = 0; i < 64; i++) {
    const mid = (lo + hi) / 2;
    const val = Math.pow(a, mid) + Math.pow(b, mid);
    if (val > 1) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const k = (lo + hi) / 2;
  const rawA = Math.pow(a, k);
  const rawB = Math.pow(b, k);
  const norm = rawA + rawB;
  const fairA = rawA / norm;
  const fairB = rawB / norm;

  return {
    method: "power",
    impA: a,
    impB: b,
    overroundPct: (sum - 1) * 100,
    holdPct: (1 - 1 / sum) * 100,
    fairA,
    fairB,
    fairAmericanA: impliedToAmerican(fairA),
    fairAmericanB: impliedToAmerican(fairB),
    fairDecimalA: impliedToDecimal(fairA),
    fairDecimalB: impliedToDecimal(fairB),
    powerExponent: k,
  };
}

export function evaluateEdge(fairProb: number, marketPrice: number): EdgeEvaluation {
  const fair = clampProb(fairProb);
  const mkt = clampProb(marketPrice);
  const evPct = ((fair - mkt) / mkt) * 100;
  const edgeBps = (fair - mkt) * 10000;
  return {
    fairProb: fair,
    marketPrice: mkt,
    evPct,
    edgeBps,
    fairAmerican: impliedToAmerican(fair),
    marketAmerican: impliedToAmerican(mkt),
  };
}

export function detectCrossVenueArb(params: {
  polyYesPrice: number;
  polyNoPrice: number;
  bookImpA: number;
  bookImpB: number;
  totalStake: number;
  sideALabel?: string;
  sideBLabel?: string;
}): CrossVenueArbResult {
  const polyYes = clampProb(params.polyYesPrice);
  const polyNo = clampProb(params.polyNoPrice);
  const bookA = clampProb(params.bookImpA);
  const bookB = clampProb(params.bookImpB);
  const stake = Math.max(0, params.totalStake);
  const labelA = params.sideALabel || "Side A / YES";
  const labelB = params.sideBLabel || "Side B / NO";

  const combo1Sum = polyYes + bookB;
  const combo2Sum = polyNo + bookA;

  const useCombo1 = combo1Sum <= combo2Sum;
  const combinedImplied = useCombo1 ? combo1Sum : combo2Sum;
  const leg1Implied = useCombo1 ? polyYes : polyNo;
  const leg2Implied = useCombo1 ? bookB : bookA;

  const isArb = combinedImplied < 0.9999;
  const roiPct = (1 / combinedImplied - 1) * 100;
  const stakeLeg1 = stake * (leg1Implied / combinedImplied);
  const stakeLeg2 = stake * (leg2Implied / combinedImplied);
  const guaranteedPayout = stake / combinedImplied;
  const netProfit = guaranteedPayout - stake;

  return {
    isArb,
    direction: useCombo1 ? "poly-yes+book-b" : "poly-no+book-a",
    leg1Label: useCombo1 ? `Polymarket ${labelA}` : `Polymarket ${labelB}`,
    leg2Label: useCombo1 ? `Sportsbook ${labelB}` : `Sportsbook ${labelA}`,
    leg1Implied,
    leg2Implied,
    combinedImplied,
    roiPct,
    totalStake: stake,
    stakeLeg1,
    stakeLeg2,
    guaranteedPayout,
    netProfit,
  };
}
