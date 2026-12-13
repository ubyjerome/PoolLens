import { useEffect, useState } from 'react';
import type { LiveStatus } from '@/lib/live';
import { fmtTimeAgo } from '@/lib/format';

interface Props {
  status: LiveStatus;
  lastAt: number | string | null;
  className?: string;
}

const COPY: Record<LiveStatus, { label: string; dot: string; ring: string; title: string }> = {
  live: {
    label: 'Live',
    dot: 'bg-gain',
    ring: 'border-gain/25 bg-gain/[0.07] text-gain',
    title: 'Trades are streaming through the CoinGecko WebSocket proxy.',
  },
  connecting: {
    label: 'Connecting',
    dot: 'bg-haze-400',
    ring: 'border-white/10 bg-white/[0.04] text-haze-300',
    title: 'Trying to reach the live trade stream.',
  },
  delayed: {
    label: 'Delayed',
    dot: 'bg-warn',
    ring: 'border-warn/25 bg-warn/[0.07] text-warn',
    title: 'The live stream is unavailable, so values refresh by polling every 15 seconds.',
  },
};

export function LiveBadge({ status, lastAt, className }: Props) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((v) => v + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const copy = COPY[status];
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${copy.ring} ${className ?? ''}`}
      title={copy.title}
    >
      <span className="relative flex h-1.5 w-1.5">
        <span
          className={`absolute inline-flex h-full w-full rounded-full ${copy.dot} ${
            status === 'live' ? 'animate-ping opacity-60' : status === 'connecting' ? 'animate-pulseSoft' : ''
          }`}
        />
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${copy.dot}`} />
      </span>
      <span>{copy.label}</span>
      <span className="font-normal text-current/60">· {lastAt ? fmtTimeAgo(lastAt) : 'waiting'}</span>
    </span>
  );
}
