import type { ImpactBucket, VerdictTone } from './types';

/**
 * Constant-product (x*y=k) price impact for a market sell.
 *
 * Assumes the pool holds half of its reported USD liquidity on the quote side.
 * For a sale of S USD into a reserve R:
 *   priceAfter / priceBefore = (1 + 2S/R)^-2
 * so the drop is 1 - (1 + 2S/R)^-2.
 *
 * This is an approximation. It ignores fees, concentrated liquidity and the
 * shape of the actual pool. It is a teaching estimate, not a quote.
 */
export function estimateImpactPct(amountUsd: number, reserveUsd: number): number {
  if (!Number.isFinite(amountUsd) || !Number.isFinite(reserveUsd)) return 1;
  if (amountUsd <= 0) return 0;
  if (reserveUsd <= 0) return 1;
  const ratio = (2 * amountUsd) / reserveUsd;
  const remaining = 1 / (1 + ratio) ** 2;
  return clamp(1 - remaining, 0, 1);
}

/** Largest sale whose constant-product impact stays at or below `target` (fraction, e.g. 0.02). */
export function maxSaleForImpact(target: number, reserveUsd: number): number {
  if (!(reserveUsd > 0)) return 0;
  const t = clamp(target, 0, 0.999999);
  const factor = 1 / Math.sqrt(1 - t) - 1;
  return (reserveUsd / 2) * factor;
}

export function verdictForImpact(impactPct: number): { tone: VerdictTone; headline: string } {
  if (impactPct > 0.05) {
    return {
      tone: 'bad',
      headline: 'This sale is large for this pool',
    };
  }
  if (impactPct > 0.02) {
    return {
      tone: 'warn',
      headline: 'This sale could move the price noticeably',
    };
  }
  return {
    tone: 'good',
    headline: 'This sale looks manageable for this pool',
  };
}

/**
 * Estimated time to sell if you are willing to be roughly 10% of the pool's
 * hourly trading flow. Returns hours.
 */
export function estimateExitHours(amountUsd: number, volume24hUsd: number): number {
  const hourly = volume24hUsd / 24;
  if (!(hourly > 0) || !(amountUsd > 0)) return 0;
  return amountUsd / (0.1 * hourly);
}

/**
 * Build the projected price path for selling `amountUsd` gradually.
 * Each step sells an equal slice, so impact follows the constant-product curve.
 * Returns { offsetSeconds, price }[]. Offsets are relative to "now".
 */
export function projectExitPath(opts: {
  currentPrice: number;
  amountUsd: number;
  reserveUsd: number;
  horizonSeconds: number;
  steps?: number;
}): { offsetSeconds: number; price: number }[] {
  const { currentPrice, amountUsd, reserveUsd, horizonSeconds } = opts;
  const steps = Math.max(2, opts.steps ?? 40);
  if (!(currentPrice > 0) || !(reserveUsd > 0) || !(horizonSeconds > 0)) return [];
  const out: { offsetSeconds: number; price: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const fraction = i / steps;
    const impact = estimateImpactPct(amountUsd * fraction, reserveUsd);
    out.push({
      offsetSeconds: Math.round((horizonSeconds * i) / steps),
      price: currentPrice * (1 - impact),
    });
  }
  return out;
}

export interface RawTrade {
  timestamp: string;
  kind: 'buy' | 'sell';
  priceUsd: number;
  volumeUsd: number;
  anomalous?: boolean;
}

export const IMPACT_BUCKETS: { label: string; max: number; modelSizeUsd: number }[] = [
  { label: 'Under $100', max: 100, modelSizeUsd: 50 },
  { label: '$100–$500', max: 500, modelSizeUsd: 300 },
  { label: '$500–$2,000', max: 2_000, modelSizeUsd: 1_250 },
  { label: '$2,000–$10,000', max: 10_000, modelSizeUsd: 6_000 },
  { label: 'Over $10,000', max: Number.POSITIVE_INFINITY, modelSizeUsd: 20_000 },
];

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Bucket realised post-trade price moves by trade size.
 * A bucket with fewer than `minSamples` observations gets null (shown as
 * "Not enough trades"), never a number.
 */
