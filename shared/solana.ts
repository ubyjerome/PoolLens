const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isValidSolanaAddress(value: string): boolean {
  if (!BASE58_RE.test(value)) return false;
  try {
    const decoded = base58Decode(value);
    return decoded.length === 32;
  } catch {
    return false;
  }
}

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function base58Decode(input: string): Uint8Array {
  if (input.length === 0) return new Uint8Array();
  let num = 0n;
  for (const char of input) {
    const idx = ALPHABET.indexOf(char);
    if (idx === -1) throw new Error('Invalid base58 character');
    num = num * 58n + BigInt(idx);
  }
  const bytes: number[] = [];
  while (num > 0n) {
    bytes.unshift(Number(num % 256n));
    num /= 256n;
  }
  for (const char of input) {
    if (char !== '1') break;
    bytes.unshift(0);
  }
  return new Uint8Array(bytes);
}

export type UrlParseResult =
  | { ok: true; address: string; network: string }
  | { ok: false; error: string };

const HOSTS = new Set(['geckoterminal.com', 'www.geckoterminal.com']);

export function parseGeckoTerminalUrl(rawInput: string): UrlParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste a GeckoTerminal pool link or type a token pair to search.' };
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: 'That does not look like a link. Paste a GeckoTerminal pool URL, or type a token pair name to search.',
    };
  }

  if (!HOSTS.has(url.hostname.toLowerCase())) {
    return {
      ok: false,
      error: 'That link is not from GeckoTerminal. Use a link like geckoterminal.com/solana/pools/<address>.',
    };
  }

  const parts = url.pathname.split('/').filter(Boolean);
  const poolsIndex = parts.indexOf('pools');
  if (poolsIndex < 1 || parts[0] === 'pools') {
    return {
      ok: false,
      error: 'That link is missing a network and pool address. Expected /<network>/pools/<address>.',
    };
  }

  const network = parts[poolsIndex - 1];
  if (network !== 'solana') {
    return {
      ok: false,
      error: `Only Solana pools are supported right now. That link is for "${network}".`,
    };
  }

  const address = parts[poolsIndex + 1]?.split(/[?#]/)[0] ?? '';
  if (!isValidSolanaAddress(address)) {
    return {
      ok: false,
      error: 'The pool address in that link is not a valid Solana address. It should be 32-44 characters of base58.',
    };
  }

  return { ok: true, address, network };
}

export function looksLikeUrl(value: string): boolean {
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) || trimmed.includes('geckoterminal.com');
}
