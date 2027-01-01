import { describe, expect, test } from "bun:test";
import {
  americanToDecimal,
  americanToImplied,
  decimalToAmerican,
  decimalToImplied,
  impliedToAmerican,
  impliedToDecimal,
  parseOddsInput,
} from "../src/lib/quant/odds";
import {
  detectCrossVenueArb,
  deVigPower,
  deVigProportional,
  evaluateEdge,
} from "../src/lib/quant/devig";
import {
  normalizeOrderbook,
  simulateOrderSweep,
} from "../src/lib/quant/orderbook";
import { calculateKelly, runMonteCarlo } from "../src/lib/quant/kelly";

describe("odds conversions", () => {
  test("American <-> Implied <-> Decimal round-trips", () => {
    expect(americanToImplied(-110)).toBeCloseTo(110 / 210, 6);
    expect(americanToImplied(150)).toBeCloseTo(0.4, 6);
    expect(impliedToAmerican(0.5)).toBe(-100);
    expect(impliedToAmerican(0.4)).toBe(150);
    expect(impliedToAmerican(0.75)).toBe(-300);

    expect(decimalToImplied(2.5)).toBeCloseTo(0.4, 6);
    expect(impliedToDecimal(0.4)).toBeCloseTo(2.5, 6);
    expect(americanToDecimal(-200)).toBeCloseTo(1.5, 6);
    expect(americanToDecimal(250)).toBeCloseTo(3.5, 6);
    expect(decimalToAmerican(2.5)).toBe(150);
  });

  test("parseOddsInput handles all 3 formats and rejects invalid values", () => {
    expect(parseOddsInput("-110", "american")).toBeCloseTo(110 / 210, 5);
    expect(parseOddsInput("+200", "american")).toBeCloseTo(1 / 3, 5);
    expect(parseOddsInput("50", "american")).toBeNull();
    expect(parseOddsInput("1.91", "decimal")).toBeCloseTo(1 / 1.91, 5);
    expect(parseOddsInput("0.95", "decimal")).toBeNull();
    expect(parseOddsInput("62.5%", "implied")).toBeCloseTo(0.625, 5);
    expect(parseOddsInput("0.625", "implied")).toBeCloseTo(0.625, 5);
  });
});

describe("sportsbook de-vig and edge math", () => {
  test("Proportional de-vig strips symmetric -110/-110 hold cleanly", () => {
    const imp = americanToImplied(-110);
    const res = deVigProportional(imp, imp);
    expect(res.fairA).toBeCloseTo(0.5, 6);
    expect(res.fairB).toBeCloseTo(0.5, 6);
    expect(res.overroundPct).toBeCloseTo(4.7619, 3);
    expect(res.holdPct).toBeCloseTo(4.5455, 3);
  });

  test("Power de-vig removes more vig from longshots than proportional", () => {
    const fav = americanToImplied(-500); // 83.33%
    const dog = americanToImplied(350);  // 22.22%
    const prop = deVigProportional(fav, dog);
    const pow = deVigPower(fav, dog);

    expect(pow.fairA + pow.fairB).toBeCloseTo(1, 8);
    // Power de-vig assigns higher fair probability to heavy favorite and lower to longshot
    expect(pow.fairA).toBeGreaterThan(prop.fairA);
    expect(pow.fairB).toBeLessThan(prop.fairB);
  });

  test("evaluateEdge computes EV% and edge in bps", () => {
    const edge = evaluateEdge(0.55, 0.5);
    expect(edge.evPct).toBeCloseTo(10, 5);
    expect(edge.edgeBps).toBeCloseTo(500, 5);
  });
});

describe("cross-venue arbitrage detector", () => {
  test("detects guaranteed arb and computes exact equal-payout hedge split", () => {
    const arb = detectCrossVenueArb({
      polyYesPrice: 0.785,
      polyNoPrice: 0.215,
      bookImpA: americanToImplied(-430),
      bookImpB: americanToImplied(410), // 100/510 = 0.196078
      totalStake: 5000,
    });

    expect(arb.isArb).toBe(true);
    expect(arb.direction).toBe("poly-yes+book-b");
    expect(arb.combinedImplied).toBeCloseTo(0.785 + 100 / 510, 6);
    expect(arb.stakeLeg1 + arb.stakeLeg2).toBeCloseTo(5000, 6);
    // Both outcomes pay the exact same guaranteed payout
    const payoutIfA = arb.stakeLeg1 / arb.leg1Implied;
    const payoutIfB = arb.stakeLeg2 / arb.leg2Implied;
    expect(payoutIfA).toBeCloseTo(payoutIfB, 4);
    expect(arb.netProfit).toBeGreaterThan(90);
    expect(arb.roiPct).toBeGreaterThan(1.8);
  });

  test("reports non-arb when combined implied >= 1", () => {
    const noArb = detectCrossVenueArb({
      polyYesPrice: 0.52,
      polyNoPrice: 0.48,
      bookImpA: americanToImplied(-110),
      bookImpB: americanToImplied(-110),
      totalStake: 1000,
    });
    expect(noArb.isArb).toBe(false);
    expect(noArb.netProfit).toBeLessThan(0);
  });
});

