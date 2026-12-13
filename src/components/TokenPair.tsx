import { useState } from 'react';
import type { TokenInfo } from '@shared/types';

function TokenLogo({ token, fallback, size }: { token?: TokenInfo | null; fallback: string; size: 'sm' | 'lg' }) {
  const [broken, setBroken] = useState(false);
  const dimension = size === 'lg' ? 'h-9 w-9' : 'h-7 w-7';
  const text = size === 'lg' ? 'text-[11px]' : 'text-[9px]';
  const symbol = (token?.symbol || fallback || '?').slice(0, 3).toUpperCase();
  if (token?.imageUrl && !broken) {
    return (
      <img
        src={token.imageUrl}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className={`${dimension} rounded-full border border-white/10 bg-ink-800 object-cover`}
      />
    );
  }
  return (
    <span
      className={`${dimension} ${text} inline-flex items-center justify-center rounded-full border border-white/10 bg-gradient-to-br from-ink-700 to-ink-850 font-semibold text-haze-300`}
      aria-hidden
    >
      {symbol}
    </span>
  );
}

interface Props {
  name: string;
  baseToken?: TokenInfo | null;
  quoteToken?: TokenInfo | null;
  dex?: string;
  size?: 'sm' | 'lg';
  showDex?: boolean;
  className?: string;
}

export function TokenPair({ name, baseToken, quoteToken, dex, size = 'sm', showDex = true, className }: Props) {
  const [first, second] = name.split('/').map((part) => part.trim());
  return (
    <div className={`flex min-w-0 items-center gap-2.5 ${className ?? ''}`}>
      <div className="flex shrink-0 -space-x-2">
        <TokenLogo token={baseToken} fallback={first ?? name} size={size} />
        <TokenLogo token={quoteToken} fallback={second ?? ''} size={size} />
      </div>
      <div className="min-w-0">
        <div className={`truncate font-semibold text-haze-100 ${size === 'lg' ? 'text-base' : 'text-[13.5px]'}`}>
          {name}
        </div>
        {showDex && (
          <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-haze-500">
            <span className="capitalize">{dex ?? 'dex'}</span>
            <span className="h-0.5 w-0.5 rounded-full bg-haze-600" aria-hidden />
            <span>Solana</span>
          </div>
        )}
      </div>
    </div>
  );
}
