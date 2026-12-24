interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  accessCount: number;
  lastAccessed: number;
}

interface CacheMetrics {
  hits: number;
  misses: number;
  evictions: number;
  sets: number;
  invalidations: number;
  totalSize: number;
}

type CacheKey = string | readonly unknown[];

function serializeKey(key: CacheKey): string {
  return Array.isArray(key) ? JSON.stringify(key) : key;
}

function isExpired(entry: CacheEntry<unknown>): boolean {
  return Date.now() > entry.expiresAt;
}

class QueryCache {
  private cache = new Map<string, CacheEntry<unknown>>();
  private accessOrder = new Set<string>();
  private readonly maxSize: number;
  private readonly defaultTTL: number;
  private metrics: CacheMetrics = {
    hits: 0,
    misses: 0,
    evictions: 0,
    sets: 0,
    invalidations: 0,
    totalSize: 0,
  };

  constructor(options: { maxSize?: number; defaultTTL?: number } = {}) {
    this.maxSize = options.maxSize ?? 100;
    this.defaultTTL = options.defaultTTL ?? 5 * 60 * 1000;
  }

  get<T>(key: CacheKey): T | undefined {
    const serializedKey = serializeKey(key);
    const entry = this.cache.get(serializedKey);

    if (!entry) {
      this.metrics.misses++;
      this.logMetrics('miss', key);
      return undefined;
    }

    if (isExpired(entry)) {
      this.cache.delete(serializedKey);
      this.accessOrder.delete(serializedKey);
      this.metrics.misses++;
      this.logMetrics('expired', key);
      return undefined;
    }

    entry.accessCount++;
    entry.lastAccessed = Date.now();
    this.updateAccessOrder(serializedKey);
    this.metrics.hits++;
    this.logMetrics('hit', key);
    return entry.value as T;
  }

  set<T>(key: CacheKey, value: T, ttl?: number): void {
    const serializedKey = serializeKey(key);
    const now = Date.now();
    const expiresAt = now + (ttl ?? this.defaultTTL);

    if (this.cache.size >= this.maxSize && !this.cache.has(serializedKey)) {
      this.evictLRU();
    }

    const entry: CacheEntry<T> = {
      value,
      expiresAt,
      accessCount: 1,
      lastAccessed: now,
    };

    this.cache.set(serializedKey, entry);
    this.updateAccessOrder(serializedKey);
    this.metrics.sets++;
    this.metrics.totalSize = this.cache.size;
    this.logMetrics('set', key, { ttl: ttl ?? this.defaultTTL, size: this.cache.size });
  }

  invalidate(pattern: string | RegExp): number {
    let count = 0;
    const regex = pattern instanceof RegExp ? pattern : new RegExp(pattern);

    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        this.cache.delete(key);
        this.accessOrder.delete(key);
        count++;
      }
    }

    this.metrics.invalidations += count;
    this.metrics.totalSize = this.cache.size;
    this.logMetrics('invalidate', pattern, { count });
    return count;
  }

  clear(): void {
    const size = this.cache.size;
    this.cache.clear();
    this.accessOrder.clear();
    this.metrics.totalSize = 0;
    this.logMetrics('clear', 'all', { previousSize: size });
  }

  getMetrics(): CacheMetrics {
    return { ...this.metrics };
  }

  getSize(): number {
    return this.cache.size;
  }

  has(key: CacheKey): boolean {
    const serializedKey = serializeKey(key);
    const entry = this.cache.get(serializedKey);
    if (!entry) return false;
    if (isExpired(entry)) {
      this.cache.delete(serializedKey);
      this.accessOrder.delete(serializedKey);
      return false;
    }
    return true;
  }

  private updateAccessOrder(key: string): void {
    this.accessOrder.delete(key);
    this.accessOrder.add(key);
  }

  private evictLRU(): void {
    const lruKey = this.accessOrder.values().next().value;
    if (lruKey) {
      this.cache.delete(lruKey);
      this.accessOrder.delete(lruKey);
      this.metrics.evictions++;
      this.logMetrics('evict', lruKey);
    }
  }

  private logMetrics(operation: string, key: CacheKey | string | RegExp, meta?: Record<string, unknown>): void {
    if (process.env.NODE_ENV === 'development') {
      console.debug(`[QueryCache] ${operation}`, {
        key: typeof key === 'string' ? key : serializeKey(key as CacheKey),
        metrics: this.metrics,
        ...meta,
      });
    }
  }
}

export const queryCache = new QueryCache();

export const cacheKeys = {
  patient: {
    byId: (id: string) => ['patient', 'byId', id] as const,
    byToken: (token: string) => ['patient', 'byToken', token] as const,
    search: (query: string) => ['patient', 'search', query] as const,
    all: () => ['patient', 'all'] as const,
  },
  token: {
    validate: (token: string) => ['token', 'validate', token] as const,
    refresh: (token: string) => ['token', 'refresh', token] as const,
  },
  doctor: {
    availability: (doctorId: string, date: string) => ['doctor', 'availability', doctorId, date] as const,
    schedule: (doctorId: string, startDate: string, endDate: string) => ['doctor', 'schedule', doctorId, startDate, endDate] as const,
    bySpecialty: (specialty: string) => ['doctor', 'bySpecialty', specialty] as const,
  },
  intake: {
    submit: (patientId: string) => ['intake', 'submit', patientId] as const,
    status: (intakeId: string) => ['intake', 'status', intakeId] as const,
  },
} as const;

export const cacheConfig = {
  patient: {
    staleTime: 5 * 60 * 1000,
    cacheTime: 10 * 60 * 1000,
  },
  token: {
    staleTime: 2 * 60 * 1000,
    cacheTime: 5 * 60 * 1000,
  },
  doctor: {
    staleTime: 3 * 60 * 1000,
    cacheTime: 10 * 60 * 1000,
  },
  intake: {
    staleTime: 1 * 60 * 1000,
    cacheTime: 5 * 60 * 1000,
  },
} as const;

export type QueryKeyFactory = typeof cacheKeys;

export function createOptimisticUpdate<TData, TVariables>(
  queryKey: CacheKey,
  updateFn: (oldData: TData | undefined, variables: TVariables) => TData,
  options?: { rollbackOnError?: boolean }
) {
  return {
    queryKey,
    updateFn,
    rollbackOnError: options?.rollbackOnError ?? true,
  };
}

export function getQueryKeyString(key: CacheKey): string {
  return serializeKey(key);
}

export { QueryCache, type CacheMetrics, type CacheEntry };