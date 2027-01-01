"use client";

import React, { useMemo, useState } from "react";
import { ArrowUpRight, Scale } from "lucide-react";
import { MarketItem } from "@/lib/polymarket";
import {
  formatAmerican,
  formatBps,
  formatCents,
  formatCompactUsd,
  impliedToAmerican,
} from "@/lib/quant/odds";
import {
  NormalizedOrderbook,
  simulateOrderSweep,
} from "@/lib/quant/orderbook";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const SWEEP_PRESETS = [100, 500, 2500, 10000];

interface OrderbookInspectorProps {
  market: MarketItem | null;
  side: "A" | "B";
  onSideChange: (side: "A" | "B") => void;
  orderbook: NormalizedOrderbook | null;
  bookState: "idle" | "loading" | "success" | "error";
  onSendToDeVig: (market: MarketItem) => void;
}

export function OrderbookInspector({
  market,
  side,
  onSideChange,
  orderbook,
  bookState,
  onSendToDeVig,
}: OrderbookInspectorProps) {
  const [sweepUsd, setSweepUsd] = useState<number>(2500);
  const [customInput, setCustomInput] = useState<string>("2500");

  const sweep = useMemo(() => {
    if (!orderbook) return null;
    return simulateOrderSweep(orderbook.asks, sweepUsd);
  }, [orderbook, sweepUsd]);

  const topAsks = useMemo(() => {
    if (!orderbook) return [];
    return orderbook.asks.slice(0, 7).reverse();
  }, [orderbook]);

  const topBids = useMemo(() => {
    if (!orderbook) return [];
    return orderbook.bids.slice(0, 7);
  }, [orderbook]);

  const maxDepthUsd = useMemo(() => {
    const askMax = topAsks.length > 0 ? topAsks[0].cumulativeUsd : 0;
    const bidMax =
      topBids.length > 0 ? topBids[topBids.length - 1].cumulativeUsd : 0;
    return Math.max(1, askMax, bidMax);
  }, [topAsks, topBids]);

  if (!market) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-[13px] text-[#5c6678]">
        Select a market to inspect live CLOB depth and sweep slippage.
      </div>
    );
  }

  const activeOutcome = side === "A" ? market.outcomeA : market.outcomeB;
  const activeMid = side === "A" ? market.priceA : market.priceB;

  const handlePresetClick = (amount: number) => {
    setSweepUsd(amount);
    setCustomInput(String(amount));
  };

  const handleCustomChange = (val: string) => {
    setCustomInput(val);
    const parsed = Number(val.replace(/[^0-9.]/g, ""));
    if (Number.isFinite(parsed) && parsed >= 0) {
      setSweepUsd(parsed);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[#0b0e14]">
      {/* Market Header */}
      <div className="border-b border-white/[0.08] px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-1.5 flex items-center gap-2">
              <Badge variant="neutral">{market.category}</Badge>
              {orderbook?.source === "snapshot" && (
                <Badge variant="amber">Snapshot Book</Badge>
              )}
              <span className="font-mono-num text-[11px] text-[#5c6678]">
                Vol 24h {formatCompactUsd(market.volume24hr)} · Liq{" "}
                {formatCompactUsd(market.liquidity)}
              </span>
            </div>
            <h2 className="text-[15px] font-medium leading-snug text-[#edf1f7]">
              {market.question}
            </h2>
          </div>
          <a
            href={market.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-[4px] border border-white/[0.08] px-2 text-[11px] text-[#8b96a8] transition-colors hover:border-white/15 hover:text-[#edf1f7]"
            title="Open on Polymarket"
          >
            Polymarket
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>

        {/* Side Toggle + Send to De-Vig */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="inline-flex rounded-[4px] border border-white/[0.08] bg-[#07090d] p-0.5">
            <button
              type="button"
              onClick={() => onSideChange("A")}
              className={`cursor-pointer rounded-[3px] px-2.5 py-1 text-[12px] font-medium transition-colors ${
                side === "A"
                  ? "bg-emerald-500/18 text-emerald-300"
                  : "text-[#8b96a8] hover:text-[#edf1f7]"
              }`}
            >
              Buy {market.outcomeA}{" "}
              <span className="font-mono-num ml-1 opacity-90">
                {formatCents(market.priceA)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onSideChange("B")}
              className={`cursor-pointer rounded-[3px] px-2.5 py-1 text-[12px] font-medium transition-colors ${
                side === "B"
                  ? "bg-emerald-500/18 text-emerald-300"
                  : "text-[#8b96a8] hover:text-[#edf1f7]"
              }`}
            >
              Buy {market.outcomeB}{" "}
              <span className="font-mono-num ml-1 opacity-90">
                {formatCents(market.priceB)}
              </span>
            </button>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => onSendToDeVig(market)}
          >
            <Scale className="h-3.5 w-3.5 text-emerald-400" />
            De-Vig Compare
          </Button>
        </div>
      </div>

      {/* Order Sweep Simulator */}
      <div className="border-b border-white/[0.08] px-5 py-4">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#8b96a8]">
            Order Sweep Simulator · Buy {activeOutcome}
          </span>
          <span className="font-mono-num text-[11px] text-[#5c6678]">
            Mid {formatCents(activeMid)} ({formatAmerican(impliedToAmerican(activeMid))})
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {SWEEP_PRESETS.map((amt) => {
            const active = sweepUsd === amt;
            return (
              <button
                key={amt}
                type="button"
                onClick={() => handlePresetClick(amt)}
                className={`font-mono-num h-8 cursor-pointer rounded-[4px] border px-2.5 text-[12px] transition-colors ${
                  active
                    ? "border-emerald-500/50 bg-emerald-500/12 text-emerald-300"
                    : "border-white/[0.08] bg-[#07090d] text-[#8b96a8] hover:border-white/15 hover:text-[#edf1f7]"
                }`}
              >
                ${amt.toLocaleString()}
              </button>
            );
          })}
          <div className="relative flex-1">
            <span className="font-mono-num pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[12px] text-[#5c6678]">
              $
            </span>
            <Input
              aria-label="Custom sweep USD notional"
              value={customInput}
              onChange={(e) => handleCustomChange(e.target.value)}
              className="font-mono-num pl-5 text-right"
              placeholder="Custom"
            />
          </div>
        </div>

        {/* Sweep Results */}
        <div className="mt-3.5 grid grid-cols-4 gap-3 rounded-[6px] border border-white/[0.08] bg-[#07090d] px-3.5 py-3">
          <div>
            <div className="text-[11px] text-[#5c6678]">VWAP Fill</div>
            <div className="font-mono-num mt-0.5 text-[18px] font-semibold text-[#edf1f7]">
              {sweep?.vwap !== null && sweep?.vwap !== undefined
                ? formatCents(sweep.vwap)
                : "—"}
            </div>
            <div className="font-mono-num text-[11px] text-[#8b96a8]">
              {sweep?.vwap ? formatAmerican(impliedToAmerican(sweep.vwap)) : "No asks"}
            </div>
          </div>

          <div>
            <div className="text-[11px] text-[#5c6678]">Price Impact</div>
            <div
              className={`font-mono-num mt-0.5 text-[18px] font-semibold ${
                !sweep
                  ? "text-[#8b96a8]"
                  : sweep.slippageBps > 150
                    ? "text-red-400"
                    : sweep.slippageBps > 40
                      ? "text-amber-300"
                      : "text-emerald-400"
              }`}
            >
              {sweep ? formatBps(sweep.slippageBps) : "—"}
            </div>
            <div className="font-mono-num text-[11px] text-[#8b96a8]">
              {sweep ? `${sweep.levelsConsumed} lvl${sweep.levelsConsumed === 1 ? "" : "s"}` : ""}
            </div>
          </div>

          <div>
            <div className="text-[11px] text-[#5c6678]">Shares</div>
            <div className="font-mono-num mt-0.5 text-[18px] font-semibold text-[#edf1f7]">
              {sweep && sweep.totalShares > 0
                ? Math.round(sweep.totalShares).toLocaleString()
                : "0"}
            </div>
            <div className="font-mono-num text-[11px] text-[#8b96a8]">
              {sweep && !sweep.fullyFilled
                ? `Filled ${formatCompactUsd(sweep.filledUsd)}`
                : "100% filled"}
            </div>
          </div>

          <div>
            <div className="text-[11px] text-[#5c6678]">Max Payout</div>
            <div className="font-mono-num mt-0.5 text-[18px] font-semibold text-emerald-400">
              {sweep && sweep.maxPayout > 0
                ? `$${Math.round(sweep.maxPayout).toLocaleString()}`
                : "$0"}
            </div>
            <div className="font-mono-num text-[11px] text-[#8b96a8]">
              {sweep && sweep.netProfitIfWin > 0
                ? `+$${Math.round(sweep.netProfitIfWin).toLocaleString()} net`
                : "—"}
            </div>
          </div>
        </div>
      </div>

      {/* Live CLOB Orderbook Depth Ladder */}
      <div className="flex-1 px-5 py-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#8b96a8]">
            CLOB Depth Ladder ({activeOutcome})
          </span>
          <span className="font-mono-num text-[11px] text-[#5c6678]">
            {bookState === "loading"
              ? "Loading book…"
              : orderbook
                ? `Bids ${formatCompactUsd(orderbook.totalBidUsd)} · Asks ${formatCompactUsd(orderbook.totalAskUsd)}`
                : ""}
          </span>
        </div>

        {/* Column Headers */}
        <div className="grid grid-cols-3 border-b border-white/[0.08] pb-1.5 text-[11px] text-[#5c6678]">
          <span>Price</span>
          <span className="text-right">Shares</span>
          <span className="text-right">Cum. USD</span>
        </div>

        {/* Asks */}
        <div className="mt-1 space-y-[2px]">
          {topAsks.length === 0 && bookState !== "loading" ? (
            <div className="py-3 text-center text-[12px] text-[#5c6678]">
              No resting asks on this outcome
            </div>
          ) : (
            topAsks.map((lvl) => {
              const pct = Math.min(100, (lvl.cumulativeUsd / maxDepthUsd) * 100);
              return (
                <div
                  key={`ask-${lvl.price}`}
                  className="font-mono-num relative grid h-6 grid-cols-3 items-center overflow-hidden rounded-[2px] px-1.5 text-[12px]"
                >
                  <div
                    className="pointer-events-none absolute inset-y-0 right-0 bg-red-500/[0.11]"
                    style={{ width: `${pct}%` }}
                  />
                  <span className="relative text-red-400">
                    {formatCents(lvl.price)}
                  </span>
                  <span className="relative text-right text-[#cfd7e3]">
                    {Math.round(lvl.size).toLocaleString()}
                  </span>
                  <span className="relative text-right text-[#8b96a8]">
                    {formatCompactUsd(lvl.cumulativeUsd)}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Spread Divider */}
        <div className="font-mono-num my-2 flex items-center justify-between border-y border-white/[0.08] bg-[#07090d] px-2 py-1.5 text-[11px]">
          <span className="text-[#8b96a8]">
            Spread{" "}
            <strong className="font-medium text-[#edf1f7]">
              {orderbook?.spreadBps !== null && orderbook?.spreadBps !== undefined
                ? `${Math.round(orderbook.spreadBps)} bps`
                : "—"}
            </strong>
          </span>
          <span className="text-[#5c6678]">
            Bid{" "}
            <span className="text-emerald-400">
              {orderbook?.bestBid ? formatCents(orderbook.bestBid) : "—"}
            </span>{" "}
            / Ask{" "}
            <span className="text-red-400">
              {orderbook?.bestAsk ? formatCents(orderbook.bestAsk) : "—"}
            </span>
          </span>
        </div>

        {/* Bids */}
        <div className="space-y-[2px]">
          {topBids.length === 0 && bookState !== "loading" ? (
            <div className="py-3 text-center text-[12px] text-[#5c6678]">
              No resting bids on this outcome
            </div>
          ) : (
            topBids.map((lvl) => {
              const pct = Math.min(100, (lvl.cumulativeUsd / maxDepthUsd) * 100);
              return (
                <div
                  key={`bid-${lvl.price}`}
                  className="font-mono-num relative grid h-6 grid-cols-3 items-center overflow-hidden rounded-[2px] px-1.5 text-[12px]"
                >
                  <div
                    className="pointer-events-none absolute inset-y-0 right-0 bg-emerald-500/[0.11]"
                    style={{ width: `${pct}%` }}
                  />
                  <span className="relative text-emerald-400">
                    {formatCents(lvl.price)}
                  </span>
                  <span className="relative text-right text-[#cfd7e3]">
                    {Math.round(lvl.size).toLocaleString()}
                  </span>
                  <span className="relative text-right text-[#8b96a8]">
                    {formatCompactUsd(lvl.cumulativeUsd)}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
