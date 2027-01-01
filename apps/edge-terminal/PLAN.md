# Edge Terminal — Project Plan & Taste Brief

## Goal
Give a single quant/bettor a fast, keyboard-first, read-only terminal to screen live Polymarket prediction markets, simulate real CLOB orderbook sweep slippage, de-vig sportsbook lines for +EV and cross-venue arbitrage, and size positions with fractional Kelly and Monte Carlo bankroll curves.

## Phase 1: Concept & Taste Brief

1. **Job.** A quantitative prediction-market trader and sports bettor opens Edge Terminal to find mispriced binary contracts, measure real execution slippage on the Polymarket CLOB, compare them against de-vigged sportsbook odds, and size bets mathematically. The first thing they see is the live market screener table beside the active market's CLOB depth ladder and sweep simulator.
2. **Problem, not request.** Prediction market frontends show headline mid-prices that hide thin orderbooks, wide spreads, and true fill prices; meanwhile sportsbooks embed 4–6% vig that obscures fair probability. Without a unified quant workbench, traders misread true edge and over-bet.
3. **Point of view.** Dense, quiet institutional instrument panel. Deep obsidian neutral surfaces, crisp 1px translucent hairlines, strict `tabular-nums` everywhere, zero casino neon, zero marketing hero, zero fake vanity KPIs.
4. **References.**
   - **Bloomberg / Koyfin screener**: Compact horizontal row rhythm, right-aligned tabular numbers, keyboard row navigation (`↑`/`↓`) with an attached right-hand detail inspector.
   - **Coinbase Advanced / Hyperliquid orderbook**: Cumulative horizontal depth bars behind price/size levels, clear spread readout in bps, instant impact preview.
   - **Linear**: Restraint in chrome, crisp 1px borders, quiet top workspace switcher with explicit keycap hints (`1`, `2`, `3`, `/`, `R`).
5. **Tokens (decided up front).**
   - **Type:** `IBM Plex Sans` (UI) + `IBM Plex Mono` (all numbers, odds, probabilities, bps, keycaps). 4 sizes: `11px` (micro labels/table headers), `13px` (dense table & form controls), `15px` (section titles), `22px` (primary hero readout per panel).
   - **Color:**
     - Background canvas: `#090b0f`
     - Raised surface: `#0f131a`
     - Sunken surface (inputs/code/ladders): `#07090d`
     - Hairlines: `rgba(255, 255, 255, 0.08)` (stronger hover `0.14`)
     - Text: `#edf1f7` primary, `#8b96a8` secondary, `#5c6678` muted
     - Primary / Positive EV & Arb accent: `#10b981` (emerald — means actionable edge, positive EV, or confirmed arb)
     - Neutral highlight: `#f59e0b` (amber — means selected/active warning or near-even)
     - Negative EV / Vig / Ask pressure: `#ef4444` (muted crimson)
   - **Space:** 4, 8, 12, 16, 24, 32.
   - **Radius:** `6px` containers, `4px` inner controls/pills (concentric).
   - **Motion:** `140ms cubic-bezier(0.2, 0, 0, 1)` on hover/state only; zero animation on keyboard row stepping.
6. **Scope Cut.** No wallet connection, no order submission or real-money execution, no user accounts or database persistence, no multi-leg parlays, no marketing landing page.

## Single-user MVP

