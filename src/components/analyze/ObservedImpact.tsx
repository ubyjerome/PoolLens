import type { ImpactBucket } from '@shared/types';
import { IMPACT_BUCKETS } from '@shared/impact';
import { fmtUsd } from '@/lib/format';
import { InfoTip } from '@/components/InfoTip';

function fmtPctValue(value: number | null): string {
  return value === null ? '—' : `${value.toFixed(2)}%`;
}

function comparisonSentence(
  curve: ImpactBucket[],
  amountUsd: number,
  minSamples: number,
): string {
  const index = IMPACT_BUCKETS.findIndex((bucket) => amountUsd < bucket.max);
  const bucket = curve[index < 0 ? curve.length - 1 : index];
  if (!bucket) return 'There is not enough trade history to compare observed moves with the model.';

  const observed = bucket.medianImpactPct;
  const model = bucket.modelImpactPct;
  if (observed === null && model === null) {
    return `The ${bucket.bucket} bucket has fewer than ${minSamples} usable trades, so neither the observed median nor a model estimate is available.`;
  }
  if (observed === null) {
    return `The ${bucket.bucket} bucket has fewer than ${minSamples} usable trades. The model estimate for a ${fmtUsd(
      bucket.representativeSizeUsd,
    )} sale is ${fmtPctValue(model)}, but there is no observed median to compare it with.`;
  }
  if (model === null) {
    return `Observed trades in the ${bucket.bucket} bucket show a ${fmtPctValue(
      observed,
    )} median move, but there is no model estimate for this pool.`;
  }

  const diff = observed - model;
  const difference = Math.abs(diff).toFixed(2);
  if (Math.abs(diff) < 0.1) {
    return `In the ${bucket.bucket} bucket, observed moves and the model estimate agree within ${difference} percentage points.`;
  }
  const direction = diff > 0 ? 'larger' : 'smaller';
  return `In the ${bucket.bucket} bucket, observed moves are ${difference} percentage points ${direction} than the model estimate.`;
}

export function ObservedImpact({
  curve,
  minSamples,
  amount,
}: {
  curve: ImpactBucket[];
  minSamples: number;
  amount: number;
}) {
  const activeIndex = IMPACT_BUCKETS.findIndex((bucket) => amount < bucket.max);

  return (
    <div>
      <div className="overflow-hidden rounded-lg border border-white/[0.06]">
        <div className="grid grid-cols-[minmax(0,1.35fr)_52px_92px_72px] items-center gap-2 border-b border-white/[0.06] bg-white/[0.02] px-2.5 py-2 text-[8.5px] uppercase text-haze-600">
          <span>Trade size</span>
          <span className="text-right">Samples</span>
          <span className="flex items-center justify-end gap-1">
            Observed
            <InfoTip
              side="bottom"
              text="Median price move against the trader after real trades in this size bucket, using non-anomalous trades from the last 7 days."
            />
          </span>
          <span className="flex items-center justify-end gap-1">
            Model
            <InfoTip
              side="bottom"
              text="Constant-product estimate for a representative sale size in the same bucket. Hover a row to see the size used."
            />
          </span>
        </div>
        {curve.map((bucket, index) => {
          const active = index === (activeIndex < 0 ? curve.length - 1 : activeIndex);
          return (
            <div
              key={bucket.bucket}
              className={`grid grid-cols-[minmax(0,1.35fr)_52px_92px_72px] items-center gap-2 border-b border-white/[0.04] px-2.5 py-2 text-[10.5px] last:border-0 ${
                active ? 'bg-signal/[0.045]' : ''
              }`}
              title={
                bucket.representativeSizeUsd
                  ? `Model uses a ${fmtUsd(bucket.representativeSizeUsd)} sale in this bucket.`
                  : undefined
              }
            >
              <span className="flex min-w-0 items-center gap-1.5 truncate text-haze-400">
                <span className="truncate">{bucket.bucket}</span>
                {active && <span className="chip px-1 py-0 text-[7.5px] text-signal">your sale</span>}
              </span>
              <span className="text-right text-[9.5px] text-haze-600">{bucket.samples}</span>
              <span
                className={`text-right ${
                  bucket.medianImpactPct === null ? 'text-[9px] text-haze-600' : 'text-haze-200'
                }`}
              >
                {bucket.medianImpactPct === null ? (
                  <span title={`Fewer than ${minSamples} usable trades in this bucket.`}>
                    Not enough trades
                  </span>
                ) : (
                  fmtPctValue(bucket.medianImpactPct)
                )}
              </span>
              <span className="text-right text-haze-500">{fmtPctValue(bucket.modelImpactPct)}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[10.5px] text-haze-500">
        {comparisonSentence(curve, amount, minSamples)}
      </p>
    </div>
  );
}
