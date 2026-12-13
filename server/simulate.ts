import {
  estimateExitHours,
  estimateImpactPct,
  tradeImpactCurve,
  maxSaleForImpact,
  round,
  verdictForImpact,
} from '../shared/impact';
import type { DataWarning, SimulationResult } from '../shared/types';
import { getPoolDetail, getTrades, UpstreamError } from './cg';

const MIN_SAMPLES = 20;

function meaningFor(tone: 'good' | 'warn' | 'bad', amountUsd: number, impactPct: number): string {
  const amount = `$${Math.round(amountUsd).toLocaleString('en-US')}`;
  const pct = `${(impactPct * 100).toFixed(2)}%`;
  if (tone === 'good') {
    return `Selling about ${amount} would lower the price by an estimated ${pct}. That is a small move relative to the size of this pool. It is still an estimate based on pool depth, not a promise of the amount you would receive.`;
  }
  if (tone === 'warn') {
    return `Selling about ${amount} would lower the price by an estimated ${pct}. That is a noticeable move: the average price you receive would likely be below the price shown on the chart. Splitting the sale into smaller pieces would reduce the estimated impact.`;
  }
  return `Selling about ${amount} could lower the price by an estimated ${pct}. A move that large means the pool is thin compared with your sale. Splitting the amount or using a deeper pool would lower the estimate.`;
}

function buildWarnings(pool: {
  reserveUsd: number | null;
  volume24hUsd: number | null;
  createdAt: string | null;
}): DataWarning[] {
  const warnings: DataWarning[] = [];
  const reserve = pool.reserveUsd ?? 0;
  const volume = pool.volume24hUsd ?? 0;

  if (reserve > 0 && volume / reserve > 20) {
    warnings.push({
      code: 'high-turnover',
      text: 'This pool trades far more than the money sitting in it. That can happen when bots or very fast trading are active, so these estimates may be less dependable.',
    });
  }
  if (reserve > 0 && reserve < 50_000) {
    warnings.push({
      code: 'small-pool',
      text: 'This pool is small. Even modest sales can move the price a lot.',
    });
  }
  if (pool.createdAt && Date.now() - Date.parse(pool.createdAt) < 7 * 86_400_000) {
    warnings.push({
      code: 'new-pool',
      text: 'This pool is less than a week old. Prices and the money in the pool can change quickly.',
    });
  }
  return warnings;
}

export async function buildSimulation(
  poolAddress: string,
  amountUsd: number,
): Promise<SimulationResult> {
  const [poolResult, tradesResult] = await Promise.all([
    getPoolDetail(poolAddress),
    getTrades(poolAddress),
  ]);
  const pool = poolResult.json;
  const reserve = pool.reserveUsd ?? 0;
  if (!(reserve > 0)) {
    throw new UpstreamError(
      'This pool has no reported liquidity right now, so an exit estimate cannot be made.',
      422,
    );
  }

  const impact = estimateImpactPct(amountUsd, reserve);
  const verdict = verdictForImpact(impact);
  const volume24h = pool.volume24hUsd ?? 0;
  const hours = estimateExitHours(amountUsd, volume24h);

  const from = tradesResult.json[0]?.timestamp ?? null;
  const to = tradesResult.json.at(-1)?.timestamp ?? null;

  return {
    input: { poolAddress, amountUsd },
    pool: {
      address: pool.address,
      name: pool.name,
      dex: pool.dex,
      priceUsd: pool.priceUsd,
      reserveUsd: reserve,
      volume24hUsd: volume24h,
      createdAt: pool.createdAt,
      updatedAt: pool.updatedAt,
    },
    method: 'constant-product',
    verdict: {
      tone: verdict.tone,
      impactPct: round(impact, 6),
      headline: verdict.headline,
      meaning: meaningFor(verdict.tone, amountUsd, impact),
    },
    limits: {
      under2pct: maxSaleForImpact(0.02, reserve),
      under5pct: maxSaleForImpact(0.05, reserve),
    },
    exit: {
      hours: round(hours, 2),
      note: 'Assumes you sell about 10% of the pool\u2019s hourly trading volume.',
    },
    warnings: buildWarnings(pool),
    curve: tradeImpactCurve(tradesResult.json, MIN_SAMPLES, reserve),
    tradeNote: {
      count: tradesResult.json.length,
      from,
      to,
      lookback: '7d',
      minimumSamples: MIN_SAMPLES,
    },
    generatedAt: new Date().toISOString(),
    source: poolResult.source === 'fixture' || tradesResult.source === 'fixture' ? 'fixture' : 'live',
  };
}
