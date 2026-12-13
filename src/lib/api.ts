import type {
  ChartRange,
  CompareResponse,
  BacktestResponse,
  HealthResponse,
  OhlcvPoint,
  OhlcvResponse,
  PoolDetail,
  QuotesResponse,
  SearchResponse,
  SimulationResult,
  TrendResponse,
} from '@shared/types';

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal, headers: { accept: 'application/json' } });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) message = body.error;
    } catch {
      /* not json */
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

const qs = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue;
    search.set(key, String(value));
  }
  return search.toString();
};

export const api = {
  trending: (signal?: AbortSignal) => getJson<TrendResponse>('/api/trending', signal),
  search: (query: string, signal?: AbortSignal) =>
    getJson<SearchResponse>(`/api/search?${qs({ q: query })}`, signal),
  pool: (address: string, signal?: AbortSignal) =>
    getJson<PoolDetail & { source: 'live' | 'fixture' }>(`/api/pool/${address}`, signal),
  ohlcv: (address: string, range: ChartRange, signal?: AbortSignal) =>
    getJson<OhlcvResponse>(`/api/ohlcv?${qs({ pool: address, range })}`, signal),
  sparkline: (address: string, signal?: AbortSignal) =>
    getJson<{ pool: string; values: number[]; source: 'live' | 'fixture' }>(
      `/api/sparkline?${qs({ pool: address })}`,
      signal,
    ),
  simulate: (address: string, size: number, signal?: AbortSignal) =>
    getJson<SimulationResult>(`/api/simulate?${qs({ pool: address, size })}`, signal),
  quotes: (pools: string[], signal?: AbortSignal) =>
    getJson<QuotesResponse>(`/api/quotes?${qs({ pools: pools.join(',') })}`, signal),
  compare: (pools: string[], range: ChartRange, signal?: AbortSignal) =>
    getJson<CompareResponse>(
      `/api/compare?${qs({ pools: pools.join(','), range })}`,
      signal,
    ),
  backtest: (address: string, signal?: AbortSignal) =>
    getJson<BacktestResponse>(`/api/backtest?${qs({ pool: address })}`, signal),
  health: (signal?: AbortSignal) => getJson<HealthResponse>('/api/health', signal),
};

export type { OhlcvPoint };
