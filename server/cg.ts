import { config } from './config';
import { readFixture } from './fixtures';
import type { ChartRange, OhlcvPoint, PoolDetail, PoolSummary } from '../shared/types';
import type { RawTrade } from '../shared/impact';

export interface CgResult<T> {
  json: T;
  source: 'live' | 'fixture';
}

export class UpstreamError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

export async function cgRequest<T>(
  path: string,
  params: Record<string, string | number | boolean> = {},
): Promise<T> {
  if (!config.apiKey) {
    throw new UpstreamError('No CoinGecko API key is configured on the server.', 503);
  }
  const url = new URL(`${config.baseUrl}${path}`);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    url.searchParams.set(key, String(value));
  }
  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        'x-cg-pro-api-key': config.apiKey,
        accept: 'application/json',
      },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    throw new UpstreamError(
      `CoinGecko did not respond: ${error instanceof Error ? error.message : 'network error'}`,
    );
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new UpstreamError(`CoinGecko responded ${res.status}. ${body.slice(0, 180)}`, res.status);
  }
  return (await res.json()) as T;
}

/**
 * Live fetch with fixture fallback. If USE_FIXTURES is on, fixtures are the
 * only source. If a live call fails, a recorded fixture keeps the demo usable.
 */
export async function cgWithFallback<T>(
  fixtureKey: string,
  path: string,
  params: Record<string, string | number | boolean> = {},
): Promise<CgResult<T> | null> {
  if (config.fixturesMode) {
    const fixture = await readFixture<T>(fixtureKey);
    return fixture ? { json: fixture, source: 'fixture' } : null;
  }
  try {
    const json = await cgRequest<T>(path, params);
    return { json, source: 'live' };
  } catch (error) {
    const fixture = await readFixture<T>(fixtureKey);
    if (fixture) {
      console.warn(
        `[cg] live request failed (${fixtureKey}), serving recorded fixture:`,
        error instanceof Error ? error.message : error,
      );
      return { json: fixture, source: 'fixture' };
    }
    throw error;
  }
}

export interface CgIncludedResource {
  id: string;
  type: string;
  attributes: {
    address?: string;
    name?: string;
    symbol?: string;
    image_url?: string | null;
    decimals?: number;
  };
}

export interface CgPoolResource {
  id: string;
  type: string;
  attributes: Record<string, any>;
  relationships?: Record<string, { data?: { id?: string; type?: string } }>;
}

export interface CgPoolListResponse {
  data: CgPoolResource[];
  included?: CgIncludedResource[];
}

export interface CgPoolResponse {
  data: CgPoolResource;
  included?: CgIncludedResource[];
}

export interface CgOhlcvResponse {
  data: {
    id: string;
    type: string;
    attributes: {
      ohlcv_list: number[][];
    };
  };
  meta?: unknown;
}

export interface CgTradesResponse {
  data: {
    id: string;
    type: string;
    attributes: {
      block_timestamp: string;
      kind: string;
      price_from_in_usd: string;
      price_to_in_usd: string;
      volume_in_usd: string;
      is_anomalous: boolean;
    };
  }[];
  meta?: { next_cursor?: string | null };
}

export function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function tokenMap(included?: CgIncludedResource[]) {
  const map = new Map<string, CgIncludedResource>();
  for (const item of included ?? []) map.set(item.id, item);
  return map;
}

function tokenId(resource: CgPoolResource, side: 'base_token' | 'quote_token'): string | null {
  return resource.relationships?.[side]?.data?.id ?? null;
}

