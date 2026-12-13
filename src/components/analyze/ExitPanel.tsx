import type { SimulationResult } from '@shared/types';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { InfoTip } from '@/components/InfoTip';
import { AlertIcon, ShieldIcon } from '@/components/Icons';
import { Skeleton } from '@/components/Skeleton';
import type { ViewMode } from '@/lib/store';
import {
  fmtCompactUsd,
  fmtTimeAgo,
  fmtTimeToSell,
  fmtUsd,
  shortAddress,
  toneSurface,
} from '@/lib/format';

interface Props {
  simulation: SimulationResult | undefined;
  loading: boolean;
  fetching: boolean;
  error: string | null;
  amount: number;
  view: ViewMode;
  lastAt: number | string | null;
  poolAddress: string;
  price: number | null;
  started: boolean;
  onChooseAmount: () => void;
}

function MetricTile({
  title,
  tip,
  children,
  footer,
}: {
  title: string;
  tip: string;
  children: React.ReactNode;
  footer: string;
}) {
  return (
    <div className="rounded-lg border border-white/[0.065] bg-white/[0.022] p-3">
      <div className="flex items-center gap-1.5 text-[10.5px] text-haze-500">
        <span className="truncate">{title}</span>
        <InfoTip text={tip} />
      </div>
      <div className="mt-1.5 text-[16px] font-semibold text-haze-100">{children}</div>
      <div className="mt-1.5 truncate text-[8.5px] text-haze-600" title={footer}>
        {footer}
      </div>
    </div>
  );
}

