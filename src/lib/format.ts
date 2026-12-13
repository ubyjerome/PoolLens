export function fmtUsd(value: number | null | undefined, opts?: { precise?: boolean }): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs === 0) return '$0.00';
  if (abs >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `$${Math.round(value).toLocaleString('en-US')}`;
  if (abs >= 1) return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (abs >= 0.01) return `$${value.toLocaleString('en-US', { maximumFractionDigits: 4 })}`;
  if (abs >= 0.0001) return `$${value.toFixed(6)}`;
  if (opts?.precise) return `$${value.toPrecision(6)}`;
  return `$${value.toPrecision(4)}`;
}

export function fmtCompactUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return `$${Math.round(value).toLocaleString('en-US')}`;
}

export function fmtPct(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(digits)}%`;
}

export function fmtNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function fmtTimeToSell(hours: number | null | undefined): string {
  if (!hours || !Number.isFinite(hours) || hours <= 0) return 'Unknown';
  if (hours < 1 / 60) return 'Under a minute';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 24) return `${hours.toFixed(hours < 10 ? 1 : 0)} hr`;
  return `${(hours / 24).toFixed(1)} days`;
}

export function fmtTimeAgo(input: string | number | null | undefined, now = Date.now()): string {
  if (!input) return 'just now';
  const ts = typeof input === 'number' ? input : Date.parse(input);
  if (!Number.isFinite(ts)) return 'just now';
  const seconds = Math.max(0, Math.round((now - ts) / 1000));
  if (seconds < 5) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h ago`;
  return `${Math.round(seconds / 86400)}d ago`;
}

export function fmtDateTime(input: string | number | null | undefined): string {
  if (!input) return '—';
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function shortAddress(address: string, size = 4): string {
  if (!address) return '—';
  if (address.length <= size * 2 + 1) return address;
  return `${address.slice(0, size)}…${address.slice(-size)}`;
}

export function pctChange(current: number | null, previous: number | null | undefined): number | null {
  if (current === null || !previous || !Number.isFinite(previous)) return null;
  return ((current - previous) / previous) * 100;
}

export function toneClass(tone: 'good' | 'warn' | 'bad'): string {
  if (tone === 'good') return 'text-gain';
  if (tone === 'warn') return 'text-warn';
  return 'text-loss';
}

export function toneSurface(tone: 'good' | 'warn' | 'bad'): string {
  if (tone === 'good') return 'bg-gain/[0.08] border-gain/25';
  if (tone === 'warn') return 'bg-warn/[0.08] border-warn/25';
  return 'bg-loss/[0.08] border-loss/25';
}

export function monthsOrYears(createdAt: string | null): string {
  if (!createdAt) return 'unknown age';
  const days = Math.floor((Date.now() - Date.parse(createdAt)) / 86_400_000);
  if (!Number.isFinite(days)) return 'unknown age';
  if (days < 1) return 'less than a day old';
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} old`;
  if (days < 365) return `${Math.round(days / 30)} months old`;
  return `${(days / 365).toFixed(1)} years old`;
}
