import { isValidSolanaAddress } from '@shared/solana';

export interface ShareParams {
  pool: string;
  amount: number | null;
}

export function parseShareParams(search: string): ShareParams | null {
  const params = new URLSearchParams(search);
  const pool = params.get('pool')?.trim() ?? '';
  if (!isValidSolanaAddress(pool)) return null;

  const rawAmount = params.get('amount');
  let amount: number | null = null;
  if (rawAmount !== null && rawAmount.trim() !== '') {
    const parsed = Number(rawAmount);
    if (Number.isFinite(parsed) && parsed > 0) amount = parsed;
  }
  return { pool, amount };
}

export function shareUrlFor(pool: string, amount: number, origin: string): string {
  const url = new URL('/', origin);
  url.searchParams.set('pool', pool);
  if (Number.isFinite(amount) && amount > 0) {
    url.searchParams.set('amount', String(Math.round(amount)));
  }
  return url.toString();
}
