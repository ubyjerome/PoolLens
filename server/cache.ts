interface Entry<T> {
  value: T;
  expiresAt: number;
}

const store = new Map<string, Entry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

export function cacheGet<T>(key: string): T | undefined {
  const hit = store.get(key) as Entry<T> | undefined;
  if (!hit) return undefined;
  if (Date.now() > hit.expiresAt) {
    store.delete(key);
    return undefined;
  }
  return hit.value;
}

export function cacheSet<T>(key: string, value: T, seconds: number): T {
  store.set(key, { value, expiresAt: Date.now() + seconds * 1000 });
  return value;
}

/**
 * Read-through cache with request coalescing. Concurrent callers asking for the
 * same key share one upstream request.
 */
export async function cached<T>(
  key: string,
  seconds: number,
  loader: () => Promise<T>,
): Promise<T> {
  const hit = cacheGet<T>(key);
  if (hit !== undefined) return hit;
  const pending = inFlight.get(key) as Promise<T> | undefined;
  if (pending) return pending;
  const promise = loader()
    .then((value) => {
      cacheSet(key, value, seconds);
      return value;
    })
    .finally(() => {
      inFlight.delete(key);
    });
  inFlight.set(key, promise);
  return promise;
}

export function cacheStats() {
  return { entries: store.size, inFlight: inFlight.size };
}
