import type { VerdictTone } from '@shared/types';
import { fmtDateTime, fmtUsd, shortAddress } from './format';

export interface ShareImageOptions {
  pairName: string;
  poolAddress: string;
  amount: number;
  price: number | null;
  impactPct: number | null;
  simulatedDropPct: number | null;
  headline: string | null;
  tone: VerdictTone;
  updatedAt: number | string | null;
}

const W = 1200;
const H = 630;

const TONE_COLORS: Record<VerdictTone, string> = {
  good: '#38d996',
  warn: '#f5b73d',
  bad: '#ff5f6d',
};

function truncate(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let value = text;
  while (value.length > 0 && ctx.measureText(`${value}…`).width > maxWidth) {
    value = value.slice(0, -1);
  }
  return `${value}…`;
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function loadLogo(): Promise<HTMLImageElement | null> {
  try {
    const img = new Image();
    img.src = '/icon.svg';
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

export function findChartCanvas(): HTMLCanvasElement | null {
  const canvases = [...document.querySelectorAll<HTMLCanvasElement>('[data-share-chart] canvas')];
  if (canvases.length === 0) return null;
  return canvases.sort((a, b) => b.width * b.height - a.width * a.height)[0] ?? null;
}

export async function renderShareImage(options: ShareImageOptions): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser.');

  const gradient = ctx.createLinearGradient(0, 0, W, H);
  gradient.addColorStop(0, '#0a0d0f');
  gradient.addColorStop(0.55, '#07090a');
  gradient.addColorStop(1, '#10151a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W - 140, 40, 20, W - 140, 40, 420);
  glow.addColorStop(0, 'rgba(255,106,43,0.16)');
  glow.addColorStop(1, 'rgba(255,106,43,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const logo = await loadLogo();
  if (logo) {
    ctx.drawImage(logo, 48, 36, 46, 46);
  } else {
    ctx.fillStyle = '#ff6a2b';
    roundedRect(ctx, 48, 36, 46, 46, 12);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 22px "DM Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PL', 71, 67);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = '#f2f4f6';
  ctx.font = '700 26px "DM Sans", Arial, sans-serif';
  ctx.fillText('Pool Lens', 108, 66);
  ctx.fillStyle = '#ff6a2b';
  ctx.font = '600 13px "DM Sans", Arial, sans-serif';
  ctx.fillText('SOLANA EXIT ESTIMATE', 108, 86);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#9aa3ab';
  ctx.font = '500 15px "DM Sans", Arial, sans-serif';
  ctx.fillText(fmtDateTime(options.updatedAt), W - 48, 58);
  ctx.fillStyle = '#6f7780';
  ctx.font = '500 13px "DM Sans", Arial, sans-serif';
  ctx.fillText(`pool ${shortAddress(options.poolAddress, 8)}`, W - 48, 80);
  ctx.textAlign = 'left';

  const pairText = truncate(ctx, options.pairName, 560);
  ctx.font = '700 52px "DM Sans", Arial, sans-serif';
  // measure with the large font before drawing the price line.
  ctx.fillStyle = '#ffffff';
  ctx.fillText(pairText, 48, 158);

  const toneColor = TONE_COLORS[options.tone];
  const impactText =
    options.impactPct === null ? '—' : `−${options.impactPct.toFixed(2)}%`;
  ctx.font = '700 64px "DM Sans", Arial, sans-serif';
  ctx.fillStyle = toneColor;
  ctx.fillText(impactText, 48, 232);

  ctx.font = '600 17px "DM Sans", Arial, sans-serif';
  ctx.fillStyle = '#c7ccd1';
  const headline = options.headline ?? 'Estimated price impact';
  ctx.fillText(truncate(ctx, headline, 520), 48, 262);

  ctx.font = '500 16px "DM Sans", Arial, sans-serif';
  ctx.fillStyle = '#9aa3ab';
  const details = [
    `Price ${fmtUsd(options.price)}`,
    `Sale ${fmtUsd(options.amount)}`,
    options.simulatedDropPct === null
      ? null
      : `Path ends ≈ −${options.simulatedDropPct.toFixed(2)}% below current`,
  ].filter(Boolean) as string[];
  ctx.fillText(details.join('   ·   '), 48, 292);

  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, 318);
  ctx.lineTo(W - 48, 318);
  ctx.stroke();

  const chartX = 48;
  const chartY = 338;
  const chartW = W - 96;
  const chartH = 196;
  ctx.save();
  roundedRect(ctx, chartX, chartY, chartW, chartH, 16);
  ctx.clip();
  ctx.fillStyle = '#0b0e11';
  ctx.fillRect(chartX, chartY, chartW, chartH);
  const chartCanvas = findChartCanvas();
  if (chartCanvas && chartCanvas.width > 0 && chartCanvas.height > 0) {
    const scale = Math.max(chartW / chartCanvas.width, chartH / chartCanvas.height);
    const drawW = chartCanvas.width * scale;
    const drawH = chartCanvas.height * scale;
    ctx.drawImage(chartCanvas, chartX + (chartW - drawW) / 2, chartY + (chartH - drawH) / 2, drawW, drawH);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(chartX, chartY + (chartH / 4) * i);
      ctx.lineTo(chartX + chartW, chartY + (chartH / 4) * i);
      ctx.stroke();
    }
    ctx.fillStyle = '#8b949d';
    ctx.font = '500 17px "DM Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Chart preview unavailable', chartX + chartW / 2, chartY + chartH / 2 + 6);
    ctx.textAlign = 'left';
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  roundedRect(ctx, chartX, chartY, chartW, chartH, 16);
  ctx.stroke();

  ctx.fillStyle = '#f5b73d';
  ctx.font = '600 15px "DM Sans", Arial, sans-serif';
  ctx.fillText('Educational estimate, not financial advice.', 48, H - 44);
  ctx.fillStyle = '#778089';
  ctx.font = '500 14px "DM Sans", Arial, sans-serif';
  const footer = `Pool ${options.poolAddress} · ${fmtUsd(options.amount)} sale · Generated ${fmtDateTime(Date.now())}`;
  ctx.fillText(truncate(ctx, footer, W - 96), 48, H - 20);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not generate the chart image.'));
    }, 'image/png');
  });
}

export function shareImageFileName(pairName: string): string {
  const slug = pairName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `poollens-${slug || 'pool'}.png`;
}

export function canShareImageFile(file: File): boolean {
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
  if (typeof nav.canShare !== 'function' || typeof nav.share !== 'function') return false;
  try {
    return nav.canShare({ files: [file] });
  } catch {
    return false;
  }
}
