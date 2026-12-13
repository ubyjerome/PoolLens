import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ChartRange, PoolSummary } from '@shared/types';
import { estimateImpactPct, projectExitPath } from '@shared/impact';
import type { Route } from '@/lib/router';
import { api } from '@/lib/api';
import { useDebouncedValue } from '@/lib/hooks';
import { useLiveStream, useLiveStore } from '@/lib/live';
import { useAppStore } from '@/lib/store';
import {
  fmtDateTime,
  fmtTimeAgo,
  fmtTimeToSell,
  fmtUsd,
  shortAddress,
} from '@/lib/format';
import { PairHeader } from '@/components/analyze/PairHeader';
import { DataQualityCard, EducationalCard, ExitPanel } from '@/components/analyze/ExitPanel';
import { CompareTray } from '@/components/analyze/CompareTray';
import { AmountModal } from '@/components/analyze/AmountModal';
import { BacktestCard } from '@/components/analyze/BacktestCard';
import { ChartLegend, PriceChart } from '@/components/analyze/PriceChart';
import { ObservedImpact } from '@/components/analyze/ObservedImpact';
import { ShareControls } from '@/components/analyze/ShareControls';
import { DataAttribution } from '@/components/Attribution';
import { InfoTip } from '@/components/InfoTip';
import { Skeleton } from '@/components/Skeleton';
import { AdjustmentsHorizontalIcon, AlertIcon, ChartIcon, ShieldIcon } from '@/components/Icons';

interface Props {
  poolAddress: string;
  onNavigate: (route: Route) => void;
  initialAmount?: number;
}

const RANGE_SECONDS: Record<ChartRange, number> = {
  '1H': 3_600,
  '6H': 21_600,
  '24H': 86_400,
  '7D': 604_800,
};
const RANGES: ChartRange[] = ['1H', '6H', '24H', '7D'];

function HeaderSkeleton() {
  return (
    <div className="panel space-y-4 p-5">
      <div className="flex items-center justify-between">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-6 w-40" />
      </div>
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <div className="space-y-2 text-right">
          <Skeleton className="ml-auto h-8 w-36" />
          <Skeleton className="ml-auto h-3 w-28" />
        </div>
      </div>
    </div>
  );
}