### In Scope
- **Live Prediction Market Screener (`GET /api/markets`)**: Fetches live active markets from Polymarket Gamma API, categorizes into `All`, `Sports`, `Politics`, `Crypto`, `Macro/Tech`, supports instant `/` search, sorting (24h Volume, Liquidity, Tightest Spread, Close Time), Yes/No implied cents + American odds, and a clearly badged Snapshot Fallback only if upstream is unreachable.
- **Live CLOB Orderbook & Sweep Slippage Simulator (`GET /api/orderbook?tokenId=...`)**: Fetches real CLOB bids/asks for the selected market, renders cumulative depth ladders + spread in bps, and computes exact VWAP fill price, implied probability, slippage in bps, shares, and max payout for `Buy YES` / `Buy NO` across preset sizes (`$100`, `$500`, `$2,500`, `$10,000`) or custom USD stake.
- **Cross-Book Sportsbook De-Vig & Arbitrage Engine (Tab `2`)**: Compares any prediction market price against a two-way sportsbook line (American, Decimal, or Implied % format toggle). Implements Proportional and Power (Shin-family) de-vig, displays book hold (vig %), fair probability & fair odds, EV %, edge in bps, and automatic cross-venue arbitrage detection with guaranteed ROI %, net profit, and exact stake split. Includes 4 realistic one-click preset matchups and one-click send-to-De-Vig from any live screener market.
- **Fractional Kelly & Monte Carlo Bankroll Simulator (Tab `3`)**: Takes fair probability, market price/odds, bankroll (`$1,000`–`$100,000`), and Kelly multiplier (`0.25×`, `0.5×`, `1.0×`), computes exact recommended stake ($ and %) and expected log growth, and runs a fast seeded 250-path × 100-bet Monte Carlo rendered as a custom SVG fan chart (10th / 50th / 90th percentile bands, median final bankroll, P(profit), 95th-percentile max drawdown).
- **Keyboard-first & URL state**: `/` search, `1`/`2`/`3` workspace tabs, `R` refresh live feed, `↑`/`↓` navigate markets, URL search params for active tab/category/search/sort.

### Out of Scope
- Real-money order placement, private keys, or wallet connect.
- Paid sportsbook odds APIs requiring API keys (manual two-way line input + presets + live Polymarket cross-compare).
- Accounts, saved portfolios, or external databases.

## Task List (Vertical Slices)
1. **Slice 1 — Quant Math Engine & Unit Tests**: Implement pure TypeScript modules for odds conversion, proportional & power de-vig, cross-venue arbitrage & stake split, CLOB orderbook sweep VWAP/slippage, and fractional Kelly + seeded Monte Carlo simulation, covered by `bun test`.
2. **Slice 2 — Live Polymarket API Routes**: Implement `GET /api/markets` (Gamma API + clean categorization + Snapshot Fallback) and `GET /api/orderbook?tokenId=...` (CLOB book normalization & sorting).
3. **Slice 3 — Screener & Live CLOB Inspector (Tab 1)**: Build the terminal shell, keyboard navigation, category/sort/search screener table, live status pill, depth ladder, and interactive sweep simulator.
4. **Slice 4 — De-Vig & Cross-Venue Arbitrage Lab (Tab 2)**: Build two-way sportsbook format switcher, Proportional vs Power de-vig readout, EV/edge breakdown, cross-venue arb detector with stake split, and 4 realistic presets + live-market import.
5. **Slice 5 — Fractional Kelly & Monte Carlo Fan Chart (Tab 3)**: Build interactive Kelly sizer and crisp custom SVG 250-path × 100-bet fan chart with percentile bands and drawdown stats.
6. **Slice 6 — Deletion Pass, Typecheck, Build & Headless Chromium QA**: Run `bun test`, `bunx tsc --noEmit`, `bun run build`, visual inspection at 1440×900, and capture screenshots + demo MP4 video.

## Stack
- **Next.js (App Router) + TypeScript**: Fast full-stack routes for live Polymarket proxying and strict typing.
- **Bun**: Runtime, package manager (with `minimumReleaseAge = 259200`), and `bun test` runner.
- **Tailwind CSS + Minimalist shadcn/ui**: Clean dark token system and accessible primitives without bloat.
- **Custom SVG**: Crisp, zero-dependency Monte Carlo fan chart and orderbook depth visualization.

## Deferred Items
- Historical price/odds time-series charts (requires separate CLOB history polling and adds chart clutter).
- Multi-outcome (3+ way) Dutching arbitrage calculator (binary markets cover >90% of Polymarket volume).
- Live WebSocket streaming orderbooks (HTTP polling + manual `R` refresh keeps architecture simple and reliable).
