import { useEffect, useRef } from 'react';
import {
  AreaSeries,
  ColorType,
  CrosshairMode,
  LineSeries,
  LineStyle,
  TickMarkType,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import type { ImpactBucket, OhlcvPoint } from '@shared/types';
import { fmtCompactUsd, fmtTimeToSell, fmtUsd } from '@/lib/format';
import { SlippageBandsPrimitive } from './bands';

export interface SimulatedPoint {
  time: number;
  value: number;
}

interface Props {
  points: OhlcvPoint[];
  livePrice: number | null;
  simulated: SimulatedPoint[] | null;
  showSimulated: boolean;
  showCurrent?: boolean;
  periodLabel: string;
  className?: string;
}

function toLocalDate(time: Time): Date | null {
  if (typeof time === 'number') return new Date(time * 1000);
  if (typeof time === 'string') {
    const parsed = new Date(time);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (time && typeof time === 'object' && 'year' in time) {
    return new Date(Date.UTC(time.year, time.month - 1, time.day));
  }
  return null;
}

function formatCrosshairTime(time: Time): string {
  const date = toLocalDate(time);
  if (!date) return '';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatTickMark(time: Time, type: TickMarkType): string {
  const date = toLocalDate(time);
  if (!date) return '';
  switch (type) {
    case TickMarkType.Year:
      return String(date.getFullYear());
    case TickMarkType.Month:
      return date.toLocaleString('en-US', { month: 'short' });
    case TickMarkType.DayOfMonth:
      return String(date.getDate());
    case TickMarkType.TimeWithSeconds:
      return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    default:
      return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  }
}

const CHART_THEME = {
  layout: {
    background: { type: ColorType.Solid, color: 'transparent' },
    textColor: '#78838d',
    fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
    fontSize: 11,
  },
  grid: {
    vertLines: { color: 'rgba(255,255,255,0.035)' },
    horzLines: { color: 'rgba(255,255,255,0.045)' },
  },
  rightPriceScale: {
    borderColor: 'rgba(255,255,255,0.06)',
    scaleMargins: { top: 0.12, bottom: 0.12 },
  },
  timeScale: {
    borderColor: 'rgba(255,255,255,0.06)',
    timeVisible: true,
    secondsVisible: false,
    rightOffset: 4,
  },
  crosshair: {
    mode: CrosshairMode.Normal,
    vertLine: { color: 'rgba(255,255,255,0.18)', labelBackgroundColor: '#1d242a' },
    horzLine: { color: 'rgba(255,255,255,0.18)', labelBackgroundColor: '#1d242a' },
  },
} as const;

export function PriceChart({ points, livePrice, simulated, showSimulated, showCurrent = true, className }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const historyRef = useRef<ISeriesApi<'Area'> | null>(null);
  const simRef = useRef<ISeriesApi<'Line'> | null>(null);
  const bandsRef = useRef<SlippageBandsPrimitive | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      ...CHART_THEME,
      autoSize: true,
      localization: {
        priceFormatter: (value: number) => fmtUsd(value),
        timeFormatter: formatCrosshairTime,
      },
      timeScale: {
        ...CHART_THEME.timeScale,
        tickMarkFormatter: formatTickMark,
      },
    });
    chartRef.current = chart;

    const history = chart.addSeries(AreaSeries, {
      lineColor: '#ff6a2b',
      topColor: 'rgba(255, 106, 43, 0.24)',
      bottomColor: 'rgba(255, 106, 43, 0.01)',
      lineWidth: 2,
      priceLineColor: 'rgba(255, 138, 86, 0.55)',
      priceLineStyle: LineStyle.Dashed,
      priceLineWidth: 1,
      lastValueVisible: true,
      crosshairMarkerRadius: 4,
      crosshairMarkerBorderColor: '#ff6a2b',
    });
    historyRef.current = history;

    const sim = chart.addSeries(LineSeries, {
      color: '#eef1f3',
      lineWidth: 2,
      lineStyle: LineStyle.Dashed,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    simRef.current = sim;

    const bands = new SlippageBandsPrimitive({
      currentPrice: null,
      startTime: null,
      visible: false,
    });
    bandsRef.current = bands;
    history.attachPrimitive(bands);

    return () => {
      chart.remove();
      chartRef.current = null;
      historyRef.current = null;
      simRef.current = null;
      bandsRef.current = null;
    };
  }, []);

  useEffect(() => {
    const history = historyRef.current;
    const chart = chartRef.current;
    if (!history || !chart || points.length === 0) return;
    history.setData(
      points.map((point) => ({
        time: point.time as UTCTimestamp,
        value: point.close,
      })),
    );
    lastTimeRef.current = points[points.length - 1].time;
    chart.timeScale().fitContent();
  }, [points]);

  useEffect(() => {
    historyRef.current?.applyOptions({ visible: showCurrent });
  }, [showCurrent]);

  useEffect(() => {
    const history = historyRef.current;
    if (!history || livePrice === null || lastTimeRef.current === null) return;
    history.update({
      time: lastTimeRef.current as UTCTimestamp,
      value: livePrice,
    });
  }, [livePrice]);

  useEffect(() => {
    const sim = simRef.current;
    const bands = bandsRef.current;
    if (!sim || !bands) return;
    bands.setOptions({
      visible: showSimulated,
      currentPrice: livePrice,
      startTime: simulated?.[0]?.time ?? null,
    });
    if (!showSimulated || !simulated || simulated.length === 0) {
      sim.setData([]);
      return;
    }
    sim.setData(
      simulated.map((point) => ({
        time: point.time as UTCTimestamp,
        value: point.value,
      })),
    );
  }, [simulated, showSimulated, livePrice]);

  return <div ref={containerRef} className={className} />;
}

export function ChartLegend({
  showSimulated,
  simulatedDrop,
  periodLabel,
}: {
  showSimulated: boolean;
  simulatedDrop: number | null;
  periodLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10.5px] text-haze-500">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-0.5 w-5 rounded-full bg-signal" aria-hidden />
        Current price
      </span>
      {showSimulated && (
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0 w-5 border-t border-dashed border-haze-100/80" aria-hidden />
          Simulated exit path
          <span className="rounded border border-white/10 bg-white/[0.04] px-1 py-0.5 text-[8.5px] uppercase text-haze-400">
            estimate
          </span>
        </span>
      )}
      {showSimulated && (
        <>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-gain/15 ring-1 ring-gain/25" aria-hidden />
            Under 2% drop
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-warn/15 ring-1 ring-warn/25" aria-hidden />
            2–5% drop
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-loss/15 ring-1 ring-loss/25" aria-hidden />
            Over 5% drop
          </span>
        </>
      )}
      {showSimulated && simulatedDrop !== null && (
        <span className="ml-auto text-[10px] text-haze-400">
          {periodLabel} projection · path ends ≈ −{simulatedDrop.toFixed(2)}% below current
        </span>
      )}
    </div>
  );
}