export function AnalyzeScreen({ poolAddress, onNavigate, initialAmount }: Props) {
  const [amount, setAmount] = useState(() => (initialAmount && initialAmount > 0 ? initialAmount : 0));
  const [amountPromptOpen, setAmountPromptOpen] = useState(() => !(initialAmount && initialAmount > 0));
  const [range, setRange] = useState<ChartRange>('24H');
  const [showCurrent, setShowCurrent] = useState(true);
  const [showSimulated, setShowSimulated] = useState(true);

  const view = useAppStore((state) => state.view);
  const setView = useAppStore((state) => state.setView);
  const compare = useAppStore((state) => state.compare);
  const addCompare = useAppStore((state) => state.addCompare);
  const removeCompare = useAppStore((state) => state.removeCompare);
  const comparePools = useMemo(
    () => compare.filter((pool) => pool.address !== poolAddress),
    [compare, poolAddress],
  );
  const livePools = useMemo(
    () => [poolAddress, ...comparePools.map((pool) => pool.address)],
    [poolAddress, comparePools],
  );

  useLiveStream({ pools: livePools, enabled: true });

  const status = useLiveStore((state) => state.status);
  const livePrice = useLiveStore((state) => state.prices[poolAddress]);

  const pool = useQuery({
    queryKey: ['pool', poolAddress],
    queryFn: ({ signal }) => api.pool(poolAddress, signal),
    staleTime: 20_000,
  });

  const debouncedAmount = useDebouncedValue(amount, 300);
  const simulation = useQuery({
    queryKey: ['simulate', poolAddress, debouncedAmount],
    queryFn: ({ signal }) => api.simulate(poolAddress, debouncedAmount, signal),
    enabled: debouncedAmount >= 1,
    placeholderData: keepPreviousData,
    staleTime: 12_000,
    refetchInterval: 30_000,
  });

  const chart = useQuery({
    queryKey: ['ohlcv', poolAddress, range],
    queryFn: ({ signal }) => api.ohlcv(poolAddress, range, signal),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

  const points = chart.data?.points ?? [];
  const lastPoint = points[points.length - 1];
  const price = livePrice?.priceUsd ?? pool.data?.priceUsd ?? null;
  const change = livePrice?.change24h ?? pool.data?.change24h ?? null;
  const lastAt = livePrice?.at ?? pool.dataUpdatedAt ?? pool.data?.updatedAt ?? null;

  const horizonSeconds = useMemo(() => {
    if (!simulation.data) return RANGE_SECONDS[range] * 0.25;
    const exitSeconds = (simulation.data.exit.hours || 0) * 3600;
    const rangeSeconds = RANGE_SECONDS[range];
    return Math.min(rangeSeconds, Math.max(60, Math.min(Math.max(exitSeconds, 60), rangeSeconds * 0.35)));
  }, [simulation.data, range]);

  const simulated = useMemo(() => {
    if (!lastPoint || !price || !simulation.data) return null;
    const reserve = simulation.data.pool.reserveUsd;
    if (!(reserve > 0)) return null;
    const path = projectExitPath({
      currentPrice: price,
      amountUsd: Math.max(amount, 1),
      reserveUsd: reserve,
      horizonSeconds,
      steps: 36,
    });
    return path.map((point) => ({
      time: lastPoint.time + point.offsetSeconds,
      value: point.price,
    }));
  }, [lastPoint, price, simulation.data, amount, horizonSeconds]);

  const simulatedDrop = useMemo(() => {
    if (!simulation.data) return null;
    return estimateImpactPct(Math.max(amount, 1), simulation.data.pool.reserveUsd) * 100;
  }, [simulation.data, amount]);

  const handleAdd = (next: PoolSummary) => {
    if (next.address === poolAddress) return false;
    return addCompare(next);
  };

  if (pool.isError && !pool.data) {
    return (
      <div className="panel mx-auto mt-10 max-w-xl p-6 text-center">
        <AlertIcon width={22} height={22} className="mx-auto text-warn" />
        <h1 className="mt-3 text-lg font-semibold text-haze-100">This pool could not be opened</h1>
        <p className="mt-2 text-[12.5px] text-haze-400">
          {(pool.error as Error)?.message ||
            'Check the link or search for the pair again. The pool may be too new or unavailable.'}
        </p>
        <button type="button" onClick={() => onNavigate({ name: 'scan' })} className="btn-primary mt-4">
          Back to scan
        </button>
      </div>
    );
  }

  const lastCandle = lastPoint ? fmtDateTime(lastPoint.time * 1000) : '—';

  return (
    <div className="space-y-4">
      {pool.isLoading || !pool.data ? (
        <HeaderSkeleton />
      ) : (
        <PairHeader
          pool={pool.data}
          source={pool.data.source}
          price={price}
          change={change}
          status={status}
          lastAt={lastAt}
          view={view}
          onViewChange={setView}
          onBack={() => onNavigate({ name: 'scan' })}
        />
      )}

      <div className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-warn/15 bg-warn/[0.035] px-3 py-2 text-[10.5px] text-warn/90">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <ShieldIcon width={13} height={13} className="mt-0.5 shrink-0" />
          <span>
            <span className="font-semibold text-warn">Educational estimate, not financial advice.</span>{' '}
            New tokens can lose most of their value quickly. This page never places an order or connects a
            wallet.
          </span>
        </div>
        <ShareControls
          poolAddress={poolAddress}
          pairName={pool.data?.name ?? 'this pool'}
          amount={amount}
          price={price}
          impactPct={simulation.data ? simulation.data.verdict.impactPct * 100 : simulatedDrop}
          simulatedDropPct={simulatedDrop}
          headline={simulation.data?.verdict.headline ?? null}
          tone={simulation.data?.verdict.tone ?? 'warn'}
          updatedAt={lastAt}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_398px]">
        <div className="min-w-0 space-y-4">
          <section className="panel overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] p-4">
              <div>
                <h2 className="mt-1 flex items-center gap-2 text-[15px] font-semibold text-haze-100">
                  <ChartIcon width={15} height={15} className="text-haze-400" />
                  Live price and simulated exit
                </h2>
                <p className="mt-0.5 text-[10.5px] text-haze-500">
                  Solid line is history. Dashed line is an estimate of where the price could go if you sold.
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-white/10 bg-ink-950/50 p-0.5" role="group" aria-label="Chart range">
                {RANGES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRange(value)}
                    aria-pressed={range === value}
                    className={`focus-ring rounded-md px-2.5 py-1 text-[10px] transition ${
                      range === value ? 'bg-white/[0.08] text-haze-100' : 'text-haze-500 hover:text-haze-300'
                    }`}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 px-4 pt-3">
              <button
                type="button"
                onClick={() => setShowCurrent((value) => (value && !showSimulated ? value : !value))}
                aria-pressed={showCurrent}
                className={`focus-ring inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition ${
                  showCurrent
                    ? 'border-signal/30 bg-signal/[0.08] text-signal'
                    : 'border-white/10 bg-white/[0.02] text-haze-500'
                }`}
                title={showCurrent && !showSimulated ? 'Turn simulated on before hiding the current line' : 'Toggle the live price line'}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                Current
              </button>
              <button
                type="button"
                onClick={() => setShowSimulated((value) => (value && !showCurrent ? value : !value))}
                disabled={!simulated}
                aria-pressed={showSimulated}
                className={`focus-ring inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  showSimulated
                    ? 'border-haze-300/30 bg-white/[0.07] text-haze-100'
                    : 'border-white/10 bg-white/[0.02] text-haze-500'
                }`}
                title="Overlay the simulated exit path (an estimate)"
              >
                <span className="h-0 w-4 border-t border-dashed border-current" aria-hidden />
                Simulated
                <span className="rounded border border-white/10 bg-white/[0.05] px-1 text-[8px] uppercase text-haze-400">
                  estimate
                </span>
              </button>
              <button
                type="button"
                onClick={() => setAmountPromptOpen(true)}
                className="btn-ghost px-2.5 py-1.5 text-[10.5px]"
                title="Adjust the sale amount used for this estimate"
              >
                <AdjustmentsHorizontalIcon width={13} height={13} />
                Adjust sale
                {amount > 0 && <span className="tabular text-haze-400">{fmtUsd(amount)}</span>}
              </button>
              <div className="ml-auto flex items-center gap-1.5 text-[10px] text-haze-600">
                <span>{fmtTimeToSell(horizonSeconds / 3600)} projection</span>
                <InfoTip
                  text="The dashed path spreads the sale over an estimated window. It is not a forecast of future market prices."
                />
              </div>
            </div>

            <div className="relative mt-1 px-1" data-share-chart>
              {chart.isLoading || points.length === 0 ? (
                <div className="h-[360px] px-3 py-4">
                  <div className="flex h-full items-end gap-1.5">
                    {Array.from({ length: 40 }).map((_, index) => (
                      <Skeleton
                        key={index}
                        className="w-full"
                        style={{ height: `${25 + ((index * 37) % 60)}%` }}
                      />
                    ))}
                  </div>
                </div>
              ) : chart.isError ? (
                <div className="flex h-[360px] items-center justify-center px-6 text-center text-[12px] text-loss">
                  Could not load price history. {(chart.error as Error)?.message}
                </div>
              ) : (
                <PriceChart
                  points={points}
                  livePrice={price}
                  simulated={simulated}
                  showSimulated={showSimulated}
                  showCurrent={showCurrent}
                  periodLabel={fmtTimeToSell(horizonSeconds / 3600)}
                  className="h-[360px] w-full"
                />
              )}
            </div>

            <div className="border-t border-white/[0.06] px-4 py-2.5">
              <ChartLegend
                showSimulated={showSimulated && Boolean(simulated)}
                simulatedDrop={simulatedDrop}
                periodLabel={fmtTimeToSell(horizonSeconds / 3600)}
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[9px] text-haze-600">
                <span>
                  Last candle {lastCandle} · updated {fmtTimeAgo(chart.dataUpdatedAt)} ·{' '}
                  {chart.data?.source === 'fixture' ? 'recorded data' : 'live data'}
                </span>
                <span className="flex items-center gap-2">
                  <DataAttribution />
                </span>
              </div>
            </div>
          </section>

          {view === 'advanced' && (
            <section className="panel p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="mt-1 text-[14px] font-semibold text-haze-100">Observed moves after real trades</h2>
                  <p className="mt-0.5 max-w-2xl text-[10.5px] text-haze-500">
                    We grouped recent Solana trades by size and measured how the price moved right after.
                    Each bucket also shows the constant-product model estimate for a representative sale.
                    Buckets with fewer than {simulation.data?.tradeNote.minimumSamples ?? 20} samples show
                    “Not enough trades” instead of an observed number.
                  </p>
                </div>
                <InfoTip
                  side="bottom"
                  text="This is history, not a forecast. It shows the median move against the trader after trades of each size, using non-anomalous trades from the last 7 days."
                />
              </div>
              <div className="mt-3">
                {simulation.isLoading && !simulation.data ? (
                  <div className="space-y-2.5">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Skeleton key={index} className="h-2 w-full" />
                    ))}
                  </div>
                ) : simulation.data ? (
                  <ObservedImpact
                    curve={simulation.data.curve}
                    minSamples={simulation.data.tradeNote.minimumSamples}
                    amount={amount}
                  />
                ) : (
                  <p className="text-[11.5px] text-haze-500">Trade evidence is unavailable for this pool.</p>
                )}
              </div>
              {simulation.data && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[9px] text-haze-600">
                  <span>
                    {simulation.data.tradeNote.count} non-anomalous trades · {fmtDateTime(simulation.data.tradeNote.from)} →{' '}
                    {fmtDateTime(simulation.data.tradeNote.to)}
                  </span>
                  <span className="">
                    pool {shortAddress(poolAddress, 6)} · as of {fmtTimeAgo(simulation.data.generatedAt)}
                  </span>
                </div>
              )}
            </section>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-[9.5px] text-haze-600">
            <span>
              Slippage is a constant-product approximation of pool depth. It ignores fees, routing and
              simultaneous trades.
            </span>
            <span className="">price {fmtUsd(price)}</span>
          </div>
        </div>

        <div className="space-y-4">
          <ExitPanel
            simulation={simulation.data}
            loading={simulation.isLoading}
            fetching={simulation.isFetching}
            error={simulation.error ? (simulation.error as Error).message : null}
            amount={amount}
            view={view}
            lastAt={lastAt}
            poolAddress={poolAddress}
            price={price}
            started={amount > 0}
            onChooseAmount={() => setAmountPromptOpen(true)}
          />
          <BacktestCard
            poolAddress={poolAddress}
            view={view}
            currentImpactPct={simulation.data ? simulation.data.verdict.impactPct * 100 : null}
          />
        </div>
      </div>

      {pool.data && (
        <CompareTray
          reference={pool.data}
          compare={comparePools}
          onAdd={handleAdd}
          onRemove={removeCompare}
          onOpen={(next) => onNavigate({ name: 'analyze', pool: next.address })}
          view={view}
          lastAt={lastAt}
          amount={amount}
        />
      )}

      <div className="space-y-3">
        <DataQualityCard simulation={simulation.data} poolAddress={poolAddress} lastAt={lastAt} />
        <EducationalCard />
      </div>

      <footer className="flex flex-col gap-2 border-t border-white/[0.06] pt-3 text-[9.5px] text-haze-600 sm:flex-row sm:items-center sm:justify-between">
        <p>
          Educational estimate, not financial advice. New tokens can lose most of their value quickly.
        </p>
        <DataAttribution />
      </footer>
      <AmountModal
        open={amountPromptOpen}
        pairName={pool.data?.name ?? 'this pool'}
        initialAmount={amount}
        confirmLabel={amount > 0 ? 'Update amount' : 'Start analysis'}
        onConfirm={(value) => {
          setAmount(value);
          setAmountPromptOpen(false);
        }}
        onClose={() => setAmountPromptOpen(false)}
      />
    </div>
  );
}
