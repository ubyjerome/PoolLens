import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import type { ChartRange, PoolDetail, PoolSummary } from '@shared/types';
import { estimateExitHours, estimateImpactPct } from '@shared/impact';
import { api } from '@/lib/api';
import { useDebouncedValue } from '@/lib/hooks';
import { useLiveStore } from '@/lib/live';
import { MAX_COMPARE } from '@/lib/store';
import type { ViewMode } from '@/lib/store';
import {
  fmtCompactUsd,
  fmtDateTime,
  fmtPct,
  fmtTimeAgo,
  fmtTimeToSell,
  fmtUsd,
  shortAddress,
} from '@/lib/format';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckIcon,
  LockIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from '@/components/Icons';
import { InfoTip } from '@/components/InfoTip';
import { DataAttribution } from '@/components/Attribution';
import { Skeleton } from '@/components/Skeleton';
import { CompareChart, COMPARE_COLORS } from './CompareChart';

interface Props {
  reference: PoolDetail;
  compare: PoolSummary[];
  onAdd: (pool: PoolSummary) => boolean;
  onRemove: (address: string) => void;
  onOpen: (pool: PoolSummary) => void;
  view: ViewMode;
  lastAt: number | string | null;
  amount: number;
}

const RANGES: ChartRange[] = ['1H', '6H', '24H', '7D'];
const THIN_RESERVE_USD = 50_000;

function useFlash(value: number | null | undefined) {
  const previous = useRef<number | null>(null);
  const [direction, setDirection] = useState<'up' | 'down' | null>(null);
  useEffect(() => {
    if (value === null || value === undefined) return;
    if (previous.current !== null && value !== previous.current && Number.isFinite(value)) {
      setDirection(value > previous.current ? 'up' : 'down');
      const timer = setTimeout(() => setDirection(null), 900);
      previous.current = value;
      return () => clearTimeout(timer);
    }
    previous.current = value;
  }, [value]);
  return direction;
}

function FlashCell({ value, children }: { value: number | null; children: React.ReactNode }) {
  const direction = useFlash(value);
  return (
    <span
      key={`${value}-${direction ?? 'idle'}`}
      className={`inline-flex rounded px-1 py-0.5 tabular ${
        direction === 'up' ? 'animate-flashUp' : direction === 'down' ? 'animate-flashDown' : ''
      }`}
    >
      {children}
    </span>
  );
}

function AddPairPanel({
  open,
  onClose,
  existing,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  existing: string[];
  onAdd: (pool: PoolSummary) => boolean;
}) {
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query, 280);
  const inputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const search = useQuery({
    queryKey: ['compare-search', debounced],
    queryFn: ({ signal }) => api.search(debounced, signal),
    enabled: open && debounced.trim().length >= 2,
    staleTime: 20_000,
  });
  const trending = useQuery({
    queryKey: ['trending'],
    queryFn: ({ signal }) => api.trending(signal),
    enabled: open && debounced.trim().length < 2,
    staleTime: 20_000,
  });

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 2400);
    return () => clearTimeout(timer);
  }, [feedback]);

  if (!open) return null;

  const source = debounced.trim().length >= 2 ? search.data?.pools ?? [] : trending.data?.pools ?? [];
  const options = source.filter((pool) => !existing.includes(pool.address)).slice(0, 8);
  const loading = debounced.trim().length >= 2 ? search.isLoading : trending.isLoading;

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="mt-3 rounded-lg border border-white/[0.08] bg-ink-950/60 p-3">
        <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-ink-900/70 px-2.5 py-1.5 focus-within:border-signal/40">
          <SearchIcon width={14} height={14} className="text-haze-500" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search a Solana pair to add…"
            className="w-full bg-transparent text-[12px] text-haze-100 placeholder:text-haze-600 focus:outline-none"
            aria-label="Search pools to compare"
          />
          <button type="button" onClick={onClose} className="focus-ring rounded p-0.5 text-haze-500 hover:text-haze-200" aria-label="Close add pair panel">
            <XIcon width={14} height={14} />
          </button>
        </div>
        {feedback && <div className="mt-2 text-[10.5px] text-gain">{feedback}</div>}
        <div className="mt-2 max-h-60 overflow-y-auto pr-1">
          {loading &&
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-3 px-1 py-2">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-5 w-14" />
              </div>
            ))}
          {!loading && options.length === 0 && (
            <p className="px-1 py-3 text-[11px] text-haze-500">
              {debounced.trim().length >= 2 ? 'No pools matched that search.' : 'No suggestions available right now.'}
            </p>
          )}
          {!loading &&
            options.map((pool) => (
              <div key={pool.address} className="flex items-center justify-between gap-3 rounded-md px-1 py-1.5 hover:bg-white/[0.03]">
                <div className="min-w-0">
                  <div className="truncate text-[12px] text-haze-200">{pool.name}</div>
                  <div className="text-[9.5px] text-haze-600">
                    {pool.dex} · {fmtCompactUsd(pool.reserveUsd)} liquidity · {fmtUsd(pool.priceUsd)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const added = onAdd(pool);
                    if (added) {
                      setQuery('');
                      setFeedback(null);
                      onClose();
                    } else {
                      setFeedback(`${pool.name} could not be added.`);
                    }
                  }}
                  className="focus-ring inline-flex shrink-0 items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[10.5px] text-haze-200 transition hover:border-signal/40 hover:text-signal"
                >
                  <PlusIcon width={11} height={11} />
                  Add
                </button>
              </div>
            ))}
        </div>
        {debounced.trim().length < 2 && (
          <p className="mt-1 px-1 text-[9.5px] text-haze-600">Showing trending pools. Type to search all Solana pools.</p>
        )}
      </div>
    </motion.div>
  );
}

