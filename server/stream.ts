import type { Server } from 'node:http';
import { WebSocketServer, WebSocket as ClientSocket } from 'ws';
import type { AddressInfo } from 'node:net';
import { config } from './config';
import type { WsServerMessage } from '../shared/types';

type BrowserSocket = InstanceType<typeof ClientSocket>;

interface StreamState {
  wss: WebSocketServer | null;
  cg: ClientSocket | null;
  cgConfirmed: boolean;
  cgConnected: boolean;
  reconnectAttempt: number;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  desired: Set<string>;
  acknowledged: Set<string>;
  clients: Map<BrowserSocket, Set<string>>;
  lastMessageAt: string | null;
  stopped: boolean;
  startTime: number;
}

const state: StreamState = {
  wss: null,
  cg: null,
  cgConfirmed: false,
  cgConnected: false,
  reconnectAttempt: 0,
  reconnectTimer: null,
  desired: new Set(),
  acknowledged: new Set(),
  clients: new Map(),
  lastMessageAt: null,
  stopped: false,
  startTime: Date.now(),
};

function broadcast(message: WsServerMessage, filter?: (pools: Set<string>) => boolean) {
  const payload = JSON.stringify(message);
  for (const [client, pools] of state.clients) {
    if (client.readyState !== ClientSocket.OPEN) continue;
    if (filter && !filter(pools)) continue;
    try {
      client.send(payload);
    } catch {
      /* client went away */
    }
  }
}

function statusMessage(): WsServerMessage {
  return {
    type: 'status',
    connected: state.cgConnected,
    mode: config.fixturesMode ? 'fixtures' : 'live',
  };
}

function broadcastStatus() {
  broadcast(statusMessage());
}

function sendCg(payload: Record<string, unknown>) {
  if (state.cg?.readyState === ClientSocket.OPEN) {
    state.cg.send(JSON.stringify(payload));
  }
}

function subscribeChannel() {
  sendCg({
    command: 'subscribe',
    identifier: JSON.stringify({ channel: 'OnchainTrade' }),
  });
}

function reconcilePools() {
  if (!state.cgConfirmed) return;
  const desired = [...state.desired];
  const added = desired.filter((pool) => !state.acknowledged.has(pool));
  const removed = [...state.acknowledged].filter((pool) => !state.desired.has(pool));

  if (added.length > 0) {
    sendCg({
      command: 'message',
      identifier: JSON.stringify({ channel: 'OnchainTrade' }),
      data: JSON.stringify({
        'network_id:pool_addresses': added.map((pool) => `${config.network}:${pool}`),
        action: 'set_pools',
      }),
    });
    for (const pool of added) state.acknowledged.add(pool);
  }
  if (removed.length > 0) {
    sendCg({
      command: 'message',
      identifier: JSON.stringify({ channel: 'OnchainTrade' }),
      data: JSON.stringify({
        'network_id:pool_addresses': removed.map((pool) => `${config.network}:${pool}`),
        action: 'unset_pools',
      }),
    });
    for (const pool of removed) state.acknowledged.delete(pool);
  }
}

function scheduleReconnect() {
  if (state.stopped) return;
  if (state.reconnectTimer) return;
  const delay = Math.min(30_000, 1_000 * 2 ** state.reconnectAttempt);
  state.reconnectAttempt = Math.min(state.reconnectAttempt + 1, 6);
  state.reconnectTimer = setTimeout(() => {
    state.reconnectTimer = null;
    connectUpstream();
  }, delay);
}

