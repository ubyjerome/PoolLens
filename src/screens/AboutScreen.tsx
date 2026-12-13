import type { Route } from '@/lib/router';
import { DataAttribution } from '@/components/Attribution';
import { SearchIcon, ShieldIcon } from '@/components/Icons';

interface Props {
  onNavigate: (route: Route) => void;
}

const SECTIONS = [
  {
    id: '01',
    title: 'The question',
    body: (
      <>
        <p>
          Most tools tell you how much a token is worth right now. They do not tell you what happens to
          that number when <em className="not-italic font-medium text-haze-200">you</em> try to leave.
        </p>
        <p>
          This tool asks one narrow question: if you sold a chosen amount of this pool&apos;s token today,
          how much would the price move against you, how long might it take, and what would you end up
          with? It is built for the long tail of Solana pools, where thin liquidity is the norm and the gap
          between a chart price and an exit is large.
        </p>
        <p className="text-haze-400">
          Nothing here places an order. There is no wallet connect, no transaction, no signature. It is a
          reading tool, not a trading tool.
        </p>
      </>
    ),
  },
  {
    id: '02',
    title: 'How the estimate works',
    body: (
      <>
        <p>
          Pool reserves and trade history come from CoinGecko&apos;s GeckoTerminal on-chain data. For the
          slippage estimate we treat the pool as a constant-product market maker — the same shape used by
          most Solana AMMs — and solve for the price change caused by a sale of your chosen size.
        </p>
        <div className="my-3 rounded-lg border border-white/[0.07] bg-ink-950/60 p-3 text-[11px] text-haze-300">
          <div>impact = 1 − (1 + 2·S / R)⁻²</div>
          <div className="mt-1 text-haze-500">S = sale size · R = pool reserve on the sold side</div>
        </div>
        <p>
          The inverse gives the largest sale that keeps impact under a target. Exit time assumes you can
          move roughly 10% of the pool&apos;s hourly volume without dominating it. The dashed path on the
          chart spreads your sale across that window; it is a rough projection, not a price forecast.
        </p>
        <p>
          Observed moves come from recent non-anomalous trades. We bucket them by USD size and show the
          median move against the trader. Buckets with fewer than 20 trades are shown as
          &ldquo;Not enough trades&rdquo; rather than a misleading number.
        </p>
      </>
    ),
  },
  {
    id: '03',
    title: 'What can go wrong',
    body: (
      <>
        <ul className="ml-4 list-disc space-y-1.5 text-haze-400">
          <li>Computed reserves and constant-product math are an approximation, not a quote.</li>
          <li>Fees, priority fees, routing, MEV and simultaneous trades are not modelled.</li>
          <li>Live prices can be stale, delayed or missing for very new pools.</li>
          <li>Thin pools can move far more than any model suggests, especially during a rush for the exit.</li>
          <li>Observed history is not a promise about the next trade.</li>
        </ul>
        <p className="mt-3">
          Treat every number as a range that could be wrong, and never as a guarantee of what you will
          receive.
        </p>
      </>
    ),
  },
  {
    id: '04',
    title: 'Solana & data',
    body: (
      <>
        <p>
          Built for the Solana long tail, using CoinGecko&apos;s Onchain API and GeckoTerminal pool data.
          Live updates arrive over the OnchainTrade WebSocket, proxied through this app&apos;s server so
          the API key never reaches your browser. When the stream drops, the interface says so and falls
          back to polling.
        </p>
        <p className="text-haze-400">
          Pool, OHLCV and trade history refresh on a short cache (about 12 seconds) to stay within API
          limits. Recorded fixtures keep the demo usable if the API is unavailable.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <a
            href="https://www.coingecko.com/en/api/onchain"
            target="_blank"
            rel="noreferrer noopener"
            className="btn-ghost text-[11px]"
          >
            CoinGecko Onchain API
          </a>
        </div>
      </>
    ),
  },
];

export function AboutScreen({ onNavigate }: Props) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <section className="panel relative overflow-hidden p-5 sm:p-6">
        <div
          className="pointer-events-none absolute -right-16 -top-24 h-[240px] w-[340px] rounded-full bg-signal/[0.07] blur-[70px]"
          aria-hidden
        />
        <h1 className="mt-2 text-2xl font-semibold text-haze-100">
          Before you exit, look at the exit.
        </h1>
        <p className="mt-2 max-w-xl text-[12.5px] text-haze-400">
          Pool Lens is an exit-liquidity reading tool for Solana pools. Paste a pool link, pick a size, and see the
          cost of leaving — in plain English, with the math and the caveats in view.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => onNavigate({ name: 'scan' })} className="btn-primary">
            <SearchIcon width={15} height={15} />
            Scan a pair
          </button>
          <span className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[10px] text-haze-400">
            <ShieldIcon width={12} height={12} className="text-gain" />
            No wallet. No orders. Analysis only.
          </span>
        </div>
      </section>

      {SECTIONS.map((section) => (
        <section key={section.id} className="panel p-5">
          <div className="flex items-baseline gap-3">
            <span className=" text-[10px] text-signal">{section.id}</span>
            <h2 className="text-[14px] font-semibold text-haze-100">{section.title}</h2>
          </div>
          <div className="mt-2.5 space-y-2.5 text-[12px] text-haze-300">
            {section.body}
          </div>
        </section>
      ))}

      <section className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[13px] font-semibold text-haze-100">Data & attribution</h2>
            <p className="mt-1 text-[10.5px] text-haze-500">
              Pool, price and trade data by CoinGecko / GeckoTerminal. Demo data is labelled where shown.
            </p>
          </div>
        </div>
        <div className="mt-3 border-t border-white/[0.06] pt-3 text-[10.5px] text-haze-500">
          <p>
            This project is educational and is not affiliated with CoinGecko, GeckoTerminal or Solana
            Labs. Nothing here is financial advice. Crypto assets, particularly long-tail tokens, can lose
            most or all of their value quickly.
          </p>
          <div className="mt-2">
            <DataAttribution />
          </div>
        </div>
      </section>

      <div className="flex justify-center pb-2">
        <button type="button" onClick={() => onNavigate({ name: 'scan' })} className="btn-ghost text-[11px]">
          Back to scan
        </button>
      </div>
    </div>
  );
}
