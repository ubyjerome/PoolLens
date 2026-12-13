import { ExternalLink } from './Icons';

export function DataAttribution({ className }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-haze-500 ${className ?? ''}`}>
      <span className="inline-flex items-center gap-1">
        <span className="h-1 w-1 rounded-full bg-gain/80" aria-hidden />
        On-chain data provided by{' '}
        <a
          href="https://www.geckoterminal.com"
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex items-center gap-0.5 font-medium text-haze-300 underline decoration-white/20 underline-offset-2 transition hover:text-haze-100"
        >
          GeckoTerminal
          <ExternalLink width={10} height={10} />
        </a>
      </span>
      <span className="text-haze-600" aria-hidden>
        /
      </span>
      <span>Source: CoinGecko API</span>
    </div>
  );
}

