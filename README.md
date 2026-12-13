# Pool Lens

**See how hard it could be to leave a Solana pool before you trade.**

Pool Lens is an exit-liquidity reading tool for Solana pools. Paste a GeckoTerminal
link or search a pair, choose a sale size, and see how much the price could move
against you, how long the exit could take, and what that means in plain English.

No wallet. No orders. Analysis only.

![Pool Lens scan screen](docs/screenshots/scan.png)

## The problem

A chart price is not an exit price. In thin, long-tail Solana pools the gap
between the two can be enormous, and the people most exposed to it are often the
least equipped to calculate it. Pool Lens makes that gap visible before a trade.

It is built for people who are curious about a pool, not for traders looking for
a signal. Every estimate is labelled, explained, and paired with its limits.

## What you can do

- **Scan** live Solana pools, search by symbol or name, or paste a
  GeckoTerminal/CoinGecko pool URL.
- **See the exit** for a chosen USD amount: estimated price impact, time to sell,
  and the largest sale that keeps impact under 2% or 5%.
- **Watch live price** updates over the OnchainTrade WebSocket, with an automatic
  polling fallback when the stream drops.
- **Share the verdict** as a link or a chart image with the estimate attached.
- **Go deeper** in Advanced mode: observed post-trade moves by trade size, more
  precise figures, and data-quality flags.

| Analyze |
| --- |
| ![Analyze screen](docs/screenshots/analyze.png) |

## How the estimate works

Pool reserves and trades come from CoinGecko's GeckoTerminal on-chain data. The
slippage estimate treats the pool as a constant-product market maker:

```text
impact = 1 - (1 + 2S / R)^-2

S = sale size
R = pool reserve on the sold side
```

The inverse gives the largest sale that keeps impact under a target. Exit time
assumes you can move roughly 10% of the pool's hourly volume without dominating
it. The dashed path on the chart spreads the sale across that window — a rough
projection, not a price forecast.

Observed moves come from recent non-anomalous trades, grouped into USD size
buckets. Buckets with fewer than 20 samples are shown as “Not enough trades”
rather than a misleading number.

Read the full method in the app's **About** page and in
[`docs/api-notes.md`](docs/api-notes.md).

## Data & live updates

- **REST:** CoinGecko Onchain API (Pro), through a server-side proxy. The API key
  never reaches the browser.
- **Live:** one upstream CoinGecko WebSocket connection, fanned out to browser
  clients by the app's server. Browser updates are throttled to four UI flushes
  per second.
- **Resilience:** a short server cache (~12s), automatic fixture fallback when the
  API is unavailable, and a polling fallback after 30 seconds of stream downtime.
- **Attribution:** on-chain data provided by GeckoTerminal / CoinGecko, shown
  wherever data appears.

Recorded fixtures keep the demo usable offline. Set `USE_FIXTURES=1` to force
them, or run `npm run record:fixtures` with a valid API key to refresh them.

## Stack

- React 18 + TypeScript + Vite
- Tailwind CSS, Framer Motion, TanStack Query, Zustand
- lightweight-charts
- Express + `ws` server, run with `tsx`
- Vitest for domain logic tests
- DM Sans + Hero Icons, with a custom token-and-lens mark

The backend owns the API key and the single upstream WebSocket. The frontend only
talks to `/api` and `/ws`.

## Run locally

Node 20 or newer is required.

```bash
git clone <your-repo-url>
cd poollens
npm install
cp .env.example .env
# add your CoinGecko API key to .env
npm run dev
```

Open <http://localhost:5173>. The API runs on <http://localhost:8787>, and Vite
proxies `/api` and `/ws` to it.

A CoinGecko plan that includes onchain OHLCV, trades, and WebSocket streaming is
needed for full live mode. Without one, fixture mode still demonstrates the UI
and math.

### Demo pool

```text
BEAT / SOL
12y22NrWKkEM7evms59xr8VFcBoLu1aqspmtv77DQXv2
```

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Run API and web client together |
| `npm run dev:server` | API + WebSocket proxy only |
| `npm run dev:client` | Vite client only |
| `npm run build` | Typecheck and build the production client |
| `npm start` | Serve the built client and API from one Node process |
| `npm test` | Run the Vitest suite |
| `npm run typecheck` | TypeScript project check |
| `npm run record:fixtures` | Re-record offline fixtures from the live API |

## Deploy

The app is a single Node web service: Express serves the built client from
`dist/` and exposes `/api` and `/ws`.

A Render blueprint is included in [`render.yaml`](render.yaml). Set
`CG_API_KEY` as a secret environment variable. The service uses Node 20+ and
starts with `npm start`.

Any Node host works: build with `npm ci && npm run build`, then run `npm start`
with `CG_API_KEY` set.

## API surface

| Route | Purpose |
| --- | --- |
| `GET /api/health` | API and stream status |
| `GET /api/trending` | Trending Solana pools |
| `GET /api/search?q=` | Pool search |
| `GET /api/pool/:address` | Pool detail |
| `GET /api/ohlcv?pool=&range=` | Price history |
| `GET /api/sparkline?pool=` | Compact price series |
| `GET /api/simulate?pool=&size=` | Exit estimate |
| `GET /api/quotes?pools=` | Latest prices |
| `GET /api/compare?pools=&range=` | Normalized comparison |
| `WS /ws` | Live trade fan-out |

## Limits

Pool Lens is an educational estimate, not financial advice, and not a quote.
Constant-product math ignores fees, priority fees, routing, MEV, and simultaneous
trades. Live prices can be stale or missing for very new pools. Long-tail tokens
can lose most of their value quickly.

## Attribution

On-chain data provided by [GeckoTerminal](https://www.geckoterminal.com) /
[CoinGecko](https://www.coingecko.com/en/api/onchain). Pool Lens is not affiliated
with CoinGecko, GeckoTerminal, or Solana Labs.
