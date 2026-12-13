import { useEffect, useRef } from 'react';
import {
  ColorType,
  CrosshairMode,
  LineSeries,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import type { CompareSeries } from '@shared/types';
import type { LivePrice } from '@/lib/live';

export const COMPARE_COLORS = ['#ff6a2b', '#4cc3ff', '#38d996', '#f5b73d', '#c792ff'];

interface Props {
  series: CompareSeries[];
  livePrices: Record<string, LivePrice>;
  colors: Record<string, string>;
  className?: string;
}

export function CompareChart({ series, livePrices, colors, className }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<Map<string, ISeriesApi<'Line'>>>(new Map());

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      autoSize: true,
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
    });
    chartRef.current = chart;
    seriesRef.current = new Map();
    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const seen = new Set<string>();

    for (const item of series) {
      seen.add(item.address);
      const color = colors[item.address] ?? COMPARE_COLORS[0];
      let api = seriesRef.current.get(item.address);
      if (!api) {
        api = chart.addSeries(LineSeries, {
          color,
          lineWidth: 2,
          priceFormat: {
            type: 'custom',
            formatter: (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(0)}%`,
          },
        });
        seriesRef.current.set(item.address, api);
      }

      const points = item.points.map((point) => ({
        time: point.time as UTCTimestamp,
        value: point.value,
      }));
      const live = livePrices[item.address];
      if (live?.priceUsd && item.baseValue) {
        const liveTime = Math.floor(live.at / 1000) as UTCTimestamp;
        const liveValue = (live.priceUsd / item.baseValue - 1) * 100;
        const last = points[points.length - 1];
        if (last && last.time === liveTime) {
          points[points.length - 1] = { time: liveTime, value: liveValue };
        } else if (!last || liveTime > last.time) {
          points.push({ time: liveTime, value: liveValue });
        }
      }
      api.setData(points.filter((point, index) => index === 0 || point.time > points[index - 1].time));
    }

    for (const [address, api] of [...seriesRef.current]) {
      if (!seen.has(address)) {
        chart.removeSeries(api);
        seriesRef.current.delete(address);
      }
    }
    chart.timeScale().fitContent();
  }, [series, livePrices, colors]);

  return <div ref={containerRef} className={className} />;
}
