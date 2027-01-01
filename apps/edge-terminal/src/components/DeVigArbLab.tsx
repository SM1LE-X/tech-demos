"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { ARB_PRESETS, ArbPreset } from "@/lib/polymarket";
import {
  detectCrossVenueArb,
  deVigPower,
  deVigProportional,
  DeVigMethod,
  evaluateEdge,
} from "@/lib/quant/devig";
import {
  americanToImplied,
  formatAmerican,
  formatBps,
  formatCents,
  formatOddsFromImplied,
  OddsFormat,
  parseOddsInput,
} from "@/lib/quant/odds";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export interface DeVigSeed {
  event: string;
  sideALabel: string;
  sideBLabel: string;
  polyYesPrice: number;
  polyNoPrice: number;
  bookAmericanA: number;
  bookAmericanB: number;
  totalStake: number;
}

interface DeVigArbLabProps {
  seed: DeVigSeed;
  onSendToKelly: (params: {
    fairProb: number;
    marketPrice: number;
    label: string;
  }) => void;
}

export function DeVigArbLab({ seed, onSendToKelly }: DeVigArbLabProps) {
  const [activePresetId, setActivePresetId] = useState<string>("nba-arb");
  const [eventTitle, setEventTitle] = useState<string>(seed.event);
  const [sideALabel, setSideALabel] = useState<string>(seed.sideALabel);
  const [sideBLabel, setSideBLabel] = useState<string>(seed.sideBLabel);

  const [polyYesCents, setPolyYesCents] = useState<string>(
    (seed.polyYesPrice * 100).toFixed(1)
  );
  const [polyNoCents, setPolyNoCents] = useState<string>(
    (seed.polyNoPrice * 100).toFixed(1)
  );

  const [format, setFormat] = useState<OddsFormat>("american");
  const [method, setMethod] = useState<DeVigMethod>("power");

  const [bookInputA, setBookInputA] = useState<string>(
    formatAmerican(seed.bookAmericanA)
  );
  const [bookInputB, setBookInputB] = useState<string>(
    formatAmerican(seed.bookAmericanB)
  );
  const [totalStakeStr, setTotalStakeStr] = useState<string>(
    String(seed.totalStake)
  );

  React.useEffect(() => {
    setEventTitle(seed.event);
    setSideALabel(seed.sideALabel);
    setSideBLabel(seed.sideBLabel);
    setPolyYesCents((seed.polyYesPrice * 100).toFixed(1));
    setPolyNoCents((seed.polyNoPrice * 100).toFixed(1));
    const impA = americanToImplied(seed.bookAmericanA);
    const impB = americanToImplied(seed.bookAmericanB);
    setBookInputA(formatOddsFromImplied(impA, format));
    setBookInputB(formatOddsFromImplied(impB, format));
    setTotalStakeStr(String(seed.totalStake));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);

  const applyPreset = (preset: ArbPreset) => {
    setActivePresetId(preset.id);
    setEventTitle(preset.event);
    setSideALabel(preset.sideALabel);
    setSideBLabel(preset.sideBLabel);
    setPolyYesCents((preset.polyYesPrice * 100).toFixed(1));
    setPolyNoCents((preset.polyNoPrice * 100).toFixed(1));
    const impA = americanToImplied(preset.bookAmericanA);
    const impB = americanToImplied(preset.bookAmericanB);
    setBookInputA(formatOddsFromImplied(impA, format));
    setBookInputB(formatOddsFromImplied(impB, format));
    setTotalStakeStr(String(preset.totalStake));
  };

  const handleFormatSwitch = (nextFmt: OddsFormat) => {
    if (nextFmt === format) return;
    const impA = parseOddsInput(bookInputA, format);
    const impB = parseOddsInput(bookInputB, format);
    setFormat(nextFmt);
    if (impA !== null) setBookInputA(formatOddsFromImplied(impA, nextFmt));
    if (impB !== null) setBookInputB(formatOddsFromImplied(impB, nextFmt));
  };

  const analysis = useMemo(() => {
    const impA = parseOddsInput(bookInputA, format);
    const impB = parseOddsInput(bookInputB, format);
    const pYes = Math.min(0.995, Math.max(0.005, Number(polyYesCents) / 100));
    const pNo = Math.min(0.995, Math.max(0.005, Number(polyNoCents) / 100));
    const stake = Math.max(10, Number(totalStakeStr) || 0);

    if (impA === null || impB === null || !Number.isFinite(pYes) || !Number.isFinite(pNo)) {
      return null;
    }

    const prop = deVigProportional(impA, impB);
    const power = deVigPower(impA, impB);
    const active = method === "power" ? power : prop;

    const edgeA = evaluateEdge(active.fairA, pYes);
    const edgeB = evaluateEdge(active.fairB, pNo);
    const arb = detectCrossVenueArb({
      polyYesPrice: pYes,
      polyNoPrice: pNo,
      bookImpA: impA,
      bookImpB: impB,
      totalStake: stake,
      sideALabel,
      sideBLabel,
    });

    const bestSide =
      edgeA.evPct >= edgeB.evPct
        ? {
            label: `${eventTitle} — ${sideALabel}`,
            fairProb: active.fairA,
            marketPrice: pYes,
            evPct: edgeA.evPct,
          }
        : {
            label: `${eventTitle} — ${sideBLabel}`,
            fairProb: active.fairB,
            marketPrice: pNo,
            evPct: edgeB.evPct,
          };

    return { prop, power, active, edgeA, edgeB, arb, pYes, pNo, bestSide };
  }, [
    bookInputA,
    bookInputB,
    format,
    polyYesCents,
    polyNoCents,
    totalStakeStr,
    method,
    sideALabel,
    sideBLabel,
    eventTitle,
  ]);

  return (
    <div className="mx-auto flex h-full max-w-[1400px] flex-col overflow-y-auto px-6 py-5">
      {/* Preset Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium text-[#5c6678]">
            Presets
          </span>
          {ARB_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p)}
              className={`h-7 cursor-pointer rounded-[4px] border px-2.5 text-[12px] transition-colors ${
                activePresetId === p.id
                  ? "border-emerald-500/45 bg-emerald-500/12 text-emerald-300"
                  : "border-white/[0.08] bg-[#0f131a] text-[#8b96a8] hover:border-white/15 hover:text-[#edf1f7]"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-[4px] border border-white/[0.08] bg-[#07090d] p-0.5 text-[11px]">
            {(["american", "decimal", "implied"] as OddsFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => handleFormatSwitch(fmt)}
                className={`cursor-pointer rounded-[3px] px-2 py-1 capitalize transition-colors ${
                  format === fmt
                    ? "bg-[#19202b] text-[#edf1f7]"
                    : "text-[#8b96a8] hover:text-[#edf1f7]"
                }`}
              >
                {fmt === "implied" ? "Implied %" : fmt}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-[4px] border border-white/[0.08] bg-[#07090d] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setMethod("power")}
              className={`cursor-pointer rounded-[3px] px-2 py-1 transition-colors ${
                method === "power"
                  ? "bg-[#19202b] text-[#edf1f7]"
                  : "text-[#8b96a8] hover:text-[#edf1f7]"
              }`}
            >
              Power (Shin)
            </button>
            <button
              type="button"
              onClick={() => setMethod("proportional")}
              className={`cursor-pointer rounded-[3px] px-2 py-1 transition-colors ${
                method === "proportional"
                  ? "bg-[#19202b] text-[#edf1f7]"
                  : "text-[#8b96a8] hover:text-[#edf1f7]"
              }`}
            >
              Proportional
            </button>
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Inputs (5 cols) */}
        <div className="space-y-5 lg:col-span-5">
          <div>
            <label className="mb-1.5 block text-[11px] text-[#8b96a8]">
              Contract / Matchup
            </label>
            <Input
              value={eventTitle}
              onChange={(e) => {
                setActivePresetId("");
                setEventTitle(e.target.value);
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-[11px] text-[#8b96a8]">
                Side A Label
              </label>
              <Input
                value={sideALabel}
                onChange={(e) => setSideALabel(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] text-[#8b96a8]">
                Side B Label
              </label>
              <Input
                value={sideBLabel}
                onChange={(e) => setSideBLabel(e.target.value)}
              />
            </div>
          </div>

          <div className="border-t border-white/[0.08] pt-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[12px] font-medium text-[#edf1f7]">
                Polymarket Binary Prices (¢)
              </span>
              <span className="font-mono-num text-[11px] text-[#5c6678]">
                Sum{" "}
                {(
                  (Number(polyYesCents) || 0) + (Number(polyNoCents) || 0)
                ).toFixed(1)}
                ¢
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] text-[#8b96a8]">
                  {sideALabel} (¢)
                </label>
                <Input
                  value={polyYesCents}
                  onChange={(e) => {
                    setActivePresetId("");
                    setPolyYesCents(e.target.value);
                  }}
                  className="font-mono-num text-right"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[#8b96a8]">
                  {sideBLabel} (¢)
                </label>
                <Input
                  value={polyNoCents}
                  onChange={(e) => {
                    setActivePresetId("");
                    setPolyNoCents(e.target.value);
                  }}
                  className="font-mono-num text-right"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-white/[0.08] pt-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[12px] font-medium text-[#edf1f7]">
                Sportsbook Two-Way Line ({format === "implied" ? "Implied %" : format.charAt(0).toUpperCase() + format.slice(1)})
              </span>
              <span className="font-mono-num text-[11px] text-[#5c6678]">
                Hold{" "}
                <span className="text-red-400">
                  {analysis ? `${analysis.active.holdPct.toFixed(2)}%` : "—"}
                </span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] text-[#8b96a8]">
                  {sideALabel} ({format === "implied" ? "%" : format.charAt(0).toUpperCase() + format.slice(1)})
                </label>
                <Input
                  value={bookInputA}
                  onChange={(e) => {
                    setActivePresetId("");
                    setBookInputA(e.target.value);
                  }}
                  className="font-mono-num text-right"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[#8b96a8]">
                  {sideBLabel} ({format === "implied" ? "%" : format.charAt(0).toUpperCase() + format.slice(1)})
                </label>
                <Input
                  value={bookInputB}
                  onChange={(e) => {
                    setActivePresetId("");
                    setBookInputB(e.target.value);
                  }}
                  className="font-mono-num text-right"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-white/[0.08] pt-4">
            <label className="mb-1.5 block text-[11px] text-[#8b96a8]">
              Arbitrage Total Stake (USD)
            </label>
            <Input
              value={totalStakeStr}
              onChange={(e) => setTotalStakeStr(e.target.value)}
              className="font-mono-num text-right"
            />
          </div>
        </div>

        {/* Right: Quant Output (7 cols) */}
        <div className="space-y-5 lg:col-span-7">
          {!analysis ? (
            <div className="rounded-[6px] border border-white/[0.08] bg-[#0f131a] p-6 text-[13px] text-[#8b96a8]">
              Enter valid two-way sportsbook odds (e.g. -115 / +105 American, 1.87 / 2.05 Decimal, or 53.5 / 48.8 Implied %).
            </div>
          ) : (
            <>
              {/* Hero Anchor: Cross-Venue Arbitrage Detector */}
              <div className="rounded-[6px] border border-white/[0.08] bg-[#0f131a] p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant={analysis.arb.isArb ? "emerald" : "neutral"}>
                        {analysis.arb.isArb
                          ? "Cross-Venue Arb Confirmed"
                          : "No Risk-Free Arb"}
                      </Badge>
                      <span className="font-mono-num text-[11px] text-[#8b96a8]">
                        Combined Implied {(analysis.arb.combinedImplied * 100).toFixed(2)}%
                      </span>
                    </div>
                    <div
                      className={`font-mono-num mt-2 text-[24px] font-semibold ${
                        analysis.arb.isArb ? "text-emerald-400" : "text-[#8b96a8]"
                      }`}
                    >
                      {analysis.arb.roiPct >= 0 ? "+" : ""}
                      {analysis.arb.roiPct.toFixed(2)}% ROI
                      <span className="ml-3 text-[16px] font-normal text-[#edf1f7]">
                        {analysis.arb.netProfit >= 0 ? "+" : "-"}$
                        {Math.abs(analysis.arb.netProfit).toFixed(2)} net
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[11px] text-[#5c6678]">
                      Guaranteed Payout
                    </div>
                    <div className="font-mono-num mt-0.5 text-[16px] font-medium text-[#edf1f7]">
                      ${analysis.arb.guaranteedPayout.toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Exact Hedge Stake Split */}
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-4">
                  <div className="rounded-[4px] bg-[#07090d] px-3.5 py-2.5">
                    <div className="text-[11px] text-[#5c6678]">
                      Leg 1 · {analysis.arb.leg1Label}
                    </div>
                    <div className="font-mono-num mt-1 flex items-baseline justify-between">
                      <span className="text-[16px] font-semibold text-[#edf1f7]">
                        ${analysis.arb.stakeLeg1.toFixed(2)}
                      </span>
                      <span className="text-[12px] text-[#8b96a8]">
                        @ {formatCents(analysis.arb.leg1Implied)}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-[4px] bg-[#07090d] px-3.5 py-2.5">
                    <div className="text-[11px] text-[#5c6678]">
                      Leg 2 · {analysis.arb.leg2Label}
                    </div>
                    <div className="font-mono-num mt-1 flex items-baseline justify-between">
                      <span className="text-[16px] font-semibold text-[#edf1f7]">
                        ${analysis.arb.stakeLeg2.toFixed(2)}
                      </span>
                      <span className="text-[12px] text-[#8b96a8]">
                        @ {formatOddsFromImplied(analysis.arb.leg2Implied, format)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* No-Vig Fair Value & EV Table */}
              <div className="rounded-[6px] border border-white/[0.08] bg-[#0f131a]">
                <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3">
                  <div>
                    <span className="text-[13px] font-medium text-[#edf1f7]">
                      No-Vig Fair Pricing &amp; Expected Value
                    </span>
                    <span className="font-mono-num ml-2.5 text-[11px] text-[#5c6678]">
                      Overround +{analysis.active.overroundPct.toFixed(2)}% · Hold{" "}
                      {analysis.active.holdPct.toFixed(2)}%
                    </span>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() =>
                      onSendToKelly({
                        fairProb: analysis.bestSide.fairProb,
                        marketPrice: analysis.bestSide.marketPrice,
                        label: analysis.bestSide.label,
                      })
                    }
                  >
                    Size in Kelly
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-left text-[11px] text-[#5c6678]">
                        <th className="px-5 py-2.5 font-medium">Outcome</th>
                        <th className="px-3 py-2.5 text-right font-medium">
                          Book Raw
                        </th>
                        <th className="px-3 py-2.5 text-right font-medium">
                          No-Vig Fair
                        </th>
                        <th className="px-3 py-2.5 text-right font-medium">
                          Fair Odds
                        </th>
                        <th className="px-3 py-2.5 text-right font-medium">
                          Polymarket
                        </th>
                        <th className="px-3 py-2.5 text-right font-medium">
                          Edge
                        </th>
                        <th className="px-5 py-2.5 text-right font-medium">
                          EV %
                        </th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num divide-y divide-white/[0.06]">
                      <tr>
                        <td className="font-sans px-5 py-3 font-medium text-[#edf1f7]">
                          {sideALabel}
                        </td>
                        <td className="px-3 py-3 text-right text-[#8b96a8]">
                          {(analysis.active.impA * 100).toFixed(2)}%
                        </td>
                        <td className="px-3 py-3 text-right font-medium text-[#edf1f7]">
                          {(analysis.active.fairA * 100).toFixed(2)}%
                        </td>
                        <td className="px-3 py-3 text-right text-[#8b96a8]">
                          {formatAmerican(analysis.active.fairAmericanA)}
                        </td>
                        <td className="px-3 py-3 text-right text-[#edf1f7]">
                          {formatCents(analysis.pYes)}
                        </td>
                        <td
                          className={`px-3 py-3 text-right ${
                            analysis.edgeA.edgeBps > 0
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
                          {formatBps(analysis.edgeA.edgeBps)}
                        </td>
                        <td
                          className={`px-5 py-3 text-right font-semibold ${
                            analysis.edgeA.evPct > 0
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
                          {analysis.edgeA.evPct >= 0 ? "+" : ""}
                          {analysis.edgeA.evPct.toFixed(2)}%
                        </td>
                      </tr>
                      <tr>
                        <td className="font-sans px-5 py-3 font-medium text-[#edf1f7]">
                          {sideBLabel}
                        </td>
                        <td className="px-3 py-3 text-right text-[#8b96a8]">
                          {(analysis.active.impB * 100).toFixed(2)}%
                        </td>
                        <td className="px-3 py-3 text-right font-medium text-[#edf1f7]">
                          {(analysis.active.fairB * 100).toFixed(2)}%
                        </td>
                        <td className="px-3 py-3 text-right text-[#8b96a8]">
                          {formatAmerican(analysis.active.fairAmericanB)}
                        </td>
                        <td className="px-3 py-3 text-right text-[#edf1f7]">
                          {formatCents(analysis.pNo)}
                        </td>
                        <td
                          className={`px-3 py-3 text-right ${
                            analysis.edgeB.edgeBps > 0
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
                          {formatBps(analysis.edgeB.edgeBps)}
                        </td>
                        <td
                          className={`px-5 py-3 text-right font-semibold ${
                            analysis.edgeB.evPct > 0
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
                          {analysis.edgeB.evPct >= 0 ? "+" : ""}
                          {analysis.edgeB.evPct.toFixed(2)}%
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Power vs Proportional Comparison Footnote */}
                <div className="font-mono-num flex items-center justify-between border-t border-white/[0.08] px-5 py-2.5 text-[11px] text-[#5c6678]">
                  <span>
                    Power k={analysis.power.powerExponent?.toFixed(3)} · Fair{" "}
                    {(analysis.power.fairA * 100).toFixed(2)}% /{" "}
                    {(analysis.power.fairB * 100).toFixed(2)}%
                  </span>
                  <span>
                    Proportional · Fair {(analysis.prop.fairA * 100).toFixed(2)}% /{" "}
                    {(analysis.prop.fairB * 100).toFixed(2)}%
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