function connectUpstream() {
  if (!config.apiKey || config.fixturesMode) {
    state.cgConnected = false;
    return;
  }
  if (state.cg && (state.cg.readyState === ClientSocket.OPEN || state.cg.readyState === ClientSocket.CONNECTING)) {
    return;
  }

  const url = `${config.wsUrl}?x_cg_pro_api_key=${encodeURIComponent(config.apiKey)}`;
  const socket = new ClientSocket(url);
  state.cg = socket;
  state.cgConfirmed = false;
  state.acknowledged.clear();

  socket.on('open', () => {
    subscribeChannel();
  });

  socket.on('message', (raw) => {
    let parsed: any;
    try {
      parsed = JSON.parse(String(raw));
    } catch {
      return;
    }
    if (parsed?.type === 'ping' || parsed?.type === 'pong' || parsed?.type === 'welcome') return;
    if (parsed?.code === 3000) return;

    if (parsed?.type === 'confirm_subscription') {
      try {
        const identifier = JSON.parse(parsed.identifier ?? '{}');
        if (identifier.channel === 'OnchainTrade') {
          state.cgConfirmed = true;
          state.cgConnected = true;
          state.lastMessageAt = new Date().toISOString();
          state.reconnectAttempt = 0;
          reconcilePools();
          broadcastStatus();
        }
      } catch {
        /* ignore */
      }
      return;
    }

    const message = parsed?.message && typeof parsed.message === 'object' ? parsed.message : parsed;
    if (message?.c === 'G2' && message?.pa) {
      state.lastMessageAt = new Date().toISOString();
      const pool = String(message.pa);
      const trade: WsServerMessage = {
        type: 'trade',
        pool,
        priceUsd: typeof message.pu === 'number' ? message.pu : null,
        volumeUsd: typeof message.vo === 'number' ? message.vo : null,
        kind: message.ty === 's' ? 'sell' : message.ty === 'b' ? 'buy' : null,
        at: typeof message.t === 'number' ? message.t : Date.now(),
      };
      broadcast(trade, (pools) => pools.has(pool));
    }
  });

  socket.on('close', () => {
    state.cgConnected = false;
    state.cgConfirmed = false;
    state.acknowledged.clear();
    state.cg = null;
    broadcastStatus();
    if (state.desired.size > 0) scheduleReconnect();
  });

  socket.on('error', () => {
    state.cgConnected = false;
    try {
      socket.close();
    } catch {
      /* noop */
    }
  });
}

function ensureUpstream() {
  if (state.desired.size === 0) return;
  connectUpstream();
}

export function attachStreamServer(server: Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  state.wss = wss;

  wss.on('connection', (client: BrowserSocket) => {
    state.clients.set(client, new Set());
    client.send(
      JSON.stringify({
        type: 'hello',
        connected: state.cgConnected,
        mode: config.fixturesMode ? 'fixtures' : 'live',
      } satisfies WsServerMessage),
    );

    client.on('message', (raw) => {
      let parsed: any;
      try {
        parsed = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (parsed?.type === 'subscribe' && Array.isArray(parsed.pools)) {
        const pools = new Set<string>(
          parsed.pools
            .filter((pool: unknown): pool is string => typeof pool === 'string')
            .slice(0, 100),
        );
        state.clients.set(client, pools);
        let changed = false;
        for (const pool of pools) {
          if (!state.desired.has(pool)) {
            state.desired.add(pool);
            changed = true;
          }
        }
        for (const pool of state.desired) {
          const stillUsed = [...state.clients.values()].some((set) => set.has(pool));
          if (!stillUsed) {
            state.desired.delete(pool);
            changed = true;
          }
        }
        if (changed) ensureUpstream();
        reconcilePools();
      }
    });

    client.on('close', () => {
      state.clients.delete(client);
      let changed = false;
      for (const pool of state.desired) {
        const stillUsed = [...state.clients.values()].some((set) => set.has(pool));
        if (!stillUsed) {
          state.desired.delete(pool);
          changed = true;
        }
      }
      if (changed) reconcilePools();
    });
  });

  const heartbeat = setInterval(() => {
    for (const client of state.clients.keys()) {
      if (client.readyState === ClientSocket.OPEN) {
        try {
          client.ping();
        } catch {
          /* ignore */
        }
      }
    }
  }, 25_000);

  const address = server.address() as AddressInfo | null;
  console.log(`[ws] browser stream available at ws://localhost:${address?.port ?? config.port}/ws`);
  return () => {
    clearInterval(heartbeat);
    state.stopped = true;
    if (state.reconnectTimer) clearTimeout(state.reconnectTimer);
    try {
      state.cg?.close();
    } catch {
      /* ignore */
    }
    wss.close();
  };
}

export function getStreamHealth() {
  return {
    wsConnected: state.cgConnected,
    lastWsMessageAt: state.lastMessageAt,
    subscribedPools: state.desired.size,
    clients: state.clients.size,
    mode: config.fixturesMode ? ('fixtures' as const) : ('live' as const),
    uptimeSeconds: Math.round((Date.now() - state.startTime) / 1000),
  };
}