interface CompareRow {
  pool: PoolSummary;
  price: number | null;
  change: number | null;
  reserve: number | null;
  volume: number | null;
  updatedAt: string | number | null;
  exitDropPct: number | null;
  exitHours: number | null;
  thin: boolean;
}

function summarySentence(rows: CompareRow[], amount: number): string | null {
  if (!(amount > 0)) return null;
  const valid = rows.filter((row) => row.exitDropPct !== null);
  if (valid.length === 0) return null;
  const lowest = valid.reduce((best, row) =>
    (row.exitDropPct ?? Infinity) < (best.exitDropPct ?? Infinity) ? row : best,
  );
  const highest = valid.reduce((best, row) =>
    (row.exitDropPct ?? -Infinity) > (best.exitDropPct ?? -Infinity) ? row : best,
  );
  if (lowest.pool.address === highest.pool.address) {
    return `For a ${fmtUsd(amount)} sale, ${lowest.pool.name} is the only pool here with an exit estimate.`;
  }
  const withReserve = rows.filter((row) => row.reserve !== null);
  const leastLiquidity = withReserve.reduce((best, row) =>
    (row.reserve ?? Infinity) < (best.reserve ?? Infinity) ? row : best,
  );
  const highestText =
    leastLiquidity.pool.address === highest.pool.address
      ? `${highest.pool.name} has the highest, with the least liquidity.`
      : `${highest.pool.name} has the highest estimated drop.`;
  return `For a ${fmtUsd(amount)} sale, ${lowest.pool.name} has the lowest estimated drop. ${highestText}`;
}

