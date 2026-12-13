import { motion, useReducedMotion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import type { PoolSummary } from '@shared/types';
import { api } from '@/lib/api';
import { fmtCompactUsd, fmtPct, fmtUsd } from '@/lib/format';
import { Sparkline } from './Sparkline';
import { TokenPair } from './TokenPair';
import { InfoTip } from './InfoTip';
import { Skeleton } from './Skeleton';

interface Props {
  pool: PoolSummary;
  onOpen: (pool: PoolSummary) => void;
  index?: number;
}

export function PairCard({ pool, onOpen, index = 0 }: Props) {
  const reduce = useReducedMotion();
  const sparkline = useQuery({
    queryKey: ['sparkline', pool.address],
    queryFn: ({ signal }) => api.sparkline(pool.address, signal),
    staleTime: 30_000,
    retry: 1,
  });
  const change = pool.change24h ?? 0;
  const positive = change >= 0;
  const values = sparkline.data?.values ?? [];

  return (
    <motion.article
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: index * 0.04 }}
      className="group relative flex cursor-pointer flex-col gap-3.5 rounded-card border border-white/[0.07] bg-ink-850/70 p-4 transition-colors hover:border-white/[0.14] hover:bg-ink-800/80 focus-within:border-signal/40"
      onClick={() => onOpen(pool)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen(pool);
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`Open analysis for ${pool.name}`}
    >
      <div className="flex items-start justify-between gap-2">
        <motion.div layoutId={reduce ? undefined : `pair-identity-${pool.address}`}>
          <TokenPair name={pool.name} baseToken={pool.baseToken} quoteToken={pool.quoteToken} dex={pool.dex} />
        </motion.div>
      </div>

      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[19px] font-semibold text-haze-100 tabular">
            {fmtUsd(pool.priceUsd)}
          </div>
          <div className={`mt-1 flex items-center gap-1 text-[12px] font-semibold ${positive ? 'text-gain' : 'text-loss'}`}>
            <span aria-hidden>{positive ? '▲' : '▼'}</span>
            <span className="tabular">{fmtPct(pool.change24h)}</span>
            <span className="font-normal text-haze-500">24h</span>
          </div>
        </div>
        <div className="shrink-0">
          {sparkline.isLoading ? (
            <Skeleton className="h-10 w-[116px]" />
          ) : (
            <Sparkline values={values} positive={positive} width={116} height={40} />
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 border-t border-white/[0.06] pt-3 text-[10.5px]">
        <div>
          <div className="flex items-center gap-1 text-haze-500">
            <span>Liquidity</span>
            <InfoTip
              side="top"
              text="The total value of the tokens sitting in this pool. More money in the pool usually means easier exits."
            />
          </div>
          <div className="mt-0.5 font-medium text-haze-300 tabular">{fmtCompactUsd(pool.reserveUsd)}</div>
        </div>
        <div className="text-right">
          <div className="flex items-center justify-end gap-1 text-haze-500">
            <span>24h volume</span>
            <InfoTip
              side="top"
              text="How much value changed hands in this pool over the last 24 hours."
            />
          </div>
          <div className="mt-0.5 font-medium text-haze-300 tabular">{fmtCompactUsd(pool.volume24hUsd)}</div>
        </div>
      </div>
    </motion.article>
  );
}
