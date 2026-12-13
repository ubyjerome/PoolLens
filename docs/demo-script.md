# Pool Lens — demo script

A focused four-minute walkthrough for the CoinGecko Long Tail hackathon. The goal
is to show the problem, the reading, and the limits — not to tour every control.

## Before you present

1. Start the app and confirm both halves are healthy:

   ```bash
   npm run dev
   curl -s localhost:8787/api/health
   ```

   `mode` should be `live`. `wsConnected` can be `false` until the first viewer
   opens a pool, then it should turn `true`.

2. Open <http://localhost:5173> in a desktop browser at a comfortable width.
3. Hard-refresh the page so the latest build is loaded.
4. If the network is unreliable, start with fixtures instead:

   ```bash
   USE_FIXTURES=1 npm run dev
   ```

   Say “recorded data” when the fixture strip appears.

Backup pool:

```text
BEAT / SOL
12y22NrWKkEM7evms59xr8VFcBoLu1aqspmtv77DQXv2
https://www.geckoterminal.com/solana/pools/12y22NrWKkEM7evms59xr8VFcBoLu1aqspmtv77DQXv2
```

## 0:00 — The premise

Open the scan screen.

> “Most tools answer ‘what is this token worth right now?’ Pool Lens answers a
> different question: if you tried to leave, what would that cost you?”

Point at the headline and the “No wallet. No orders.” line.

> “This is a reading tool for the long tail of Solana pools, where the chart price
> and the exit price can be very different things.”

## 0:30 — Open a live pool

Click the **BEAT / SOL** card, or paste the pool URL into the search field.

While it loads, point out:

- the live price and 24h change,
- the pool’s liquidity and volume,
- the `Live` badge and “updated” timestamp,
- the disclaimer strip: educational estimate, not advice.

> “Everything here comes from CoinGecko’s GeckoTerminal on-chain data. Prices can
> update over WebSocket, and the app falls back to polling if the stream drops.”

## 1:00 — Read the exit

Use the amount card.

1. Pick **$500**.
2. Point at the verdict: `1.8%` estimated price impact, “manageable for this pool”.
3. Move the slider to **$5,000** and pause.

> “Same pool, ten times the size. The estimate gets worse. This is the part a
> chart price hides.”

Point at:

- **Time to sell** — how long the sale could take at ~10% of hourly flow.
- **Largest sale, small drop** — the size that keeps impact under 2% and 5%.
- The plain-English “What this means” card.

> “The number is a constant-product estimate of pool depth. It is not a quote, and
> it does not model fees, routing, or someone else selling at the same time.”

## 1:45 — Show the chart

Point at the price history and toggles.

- Toggle **Simulated** off and on.
- Point at the dashed path and the shaded 2% / 5% bands.
- Switch the range from **24H** to **1H**, then back.

> “The dashed line is an estimate of where the price could go if the sale were
> spread over the exit window. It is a projection, not a forecast.”

Hover the price chart briefly to show the crosshair and local timestamp.

## 2:15 — Advanced evidence

Click **Advanced** in the detail-level control.

> “Beginner mode hides the evidence. Advanced mode shows what actually happened
> after recent trades of different sizes.”

Point at the observed-moves bars:

> “We group recent trades by USD size and show the median move against the trader.
> Buckets with too few trades say ‘Not enough trades’ instead of inventing a
> number.”

Point at the data-quality flags:

> “The app also tells you when the pool is young or trading far more than the money
> sitting in it. Those are reasons to trust the estimate less.”

## 3:00 — Compare

Scroll to **04 / Compare**.

1. Click **Add pair**.
2. Add **CONCENTRIC / SOL** (or another pool from the list).
3. Point at the normalized chart: every line starts at 0%.
4. Point at the table: price, 24h change, liquidity, volume, and the reference row.
5. Mention that the tray persists in the browser and holds up to four pools.

> “The pool you opened stays fixed as the reference, so you can see which one
> actually has the liquidity to let you out.”

## 3:40 — Close on the limits

Open **About**, or stay on the analyze screen.

> “Pool Lens is deliberately narrow: no wallet, no transaction, no buy or sell
> signal. It takes one question — how hard is it to get out? — and answers it with
> the math, the data source, and the caveats in view.”

End on the attribution and disclaimer:

> “On-chain data by GeckoTerminal and CoinGecko. Educational estimate, not
> financial advice.”

## If something goes wrong

- **Live badge says Connecting:** wait a few seconds. If it stays, check
  `curl localhost:8787/api/health`. The REST data and simulation still work.
- **Fixture warning strip appears:** acknowledge it. “This is recorded data we
  keep for demos; the live API is unavailable right now.”
- **Search returns nothing:** paste the full GeckoTerminal URL instead of a
  symbol, or use the backup pool above.
- **A number looks wrong:** do not defend it. Point at the “not a quote” label and
  the data-quality flags. The product is about showing uncertainty, not hiding it.

## Lines to avoid

Do not say “guaranteed”, “safe”, “buy now”, “sell now”, “scam”, or “rug pull”.
Do not imply Pool Lens predicts prices or executes trades.
