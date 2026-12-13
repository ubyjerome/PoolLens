import { useId } from 'react';

interface Props {
  values: number[];
  positive: boolean;
  width?: number;
  height?: number;
  className?: string;
  strokeWidth?: number;
}

export function Sparkline({
  values,
  positive,
  width = 132,
  height = 40,
  className,
  strokeWidth = 1.6,
}: Props) {
  const gradientId = useId().replace(/:/g, '');
  const series = values.filter((v) => Number.isFinite(v));
  const usable = series.length >= 2 ? series : [0, 0];
  const min = Math.min(...usable);
  const max = Math.max(...usable);
  const span = max - min || 1;
  const stepX = width / (usable.length - 1);
  const points = usable.map((value, index) => {
    const x = index * stepX;
    const y = height - 3 - ((value - min) / span) * (height - 6);
    return [x, y] as const;
  });
  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  const area = `${line} L${width},${height} L0,${height} Z`;
  const color = positive ? '#38d996' : '#ff5f6d';

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      role="img"
      aria-label={positive ? 'Trending up over the last 24 hours' : 'Trending down over the last 24 hours'}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
