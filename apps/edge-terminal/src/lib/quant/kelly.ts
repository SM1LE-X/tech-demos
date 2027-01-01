import { clampProb } from "./odds";

export interface KellyInput {
  fairProb: number;
  marketPrice: number;
  bankroll: number;
  fraction: number; // 0.25, 0.5, 1.0
}

export interface KellyResult {
  fairProb: number;
  marketPrice: number;
  netOddsB: number;
  evPct: number;
  edgeBps: number;
  fullKellyFraction: number;
  appliedFraction: number;
  stakeUsd: number;
  expectedLogGrowth: number;
  hasPositiveEdge: boolean;
}

export interface MonteCarloStep {
  bet: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
}

export interface MonteCarloResult {
  numPaths: number;
  numBets: number;
  initialBankroll: number;
  steps: MonteCarloStep[];
  medianFinal: number;
  p10Final: number;
  p90Final: number;
  probProfitPct: number;
  probDoublePct: number;
  p95MaxDrawdownPct: number;
}

export function calculateKelly(input: KellyInput): KellyResult {
  const fair = clampProb(input.fairProb);
  const price = clampProb(input.marketPrice);
  const bankroll = Math.max(0, input.bankroll);
  const mult = Math.max(0, input.fraction);

  const b = (1 - price) / price;
  const evPct = ((fair - price) / price) * 100;
  const edgeBps = (fair - price) * 10000;
  const rawFullKelly = (fair * (b + 1) - 1) / b;
  const fullKellyFraction = Math.max(0, Math.min(0.95, rawFullKelly));
  const appliedFraction = Math.min(0.95, fullKellyFraction * mult);
  const stakeUsd = bankroll * appliedFraction;

  let expectedLogGrowth = 0;
  if (appliedFraction > 0 && appliedFraction < 1) {
    expectedLogGrowth =
      fair * Math.log(1 + appliedFraction * b) +
      (1 - fair) * Math.log(1 - appliedFraction);
  }

  return {
    fairProb: fair,
    marketPrice: price,
    netOddsB: b,
    evPct,
    edgeBps,
    fullKellyFraction,
    appliedFraction,
    stakeUsd,
    expectedLogGrowth,
    hasPositiveEdge: fair > price,
  };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function runMonteCarlo(
  input: KellyInput & { numPaths?: number; numBets?: number; seed?: number }
): MonteCarloResult {
  const numPaths = input.numPaths ?? 250;
  const numBets = input.numBets ?? 100;
  const seed = input.seed ?? 20270101;
  const initialBankroll = Math.max(1, input.bankroll);

  const kelly = calculateKelly(input);
  const f = kelly.appliedFraction;
  const b = kelly.netOddsB;
  const p = kelly.fairProb;
  const rng = mulberry32(seed);

  // Store bankrolls per step: stepValues[step][path]
  const stepValues: number[][] = Array.from({ length: numBets + 1 }, () =>
    new Array<number>(numPaths)
  );
  const maxDrawdowns: number[] = new Array<number>(numPaths);
  const finals: number[] = new Array<number>(numPaths);

  for (let path = 0; path < numPaths; path++) {
    let equity = initialBankroll;
    let peak = initialBankroll;
    let maxDd = 0;
    stepValues[0][path] = equity;

    for (let bet = 1; bet <= numBets; bet++) {
      if (f > 0 && equity > 0.01) {
        const stake = equity * f;
        if (rng() < p) {
          equity += stake * b;
        } else {
          equity -= stake;
        }
      }
      if (equity > peak) peak = equity;
      const dd = peak > 0 ? (peak - equity) / peak : 0;
      if (dd > maxDd) maxDd = dd;
      stepValues[bet][path] = equity;
    }

    maxDrawdowns[path] = maxDd;
    finals[path] = equity;
  }

  const steps: MonteCarloStep[] = [];
  for (let bet = 0; bet <= numBets; bet++) {
    const col = stepValues[bet].slice().sort((a, bVal) => a - bVal);
    steps.push({
      bet,
      p10: percentile(col, 0.1),
      p25: percentile(col, 0.25),
      p50: percentile(col, 0.5),
      p75: percentile(col, 0.75),
      p90: percentile(col, 0.9),
    });
  }

  const sortedFinals = finals.slice().sort((a, bVal) => a - bVal);
  const sortedDrawdowns = maxDrawdowns.slice().sort((a, bVal) => a - bVal);

  const profitCount = finals.filter((v) => v > initialBankroll).length;
  const doubleCount = finals.filter((v) => v >= initialBankroll * 2).length;

  return {
    numPaths,
    numBets,
    initialBankroll,
    steps,
    medianFinal: percentile(sortedFinals, 0.5),
    p10Final: percentile(sortedFinals, 0.1),
    p90Final: percentile(sortedFinals, 0.9),
    probProfitPct: (profitCount / numPaths) * 100,
    probDoublePct: (doubleCount / numPaths) * 100,
    p95MaxDrawdownPct: percentile(sortedDrawdowns, 0.95) * 100,
  };
}