export function tradeImpactCurve(
  trades: RawTrade[],
  minSamples = 20,
  reserveUsd = 0,
): ImpactBucket[] {
  const clean = trades
    .filter((t) => !t.anomalous)
    .filter((t) => t.priceUsd > 0 && t.volumeUsd > 0)
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

  const samples: { size: number; adverse: number }[] = [];
  for (let i = 1; i < clean.length; i++) {
    const prev = clean[i - 1].priceUsd;
    const cur = clean[i].priceUsd;
    if (!(prev > 0) || !(cur > 0)) continue;
    const move = cur / prev - 1;
    samples.push({
      size: clean[i].volumeUsd,
      adverse: clean[i].kind === 'sell' ? -move : move,
    });
  }

  return IMPACT_BUCKETS.map((bucket, index) => {
    const low = index === 0 ? 0 : IMPACT_BUCKETS[index - 1].max;
    const inBucket = samples.filter((s) => s.size >= low && s.size < bucket.max);
    const med = median(inBucket.map((s) => s.adverse));
    return {
      bucket: bucket.label,
      samples: inBucket.length,
      medianImpactPct:
        inBucket.length >= minSamples && med !== null ? round(med * 100, 3) : null,
      modelImpactPct:
        reserveUsd > 0 ? round(estimateImpactPct(bucket.modelSizeUsd, reserveUsd) * 100, 3) : null,
      representativeSizeUsd: bucket.modelSizeUsd,
    };
  });
}

/** Backwards-compatible alias for the observed trade curve. */
export const impactBuckets = tradeImpactCurve;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/**
 * Predicted spot-price drop (percent, 3dp) for selling `tradeSizeUsd` into a
 * constant-product pool. Each side of the pool holds half of `reserveUsd`, so
 * with x = size / (reserve / 2) the drop is x / (1 + x). Returns null when
 * there is no usable reserve to predict against.
 */
export function predictImpactPct(tradeSizeUsd: number, reserveUsd: number): number | null {
  if (!Number.isFinite(reserveUsd) || reserveUsd <= 0 || !Number.isFinite(tradeSizeUsd)) return null;
  if (tradeSizeUsd <= 0) return 0;
  const x = tradeSizeUsd / (reserveUsd / 2);
  return round((x / (1 + x)) * 100, 3);
}

/**
 * Observed adverse move (percent, 3dp) for a trade, from normalized prices
 * (priceUsd derives from CoinGecko's price_from_in_usd). The sign is flipped
 * for sells so a move against the trader is positive.
 *
 * Note: the previous trade's price is a proxy for the pre-trade price, not
 * the true pre-trade price.
 */
export function observedMovePct(trade: RawTrade, previousTrade: RawTrade): number | null {
  const current = trade.priceUsd;
  const previous = previousTrade.priceUsd;
  if (!Number.isFinite(current) || !Number.isFinite(previous) || current <= 0 || previous <= 0) {
    return null;
  }
  const move = (current / previous - 1) * 100;
  return round(trade.kind === 'sell' ? -move : move, 3);
}

export type BacktestResult =
  | { insufficient: true; sampleSize: number }
  | {
      insufficient: false;
      sampleSize: number;
      meanAbsError: number;
      medianError: number;
      firstTradeTime: string | null;
      lastTradeTime: string | null;
      reserveUsedUsd: number;
    };

/**
 * Compare model predictions with realized moves on recent trades.
 * Errors are in percentage points (predicted - observed). The current
 * reserve is used as a stand-in for the reserve at each past trade.
 */
export function backtestModel(
  trades: RawTrade[],
  reserveUsd: number,
  minSamples = 30,
): BacktestResult {
  const clean = trades
    .filter((t) => !t.anomalous)
    .filter((t) => Number.isFinite(Date.parse(t.timestamp)))
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

  const errors: number[] = [];
  let firstTradeTime: string | null = null;
  let lastTradeTime: string | null = null;

  for (let i = 1; i < clean.length; i++) {
    const trade = clean[i]!;
    const previous = clean[i - 1]!;
    const predicted = predictImpactPct(trade.volumeUsd, reserveUsd);
    const observed = observedMovePct(trade, previous);
    if (predicted === null || observed === null) continue;
    errors.push(predicted - observed);
    if (firstTradeTime === null) firstTradeTime = trade.timestamp;
    lastTradeTime = trade.timestamp;
  }

  if (errors.length < minSamples) {
    return { insufficient: true, sampleSize: errors.length };
  }

  const meanAbs = errors.reduce((sum, e) => sum + Math.abs(e), 0) / errors.length;
  return {
    insufficient: false,
    sampleSize: errors.length,
    meanAbsError: round(meanAbs, 3),
    medianError: round(median(errors) ?? 0, 3),
    firstTradeTime,
    lastTradeTime,
    reserveUsedUsd: reserveUsd,
  };
}
