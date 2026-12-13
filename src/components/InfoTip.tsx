import { useId } from 'react';
import { InfoIcon } from './Icons';

interface Props {
  text: string;
  label?: string;
  side?: 'top' | 'bottom';
  className?: string;
}

export function InfoTip({ text, label = 'What does this mean?', side = 'top', className }: Props) {
  const id = useId();
  return (
    <span className={`group/tip relative inline-flex ${className ?? ''}`}>
      <button
        type="button"
        aria-label={label}
        aria-describedby={id}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-haze-500 transition hover:text-haze-300 focus-ring"
      >
        <InfoIcon width={13} height={13} />
      </button>
      <span
        role="tooltip"
        id={id}
        className={`pointer-events-none absolute left-1/2 z-40 w-56 max-w-[min(14rem,calc(100vw-2rem))] -translate-x-1/2 rounded-lg border border-white/10 bg-ink-800/95 px-3 py-2 text-[11.5px] font-normal text-haze-300 opacity-0 shadow-glass backdrop-blur-md transition group-focus-within/tip:opacity-100 group-hover/tip:opacity-100 ${
          side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
        }`}
      >
        {text}
      </span>
    </span>
  );
}
