import type {
  IChartApi,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitive,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from 'lightweight-charts';

export interface BandOptions {
  currentPrice: number | null;
  startTime: number | null;
  visible: boolean;
}

/**
 * Shades the projected region of the chart with the 0–2%, 2–5% and >5%
 * slippage zones. Purely explanatory: no candles or lines are altered.
 */
export class SlippageBandsPrimitive implements ISeriesPrimitive<Time> {
  private options: BandOptions;
  private series: ISeriesApi<SeriesType> | null = null;
  private chart: IChartApi | null = null;
  private requestUpdate: (() => void) | null = null;
  private view: IPrimitivePaneView;

  constructor(options: BandOptions) {
    this.options = options;
    this.view = {
      zOrder: () => 'bottom',
      renderer: (): IPrimitivePaneRenderer => ({
        draw: (target: any) => this.draw(target),
      }),
    };
  }

  setOptions(next: Partial<BandOptions>) {
    this.options = { ...this.options, ...next };
    this.requestUpdate?.();
  }

  attached(param: SeriesAttachedParameter<Time>) {
    this.chart = param.chart;
    this.series = param.series as ISeriesApi<SeriesType>;
    this.requestUpdate = param.requestUpdate;
  }

  detached() {
    this.chart = null;
    this.series = null;
    this.requestUpdate = null;
  }

  paneViews() {
    return [this.view];
  }

  private draw(target: any) {
    const series = this.series;
    if (!series || !this.options.visible || !this.options.currentPrice) return;
    const price = this.options.currentPrice;
    target.useMediaCoordinateSpace(
      ({ context, mediaSize }: { context: CanvasRenderingContext2D; mediaSize: { width: number; height: number } }) => {
        const toY = (value: number) => series.priceToCoordinate(value);
        const yNow = toY(price);
        const y2 = toY(price * 0.98);
        const y5 = toY(price * 0.95);
        if (yNow === null || y2 === null || y5 === null) return;

        const start =
          this.options.startTime !== null
            ? this.chart?.timeScale().timeToCoordinate(this.options.startTime as Time) ?? null
            : null;
        const x0 = Math.max(0, start ?? mediaSize.width * 0.58);
        const width = Math.max(0, mediaSize.width - x0);
        if (width < 4) return;

        const height = mediaSize.height;
        context.save();
        context.beginPath();
        context.rect(x0, 0, width, height);
        context.clip();

        const within = Math.max(0, Math.min(height, yNow));
        const two = Math.max(0, Math.min(height, y2));
        const five = Math.max(0, Math.min(height, y5));

        context.fillStyle = 'rgba(56, 217, 150, 0.045)';
        context.fillRect(x0, within, width, Math.max(0, two - within));
        context.fillStyle = 'rgba(245, 183, 61, 0.055)';
        context.fillRect(x0, two, width, Math.max(0, five - two));
        context.fillStyle = 'rgba(255, 95, 109, 0.05)';
        context.fillRect(x0, five, width, Math.max(0, height - five));

        context.setLineDash([3, 4]);
        context.lineWidth = 1;
        context.strokeStyle = 'rgba(245, 183, 61, 0.42)';
        if (y2 > 0 && y2 < height) {
          context.beginPath();
          context.moveTo(x0, y2);
          context.lineTo(mediaSize.width, y2);
          context.stroke();
        }
        context.strokeStyle = 'rgba(255, 95, 109, 0.42)';
        if (y5 > 0 && y5 < height) {
          context.beginPath();
          context.moveTo(x0, y5);
          context.lineTo(mediaSize.width, y5);
          context.stroke();
        }
        context.setLineDash([]);

        context.font = "9px 'DM Sans', ui-sans-serif, sans-serif";
        context.textAlign = 'left';
        if (y2 > 12 && y2 < height - 2) {
          context.fillStyle = 'rgba(245, 183, 61, 0.9)';
          context.fillText('−2%', x0 + 6, y2 - 4);
        }
        if (y5 > 12 && y5 < height - 2) {
          context.fillStyle = 'rgba(255, 95, 109, 0.9)';
          context.fillText('−5%', x0 + 6, y5 - 4);
        }
        context.restore();
      },
    );
  }
}
