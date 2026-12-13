import { useQuery } from '@tanstack/react-query';
import type { BacktestResponse } from '@shared/types';
import { api } from '@/lib/api';
import { fmtCompactUsd, fmtDateTime, fmtTimeAgo, fmtUsd, shortAddress } from '@/lib/format';
import { InfoTip } from '@/components/InfoTip';
import { Skeleton } from '@/components/Skeleton';
import type { ViewMode } from '@/lib/store';

function fmtUtc(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    hour12: false,
  })} UTC`;
}

function withinText(meanAbsError: number): string {
  if (meanAbsError <= 0.25) return 'within about a quarter of a percentage point';
  if (meanAbsError <= 0.5) return 'within about half a percentage point';
  if (meanAbsError <= 1) return 'within about one percentage point';
  return `within about ${meanAbsError.toFixed(1)} percentage points`;
}

function scaleClause(meanAbsError: number, currentImpactPct: number | null): string | null {
  if (currentImpactPct === null || !(currentImpactPct > 0)) return null;
  const relative = meanAbsError / currentImpactPct;
  const word = relative <= 0.1 ? 'small' : relative <= 0.25 ? 'noticeable' : 'large';
  return `For a sale the model puts at ${currentImpactPct.toFixed(1)}%, an error of ${meanAbsError.toFixed(1)} points is ${word} by comparison.`;
}

function biasSentence(medianError: number | null): string {
  if (medianError === null) return '';
  if (Math.abs(medianError) <= 0.5) return 'The model neither over- nor under-predicts on average.';
  if (medianError > 0) return 'The model tends to predict a larger drop than the trades showed.';
  return 'The model tends to predict a smaller drop than the trades showed.';
}

export function BacktestCard({
  poolAddress,
  view,
  currentImpactPct,
}: {
  poolAddress: string;
  view: ViewMode;
  currentImpactPct: number | null;
}) {
  const query = useQuery({
    queryKey: ['backtest', poolAddress],
    queryFn: ({ signal }) => api.backtest(poolAddress, signal),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  const data: BacktestResponse | undefined = query.data;
  const advanced = view === 'advanced';

  return (
    <section className="panel p-4" aria-label="Model check">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[13px] font-semibold text-haze-100">Model check</h2>
        <InfoTip
          side="bottom"
          text="Compares the exit model's predictions with recent real trades on this pool. It measures past fit only — it does not tell you what the next trade will do."
        />
      </div>
      <p className="mt-1 text-[10.5px] text-haze-500">
        Average gap between the estimate and the real price move, over recent trades on this pool.
      </p>

      <div className="mt-3">
        {query.isLoading && !data ? (
          <div className="space-y-2.5">
            <Skeleton className="h-7 w-36" />
            <Skeleton className="h-3 w-52" />
            <Skeleton className="h-3 w-40" />
          </div>
        ) : query.isError && !data ? (
          <p className="text-[11.5px] text-haze-400">
            Couldn’t check the model right now. The verdict above still applies as an estimate.
          </p>
        ) : data?.insufficient ? (
          <p className="text-[11.5px] text-haze-400">
            Not enough trades in the last 7 days to check this model for this pool.
          </p>
        ) : data ? (
          <>
            <div className="text-[10px] text-haze-500">Average error</div>
            <div className="mt-0.5 text-[26px] font-semibold text-haze-100">
              {data.meanAbsError === null ? '—' : `${data.meanAbsError.toFixed(1)} points`}
            </div>
            {!advanced && <p className="text-[10px] text-haze-500">based on {data.sampleSize} trades</p>}
            <p className="mt-1 text-[11.5px] text-haze-300">{biasSentence(data.medianError)}</p>
            {data.meanAbsError !== null && (
              <p className="mt-1 text-[11px] text-haze-400">
                That means the estimate was typically {withinText(data.meanAbsError)} of the observed
                move.
                {scaleClause(data.meanAbsError, currentImpactPct)
                  ? ` ${scaleClause(data.meanAbsError, currentImpactPct)}`
                  : ''}
              </p>
            )}
            {data.highTurnover && (
              <p className="mt-2 rounded border border-warn/20 bg-warn/[0.05] px-2 py-1.5 text-[10px] text-warn/90">
                This pool trades far more than the money sitting in it, so these observed moves may be
                mostly noise. Treat this figure as rough.
              </p>
            )}

            {advanced && (
              <>
                <p className="mt-2 text-[10px] text-haze-600">
                  Compared on {data.sampleSize} recent trades from {fmtUtc(data.firstTradeTime)} to{' '}
                  {fmtUtc(data.lastTradeTime)}.
                </p>
                <dl className="mt-3 space-y-1.5 border-t border-white/[0.06] pt-2.5 text-[10.5px]">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-haze-500">Trades compared</dt>
                    <dd className="tabular text-haze-200">{data.sampleSize}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-haze-500">Median error (bias)</dt>
                    <dd className="tabular text-haze-200">
                      {data.medianError === null ? '—' : `${data.medianError > 0 ? '+' : ''}${data.medianError.toFixed(2)} points`}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-haze-500">Reserve used</dt>
                    <dd className="tabular text-haze-200" title="Current pool size, used as a stand-in for its size at each past trade">
                      {data.reserveUsedUsd === null ? '—' : `${fmtUsd(data.reserveUsedUsd)} (${fmtCompactUsd(data.reserveUsedUsd)})`}
                    </dd>
                  </div>
                </dl>

                <details className="mt-3 border-t border-white/[0.06] pt-2.5">
                  <summary className="focus-ring cursor-pointer list-none text-[11px] font-medium text-haze-300 hover:text-haze-100">
                    How this is measured
                  </summary>
                  <ul className="mt-2 list-disc space-y-1.5 pl-4 text-[10.5px] text-haze-500">
                    <li>The model uses the pool’s current size as a stand-in for its size at each trade.</li>
                    <li>
                      Each trade’s price is compared with the previous trade’s price, which is a rough
                      stand-in for the price before the trade.
                    </li>
                    <li>
                      A low error on one pool doesn’t mean the estimate is right for another pool or for a
                      very large sale.
                    </li>
                  </ul>
                </details>
              </>
            )}
          </>
        ) : null}
      </div>

      {data && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[9px] text-haze-600">
          <span className="tabular">
            pool {shortAddress(poolAddress, 6)} · fetched {fmtTimeAgo(data.fetchedAt)} · {fmtDateTime(data.fetchedAt)}
            {data.source === 'fixture' ? ' · recorded data' : ''}
          </span>
        </div>
      )}
    </section>
  );
}
