"use client";

import React, { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { calculateKelly, runMonteCarlo } from "@/lib/quant/kelly";
import {
  formatAmerican,
  formatBps,
  formatCompactUsd,
  impliedToAmerican,
} from "@/lib/quant/odds";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export interface KellySeed {
  fairProb: number;
  marketPrice: number;
  label: string;
}

interface KellySimulatorProps {
  seed: KellySeed;
}

const FRACTIONS = [
  { label: "0.25× Quarter", value: 0.25 },
  { label: "0.50× Half", value: 0.5 },
  { label: "1.00× Full", value: 1.0 },
];

export function KellySimulator({ seed }: KellySimulatorProps) {
  const [fairPct, setFairPct] = useState<string>((seed.fairProb * 100).toFixed(1));
  const [priceCents, setPriceCents] = useState<string>(
    (seed.marketPrice * 100).toFixed(1)
  );
  const [bankroll, setBankroll] = useState<number>(25000);
  const [fraction, setFraction] = useState<number>(0.5);
  const [simSeed, setSimSeed] = useState<number>(20270101);

  React.useEffect(() => {
    setFairPct((seed.fairProb * 100).toFixed(1));
    setPriceCents((seed.marketPrice * 100).toFixed(1));
  }, [seed]);

  const fairProb = Math.min(0.99, Math.max(0.01, (Number(fairPct) || 50) / 100));
  const marketPrice = Math.min(
    0.99,
    Math.max(0.01, (Number(priceCents) || 50) / 100)
  );

  const kelly = useMemo(
    () =>
      calculateKelly({
        fairProb,
        marketPrice,
        bankroll,
        fraction,
      }),
    [fairProb, marketPrice, bankroll, fraction]
  );

  const mc = useMemo(
    () =>
      runMonteCarlo({
        fairProb,
        marketPrice,
        bankroll,
        fraction,
        numPaths: 250,
        numBets: 100,
        seed: simSeed,
      }),
    [fairProb, marketPrice, bankroll, fraction, simSeed]
  );

  const chart = useMemo(() => {
    const W = 720;
    const H = 310;
    const pad = { top: 20, right: 20, bottom: 32, left: 66 };
    const innerW = W - pad.left - pad.right;
    const innerH = H - pad.top - pad.bottom;

    const allVals = mc.steps.flatMap((s) => [s.p10, s.p90]);
    const minVal = Math.min(bankroll * 0.5, ...allVals);
    const maxVal = Math.max(bankroll * 1.25, ...allVals);
    const span = Math.max(1, maxVal - minVal);

    const x = (bet: number) => pad.left + (bet / mc.numBets) * innerW;
    const y = (val: number) => pad.top + innerH - ((val - minVal) / span) * innerH;

    const areaPath = (upperKey: "p90" | "p75", lowerKey: "p10" | "p25") => {
      const top = mc.steps
        .map((s, i) => `${i === 0 ? "M" : "L"}${x(s.bet).toFixed(1)},${y(s[upperKey]).toFixed(1)}`)
        .join(" ");
      const bot = mc.steps
        .slice()
        .reverse()
        .map((s) => `L${x(s.bet).toFixed(1)},${y(s[lowerKey]).toFixed(1)}`)
        .join(" ");
      return `${top} ${bot} Z`;
    };

    const medianLine = mc.steps
      .map((s, i) => `${i === 0 ? "M" : "L"}${x(s.bet).toFixed(1)},${y(s.p50).toFixed(1)}`)
      .join(" ");

    const yTicks = Array.from({ length: 5 }, (_, i) => {
      const val = minVal + (span * i) / 4;
      return { val, yPos: y(val) };
    });

    const xTicks = [0, 25, 50, 75, 100].map((bet) => ({
      bet,
      xPos: x(bet),
    }));

    return {
      W,
      H,
      pad,
      outerBand: areaPath("p90", "p10"),
      innerBand: areaPath("p75", "p25"),
      medianLine,
      baselineY: y(bankroll),
      yTicks,
      xTicks,
    };
  }, [mc, bankroll]);

  return (
    <div className="mx-auto flex h-full max-w-[1400px] flex-col overflow-y-auto px-6 py-5">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Controls & Sizing Readout (4 cols) */}
        <div className="space-y-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-medium text-[#edf1f7]">
                Fractional Kelly Sizer
              </h2>
              <p className="mt-0.5 text-[12px] text-[#8b96a8]">{seed.label}</p>
            </div>
            <Badge variant={kelly.hasPositiveEdge ? "emerald" : "crimson"}>
              {kelly.hasPositiveEdge ? "+EV Edge" : "No Edge"}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] text-[#8b96a8]">
                Fair Probability (%)
              </label>
              <Input
                value={fairPct}
                onChange={(e) => setFairPct(e.target.value)}
                className="font-mono-num text-right"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[#8b96a8]">
                Market Price (¢)
              </label>
              <Input
                value={priceCents}
                onChange={(e) => setPriceCents(e.target.value)}
                className="font-mono-num text-right"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="text-[#8b96a8]">Bankroll (USD)</span>
              <span className="font-mono-num font-medium text-[#edf1f7]">
                ${bankroll.toLocaleString()}
              </span>
            </div>
            <input
              type="range"
              min={1000}
              max={100000}
              step={1000}
              value={bankroll}
              onChange={(e) => setBankroll(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer appearance-none rounded bg-white/10 accent-[#10b981]"
            />
            <div className="font-mono-num mt-1 flex justify-between text-[11px] text-[#5c6678]">
              <span>$1,000</span>
              <span>$100,000</span>
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] text-[#8b96a8]">
              Kelly Multiplier
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {FRACTIONS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFraction(f.value)}
                  className={`font-mono-num h-8 cursor-pointer rounded-[4px] border text-[12px] transition-colors ${
                    fraction === f.value
                      ? "border-emerald-500/50 bg-emerald-500/12 text-emerald-300"
                      : "border-white/[0.08] bg-[#0f131a] text-[#8b96a8] hover:border-white/15 hover:text-[#edf1f7]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sizing Output */}
          <div className="rounded-[6px] border border-white/[0.08] bg-[#0f131a] p-4">
            <div className="text-[11px] text-[#5c6678]">Recommended Stake</div>
            <div className="font-mono-num mt-1 flex items-baseline gap-2.5">
              <span className="text-[24px] font-semibold text-emerald-400">
                ${Math.round(kelly.stakeUsd).toLocaleString()}
              </span>
              <span className="text-[13px] text-[#8b96a8]">
                {(kelly.appliedFraction * 100).toFixed(2)}% of bankroll
              </span>
            </div>

            <div className="font-mono-num mt-4 grid grid-cols-2 gap-y-3 border-t border-white/[0.08] pt-3.5 text-[12px]">
              <div>
                <div className="font-sans text-[11px] text-[#5c6678]">
                  Expected EV
                </div>
                <div
                  className={`mt-0.5 font-medium ${
                    kelly.evPct > 0 ? "text-emerald-400" : "text-red-400"
                  }`}
                >
                  {kelly.evPct >= 0 ? "+" : ""}
                  {kelly.evPct.toFixed(2)}% ({formatBps(kelly.edgeBps)})
                </div>
              </div>
              <div>
                <div className="font-sans text-[11px] text-[#5c6678]">
                  Full Kelly f*
                </div>
                <div className="mt-0.5 font-medium text-[#edf1f7]">
                  {(kelly.fullKellyFraction * 100).toFixed(2)}%
                </div>
              </div>
              <div>
                <div className="font-sans text-[11px] text-[#5c6678]">
                  Exp. Log Growth
                </div>
                <div className="mt-0.5 font-medium text-[#edf1f7]">
                  +{(kelly.expectedLogGrowth * 100).toFixed(3)}% / bet
                </div>
              </div>
              <div>
                <div className="font-sans text-[11px] text-[#5c6678]">
                  Implied Odds
                </div>
                <div className="mt-0.5 font-medium text-[#edf1f7]">
                  {formatAmerican(impliedToAmerican(marketPrice))} vs{" "}
                  {formatAmerican(impliedToAmerican(fairProb))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Monte Carlo Fan Chart (8 cols) */}
        <div className="flex flex-col rounded-[6px] border border-white/[0.08] bg-[#0f131a] p-5 lg:col-span-8">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-[14px] font-medium text-[#edf1f7]">
                Monte Carlo Bankroll Fan Chart
              </h3>
              <p className="font-mono-num mt-0.5 text-[11px] text-[#5c6678]">
                250 paths × 100 bets · 10th / 25th / 50th / 75th / 90th percentiles
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSimSeed((s) => s + 137)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Re-seed
            </Button>
          </div>

          <div className="w-full overflow-hidden rounded-[4px] bg-[#07090d] p-2">
            <svg
              viewBox={`0 0 ${chart.W} ${chart.H}`}
              className="h-auto w-full"
              role="img"
              aria-label="Monte Carlo Bankroll Percentile Fan Chart"
            >
              {chart.yTicks.map((t, idx) => (
                <g key={idx}>
                  <line
                    x1={chart.pad.left}
                    x2={chart.W - chart.pad.right}
                    y1={t.yPos}
                    y2={t.yPos}
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth="1"
                  />
                  <text
                    x={chart.pad.left - 8}
                    y={t.yPos + 4}
                    textAnchor="end"
                    fill="#5c6678"
                    fontSize="11"
                    className="font-mono-num"
                  >
                    {formatCompactUsd(t.val)}
                  </text>
                </g>
              ))}

              <line
                x1={chart.pad.left}
                x2={chart.W - chart.pad.right}
                y1={chart.baselineY}
                y2={chart.baselineY}
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1"
                strokeDasharray="4 4"
              />

              <path d={chart.outerBand} fill="rgba(16, 185, 129, 0.10)" />
              <path d={chart.innerBand} fill="rgba(16, 185, 129, 0.18)" />
              <path
                d={chart.medianLine}
                fill="none"
                stroke="#10b981"
                strokeWidth="2"
              />

              {chart.xTicks.map((t) => (
                <text
                  key={t.bet}
                  x={t.xPos}
                  y={chart.H - 10}
                  textAnchor="middle"
                  fill="#5c6678"
                  fontSize="11"
                  className="font-mono-num"
                >
                  {t.bet === 0 ? "Bet 0" : t.bet}
                </text>
              ))}
            </svg>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-4 sm:grid-cols-4">
            <div>
              <div className="text-[11px] text-[#5c6678]">Median Final (P50)</div>
              <div className="font-mono-num mt-0.5 text-[16px] font-semibold text-emerald-400">
                ${Math.round(mc.medianFinal).toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#5c6678]">P(Profit &gt; Start)</div>
              <div className="font-mono-num mt-0.5 text-[16px] font-semibold text-[#edf1f7]">
                {mc.probProfitPct.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#5c6678]">P10 / P90 Range</div>
              <div className="font-mono-num mt-0.5 text-[14px] font-medium text-[#cfd7e3]">
                {formatCompactUsd(mc.p10Final)} – {formatCompactUsd(mc.p90Final)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#5c6678]">95th Max Drawdown</div>
              <div className="font-mono-num mt-0.5 text-[16px] font-semibold text-red-400">
                -{mc.p95MaxDrawdownPct.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