export function CompareTray({ reference, compare, onAdd, onRemove, onOpen, view, lastAt, amount }: Props) {
  const [range, setRange] = useState<ChartRange>('24H');
  const [addOpen, setAddOpen] = useState(false);
  const [sort, setSort] = useState<'default' | 'desc' | 'asc'>('default');
  const prices = useLiveStore((state) => state.prices);

  const allPools = useMemo(() => [reference, ...compare], [reference, compare]);
  const allKey = allPools.map((pool) => pool.address).join(',');
  const hasCompare = compare.length > 0;

  const chart = useQuery({
    queryKey: ['compare', range, allKey],
    queryFn: ({ signal }) => api.compare(allPools.map((pool) => pool.address), range, signal),
    enabled: hasCompare,
    staleTime: 15_000,
    refetchInterval: 25_000,
  });

  const quotes = useQuery({
    queryKey: ['compare-quotes', allKey],
    queryFn: ({ signal }) => api.quotes(allPools.map((pool) => pool.address), signal),
    refetchInterval: 20_000,
    staleTime: 10_000,
  });

  const colors = useMemo(() => {
    const map: Record<string, string> = { [reference.address]: COMPARE_COLORS[0]! };
    compare.forEach((pool, index) => {
      map[pool.address] = COMPARE_COLORS[(index + 1) % COMPARE_COLORS.length]!;
    });
    return map;
  }, [reference.address, compare]);

  const quoteMap = useMemo(() => {
    const map = new Map<string, { priceUsd: number | null; change24h: number | null; reserveUsd: number | null; volume24hUsd: number | null; updatedAt: string }>();
    for (const quote of quotes.data?.quotes ?? []) map.set(quote.address, quote);
    return map;
  }, [quotes.data]);

  const rows: CompareRow[] = allPools.map((pool) => {
    const quote = quoteMap.get(pool.address);
    const live = prices[pool.address];
    const reserve = quote?.reserveUsd ?? pool.reserveUsd;
    const volume = quote?.volume24hUsd ?? pool.volume24hUsd;
    return {
      pool,
      price: live?.priceUsd ?? quote?.priceUsd ?? pool.priceUsd,
      change: quote?.change24h ?? live?.change24h ?? pool.change24h,
      reserve,
      volume,
      updatedAt: quote?.updatedAt ?? lastAt,
      exitDropPct:
        amount > 0 && reserve !== null && reserve > 0 ? estimateImpactPct(amount, reserve) * 100 : null,
      exitHours: amount > 0 && volume !== null && volume > 0 ? estimateExitHours(amount, volume) : null,
      thin: reserve !== null && reserve < THIN_RESERVE_USD,
    };
  });

  const orderedRows = useMemo(() => {
    if (sort === 'default') return rows;
    return [...rows].sort((a, b) => {
      const aValue = a.exitDropPct ?? -1;
      const bValue = b.exitDropPct ?? -1;
      return sort === 'desc' ? bValue - aValue : aValue - bValue;
    });
    // rows are recomputed each render from live quotes; sort key is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sort, quoteMap, prices, amount, lastAt, allPools]);

  const cycleSort = () => {
    setSort((value) => (value === 'default' ? 'desc' : value === 'desc' ? 'asc' : 'default'));
  };

  const precise = view === 'advanced';
  const summary = summarySentence(rows, amount);

  return (
    <section id="compare" className="scroll-mt-5">
      <div className="glass rounded-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-haze-100">Put pairs side by side</h2>
            <p className="mt-1 max-w-xl text-[11.5px] text-haze-500">
              Every line starts at 0% so pools with very different prices can be compared fairly. The
              pair you opened stays fixed as the reference.
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={() => setAddOpen((value) => !value)}
              disabled={compare.length >= MAX_COMPARE}
              className="btn-ghost text-[11.5px] disabled:cursor-not-allowed disabled:opacity-50"
              title={compare.length >= MAX_COMPARE ? 'Remove a pair to add another' : 'Add a pair'}
            >
              <PlusIcon width={13} height={13} />
              Add pair
              <span className="text-[9.5px] text-haze-500">
                {compare.length}/{MAX_COMPARE}
              </span>
            </button>
            <DataAttribution />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="chip border-signal/30 bg-signal/[0.07] py-1 text-[10.5px] text-signal">
            <LockIcon width={11} height={11} />
            Reference
            <span className="max-w-[130px] truncate font-medium text-haze-100">{reference.name}</span>
          </span>
          <AnimatePresence initial={false}>
            {compare.map((pool) => (
              <motion.span
                key={pool.address}
                layout
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.16 }}
                className="chip py-1 pr-1.5 text-[10.5px]"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: colors[pool.address] }} aria-hidden />
                <button
                  type="button"
                  onClick={() => onOpen(pool)}
                  className="focus-ring max-w-[140px] truncate rounded text-left text-haze-200 hover:text-haze-100"
                  title={`Open ${pool.name}`}
                >
                  {pool.name}
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(pool.address)}
                  aria-label={`Remove ${pool.name} from compare`}
                  className="focus-ring inline-flex h-4 w-4 items-center justify-center rounded-full text-haze-500 hover:text-loss"
                >
                  <XIcon width={10} height={10} />
                </button>
              </motion.span>
            ))}
          </AnimatePresence>
          {compare.length === 0 && (
            <span className="text-[10.5px] text-haze-600">Add up to four pairs to compare against the reference.</span>
          )}
        </div>

        <AnimatePresence initial={false}>
          {addOpen && (
            <AddPairPanel
              open={addOpen}
              onClose={() => setAddOpen(false)}
              existing={allPools.map((pool) => pool.address)}
              onAdd={(pool) => onAdd(pool)}
            />
          )}
        </AnimatePresence>

        {!hasCompare ? (
          <div className="mt-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-white/10 bg-white/[0.015] p-5">
            <div className="flex items-center gap-2 text-[12.5px] font-medium text-haze-200">
              <ArrowRight width={14} height={14} className="text-signal" />
              Add a second pair to see a normalized comparison.
            </div>
            <p className="max-w-lg text-[11px] text-haze-500">
              You can add pools from search or trending right here. Remove them any time; the
              tray is saved in this browser.
            </p>
            <button type="button" onClick={() => setAddOpen(true)} className="btn-primary text-[11.5px]">
              <PlusIcon width={13} height={13} />
              Add your first comparison
            </button>
          </div>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[10.5px] text-haze-500">
                <span>Normalized performance</span>
                <InfoTip text="Each pair is shown as percent change from the start of the selected window, so a $0.001 token and a $100 token are directly comparable." />
                <span className="rounded border border-white/10 bg-white/[0.04] px-1 py-0.5 text-[8.5px] uppercase text-haze-400">
                  starts at 0%
                </span>
              </div>
              <div className="inline-flex rounded-lg border border-white/10 bg-ink-950/50 p-0.5" role="group" aria-label="Compare chart range">
                {RANGES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRange(value)}
                    aria-pressed={range === value}
                    className={`focus-ring rounded-md px-2 py-0.5 text-[9.5px] transition ${
                      range === value ? 'bg-white/[0.08] text-haze-100' : 'text-haze-500 hover:text-haze-300'
                    }`}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-2 grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_430px]">
              <div className="min-w-0 overflow-hidden rounded-lg border border-white/[0.06] bg-ink-950/30">
                {chart.isLoading ? (
                  <div className="flex h-[280px] items-center justify-center">
                    <Skeleton className="h-full w-full" />
                  </div>
                ) : chart.isError ? (
                  <div className="flex h-[280px] items-center justify-center px-4 text-center text-[11.5px] text-loss">
                    Could not load the comparison chart. {(chart.error as Error)?.message}
                  </div>
                ) : (
                  <CompareChart
                    series={chart.data?.series ?? []}
                    livePrices={prices}
                    colors={colors}
                    className="h-[280px] w-full"
                  />
                )}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-white/[0.05] px-3 py-2">
                  {rows.map((row, index) => (
                    <span key={row.pool.address} className="inline-flex items-center gap-1.5 text-[9.5px] text-haze-500">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: colors[row.pool.address] ?? COMPARE_COLORS[index] }} aria-hidden />
                      <span className="text-haze-300">{row.pool.name}</span>
                      <span className="tabular text-haze-400">{fmtCompactUsd(row.reserve)} liquidity</span>
                      {row.thin && <span className="font-medium text-warn">thin</span>}
                    </span>
                  ))}
                  <span className="ml-auto text-[8.5px] text-haze-600">
                    {chart.data?.source === 'fixture' ? 'recorded data · ' : ''}
                    as of {fmtDateTime(chart.data?.updatedAt ?? lastAt)}
                  </span>
                </div>
              </div>

              <div className="overflow-hidden rounded-lg border border-white/[0.06] bg-ink-950/30">
                {summary && (
                  <p className="border-b border-white/[0.06] px-3 py-2.5 text-[10.5px] text-haze-400">
                    <span className="font-semibold text-haze-100">Summary: </span>
                    {summary}
                  </p>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[380px] table-fixed text-left">
                    <thead>
                      <tr className="border-b border-white/[0.06] text-[8.5px] uppercase text-haze-600">
                        <th className="w-[24%] px-2 py-2 font-medium">Pair</th>
                        <th className="w-[14%] px-1.5 py-2 text-right font-medium">Price</th>
                        <th className="w-[9%] px-1.5 py-2 text-right font-medium">24h</th>
                        <th
                          className="w-[28%] px-1.5 py-2 text-right font-medium"
                          aria-sort={sort === 'asc' ? 'ascending' : sort === 'desc' ? 'descending' : 'none'}
                        >
                          <span className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={cycleSort}
                              className="focus-ring inline-flex items-center gap-1 rounded text-right transition hover:text-haze-300"
                              title={`Sort by estimated exit cost for ${fmtUsd(amount)}. Click to cycle: highest, lowest, pool order.`}
                            >
                              <span>
                                Exit cost
                                <span className="block text-[7.5px] normal-case text-haze-500">
                                  for {amount > 0 ? fmtCompactUsd(amount) : '—'}
                                </span>
                              </span>
                              {sort === 'desc' ? (
                                <ArrowDown width={10} height={10} className="text-signal" />
                              ) : sort === 'asc' ? (
                                <ArrowUp width={10} height={10} className="text-signal" />
                              ) : null}
                            </button>
                            <InfoTip
                              side="bottom"
                              text={`Estimated price drop and time to sell ${fmtUsd(amount)} into each pool. Time assumes 10% of the pool's hourly trading volume. Thin pools have under $50,000 of liquidity, so their large percentage moves are weaker signals.`}
                            />
                          </span>
                        </th>
                        <th className="w-[12%] px-1.5 py-2 text-right font-medium">Liquidity</th>
                        <th className="w-[13%] px-2 py-2 text-right font-medium">Volume</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orderedRows.map((row) => {
                        const positive = (row.change ?? 0) >= 0;
                        return (
                          <tr
                            key={row.pool.address}
                            className={`border-b border-white/[0.04] text-[9.5px] last:border-0 ${
                              row.pool.address === reference.address ? 'bg-signal/[0.035]' : ''
                            }`}
                          >
                            <td className="px-2 py-2">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: colors[row.pool.address] }} aria-hidden />
                                <span className="truncate font-medium text-haze-200">{row.pool.name}</span>
                              </div>
                              <div className="mt-0.5 truncate pl-3 text-[7.5px] text-haze-600">
                                {shortAddress(row.pool.address, 4)} · {fmtTimeAgo(row.updatedAt)}
                              </div>
                            </td>
                            <td className="truncate px-1.5 py-2 text-right">
                              <FlashCell value={row.price}>{precise ? fmtUsd(row.price, { precise: true }) : fmtUsd(row.price)}</FlashCell>
                            </td>
                            <td className={`truncate px-1.5 py-2 text-right font-medium tabular ${positive ? 'text-gain' : 'text-loss'}`}>
                              {fmtPct(row.change)}
                            </td>
                            <td
                              className="px-1.5 py-2 text-right"
                              title={
                                row.exitDropPct === null
                                  ? 'Choose a sale amount and usable liquidity for an estimate.'
                                  : `Estimated drop ${row.exitDropPct.toFixed(2)}% and about ${
                                      row.exitHours === null ? 'unknown' : fmtTimeToSell(row.exitHours)
                                    } to sell ${fmtUsd(amount)}.`
                              }
                            >
                              <span className="block font-medium tabular text-signal">
                                {row.exitDropPct === null ? '—' : `−${row.exitDropPct.toFixed(2)}%`}
                              </span>
                              <span className="block text-[7.5px] text-haze-500">
                                {row.exitHours === null ? '—' : fmtTimeToSell(row.exitHours)}
                              </span>
                              {row.thin && (
                                <span className="mt-0.5 inline-flex rounded border border-warn/25 bg-warn/[0.07] px-1 py-0 text-[7px] font-medium uppercase text-warn">
                                  Thin pool
                                </span>
                              )}
                            </td>
                            <td className="truncate px-1.5 py-2 text-right tabular text-haze-300">
                              {precise ? fmtUsd(row.reserve) : fmtCompactUsd(row.reserve)}
                            </td>
                            <td className="truncate px-2 py-2 text-right tabular text-haze-300">
                              {precise ? fmtUsd(row.volume) : fmtCompactUsd(row.volume)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-white/[0.05] px-3 py-2 text-[8.5px] text-haze-600">
                  <span className="inline-flex items-center gap-1">
                    <CheckIcon width={10} height={10} className="text-gain" />
                    Rows flash on price change{amount > 0 ? ` · exit cost for ${fmtCompactUsd(amount)}` : ''}
                  </span>
                  <span className="tabular">as of {fmtTimeAgo(lastAt)}</span>
                </div>
              </div>
            </div>

            <p className="mt-2 text-right text-[9px] text-haze-600">
              Quotes refresh every 20s when the stream is quiet. Estimate only, not financial advice.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