export function normalizePool(
  resource: CgPoolResource,
  included?: CgIncludedResource[],
): PoolSummary {
  const a = resource.attributes ?? {};
  const tokens = tokenMap(included);
  const base = tokenId(resource, 'base_token');
  const quote = tokenId(resource, 'quote_token');
  const baseToken = base ? tokens.get(base) : undefined;
  const quoteToken = quote ? tokens.get(quote) : undefined;
  return {
    address: String(a.address ?? resource.id.replace(/^solana_/, '')),
    name: String(a.name ?? 'Unknown pool'),
    dex: String(resource.relationships?.dex?.data?.id ?? a.dex_id ?? 'unknown'),
    network: 'solana',
    priceUsd: toNumber(a.base_token_price_usd),
    change24h: toNumber(a.price_change_percentage?.h24),
    reserveUsd: toNumber(a.reserve_in_usd),
    volume24hUsd: toNumber(a.volume_usd?.h24),
    createdAt: a.pool_created_at ?? null,
    baseToken: baseToken
      ? {
          address: String(baseToken.attributes.address ?? ''),
          name: String(baseToken.attributes.name ?? ''),
          symbol: String(baseToken.attributes.symbol ?? ''),
          imageUrl: baseToken.attributes.image_url ?? null,
        }
      : null,
    quoteToken: quoteToken
      ? {
          address: String(quoteToken.attributes.address ?? ''),
          name: String(quoteToken.attributes.name ?? ''),
          symbol: String(quoteToken.attributes.symbol ?? ''),
          imageUrl: quoteToken.attributes.image_url ?? null,
        }
      : null,
    updatedAt: new Date().toISOString(),
  };
}

export function normalizePoolDetail(
  resource: CgPoolResource,
  included?: CgIncludedResource[],
): PoolDetail {
  const summary = normalizePool(resource, included);
  return {
    ...summary,
    fdvUsd: toNumber(resource.attributes.fdv_usd),
    marketCapUsd: toNumber(resource.attributes.market_cap_usd),
  };
}

export function normalizeTrades(response: CgTradesResponse): RawTrade[] {
  return (response.data ?? [])
    .map((row) => {
      const a = row.attributes;
      const kind: 'buy' | 'sell' = a.kind === 'sell' ? 'sell' : 'buy';
      // price_from_in_usd is the FROM token's price (quote token on buys), so
      // the pair (base) token price is price_from on sells, price_to on buys.
      const pairPrice = kind === 'sell' ? a.price_from_in_usd : a.price_to_in_usd;
      return {
        timestamp: a.block_timestamp,
        kind,
        priceUsd: toNumber(pairPrice) ?? 0,
        volumeUsd: toNumber(a.volume_in_usd) ?? 0,
        anomalous: Boolean(a.is_anomalous),
      };
    })
    .filter((t) => t.priceUsd > 0 && t.volumeUsd > 0);
}

export function normalizeOhlcv(response: CgOhlcvResponse): OhlcvPoint[] {
  const list = response.data?.attributes?.ohlcv_list ?? [];
  return list
    .map((row) => ({
      time: Number(row[0]),
      open: Number(row[1]),
      high: Number(row[2]),
      low: Number(row[3]),
      close: Number(row[4]),
      volume: Number(row[5]),
    }))
    .filter(
      (p) =>
        Number.isFinite(p.time) &&
        Number.isFinite(p.close) &&
        p.close > 0 &&
        Number.isFinite(p.open),
    )
    .sort((a, b) => a.time - b.time);
}

export const RANGE_CONFIG: Record<
  ChartRange,
  { timeframe: 'minute' | 'hour' | 'day'; aggregate: number; limit: number }
> = {
  '1H': { timeframe: 'minute', aggregate: 1, limit: 60 },
  '6H': { timeframe: 'minute', aggregate: 5, limit: 72 },
  '24H': { timeframe: 'minute', aggregate: 15, limit: 96 },
  '7D': { timeframe: 'hour', aggregate: 1, limit: 168 },
};

export async function getPoolDetail(address: string): Promise<CgResult<PoolDetail>> {
  const result = await cgWithFallback<CgPoolResponse>(`pool_${address}`, `/onchain/networks/solana/pools/${address}`, {
    include: 'base_token,quote_token,dex',
  });
  if (!result) throw new UpstreamError('No recorded data for that pool.', 404);
  return { json: normalizePoolDetail(result.json.data, result.json.included), source: result.source };
}