export function ExitPanel({
  simulation,
  loading,
  fetching,
  error,
  amount,
  view,
  lastAt,
  poolAddress,
  price,
  started,
  onChooseAmount,
}: Props) {
  const tone = simulation?.verdict.tone ?? 'good';
  const impactPct = (simulation?.verdict.impactPct ?? 0) * 100;
  const precise = view === 'advanced';
  const stamp = `${shortAddress(poolAddress, 5)} · ${fmtTimeAgo(lastAt)}`;
  const marker = Math.min(100, (impactPct / 8) * 100);

  return (
    <div className="space-y-4">
      <div className={`glass relative overflow-hidden rounded-card border p-4 ${toneSurface(tone)}`}>
        <div
          className={`pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full blur-[50px] ${
            tone === 'good' ? 'bg-gain/15' : tone === 'warn' ? 'bg-warn/15' : 'bg-loss/15'
          }`}
          aria-hidden
        />
        <div className="relative">
          <div className="flex items-center justify-between">
            <span className="rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 text-[8.5px] uppercase text-haze-300">
              Estimate
            </span>
          </div>

          {!started ? (
            <div className="mt-3">
              <p className="text-[15px] font-semibold text-haze-100">No sale amount chosen yet</p>
              <p className="mt-1 text-[11.5px] text-haze-500">
                Pick an amount to start the exit estimate. Nothing is traded and no wallet is connected.
              </p>
              <button type="button" onClick={onChooseAmount} className="btn-primary mt-3 text-[11.5px]">
                Choose sale amount
              </button>
            </div>
          ) : loading && !simulation ? (
            <div className="mt-3 space-y-3">
              <Skeleton className="h-9 w-32" />
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-2 w-full" />
            </div>
          ) : error && !simulation ? (
            <div className="mt-3 text-[12.5px] text-loss">
              <p className="font-medium">Could not build an estimate.</p>
              <p className="mt-1 text-[11.5px] text-loss/80">{error}</p>
            </div>
          ) : (
            <>
              <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="text-[10px] text-haze-500">Estimated price impact</div>
                  <AnimatedNumber
                    value={impactPct}
                    format={(value) =>
                      value === null ? '—' : `${precise ? value.toFixed(2) : value.toFixed(1)}%`
                    }
                    className={`text-[38px] font-semibold ${
                      tone === 'good' ? 'text-gain' : tone === 'warn' ? 'text-warn' : 'text-loss'
                    }`}
                  />
                  <div className="mt-1 text-[10.5px] text-haze-500">
                    for a {fmtUsd(amount)} sale
                    {fetching && <span className="ml-2 text-haze-600">updating…</span>}
                  </div>
                </div>
                <div className="max-w-[190px] text-right text-[11px] text-haze-300">
                  {simulation?.verdict.headline}
                </div>
              </div>

              <div className="mt-4">
                <div
                  className="relative h-2 rounded-full"
                  style={{
                    background:
                      'linear-gradient(90deg, #38d996 0%, #38d996 25%, #f5b73d 25%, #f5b73d 62.5%, #ff5f6d 62.5%, #ff5f6d 100%)',
                  }}
                  aria-hidden
                >
                  <span
                    className="absolute top-1/2 h-3.5 w-1.5 -translate-y-1/2 rounded-full bg-white shadow"
                    style={{ left: `calc(${marker}% - 3px)` }}
                  />
                </div>
                <div className="mt-1 flex justify-between text-[8.5px] text-haze-600">
                  <span>0%</span>
                  <span className="ml-[25%] -translate-x-1/2">2%</span>
                  <span className="ml-[62.5%] -translate-x-1/2">5%</span>
                  <span>8%+</span>
                </div>
              </div>
              <p className="mt-3 text-[10px] text-haze-500">
                A constant-product estimate of selling {fmtUsd(amount)} into{' '}
                {simulation ? fmtCompactUsd(simulation.pool.reserveUsd) : '—'} of pool liquidity.
                Not a quote.
              </p>
              <div className="mt-2 text-[8.5px] text-haze-600">
                pool {stamp} · price {fmtUsd(price)}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <MetricTile
          title="Pool money"
          tip="The total value of both tokens sitting in the pool. More money in the pool usually means easier exits."
          footer={`pool ${stamp}`}
        >
          {loading && !simulation ? (
            <Skeleton className="h-5 w-20" />
          ) : (
            <span className="tabular">
              {precise ? fmtUsd(simulation?.pool.reserveUsd ?? null) : fmtCompactUsd(simulation?.pool.reserveUsd)}
            </span>
          )}
        </MetricTile>
        <MetricTile
          title="24h trading"
          tip="How much value changed hands in this pool over the last 24 hours."
          footer={`pool ${stamp}`}
        >
          {loading && !simulation ? (
            <Skeleton className="h-5 w-20" />
          ) : (
            <span className="tabular">
              {precise ? fmtUsd(simulation?.pool.volume24hUsd ?? null) : fmtCompactUsd(simulation?.pool.volume24hUsd)}
            </span>
          )}
        </MetricTile>
        <MetricTile
          title="Time to sell"
          tip="An estimate of how long the sale could take if you are about 10% of the pool's hourly trading flow."
          footer={`pool ${stamp}`}
        >
          {loading && !simulation ? (
            <Skeleton className="h-5 w-20" />
          ) : (
            <span>{fmtTimeToSell(simulation?.exit.hours)}</span>
          )}
        </MetricTile>
        <MetricTile
          title="Largest sale, small drop"
          tip="The largest sale that our constant-product estimate says would move the price by no more than 2% (first line) or 5% (second line)."
          footer={`pool ${stamp}`}
        >
          {loading && !simulation ? (
            <Skeleton className="h-5 w-20" />
          ) : (
            <div className="space-y-0.5 text-[12.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-gain">≤2%</span>
                <span className="tabular">
                  {precise ? fmtUsd(simulation?.limits.under2pct ?? null) : fmtCompactUsd(simulation?.limits.under2pct)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-warn">≤5%</span>
                <span className="tabular">
                  {precise ? fmtUsd(simulation?.limits.under5pct ?? null) : fmtCompactUsd(simulation?.limits.under5pct)}
                </span>
              </div>
            </div>
          )}
        </MetricTile>
      </div>

      <div className="panel p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[12.5px] font-semibold text-haze-100">What this means</h3>
        </div>
        {simulation ? (
          <p className="mt-2 text-[11.5px] text-haze-300">
            {simulation.verdict.meaning}
          </p>
        ) : (
          <div className="mt-2 space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-11/12" />
            <Skeleton className="h-3 w-8/12" />
          </div>
        )}
        <p className="mt-2.5 text-[10px] text-haze-600">
          Estimate only. Real fills depend on fees, routing, and trades arriving at the same time.
        </p>
      </div>

    </div>
  );
}

export function DataQualityCard({
  simulation,
  poolAddress,
  lastAt,
}: {
  simulation: SimulationResult | undefined;
  poolAddress: string;
  lastAt: number | string | null;
}) {
  if (!simulation || simulation.warnings.length === 0) return null;
  return (
    <div className="rounded-card border border-warn/20 bg-warn/[0.045] p-4">
      <div className="flex items-center gap-2 text-[11.5px] font-semibold text-warn">
        <AlertIcon width={14} height={14} />
        Data quality
      </div>
      <ul className="mt-2 space-y-2">
        {simulation.warnings.map((warning) => (
          <li key={warning.code} className="flex gap-2 text-[11px] text-haze-300">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-warn/70" aria-hidden />
            {warning.text}
          </li>
        ))}
      </ul>
      <div className="mt-2 text-[8.5px] text-haze-600">
        flags from pool size, turnover and age · pool {shortAddress(poolAddress, 5)} · {fmtTimeAgo(lastAt)}
      </div>
    </div>
  );
}

export function EducationalCard() {
  return (
    <div className="rounded-card border border-white/[0.07] bg-ink-900/60 p-4">
      <div className="flex items-center gap-2 text-[11px] font-semibold text-haze-300">
        <ShieldIcon width={13} height={13} className="text-signal/80" />
        Educational estimate, not financial advice
      </div>
      <p className="mt-1.5 text-[10.5px] text-haze-500">
        New tokens can lose most of their value quickly. Nothing here places an order, connects a
        wallet, or recommends buying or selling.
      </p>
    </div>
  );
}
