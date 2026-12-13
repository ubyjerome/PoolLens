import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Route } from '@/lib/router';
import { api } from '@/lib/api';
import { isValidSolanaAddress, looksLikeUrl, parseGeckoTerminalUrl } from '@shared/solana';
import type { PoolSummary } from '@shared/types';
import { ArrowRight, SearchIcon, XIcon } from '@/components/Icons';
import { PairCard } from '@/components/PairCard';
import { PairCardSkeleton } from '@/components/Skeleton';
import { DataAttribution } from '@/components/Attribution';
import { fmtTimeAgo } from '@/lib/format';

interface Props {
  onNavigate: (route: Route) => void;
}

export function ScanScreen({ onNavigate }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trending = useQuery({
    queryKey: ['trending'],
    queryFn: ({ signal }) => api.trending(signal),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

  const search = useQuery({
    queryKey: ['search', searchQuery],
    queryFn: ({ signal }) => api.search(searchQuery, signal),
    enabled: submitted && searchQuery.length > 0,
    staleTime: 20_000,
  });

  const pools = trending.data?.pools ?? [];
  const results = search.data?.pools ?? [];
  const showingSearch = submitted && searchQuery.length > 0;

  function openPool(pool: PoolSummary) {
    onNavigate({ name: 'analyze', pool: pool.address });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const value = input.trim();
    if (!value) {
      setError('Paste a GeckoTerminal pool link or type a token pair to search.');
      inputRef.current?.focus();
      return;
    }
    if (looksLikeUrl(value)) {
      const parsed = parseGeckoTerminalUrl(value);
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      setError(null);
      onNavigate({ name: 'analyze', pool: parsed.address });
      return;
    }
    if (isValidSolanaAddress(value)) {
      setError(null);
      onNavigate({ name: 'analyze', pool: value });
      return;
    }
    setError(null);
    setSubmitted(true);
    setSearchQuery(value);
  }

  function quickSearch(value: string) {
    setInput(value);
    setError(null);
    setSubmitted(true);
    setSearchQuery(value);
    requestAnimationFrame(() => {
      document.getElementById('market')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const example = pools[0];

  return (
    <div className="relative">
      <section className="relative overflow-hidden rounded-[20px] border border-white/[0.08] bg-ink-900/50 px-5 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-12">
        <div className="grid-lines pointer-events-none absolute inset-0 opacity-70" aria-hidden />
        <div
          className="pointer-events-none absolute -right-20 -top-24 h-[360px] w-[360px] rounded-full bg-signal/[0.10] blur-[90px]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-32 left-1/3 h-[300px] w-[420px] rounded-full bg-gain/[0.05] blur-[110px]"
          aria-hidden
        />
        <div className="relative max-w-3xl">
          <h1 className="mt-4 text-[34px] font-semibold text-haze-100 sm:text-[46px] lg:text-[54px]">
            Know how hard it is
            <br className="hidden sm:block" /> to get <span className="text-signal">out</span>.
          </h1>
          <p className="mt-4 max-w-xl text-[14px] text-haze-400 sm:text-[15px]">
            Paste a Solana pool link or search a pair. See a live price chart, then test how much
            selling a chosen amount could move the price. Every number gets a plain-English
            explanation.
          </p>

          <form onSubmit={submit} className="mt-6" role="search">
            <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-ink-950/70 p-2 shadow-glass transition focus-within:border-signal/50 sm:flex-row sm:items-center">
              <div className="flex flex-1 items-center gap-2.5 px-2">
                <SearchIcon width={18} height={18} className="shrink-0 text-haze-500" />
                <label htmlFor="pool-input" className="sr-only">
                  Paste a GeckoTerminal pool link or search a token pair
                </label>
                <input
                  ref={inputRef}
                  id="pool-input"
                  value={input}
                  onChange={(event) => {
                    setInput(event.target.value);
                    if (error) setError(null);
                    if (submitted) {
                      setSubmitted(false);
                      setSearchQuery('');
                    }
                  }}
                  placeholder="Paste a GeckoTerminal pool link or search a token pair"
                  className="w-full bg-transparent py-2 text-[13.5px] text-haze-100 placeholder:text-haze-600 focus:outline-none"
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'scan-error' : undefined}
                />
              </div>
              <button type="submit" className="btn-primary w-full sm:w-auto">
                {looksLikeUrl(input) || isValidSolanaAddress(input.trim()) ? 'Analyze pool' : 'Search pairs'}
                <ArrowRight width={15} height={15} />
              </button>
            </div>
            {error && (
              <p id="scan-error" role="alert" className="mt-2.5 flex items-start gap-2 text-[12px] text-loss">
                <XIcon width={14} height={14} className="mt-0.5 shrink-0" />
                {error}
              </p>
            )}
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] text-haze-500">
            <span>Try a search:</span>
            <button type="button" onClick={() => quickSearch('bonk')} className="focus-ring rounded text-haze-300 underline decoration-white/20 underline-offset-2 hover:text-haze-100">
              BONK
            </button>
            <button type="button" onClick={() => quickSearch('sol')} className="focus-ring rounded text-haze-300 underline decoration-white/20 underline-offset-2 hover:text-haze-100">
              SOL / USDC
            </button>
            {example && (
              <>
                <span className="text-haze-700" aria-hidden>
                  or
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'analyze', pool: example.address })}
                  className="focus-ring rounded text-haze-300 underline decoration-white/20 underline-offset-2 hover:text-haze-100"
                >
                  open {example.name}
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      <section id="market" className="mt-8 scroll-mt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="mt-1 text-xl font-semibold text-haze-100">
              {showingSearch ? `Results for “${searchQuery}”` : 'Trading now on Solana'}
            </h2>
            <p className="mt-1 text-[12px] text-haze-500">
              {showingSearch
                ? 'Pick a pair to open its exit check.'
                : 'Five pools moving right now. Click a card to analyze it.'}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10.5px] text-haze-400">
              <span className="h-1.5 w-1.5 rounded-full bg-gain" aria-hidden />
              {trending.isFetching ? 'Refreshing' : 'Updated'} {fmtTimeAgo(trending.dataUpdatedAt || Date.now())}
            </span>
            <DataAttribution />
          </div>
        </div>

        {(trending.data?.source === 'fixture' || search.data?.source === 'fixture') && (
          <div className="mt-3 rounded-lg border border-warn/20 bg-warn/[0.05] px-3 py-2 text-[11.5px] text-warn">
            Showing recorded data because the live API could not be reached. Figures may be out of date.
          </div>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
          {showingSearch && search.isLoading && Array.from({ length: 6 }).map((_, i) => <PairCardSkeleton key={i} />)}
          {showingSearch && !search.isLoading && results.length === 0 && (
            <div className="panel col-span-full flex flex-col items-start gap-2 p-6">
              <p className="text-[13px] font-medium text-haze-200">No Solana pools found for “{searchQuery}”.</p>
              <p className="text-[12px] text-haze-500">
                Try a token symbol, a token name, or paste a GeckoTerminal pool link.
              </p>
              <button type="button" onClick={() => { setSubmitted(false); setSearchQuery(''); }} className="btn-ghost mt-2">
                Clear search
              </button>
            </div>
          )}
          {showingSearch &&
            !search.isLoading &&
            results.map((pool, index) => (
              <PairCard
                key={pool.address}
                pool={pool}
                index={index}
                onOpen={openPool}
              />
            ))}

          {!showingSearch && trending.isLoading && Array.from({ length: 5 }).map((_, i) => <PairCardSkeleton key={i} />)}
          {!showingSearch && trending.isError && (
            <div className="panel col-span-full p-6 text-[12.5px] text-loss">
              Could not load market data. {(trending.error as Error)?.message}
            </div>
          )}
          {!showingSearch &&
            pools.slice(0, 5).map((pool, index) => (
              <PairCard
                key={pool.address}
                pool={pool}
                index={index}
                onOpen={openPool}
              />
            ))}
        </div>
        {showingSearch && (
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              setSearchQuery('');
              setInput('');
            }}
            className="mt-4 text-[11.5px] text-haze-500 underline decoration-white/15 underline-offset-2 hover:text-haze-300"
          >
            Clear search and return to trending pools
          </button>
        )}
      </section>

      <section className="mt-8">
        <div className="rounded-card border border-white/[0.07] bg-ink-900/50 p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="mt-1 text-[15px] font-semibold text-haze-100">Three steps, no trading jargon.</h2>
            </div>
            <span className="hidden text-[11px] text-haze-600 sm:block">Estimate only · not financial advice</span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { n: '01', title: 'Pick a pair', body: 'Choose a live Solana pool from the cards or paste its link.' },
              { n: '02', title: 'Choose an amount', body: 'Use the slider or presets to test a sale size in US dollars.' },
              { n: '03', title: 'Read the verdict', body: 'See the estimated price impact, how long a sale could take, and what it means.' },
            ].map((step, index) => (
              <div key={step.n} className="relative rounded-lg border border-white/[0.06] bg-white/[0.02] p-4">
                <div className="flex items-center gap-2">
                  <span className=" text-[10px] text-signal">{step.n}</span>
                  <span className="h-px flex-1 bg-white/[0.07]" aria-hidden />
                  {index < 2 && <ArrowRight width={12} height={12} className="text-haze-600" />}
                </div>
                <div className="mt-2 text-[13px] font-medium text-haze-200">{step.title}</div>
                <p className="mt-1 text-[11.5px] text-haze-500">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="mt-10 flex flex-col gap-3 border-t border-white/[0.06] pt-4 text-[10.5px] text-haze-600 sm:flex-row sm:items-center sm:justify-between">
        <p>
          Educational estimate, not financial advice. New tokens can lose most of their value quickly.
        </p>
        <div className="flex items-center gap-3">
          <DataAttribution />
        </div>
      </footer>
    </div>
  );
}
