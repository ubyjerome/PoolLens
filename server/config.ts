import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT || 8787),
  apiKey: process.env.CG_API_KEY ?? '',
  baseUrl: process.env.CG_BASE_URL || 'https://pro-api.coingecko.com/api/v3',
  wsUrl: process.env.CG_WS_URL || 'wss://stream.coingecko.com/v1',
  network: 'solana',
  cacheSeconds: Number(process.env.CACHE_SECONDS || 12),
  fixturesMode: ['1', 'true', 'yes'].includes((process.env.USE_FIXTURES || '').toLowerCase()),
  demoPoolFallback: process.env.DEMO_POOL || 'Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE',
};

export const startedAt = Date.now();
