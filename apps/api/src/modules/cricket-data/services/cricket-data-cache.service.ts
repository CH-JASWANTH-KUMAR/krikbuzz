interface CacheEntry<T> {
  value: T;
  fetchedAt: number;
  expiresAt: number;
}

export class CricketDataCacheService {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly inFlight = new Map<string, Promise<unknown>>();

  constructor(private readonly nowFn: () => number = () => Date.now()) {}

  getFresh<T>(key: string): { value: T; fetchedAt: string } | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (this.nowFn() > entry.expiresAt) return null;
    return { value: entry.value as T, fetchedAt: new Date(entry.fetchedAt).toISOString() };
  }

  getStale<T>(key: string): { value: T; fetchedAt: string } | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    return { value: entry.value as T, fetchedAt: new Date(entry.fetchedAt).toISOString() };
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    const now = this.nowFn();
    this.store.set(key, {
      value,
      fetchedAt: now,
      expiresAt: now + ttlMs,
    });
  }

  /**
   * Deduplicates concurrent identical outbound requests so multiple users
   * hitting the same endpoint consume only one provider API hit.
   */
  async dedupe<T>(key: string, loader: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key);
    if (existing) return existing as Promise<T>;
    const promise = loader().finally(() => {
      this.inFlight.delete(key);
    });
    this.inFlight.set(key, promise);
    return promise;
  }

  getLastFetchedAt(): string | null {
    let latest = 0;
    for (const entry of this.store.values()) {
      if (entry.fetchedAt > latest) latest = entry.fetchedAt;
    }
    return latest > 0 ? new Date(latest).toISOString() : null;
  }

  size(): number {
    return this.store.size;
  }
}
