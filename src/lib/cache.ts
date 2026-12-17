interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

declare global {
  // eslint-disable-next-line no-var
  var apiMemoryCache: Map<string, CacheEntry<unknown>> | undefined;
}

const store =
  global.apiMemoryCache ?? (global.apiMemoryCache = new Map<string, CacheEntry<unknown>>());

const DEFAULT_TTL_MS = 60_000;

export function getCached<T>(key: string): T | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setCached<T>(key: string, value: T, ttlMs = DEFAULT_TTL_MS): void {
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function invalidateCache(...keys: string[]): void {
  for (const key of keys) {
    store.delete(key);
  }
}

export function invalidateCachePrefix(prefix: string): void {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}