export async function getOhlcv(
  address: string,
  range: ChartRange,
): Promise<CgResult<OhlcvPoint[]>> {
  const cfg = RANGE_CONFIG[range];
  const result = await cgWithFallback<CgOhlcvResponse>(
    `ohlcv_${address}_${range}`,
    `/onchain/networks/solana/pools/${address}/ohlcv/${cfg.timeframe}`,
    {
      aggregate: cfg.aggregate,
      limit: cfg.limit,
      currency: 'usd',
      include_empty_intervals: true,
    },
  );
  if (!result) throw new UpstreamError('No recorded chart data for that pool.', 404);
  return { json: normalizeOhlcv(result.json), source: result.source };
}

export async function getTrades(address: string): Promise<CgResult<RawTrade[]>> {
  const result = await cgWithFallback<CgTradesResponse>(
    `trades_${address}`,
    `/onchain/networks/solana/pools/${address}/trades`,
    {
      trading_period: '7d',
      trade_volume_in_usd_greater_than: 0,
      per_page: 300,
    },
  );
  if (!result) throw new UpstreamError('No recorded trade data for that pool.', 404);
  return { json: normalizeTrades(result.json), source: result.source };
}

export async function searchPools(query: string): Promise<CgResult<PoolSummary[]>> {
  const result = await cgWithFallback<CgPoolListResponse>(`search_${query}`, '/onchain/search/pools', {
    query,
    network: 'solana',
    include: 'base_token,quote_token,dex',
  });
  if (!result) {
    return {
      json: [],
      source: 'fixture',
    } satisfies CgResult<PoolSummary[]>;
  }
  return {
    json: (result.json.data ?? []).map((p) => normalizePool(p, result.json.included)),
    source: result.source,
  };
}

export async function trendingPools(): Promise<CgResult<PoolSummary[]>> {
  const result = await cgWithFallback<CgPoolListResponse>('trending', '/onchain/networks/solana/trending_pools', {
    include: 'base_token,quote_token,dex',
    duration: '24h',
    page: 1,
  });
  if (!result) {
    return {
      json: [],
      source: 'fixture',
    } satisfies CgResult<PoolSummary[]>;
  }
  return {
    json: (result.json.data ?? []).map((p) => normalizePool(p, result.json.included)),
    source: result.source,
  };
}

export async function topPools(): Promise<CgResult<PoolSummary[]>> {
  const result = await cgWithFallback<CgPoolListResponse>('top_pools', '/onchain/networks/solana/pools', {
    include: 'base_token,quote_token,dex',
    sort: 'h24_volume_usd_desc',
    page: 1,
  });
  if (!result) {
    return { json: [], source: 'fixture' } satisfies CgResult<PoolSummary[]>;
  }
  return {
    json: (result.json.data ?? []).map((p) => normalizePool(p, result.json.included)),
    source: result.source,
  };
}

export async function multiPools(addresses: string[]): Promise<CgResult<PoolSummary[]>> {
  const key = [...addresses].sort().join(',');
  const result = await cgWithFallback<CgPoolListResponse>(
    `quotes_${key}`,
    `/onchain/networks/solana/pools/multi/${addresses.join(',')}`,
  );
  if (!result) throw new UpstreamError('No recorded quote data for those pools.', 404);
  return {
    json: (result.json.data ?? []).map((p) => normalizePool(p)),
    source: result.source,
  };
}


export async function sparkline(
  address: string,
): Promise<CgResult<number[]>> {
  const result = await cgWithFallback<CgOhlcvResponse>(
    `sparkline_${address}`,
    `/onchain/networks/solana/pools/${address}/ohlcv/minute`,
    {
      aggregate: 15,
      limit: 96,
      currency: 'usd',
      include_empty_intervals: true,
    },
  );
  if (!result) return { json: [], source: 'fixture' };
  const points = normalizeOhlcv(result.json);
  const closes = points.map((p) => p.close);
  return { json: downsample(closes, 48), source: result.source };
}

function downsample(values: number[], target: number): number[] {
  if (values.length <= target) return values;
  const step = values.length / target;
  const out: number[] = [];
  for (let i = 0; i < target; i++) out.push(values[Math.min(values.length - 1, Math.floor(i * step))]);
  return out;
}