export function EvidenceStrip({ curve, minSamples }: { curve: ImpactBucket[]; minSamples: number }) {
  const max = Math.max(0.01, ...curve.map((bucket) => Math.abs(bucket.medianImpactPct ?? 0)));
  return (
    <div className="space-y-2.5">
      {curve.map((bucket) => (
        <div key={bucket.bucket} className="grid grid-cols-[92px_1fr_104px] items-center gap-3">
          <span className="text-[11px] text-haze-400">{bucket.bucket}</span>
          <div className="h-2 overflow-hidden rounded-full bg-white/[0.055]">
            {bucket.medianImpactPct !== null ? (
              <div
                className={`h-full rounded-full ${bucket.medianImpactPct < 0 ? 'bg-signal/70' : 'bg-haze-500/60'}`}
                style={{ width: `${Math.max(3, (Math.abs(bucket.medianImpactPct) / max) * 100)}%` }}
              />
            ) : null}
          </div>
          <span className="text-right text-[10.5px] text-haze-500">
            {bucket.medianImpactPct === null ? (
              <span title={`Fewer than ${minSamples} trades in this size bucket.`}>Not enough trades</span>
            ) : (
              <>
                {bucket.medianImpactPct.toFixed(2)}%{' '}
                <span className="text-haze-600">({bucket.samples})</span>
              </>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

export function estimateEndLabel(price: number | null, drop: number | null): string {
  if (price === null || drop === null) return '—';
  return `${fmtUsd(price * (1 - drop / 100))} after`;
}

export function timeLabel(amountUsd: number, hourVolume: number): string {
  if (hourVolume <= 0) return 'Unknown';
  return fmtTimeToSell(amountUsd / (0.1 * hourVolume));
}

export function volumeLabel(volume: number | null): string {
  return volume === null ? '—' : `${fmtCompactUsd(volume)} / 24h`;
}
