# Pool Lens — API notes

Working notes for the CoinGecko Onchain data used by Pool Lens. The server is the
only place that talks to CoinGecko; the browser only uses `/api` and `/ws`.

## Configuration

Defined in `server/config.ts`:

| Variable | Default | Notes |
| --- | --- | --- |
| `CG_API_KEY` | empty | Server-side only. Never expose to the client. |
| `CG_BASE_URL` | `https://pro-api.coingecko.com/api/v3` | Pro API base. |
| `CG_WS_URL` | `wss://stream.coingecko.com/v1` | Onchain stream endpoint. |
| `PORT` | `8787` | Also used by the Vite proxy. |
| `CACHE_SECONDS` | `12` | In-memory route cache TTL. |
| `USE_FIXTURES` | `0` | `1` forces recorded fixtures. |
| `DEMO_POOL` | SOL/USDC pool | Fallback pool for the scan screen. |

REST authentication uses the header:

```http
x-cg-pro-api-key: <CG_API_KEY>
```

The WebSocket uses the query parameter:

```text
wss://stream.coingecko.com/v1?x_cg_pro_api_key=<CG_API_KEY>
```

## Confirmed REST endpoints

Base path: `/onchain/networks/solana`.

### Trending pools

```http
GET /onchain/networks/solana/trending_pools
  ?include=base_token,quote_token,dex
  &duration=24h
  &page=1
```

Returns `{ data: PoolResource[], included: TokenResource[] }`. Pool attributes
include `address`, `name`, `base_token_price_usd`, `price_change_percentage.h24`,
`reserve_in_usd`, `volume_usd.h24`, `pool_created_at`, and relationships for
`base_token`, `quote_token`, and `dex`.

### Top pools

```http
GET /onchain/networks/solana/pools
  ?include=base_token,quote_token,dex
  &sort=h24_volume_usd_desc
  &page=1
```

### Search

```http
GET /onchain/search/pools
  ?query=bonk
  &network=solana
  &include=base_token,quote_token,dex
  &page=1
```

### Pool detail

```http
GET /onchain/networks/solana/pools/{address}
  ?include=base_token,quote_token,dex
```

Adds `fdv_usd` and `market_cap_usd` compared with the list resource.

### OHLCV

```http
GET /onchain/networks/solana/pools/{address}/ohlcv/{timeframe}
  ?aggregate=1
  &limit=168
  &currency=usd
  &include_empty_intervals=true
```

- `timeframe` is `minute`, `hour`, or `day`. The app uses:

  | Range | Timeframe | Aggregate | Limit |
  | --- | --- | --- | --- |
  | 1H | `minute` | 1 | 60 |
  | 6H | `minute` | 5 | 72 |
  | 24H | `minute` | 15 | 96 |
  | 7D | `hour` | 1 | 168 |
- `include_empty_intervals=true` keeps gaps visible.
- The API returns newest-first `[timestamp, open, high, low, close, volume]`
  rows. The server sorts ascending before returning to the client.

### Trades

```http
GET /onchain/networks/solana/pools/{address}/trades
  ?trading_period=7d
  &trade_volume_in_usd_greater_than=0
  &per_page=300
```

Gotchas:

- `trading_period` accepts **`1d`, `7d`, or `30d` only** — not `24h`.
- Rows include `block_timestamp`, `kind`, `price_from_in_usd`,
  `price_to_in_usd`, `volume_in_usd`, and `is_anomalous`.
- The server drops rows with zero price or volume and separates anomalous trades
  from the evidence buckets.

### Multiple pools

```http
GET /onchain/networks/solana/pools/multi/{address1,address2,address3}
  ?include=base_token,quote_token,dex
```

Used for compare and quote refreshes.

## WebSocket

Endpoint:

```text
wss://stream.coingecko.com/v1?x_cg_pro_api_key=<CG_API_KEY>
```

### Subscribe

```json
{
  "command": "subscribe",
  "identifier": "{\"channel\":\"OnchainTrade\"}"
}
```

The server waits for `confirm_subscription` before managing pools.

### Set and unset pools

```json
{
  "command": "message",
  "identifier": "{\"channel\":\"OnchainTrade\"}",
  "data": "{\"network_id:pool_addresses\":[\"solana:<pool-address>\"],\"action\":\"set_pools\"}"
}
```

Use `"action":"unset_pools"` to remove pools. The identifier must match the
subscribed channel exactly.

### Trade message

```json
{
  "c": "G2",
  "pa": "<pool-address>",
  "pu": 0.00163267,
  "vo": 12.34,
  "ty": "b",
  "t": 1797146856000
}
```

- `c: "G2"` identifies an OnchainTrade message.
- `pa` is the pool address, `pu` the price in USD, `vo` the volume in USD.
- `ty` is `b` for buy, `s` for sell.
- `t` is a millisecond timestamp.
- The stream also sends `ping`, `welcome`, and `code: 3000` messages. The proxy
  ignores those except for keeping the connection alive.

## Server behaviour

- **Single upstream connection.** `server/stream.ts` owns one CoinGecko stream
  and fans messages out to browser clients subscribed to each pool.
- **Browser protocol.** Clients send `{ type: "subscribe", pools: [...] }` and
  receive `hello`, `status`, and `trade` messages.
- **Throttling.** Browser trade updates are batched and flushed at most every
  250ms (four UI updates per second).
- **Downtime.** After 30 seconds without a connection, the client switches to a
  `delayed` state and polls `/api/quotes` every 15 seconds.
- **Cache.** REST responses are cached in memory for `CACHE_SECONDS`. `quotes`
  and `compare` use a shorter cache internally.
- **Fallback.** Any failed live REST call falls back to a recorded fixture when
  one exists and labels the response `source: "fixture"`. The UI shows a warning
  strip when fixture data is used.
- **Timeouts.** REST calls abort after 15 seconds.

## Fixtures

Fixtures live in `server/fixtures/`. Keys are deterministic:

```text
trending
top_pools
search_<query>
pool_<address>
sparkline_<address>
ohlcv_<address>_<range>
trades_<address>
quotes_<sorted-addresses>
compare_<sorted-addresses>_<range>
```

Refresh them with:

```bash
npm run record:fixtures
```

This requires a valid `CG_API_KEY`.

## Implementation map

| Concern | File |
| --- | --- |
| CoinGecko HTTP wrapper and normalizers | `server/cg.ts` |
| In-memory cache | `server/cache.ts` |
| Simulation math and trade evidence | `server/simulate.ts` |
| Upstream WebSocket and fan-out | `server/stream.ts` |
| Express routes | `server/index.ts` |
| URL parsing and address validation | `shared/solana.ts` |
| Impact math, buckets, projection | `shared/impact.ts` |

## Security notes

- Do not move `CG_API_KEY` into Vite variables or client code.
- Do not log request URLs containing the WebSocket key.
- Keep `USE_FIXTURES=1` available for demos where the network or API is
  unreliable, and label fixture data in the UI.
