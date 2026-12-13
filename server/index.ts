import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config';
import { cached } from './cache';
import { getOhlcv, getPoolDetail, getTrades, multiPools, searchPools, sparkline, topPools, trendingPools, UpstreamError } from './cg';
import { buildSimulation } from './simulate';
import { attachStreamServer, getStreamHealth } from './stream';
import { isValidSolanaAddress } from '../shared/solana';
import type { BacktestResponse, ChartRange, CompareResponse, HealthResponse, QuotesResponse, SearchResponse, TrendResponse } from '../shared/types';
import { backtestModel } from '../shared/impact';

const app = express();
const server = http.createServer(app);
const TTL = config.cacheSeconds;
const RANGES: ChartRange[] = ['1H', '6H', '24H', '7D'];

app.disable('x-powered-by');
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

function fail(res: express.Response, status: number, message: string) {
  res.status(status).json({ error: message });
}

function readPool(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return isValidSolanaAddress(value) ? value : null;
}

app.get('/api/health', (_req, res) => {
  const stream = getStreamHealth();
  const body: HealthResponse = {
    ok: true,
    wsConnected: stream.wsConnected,
    mode: stream.mode,
    cacheSeconds: TTL,
    lastWsMessageAt: stream.lastWsMessageAt,
    uptimeSeconds: stream.uptimeSeconds,
  };
  res.json(body);
});

app.get('/api/trending', async (_req, res) => {
  try {
    const data = await cached('route:trending', TTL, async () => {
      const trending = await trendingPools();
      const pools = trending.json.slice(0, 8);
      if (pools.length < 5) {
        const top = await topPools();
        for (const pool of top.json) {
          if (pools.length >= 8) break;
          if (!pools.some((p) => p.address === pool.address)) pools.push(pool);
        }
      }
      return { pools, source: trending.source } as TrendResponse;
    });
    res.json(data);
  } catch (error) {
    handleError(res, error, 'Could not load trending pools right now.');
  }
});

app.get('/api/search', async (req, res) => {
  const query = String(req.query.q ?? '').trim();
  if (query.length < 1) return fail(res, 400, 'Type a token pair or symbol to search.');
  if (query.length > 80) return fail(res, 400, 'That search is too long.');
  try {
    const data = await cached(`route:search:${query.toLowerCase()}`, TTL, async () => {
      const result = await searchPools(query);
      return {
        pools: result.json.slice(0, 12),
        source: result.source,
      } as SearchResponse;
    });
    res.json(data);
  } catch (error) {
    handleError(res, error, 'Search is unavailable right now. Try a pool link instead.');
  }
});

app.get('/api/pool/:address', async (req, res) => {
  const address = readPool(req.params.address);
  if (!address) return fail(res, 400, 'That does not look like a valid Solana pool address.');
  try {
    const data = await cached(`route:pool:${address}`, TTL, async () => getPoolDetail(address));
    res.json({ ...data.json, source: data.source });
  } catch (error) {
    handleError(res, error, 'Could not load that pool right now.');
  }
});

app.get('/api/ohlcv', async (req, res) => {
  const address = readPool(req.query.pool);
  const range = String(req.query.range ?? '24H') as ChartRange;
  if (!address) return fail(res, 400, 'A valid pool address is required.');
  if (!RANGES.includes(range)) return fail(res, 400, 'Range must be one of 1H, 6H, 24H or 7D.');
  try {
    const data = await cached(`route:ohlcv:${address}:${range}`, TTL, async () => {
      const result = await getOhlcv(address, range);
      return {
        pool: address,
        range,
        points: result.json,
        source: result.source,
        updatedAt: new Date().toISOString(),
      };
    });
    res.json(data);
  } catch (error) {
    handleError(res, error, 'Could not load the price chart for that pool.');
  }
});

app.get('/api/sparkline', async (req, res) => {
  const address = readPool(req.query.pool);
  if (!address) return fail(res, 400, 'A valid pool address is required.');
  try {
    const data = await cached(`route:sparkline:${address}`, TTL, async () => {
      const result = await sparkline(address);
      return { pool: address, values: result.json, source: result.source };
    });
    res.json(data);
  } catch (error) {
    handleError(res, error, 'Could not load the mini chart for that pool.');
  }
});

app.get('/api/simulate', async (req, res) => {
  const address = readPool(req.query.pool);
  const size = Number(req.query.size);
  if (!address) return fail(res, 400, 'That does not look like a Solana pool address.');
  if (!(size >= 1 && size <= 10_000_000)) {
    return fail(res, 400, 'Enter a sale size between $1 and $10,000,000.');
  }
  try {
    const data = await cached(`route:simulate:${address}:${size}`, TTL, async () =>
      buildSimulation(address, size),
    );
    res.json(data);
  } catch (error) {
    handleError(res, error, 'Could not build an exit estimate for that pool.');
  }
});

