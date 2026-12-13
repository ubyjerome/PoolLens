import { motion, useReducedMotion } from 'framer-motion';
import type { PoolDetail } from '@shared/types';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { InfoTip } from '@/components/InfoTip';
import { LiveBadge } from '@/components/LiveBadge';
import { TokenPair } from '@/components/TokenPair';
import type { LiveStatus } from '@/lib/live';
import type { ViewMode } from '@/lib/store';
import { fmtCompactUsd, fmtPct, fmtTimeAgo, fmtUsd, monthsOrYears } from '@/lib/format';
import { ArrowRight } from '@/components/Icons';

interface Props {
  pool: PoolDetail;
  source: 'live' | 'fixture';
  price: number | null;
  change: number | null;
  status: LiveStatus;
  lastAt: number | string | null;
  view: ViewMode;
  onViewChange: (view: ViewMode) => void;
  onBack: () => void;
}

export function PairHeader({
  pool,
  source,
  price,
  change,
  status,
  lastAt,
  view,
  onViewChange,
  onBack,
}: Props) {
  const reduce = useReducedMotion();
  const positive = (change ?? 0) >= 0;

  return (
    <section className="panel relative overflow-hidden p-4 sm:p-5">
      <div
        className="pointer-events-none absolute -right-12 -top-20 h-[220px] w-[320px] rounded-full bg-signal/[0.07] blur-[70px]"
        aria-hidden
      />
      <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
        <div className="flex items-center gap-2 text-[11px] text-haze-500">
          <button
            type="button"
            onClick={onBack}
            className="focus-ring inline-flex items-center gap-1.5 rounded text-haze-400 transition hover:text-haze-100"
          >
            <ArrowRight width={12} height={12} className="rotate-180" />
            Scan
          </button>
          <span className="text-haze-700">/</span>
          <span className="truncate text-haze-400">{pool.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-[10px] text-haze-600 sm:block">Detail level</span>
          <div className="inline-flex rounded-lg border border-white/10 bg-ink-950/50 p-0.5" role="group" aria-label="Detail level">
            {(['beginner', 'advanced'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onViewChange(mode)}
                aria-pressed={view === mode}
                className={`focus-ring rounded-md px-2.5 py-1 text-[10.5px] font-medium capitalize transition ${
                  view === mode
                    ? 'bg-white/[0.08] text-haze-100 shadow-sm'
                    : 'text-haze-500 hover:text-haze-300'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
          <InfoTip
            side="bottom"
            text="Beginner rounds numbers and hides raw trade samples. Advanced shows exact figures, the pool address and the observed trade-size evidence."
          />
        </div>
      </div>

      <div className="relative mt-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <motion.div layoutId={reduce ? undefined : `pair-identity-${pool.address}`}>
            <TokenPair
              name={pool.name}
              baseToken={pool.baseToken}
              quoteToken={pool.quoteToken}
              dex={pool.dex}
              size="lg"
            />
          </motion.div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[10.5px] text-haze-500">
            <span className="chip py-0.5 text-[10px] capitalize">{pool.dex}</span>
            <span className="chip py-0.5 text-[10px]">{monthsOrYears(pool.createdAt)}</span>
            {source === 'fixture' && (
              <span className="rounded-full border border-warn/25 bg-warn/[0.07] px-2 py-0.5 text-[10px] text-warn">
                Recorded data
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-start sm:items-end">
          <div className="flex items-center gap-2 text-[10px] text-haze-500">
            <span>Price</span>
            <InfoTip
              side="bottom"
              text="The latest USD price of the pair's main token. It updates as new trades stream in."
            />
            <LiveBadge status={status} lastAt={lastAt} />
          </div>
          <AnimatedNumber
            value={price}
            format={(value) => fmtUsd(value)}
            className="mt-1 text-[28px] font-semibold text-haze-100 sm:text-[34px]"
          />
          <div className="mt-1.5 flex flex-wrap items-center justify-end gap-2 text-[11px]">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold ${
                positive ? 'border-gain/25 bg-gain/[0.07] text-gain' : 'border-loss/25 bg-loss/[0.07] text-loss'
              }`}
            >
              <span aria-hidden>{positive ? '▲' : '▼'}</span>
              <span className="tabular">{fmtPct(change)}</span>
              <span className="font-normal opacity-70">24h</span>
            </span>
            <span className="inline-flex items-center gap-1 text-haze-500">
              24h volume
              <InfoTip
                side="bottom"
                text="How much value changed hands in this pool over the last 24 hours."
              />
              <span className="font-medium text-haze-300">{fmtCompactUsd(pool.volume24hUsd)}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="relative mt-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-white/[0.06] pt-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <span className="flex items-center gap-1.5 text-[10.5px] text-haze-500">
            Liquidity
            <InfoTip
              side="top"
              text="The total value of both tokens sitting in the pool. More money usually means easier exits."
            />
            <span className="font-medium text-haze-200 tabular">{fmtCompactUsd(pool.reserveUsd)}</span>
          </span>
          <span className="flex items-center gap-1.5 text-[10.5px] text-haze-500">
            FDV
            <InfoTip
              side="top"
              text="Fully diluted value: the token price multiplied by the total supply. It is not the same as pool liquidity."
            />
            <span className="font-medium text-haze-200 tabular">{fmtCompactUsd(pool.fdvUsd)}</span>
          </span>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-haze-600">
          <span>Updated {fmtTimeAgo(lastAt)}</span>
        </div>
      </div>
    </section>
  );
}
