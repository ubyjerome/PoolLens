export type VerdictTone = 'good' | 'warn' | 'bad';

export interface TokenInfo {
  address: string;
  name: string;
  symbol: string;
  imageUrl?: string | null;
}

export interface PoolSummary {
  address: string;
  name: string;
  dex: string;
  network: 'solana';
  priceUsd: number | null;
  change24h: number | null;
  reserveUsd: number | null;
  volume24hUsd: number | null;
  createdAt: string | null;
  baseToken?: TokenInfo | null;
  quoteToken?: TokenInfo | null;
  sparkline?: number[];
  updatedAt: string;
}

export interface PoolDetail extends PoolSummary {
  fdvUsd: number | null;
  marketCapUsd: number | null;
}

export interface OhlcvPoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type ChartRange = '1H' | '6H' | '24H' | '7D';

export interface ImpactBucket {
  bucket: string;
  samples: number;
  medianImpactPct: number | null;
  modelImpactPct: number | null;
  representativeSizeUsd: number | null;
}

export interface DataWarning {
  code: 'high-turnover' | 'new-pool' | 'small-pool' | 'concentrated-fee';
  text: string;
}

export interface SimulationResult {
  input: {
    poolAddress: string;
    amountUsd: number;
  };
  pool: {
    address: string;
    name: string;
    dex: string;
    priceUsd: number | null;
    reserveUsd: number;
    volume24hUsd: number;
    createdAt: string | null;
    updatedAt: string;
  };
  method: 'constant-product';
  verdict: {
    tone: VerdictTone;
    impactPct: number;
    headline: string;
    meaning: string;
  };
  limits: {
    under2pct: number;
    under5pct: number;
  };
  exit: {
    hours: number;
    note: string;
  };
  warnings: DataWarning[];
  curve: ImpactBucket[];
  tradeNote: {
    count: number;
    from: string | null;
    to: string | null;
    lookback: '7d';
    minimumSamples: number;
  };
  generatedAt: string;
  source: 'live' | 'fixture';
}

export interface TrendResponse {
  pools: PoolSummary[];
  source: 'live' | 'fixture';
  updatedAt: string;
}

export interface SearchResponse {
  pools: PoolSummary[];
  source: 'live' | 'fixture';
}

export interface OhlcvResponse {
  pool: string;
  range: ChartRange;
  points: OhlcvPoint[];
  source: 'live' | 'fixture';
  updatedAt: string;
}

export interface Quote {
  address: string;
  priceUsd: number | null;
  change24h: number | null;
  reserveUsd: number | null;
  volume24hUsd: number | null;
  updatedAt: string;
}

export interface QuotesResponse {
  quotes: Quote[];
  source: 'live' | 'fixture';
}

export interface CompareSeries {
  address: string;
  name: string;
  baseValue: number | null;
  points: { time: number; value: number }[];
}

export interface CompareResponse {
  range: ChartRange;
  series: CompareSeries[];
  source: 'live' | 'fixture';
  updatedAt: string;
}

export interface HealthResponse {
  ok: boolean;
  wsConnected: boolean;
  mode: 'live' | 'fixtures';
  cacheSeconds: number;
  lastWsMessageAt: string | null;
  uptimeSeconds: number;
}

export interface WsStatusMessage {
  type: 'status';
  connected: boolean;
  mode: 'live' | 'fixtures';
}

export interface WsTradeMessage {
  type: 'trade';
  pool: string;
  priceUsd: number | null;
  volumeUsd: number | null;
  kind: 'buy' | 'sell' | null;
  at: number;
}

export interface WsHelloMessage {
  type: 'hello';
  connected: boolean;
  mode: 'live' | 'fixtures';
}

export type WsServerMessage = WsStatusMessage | WsTradeMessage | WsHelloMessage;

export type WsClientMessage =
  | { type: 'subscribe'; pools: string[] }
  | { type: 'ping' };

export interface BacktestResponse {
  pool: string;
  fetchedAt: string;
  source: 'live' | 'fixture';
  insufficient: boolean;
  sampleSize: number;
  meanAbsError: number | null;
  medianError: number | null;
  firstTradeTime: string | null;
  lastTradeTime: string | null;
  reserveUsedUsd: number | null;
  highTurnover: boolean;
}
