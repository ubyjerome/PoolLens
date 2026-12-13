/**
 * Records a small set of live CoinGecko responses into server/fixtures so the
 * demo can still run if the API or network is unavailable.
 *
 * Usage: npm run record:fixtures
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../server/config';
import { fixtureKey } from '../server/fixtures';
import { RANGE_CONFIG } from '../server/cg';
import type { ChartRange } from '../shared/types';

const DEMO_POOL = '12y22NrWKkEM7evms59xr8VFcBoLu1aqspmtv77DQXv2'; // BEAT / SOL
const COMPARE_POOLS = [
  'Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE', // SOL / USDC
  '5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9', // Bonk / SOL
];
const RANGES: ChartRange[] = ['1H', '6H', '24H', '7D'];
const FIXTURE_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'server',
  'fixtures',
);

if (!config.apiKey) {
  console.error('Set CG_API_KEY in .env before recording fixtures.');
  process.exit(1);
}

async function get(pathname: string, params: Record<string, string | number | boolean>) {
  const url = new URL(`${config.baseUrl}${pathname}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  const res = await fetch(url, {
    headers: { 'x-cg-pro-api-key': config.apiKey, accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`${res.status} for ${url.pathname}: ${(await res.text()).slice(0, 160)}`);
  }
  return res.json();
}

async function save(key: string, data: unknown) {
  const file = path.join(FIXTURE_DIR, `${fixtureKey(key)}.json`);
  await writeFile(file, JSON.stringify(data, null, 2));
  const kb = (JSON.stringify(data).length / 1024).toFixed(1);
  console.log(`  saved ${fixtureKey(key)}.json (${kb} KB)`);
}

async function main() {
  await mkdir(FIXTURE_DIR, { recursive: true });
  console.log('Recording fixtures...');

  await save('trending', await get('/onchain/networks/solana/trending_pools', {
    include: 'base_token,quote_token,dex',
    duration: '24h',
    page: 1,
  }));
  await save('top_pools', await get('/onchain/networks/solana/pools', {
    include: 'base_token,quote_token,dex',
    sort: 'h24_volume_usd_desc',
    page: 1,
  }));

  for (const query of ['sol', 'bonk']) {
    await save(
      `search_${query}`,
      await get('/onchain/search/pools', {
        query,
        network: 'solana',
        include: 'base_token,quote_token,dex',
      }),
    );
  }

  const pools = [DEMO_POOL, ...COMPARE_POOLS];
  for (const pool of pools) {
    await save(
      `pool_${pool}`,
      await get(`/onchain/networks/solana/pools/${pool}`, {
        include: 'base_token,quote_token,dex',
      }),
    );
    await save(
      `sparkline_${pool}`,
      await get(`/onchain/networks/solana/pools/${pool}/ohlcv/minute`, {
        aggregate: 15,
        limit: 96,
        currency: 'usd',
        include_empty_intervals: true,
      }),
    );
    for (const range of RANGES) {
      const cfg = RANGE_CONFIG[range];
      await save(
        `ohlcv_${pool}_${range}`,
        await get(`/onchain/networks/solana/pools/${pool}/ohlcv/${cfg.timeframe}`, {
          aggregate: cfg.aggregate,
          limit: cfg.limit,
          currency: 'usd',
          include_empty_intervals: true,
        }),
      );
    }
    await save(
      `trades_${pool}`,
      await get(`/onchain/networks/solana/pools/${pool}/trades`, {
        trading_period: '7d',
        trade_volume_in_usd_greater_than: 0,
        per_page: 300,
      }),
    );
  }

  const quoteSets = [
    [DEMO_POOL],
    [DEMO_POOL, COMPARE_POOLS[0]],
    [DEMO_POOL, COMPARE_POOLS[0], COMPARE_POOLS[1]],
    [DEMO_POOL, COMPARE_POOLS[1]],
  ];
  for (const set of quoteSets) {
    const key = [...set].sort().join(',');
    await save(
      `quotes_${key}`,
      await get(`/onchain/networks/solana/pools/multi/${set.join(',')}`, {}),
    );
  }

  console.log('Done. Fixtures live in server/fixtures.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