app.get('/api/backtest', async (req, res) => {
  const address = readPool(req.query.pool);
  if (!address) return fail(res, 400, 'That does not look like a Solana pool address.');
  try {
    const data = await cached(`route:backtest:${address}`, 60, async (): Promise<BacktestResponse> => {
      const [poolResult, tradesResult] = await Promise.all([
        getPoolDetail(address),
        getTrades(address),
      ]);
      const reserve = poolResult.json.reserveUsd ?? 0;
      const volume24h = poolResult.json.volume24hUsd ?? 0;
      const highTurnover = reserve > 0 && volume24h / reserve > 20;
      const result = backtestModel(tradesResult.json.slice(0, 300), reserve);
      const source = poolResult.source === 'fixture' || tradesResult.source === 'fixture' ? 'fixture' : 'live';
      const fetchedAt = new Date().toISOString();
      if (result.insufficient) {
        return {
          pool: address,
          fetchedAt,
          source,
          insufficient: true,
          sampleSize: result.sampleSize,
          meanAbsError: null,
          medianError: null,
          firstTradeTime: null,
          lastTradeTime: null,
          reserveUsedUsd: reserve,
          highTurnover,
        };
      }
      return {
        pool: address,
        fetchedAt,
        source,
        insufficient: false,
        sampleSize: result.sampleSize,
        meanAbsError: result.meanAbsError,
        medianError: result.medianError,
        firstTradeTime: result.firstTradeTime,
        lastTradeTime: result.lastTradeTime,
        reserveUsedUsd: result.reserveUsedUsd,
        highTurnover,
      };
    });
    res.json(data);
  } catch (error) {
    handleError(res, error, 'Could not check the model for that pool right now.');
  }
});

app.get('/api/quotes', async (req, res) => {
  const raw = String(req.query.pools ?? '');
  const pools = raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (pools.length === 0) return fail(res, 400, 'At least one pool is required.');
  if (pools.length > 8) return fail(res, 400, 'At most 8 pools per quote request.');
  if (pools.some((p) => !isValidSolanaAddress(p))) {
    return fail(res, 400, 'One of those pool addresses is not valid.');
  }
  try {
    const data = await cached(`route:quotes:${[...pools].sort().join(',')}`, TTL, async () => {
      const result = await multiPools(pools);
      const body: QuotesResponse = {
        quotes: result.json.map((pool) => ({
          address: pool.address,
          priceUsd: pool.priceUsd,
          change24h: pool.change24h,
          reserveUsd: pool.reserveUsd,
          volume24hUsd: pool.volume24hUsd,
          updatedAt: new Date().toISOString(),
        })),
        source: result.source,
      };
      return body;
    });
    res.json(data);
  } catch (error) {
    handleError(res, error, 'Could not load live quotes for those pools.');
  }
});

app.get('/api/compare', async (req, res) => {
  const raw = String(req.query.pools ?? '');
  const pools = raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const range = String(req.query.range ?? '24H') as ChartRange;
  if (pools.length === 0) return fail(res, 400, 'At least one pool is required.');
  if (pools.length > 6) return fail(res, 400, 'Compare at most 6 pools.');
  if (pools.some((p) => !isValidSolanaAddress(p))) {
    return fail(res, 400, 'One of those pool addresses is not valid.');
  }
  if (!RANGES.includes(range)) return fail(res, 400, 'Range must be one of 1H, 6H, 24H or 7D.');
  try {
    const data = await cached(`route:compare:${range}:${[...pools].sort().join(',')}`, TTL, async () => {
      const results = await Promise.all(
        pools.map(async (address) => {
          const [chart, detail] = await Promise.all([getOhlcv(address, range), getPoolDetail(address)]);
          const base = chart.json[0]?.close ?? null;
          return {
            address,
            name: detail.json.name,
            baseValue: base,
            points:
              base && base > 0
                ? chart.json.map((point) => ({
                    time: point.time,
                    value: Number((((point.close - base) / base) * 100).toFixed(4)),
                  }))
                : [],
            source: chart.source,
          };
        }),
      );
      const body: CompareResponse = {
        range,
        series: results.map(({ source: _source, ...rest }) => rest),
        source: results.some((r) => r.source === 'fixture') ? 'fixture' : 'live',
        updatedAt: new Date().toISOString(),
      };
      return body;
    });
    res.json(data);
  } catch (error) {
    handleError(res, error, 'Could not compare those pools right now.');
  }
});

function handleError(res: express.Response, error: unknown, fallback: string) {
  if (error instanceof UpstreamError) {
    console.error('[api]', error.message);
    return fail(res, error.status >= 400 && error.status < 600 ? error.status : 502, error.message);
  }
  console.error('[api] unexpected error', error);
  return fail(res, 500, fallback);
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(currentDir, '..', 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir, { maxAge: '1h', index: false }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use((_req, res) => fail(res, 404, 'Not found.'));

attachStreamServer(server);

server.listen(config.port, () => {
  console.log(`[api] listening on http://localhost:${config.port}`);
  console.log(`[api] data mode: ${config.fixturesMode ? 'fixtures (recorded)' : 'live'} | cache ${TTL}s`);
  if (!config.apiKey && !config.fixturesMode) {
    console.warn('[api] CG_API_KEY is not set. Add it to .env before loading live data.');
  }
});
