"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import {
  ARB_PRESETS,
  MarketCategory,
  MarketItem,
  MarketsPayload,
} from "@/lib/polymarket";
import {
  formatAmerican,
  formatCents,
  formatCompactUsd,
  impliedToAmerican,
} from "@/lib/quant/odds";
import { NormalizedOrderbook } from "@/lib/quant/orderbook";
import { OrderbookInspector } from "@/components/OrderbookInspector";
import { DeVigArbLab, DeVigSeed } from "@/components/DeVigArbLab";
import { KellySeed, KellySimulator } from "@/components/KellySimulator";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type WorkspaceTab = "screener" | "arb" | "kelly";
type SortKey = "volume" | "liquidity" | "spread" | "close";

const CATEGORIES: MarketCategory[] = [
  "All",
  "Sports",
  "Politics",
  "Crypto",
  "Macro/Tech",
];

function formatCloseShort(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function EdgeTerminal({ initialData }: { initialData: MarketsPayload }) {
  const [tab, setTab] = useState<WorkspaceTab>("screener");
  const [marketsData, setMarketsData] = useState<MarketsPayload>(initialData);
  const [refreshing, setRefreshing] = useState(false);

  const [category, setCategory] = useState<MarketCategory>("All");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("volume");

  const [selectedId, setSelectedId] = useState<string>(
    initialData.markets[0]?.id ?? ""
  );
  const [selectedSide, setSelectedSide] = useState<"A" | "B">("A");
  const [orderbook, setOrderbook] = useState<NormalizedOrderbook | null>(null);
  const [bookState, setBookState] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");

  const [deVigSeed, setDeVigSeed] = useState<DeVigSeed>(() => {
    const p = ARB_PRESETS[0];
    return {
      event: p.event,
      sideALabel: p.sideALabel,
      sideBLabel: p.sideBLabel,
      polyYesPrice: p.polyYesPrice,
      polyNoPrice: p.polyNoPrice,
      bookAmericanA: p.bookAmericanA,
      bookAmericanB: p.bookAmericanB,
      totalStake: p.totalStake,
    };
  });

  const [kellySeed, setKellySeed] = useState<KellySeed>({
    fairProb: 0.565,
    marketPrice: 0.515,
    label: "Arsenal vs. Bayern — Polymarket +EV",
  });

  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("tab");
    if (t === "screener" || t === "arb" || t === "kelly") setTab(t);
    const c = params.get("cat") as MarketCategory | null;
    if (c && CATEGORIES.includes(c)) setCategory(c);
    const s = params.get("sort") as SortKey | null;
    if (s && ["volume", "liquidity", "spread", "close"].includes(s)) setSortBy(s);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    params.set("tab", tab);
    if (category !== "All") params.set("cat", category);
    if (sortBy !== "volume") params.set("sort", sortBy);
    const nextUrl = `?${params.toString()}`;
    window.history.replaceState(null, "", nextUrl);
  }, [tab, category, sortBy]);

  const categoryCounts = useMemo(() => {
    const counts: Record<MarketCategory, number> = {
      All: marketsData.markets.length,
      Sports: 0,
      Politics: 0,
      Crypto: 0,
      "Macro/Tech": 0,
    };
    for (const m of marketsData.markets) {
      counts[m.category] += 1;
    }
    return counts;
  }, [marketsData.markets]);

  const filteredMarkets = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = marketsData.markets.filter((m) => {
      if (category !== "All" && m.category !== category) return false;
      if (
        q &&
        !m.question.toLowerCase().includes(q) &&
        !m.outcomeA.toLowerCase().includes(q) &&
        !m.outcomeB.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === "liquidity") return b.liquidity - a.liquidity;
      if (sortBy === "spread") return a.spreadBps - b.spreadBps;
      if (sortBy === "close") {
        const ta = a.endDate ? new Date(a.endDate).getTime() : Number.MAX_SAFE_INTEGER;
        const tb = b.endDate ? new Date(b.endDate).getTime() : Number.MAX_SAFE_INTEGER;
        return ta - tb;
      }
      return b.volume24hr - a.volume24hr;
    });
  }, [marketsData.markets, category, search, sortBy]);

  const selectedMarket = useMemo(
    () =>
      filteredMarkets.find((m) => m.id === selectedId) ??
      marketsData.markets.find((m) => m.id === selectedId) ??
      filteredMarkets[0] ??
      null,
    [filteredMarkets, marketsData.markets, selectedId]
  );

  const fetchOrderbook = useCallback(
    async (market: MarketItem | null, side: "A" | "B") => {
      if (!market) return;
      const tokenId = side === "A" ? market.tokenIdA : market.tokenIdB;
      const mid = side === "A" ? market.priceA : market.priceB;
      setBookState("loading");
      try {
        const res = await fetch(
          `/api/orderbook?tokenId=${encodeURIComponent(tokenId)}&mid=${mid}`,
          { cache: "no-store" }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: NormalizedOrderbook = await res.json();
        setOrderbook(data);
        setBookState("success");
      } catch {
        setBookState("error");
      }
    },
    []
  );

  useEffect(() => {
    fetchOrderbook(selectedMarket, selectedSide);
  }, [selectedMarket, selectedSide, fetchOrderbook]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/markets", { cache: "no-store" });
      if (res.ok) {
        const next: MarketsPayload = await res.json();
        setMarketsData(next);
      }
    } finally {
      setRefreshing(false);
    }
    fetchOrderbook(selectedMarket, selectedSide);
  }, [fetchOrderbook, selectedMarket, selectedSide]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT");

      if (e.key === "Escape" && isInput) {
        target.blur();
        return;
      }
      if (isInput || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "/") {
        e.preventDefault();
        setTab("screener");
        setTimeout(() => searchRef.current?.focus(), 0);
      } else if (e.key === "1") {
        setTab("screener");
      } else if (e.key === "2") {
        setTab("arb");
      } else if (e.key === "3") {
        setTab("kelly");
      } else if (e.key === "r" || e.key === "R") {
        handleRefresh();
      } else if (
        tab === "screener" &&
        (e.key === "ArrowDown" || e.key === "ArrowUp") &&
        filteredMarkets.length > 0
      ) {
        e.preventDefault();
        const idx = filteredMarkets.findIndex((m) => m.id === selectedMarket?.id);
        const nextIdx =
          e.key === "ArrowDown"
            ? Math.min(filteredMarkets.length - 1, idx + 1)
            : Math.max(0, idx - 1);
        setSelectedId(filteredMarkets[nextIdx].id);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tab, filteredMarkets, selectedMarket, handleRefresh]);

  const handleSendToDeVig = (market: MarketItem) => {
    const viggedA = Math.min(0.97, market.priceA * 1.022);
    const viggedB = Math.min(0.97, market.priceB * 1.022);
    setDeVigSeed({
      event: market.question,
      sideALabel: market.outcomeA,
      sideBLabel: market.outcomeB,
      polyYesPrice: market.priceA,
      polyNoPrice: market.priceB,
      bookAmericanA: impliedToAmerican(viggedA),
      bookAmericanB: impliedToAmerican(viggedB),
      totalStake: 2500,
    });
    setTab("arb");
  };

  const handleSendToKelly = (params: KellySeed) => {
    setKellySeed(params);
    setTab("kelly");
  };

  const updatedTime = useMemo(() => {
    const d = new Date(marketsData.fetchedAt);
    return Number.isNaN(d.getTime())
      ? ""
      : d.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        });
  }, [marketsData.fetchedAt]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#090b0f]">
      {/* Top Command Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#0b0e14] px-5">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span className="font-mono-num text-[13px] font-semibold tracking-tight text-[#edf1f7]">
              EDGE TERMINAL
            </span>
          </div>

          <nav className="flex items-center gap-1" aria-label="Workspace views">
            {[
              { id: "screener" as const, keycap: "1", label: "Screener & CLOB" },
              { id: "arb" as const, keycap: "2", label: "De-Vig & Arb" },
              { id: "kelly" as const, keycap: "3", label: "Kelly Simulator" },
            ].map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex h-8 cursor-pointer items-center gap-2 rounded-[4px] px-2.5 text-[13px] font-medium transition-colors ${
                    active
                      ? "bg-white/[0.08] text-[#edf1f7]"
                      : "text-[#8b96a8] hover:bg-white/[0.04] hover:text-[#edf1f7]"
                  }`}
                >
                  <kbd className="font-mono-num rounded-[3px] border border-white/10 bg-[#07090d] px-1 text-[10px] text-[#8b96a8]">
                    {item.keycap}
                  </kbd>
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Feed Status */}
        <div className="flex items-center gap-3">
          <div className="font-mono-num flex items-center gap-2 text-[11px] text-[#8b96a8]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                marketsData.source === "live"
                  ? "bg-emerald-400"
                  : "bg-amber-400"
              }`}
            />
            <span>
              {marketsData.source === "live"
                ? "Live · Polymarket"
                : "Snapshot Fallback"}
            </span>
            {updatedTime && (
              <span className="text-[#5c6678]">{updatedTime}</span>
            )}
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
            title="Refresh live feed (R)"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            <kbd className="font-mono-num text-[10px] text-[#5c6678]">R</kbd>
          </Button>
        </div>
      </header>

      {/* Active Workspace */}
      <main className="min-h-0 flex-1 overflow-hidden">
        {tab === "screener" && (
          <div className="grid h-full grid-cols-1 lg:grid-cols-12">
            {/* Left: Screener Table (7 cols) */}
            <section className="flex min-h-0 flex-col border-r border-white/[0.08] lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-2.5">
                <div className="flex items-center gap-1">
                  {CATEGORIES.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`h-7 cursor-pointer rounded-[4px] px-2 text-[12px] font-medium transition-colors ${
                          active
                            ? "bg-white/[0.09] text-[#edf1f7]"
                            : "text-[#8b96a8] hover:text-[#edf1f7]"
                        }`}
                      >
                        {cat}
                        <span className="font-mono-num ml-1 text-[11px] text-[#5c6678]">
                          {categoryCounts[cat]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative w-48">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5c6678]" />
                    <Input
                      ref={searchRef}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Filter markets…"
                      aria-label="Filter markets"
                      className="h-7 pl-7 pr-6 text-[12px]"
                    />
                    <kbd className="font-mono-num pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#5c6678]">
                      /
                    </kbd>
                  </div>

                  <select
                    aria-label="Sort markets"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortKey)}
                    className="h-7 cursor-pointer rounded-[4px] border border-white/10 bg-[#07090d] px-2 text-[12px] text-[#cfd7e3] focus:border-emerald-500/60 focus:outline-none"
                  >
                    <option value="volume">24h Volume</option>
                    <option value="liquidity">Liquidity</option>
                    <option value="spread">Tightest Spread</option>
                    <option value="close">Close Date</option>
                  </select>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto">
                <table className="w-full border-collapse text-[13px]">
                  <thead className="sticky top-0 z-10 bg-[#090b0f]">
                    <tr className="border-b border-white/[0.08] text-left text-[11px] text-[#5c6678]">
                      <th className="px-4 py-2 font-medium">Market</th>
                      <th className="px-2.5 py-2 text-right font-medium">
                        Yes / A
                      </th>
                      <th className="px-2.5 py-2 text-right font-medium">
                        No / B
                      </th>
                      <th className="px-2.5 py-2 text-right font-medium">
                        Spread
                      </th>
                      <th className="px-2.5 py-2 text-right font-medium">
                        24h Vol
                      </th>
                      <th className="px-4 py-2 text-right font-medium">Liq</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {filteredMarkets.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-10 text-center text-[13px] text-[#5c6678]"
                        >
                          No active markets match &ldquo;{search}&rdquo;.
                        </td>
                      </tr>
                    ) : (
                      filteredMarkets.map((m) => {
                        const isSelected = selectedMarket?.id === m.id;
                        return (
                          <tr
                            key={m.id}
                            onClick={() => {
                              setSelectedId(m.id);
                              setSelectedSide("A");
                            }}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? "bg-emerald-500/[0.09]"
                                : "hover:bg-white/[0.03]"
                            }`}
                          >
                            <td className="max-w-[320px] px-4 py-2.5">
                              <div className="truncate font-medium text-[#edf1f7]">
                                {m.question}
                              </div>
                              <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#5c6678]">
                                <span>{m.category}</span>
                                <span>·</span>
                                <span>
                                  {m.outcomeA} / {m.outcomeB}
                                </span>
                                {m.endDate && (
                                  <>
                                    <span>·</span>
                                    <span className="font-mono-num">
                                      {formatCloseShort(m.endDate)}
                                    </span>
                                  </>
                                )}
                              </div>
                            </td>

                            <td className="font-mono-num px-2.5 py-2.5 text-right">
                              <div className="font-medium text-emerald-400">
                                {formatCents(m.priceA)}
                              </div>
                              <div className="text-[11px] text-[#5c6678]">
                                {formatAmerican(impliedToAmerican(m.priceA))}
                              </div>
                            </td>

                            <td className="font-mono-num px-2.5 py-2.5 text-right">
                              <div className="text-[#cfd7e3]">
                                {formatCents(m.priceB)}
                              </div>
                              <div className="text-[11px] text-[#5c6678]">
                                {formatAmerican(impliedToAmerican(m.priceB))}
                              </div>
                            </td>

                            <td className="font-mono-num px-2.5 py-2.5 text-right text-[12px] text-[#8b96a8]">
                              {m.spreadBps} bps
                            </td>

                            <td className="font-mono-num px-2.5 py-2.5 text-right text-[12px] text-[#edf1f7]">
                              {formatCompactUsd(m.volume24hr)}
                            </td>

                            <td className="font-mono-num px-4 py-2.5 text-right text-[12px] text-[#8b96a8]">
                              {formatCompactUsd(m.liquidity)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Right: CLOB Execution & Sweep Inspector (5 cols) */}
            <aside className="min-h-0 lg:col-span-5">
              <OrderbookInspector
                market={selectedMarket}
                side={selectedSide}
                onSideChange={setSelectedSide}
                orderbook={orderbook}
                bookState={bookState}
                onSendToDeVig={handleSendToDeVig}
              />
            </aside>
          </div>
        )}

        {tab === "arb" && (
          <DeVigArbLab seed={deVigSeed} onSendToKelly={handleSendToKelly} />
        )}

        {tab === "kelly" && <KellySimulator seed={kellySeed} />}
      </main>
    </div>
  );
}
