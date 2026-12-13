import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import type { Quote, WsServerMessage } from '@shared/types';
import { api } from './api';

export type LiveStatus = 'connecting' | 'live' | 'delayed';

export interface LivePrice {
  priceUsd: number | null;
  change24h: number | null;
  at: number;
  source: 'ws' | 'poll' | 'initial';
  previousPriceUsd?: number | null;
}

interface LiveStore {
  prices: Record<string, LivePrice>;
  status: LiveStatus;
  lastTradeAt: number | null;
  lastPollAt: number | null;
  applyQuotes: (quotes: Quote[], source: 'poll' | 'initial') => void;
  applyTrades: (
    trades: { pool: string; priceUsd: number | null; at: number }[],
  ) => void;
  setStatus: (status: LiveStatus) => void;
}

export const useLiveStore = create<LiveStore>((set, get) => ({
  prices: {},
  status: 'connecting',
  lastTradeAt: null,
  lastPollAt: null,
  applyQuotes: (quotes, source) => {
    const prices = { ...get().prices };
    for (const quote of quotes) {
      const previous = prices[quote.address]?.priceUsd ?? null;
      prices[quote.address] = {
        priceUsd: quote.priceUsd,
        change24h: quote.change24h,
        at: Date.parse(quote.updatedAt) || Date.now(),
        source,
        previousPriceUsd: previous,
      };
    }
    set({ prices, lastPollAt: Date.now() });
  },
  applyTrades: (trades) => {
    if (trades.length === 0) return;
    const prices = { ...get().prices };
    for (const trade of trades) {
      const previous = prices[trade.pool]?.priceUsd ?? null;
      prices[trade.pool] = {
        priceUsd: trade.priceUsd ?? previous,
        change24h: prices[trade.pool]?.change24h ?? null,
        at: trade.at,
        source: 'ws',
        previousPriceUsd: previous,
      };
    }
    set({
      prices,
      lastTradeAt: Math.max(...trades.map((t) => t.at), get().lastTradeAt ?? 0),
      status: 'live',
    });
  },
  setStatus: (status) => set({ status }),
}));

interface Options {
  pools: string[];
  enabled: boolean;
}

/**
 * One browser connection to our backend proxy. The backend owns the single
 * CoinGecko stream connection and fans trades out to all viewers.
 * Updates are batched to at most 4 UI flushes per second.
 */
export function useLiveStream({ pools, enabled }: Options) {
  const poolKey = [...pools].sort().join(',');
  const reconnect = useRef(0);
  const socketRef = useRef<WebSocket | null>(null);
  const timers = useRef<{
    reconnect?: ReturnType<typeof setTimeout>;
    flush?: ReturnType<typeof setInterval>;
    poll?: ReturnType<typeof setInterval>;
    watchdog?: ReturnType<typeof setInterval>;
  }>({});
  const downSince = useRef<number | null>(null);
  const pending = useRef<Map<string, { pool: string; priceUsd: number | null; at: number }>>(
    new Map(),
  );
  const poolsRef = useRef<string[]>([]);
  poolsRef.current = pools;

  useEffect(() => {
    if (!enabled || pools.length === 0) return;
    let cancelled = false;

    async function poll() {
      if (cancelled) return;
      try {
        const data = await api.quotes(poolsRef.current);
        useLiveStore.getState().applyQuotes(data.quotes, 'poll');
      } catch {
        /* keep last known values */
      }
    }

    async function initialQuotes() {
      try {
        const data = await api.quotes(poolsRef.current);
        useLiveStore.getState().applyQuotes(data.quotes, 'initial');
      } catch {
        /* the stream may still work */
      }
    }

    function sendSubscribe() {
      const socket = socketRef.current;
      if (!socket || socket.readyState !== WebSocket.OPEN) return;
      socket.send(JSON.stringify({ type: 'subscribe', pools: poolsRef.current }));
    }

    function connect() {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const socket = new WebSocket(`${protocol}://${window.location.host}/ws`);
      socketRef.current = socket;
      useLiveStore.getState().setStatus('connecting');

      socket.onopen = () => {
        reconnect.current = 0;
        downSince.current = null;
        sendSubscribe();
      };
      socket.onmessage = (event) => {
        let message: WsServerMessage;
        try {
          message = JSON.parse(String(event.data)) as WsServerMessage;
        } catch {
          return;
        }
        if (message.type === 'hello' || message.type === 'status') {
          if (message.connected) {
            useLiveStore.getState().setStatus('live');
            downSince.current = null;
          } else {
            if (!downSince.current) downSince.current = Date.now();
            useLiveStore.getState().setStatus('connecting');
          }
          return;
        }
        if (message.type === 'trade') {
          if (!poolsRef.current.includes(message.pool)) return;
          pending.current.set(message.pool, {
            pool: message.pool,
            priceUsd: message.priceUsd,
            at: message.at,
          });
        }
      };
      socket.onclose = () => {
        socketRef.current = null;
        if (cancelled) return;
        if (!downSince.current) downSince.current = Date.now();
        useLiveStore.getState().setStatus('connecting');
        const delay = Math.min(30_000, 1_000 * 2 ** reconnect.current);
        reconnect.current = Math.min(reconnect.current + 1, 6);
        timers.current.reconnect = setTimeout(connect, delay);
      };
      socket.onerror = () => {
        try {
          socket.close();
        } catch {
          /* ignore */
        }
      };
    }

    timers.current.flush = setInterval(() => {
      if (pending.current.size === 0) return;
      const batch = [...pending.current.values()];
      pending.current.clear();
      useLiveStore.getState().applyTrades(batch);
    }, 250);

    timers.current.watchdog = setInterval(() => {
      if (downSince.current && Date.now() - downSince.current > 30_000) {
        useLiveStore.getState().setStatus('delayed');
        if (!timers.current.poll) {
          poll();
          timers.current.poll = setInterval(poll, 15_000);
        }
      }
    }, 2_000);

    void initialQuotes();
    connect();

    const onOnline = () => {
      if (!socketRef.current) connect();
    };
    window.addEventListener('online', onOnline);

    return () => {
      cancelled = true;
      window.removeEventListener('online', onOnline);
      socketRef.current?.close();
      socketRef.current = null;
      clearInterval(timers.current.flush);
      clearInterval(timers.current.poll);
      clearInterval(timers.current.watchdog);
      clearTimeout(timers.current.reconnect);
      timers.current = {};
      pending.current.clear();
      useLiveStore.getState().setStatus('connecting');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, poolKey]);

  // Keep the upstream subscription in sync with the subscribed pools.
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ type: 'subscribe', pools }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poolKey]);

  return useLiveStore.getState().status;
}