describe("CLOB orderbook normalization & sweep slippage", () => {
  test("sorts bids descending and asks ascending even from Polymarket reverse order", () => {
    const book = normalizeOrderbook({
      tokenId: "test-token",
      bids: [
        { price: "0.45", size: "100" },
        { price: "0.51", size: "200" },
        { price: "0.49", size: "150" },
      ],
      asks: [
        { price: "0.60", size: "100" },
        { price: "0.53", size: "300" },
        { price: "0.55", size: "400" },
      ],
    });

    expect(book.bestBid).toBe(0.51);
    expect(book.bestAsk).toBe(0.53);
    expect(book.spreadBps).toBeCloseTo(200, 5);
    expect(book.bids.map((b) => b.price)).toEqual([0.51, 0.49, 0.45]);
    expect(book.asks.map((a) => a.price)).toEqual([0.53, 0.55, 0.6]);
  });

  test("calculates exact VWAP and slippage bps across multiple ask levels", () => {
    const book = normalizeOrderbook({
      tokenId: "sweep-token",
      bids: [{ price: "0.49", size: "500" }],
      asks: [
        { price: "0.50", size: "1000" }, // $500 notional
        { price: "0.55", size: "1000" }, // $550 notional
        { price: "0.60", size: "2000" }, // $1200 notional
      ],
    });

    // Sweep $1,050 -> consumes all of 0.50 (1000 sh, $500) + all of 0.55 (1000 sh, $550)
    const sweep = simulateOrderSweep(book.asks, 1050);
    expect(sweep.fullyFilled).toBe(true);
    expect(sweep.totalShares).toBeCloseTo(2000, 6);
    expect(sweep.vwap).toBeCloseTo(1050 / 2000, 6); // 0.525
    expect(sweep.slippageBps).toBeCloseTo(250, 4); // (0.525 - 0.50) * 10000
    expect(sweep.levelsConsumed).toBe(2);
    expect(sweep.maxPayout).toBeCloseTo(2000, 6);
    expect(sweep.netProfitIfWin).toBeCloseTo(950, 6);
  });
});

describe("Fractional Kelly & Monte Carlo simulator", () => {
  test("computes exact full and fractional Kelly sizing", () => {
    // Fair = 0.60, Market = 0.50 -> b = 1, f* = (0.60 - 0.50) / (1 - 0.50) = 0.20
    const full = calculateKelly({
      fairProb: 0.6,
      marketPrice: 0.5,
      bankroll: 10000,
      fraction: 1.0,
    });
    expect(full.fullKellyFraction).toBeCloseTo(0.2, 6);
    expect(full.stakeUsd).toBeCloseTo(2000, 4);
    expect(full.expectedLogGrowth).toBeGreaterThan(0);

    const quarter = calculateKelly({
      fairProb: 0.6,
      marketPrice: 0.5,
      bankroll: 10000,
      fraction: 0.25,
    });
    expect(quarter.stakeUsd).toBeCloseTo(500, 4);

    // Negative EV -> 0 stake
    const neg = calculateKelly({
      fairProb: 0.45,
      marketPrice: 0.5,
      bankroll: 10000,
      fraction: 0.5,
    });
    expect(neg.stakeUsd).toBe(0);
    expect(neg.hasPositiveEdge).toBe(false);
  });

  test("seeded Monte Carlo is deterministic and produces ordered percentile bands", () => {
    const mc1 = runMonteCarlo({
      fairProb: 0.56,
      marketPrice: 0.5,
      bankroll: 10000,
      fraction: 0.5,
      numPaths: 250,
      numBets: 100,
      seed: 12345,
    });
    const mc2 = runMonteCarlo({
      fairProb: 0.56,
      marketPrice: 0.5,
      bankroll: 10000,
      fraction: 0.5,
      numPaths: 250,
      numBets: 100,
      seed: 12345,
    });

    expect(mc1.medianFinal).toBeCloseTo(mc2.medianFinal, 8);
    expect(mc1.steps).toHaveLength(101);
    const last = mc1.steps[100];
    expect(last.p10).toBeLessThanOrEqual(last.p50);
    expect(last.p50).toBeLessThanOrEqual(last.p90);
    expect(mc1.medianFinal).toBeGreaterThan(10000);
    expect(mc1.probProfitPct).toBeGreaterThan(60);
    expect(mc1.p95MaxDrawdownPct).toBeGreaterThan(0);
    expect(mc1.p95MaxDrawdownPct).toBeLessThan(100);
  });
});
