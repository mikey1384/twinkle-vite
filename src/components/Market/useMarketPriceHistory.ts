import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppContext } from '~/contexts';
import type {
  AICardBenchmarksPayload,
  MarketPriceHistoryPayload,
  MarketPriceHistoryRequestParams
} from './types';

const CLIENT_CACHE_TTL_MS = 60_000;
const CLIENT_CACHE_MAX_KEYS = 64;

const historyCache = new Map<
  string,
  { payload: MarketPriceHistoryPayload; expiresAt: number }
>();
const historyInFlight = new Map<string, Promise<MarketPriceHistoryPayload>>();

let benchmarksCache: {
  payload: AICardBenchmarksPayload;
  expiresAt: number;
} | null = null;
let benchmarksInFlight: Promise<AICardBenchmarksPayload> | null = null;

function makeKey(params: MarketPriceHistoryRequestParams): string {
  return [
    params.assetType,
    params.window || '30d',
    params.quality || '',
    params.color || '',
    params.level ?? '',
    params.cardId ?? '',
    params.itemSlug || '',
    params.buildId ?? ''
  ].join('|');
}

function readCached(key: string): MarketPriceHistoryPayload | null {
  const hit = historyCache.get(key);
  if (!hit) return null;
  if (Date.now() >= hit.expiresAt) {
    historyCache.delete(key);
    return null;
  }
  historyCache.delete(key);
  historyCache.set(key, hit);
  return hit.payload;
}

function writeCached(key: string, payload: MarketPriceHistoryPayload) {
  if (historyCache.has(key)) {
    historyCache.delete(key);
  } else if (historyCache.size >= CLIENT_CACHE_MAX_KEYS) {
    const oldest = historyCache.keys().next().value;
    if (oldest !== undefined) historyCache.delete(oldest);
  }
  historyCache.set(key, {
    payload,
    expiresAt: Date.now() + CLIENT_CACHE_TTL_MS
  });
}

export function clearClientMarketHistoryCache() {
  historyCache.clear();
  historyInFlight.clear();
  benchmarksCache = null;
  benchmarksInFlight = null;
}

export function useMarketPriceHistory(
  params: MarketPriceHistoryRequestParams | null,
  { enabled = true }: { enabled?: boolean } = {}
) {
  const loadMarketPriceHistory = useAppContext(
    (v) => v.requestHelpers.loadMarketPriceHistory
  );

  const key = params && enabled ? makeKey(params) : '';
  const initialHit = key ? readCached(key) : null;

  const [data, setData] = useState<MarketPriceHistoryPayload | null>(
    initialHit
  );
  const [loading, setLoading] = useState<boolean>(Boolean(key && !initialHit));
  const [error, setError] = useState<string>('');
  const [reloadTick, setReloadTick] = useState(0);
  const lastReloadTickRef = useRef(0);
  const prevCacheKeyRef = useRef<string>(key);

  const assetType = params?.assetType;
  const windowParam = params?.window || '30d';
  const quality = params?.quality || null;
  const color = params?.color || null;
  const level = params?.level ?? null;
  const cardId = params?.cardId ?? null;
  const itemSlug = params?.itemSlug || null;
  const buildId = params?.buildId ?? null;

  useEffect(() => {
    if (!enabled || !assetType) {
      setData(null);
      setLoading(false);
      setError('');
      return;
    }

    const reqParams: MarketPriceHistoryRequestParams = {
      assetType,
      window: windowParam,
      quality,
      color,
      level,
      cardId,
      itemSlug,
      buildId
    };
    const cacheKey = makeKey(reqParams);
    const isManualRefresh = reloadTick !== lastReloadTickRef.current;
    lastReloadTickRef.current = reloadTick;
    const keyChanged = prevCacheKeyRef.current !== cacheKey;
    prevCacheKeyRef.current = cacheKey;

    if (!isManualRefresh) {
      const hit = readCached(cacheKey);
      if (hit) {
        setData(hit);
        setLoading(false);
        setError('');
        return;
      }
      if (keyChanged) {
        setData(null);
      }
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    let req = !isManualRefresh ? historyInFlight.get(cacheKey) : undefined;
    if (!req) {
      req = Promise.resolve(loadMarketPriceHistory(reqParams))
        .then((payload: MarketPriceHistoryPayload) => {
          writeCached(cacheKey, payload);
          return payload;
        })
        .finally(() => {
          if (historyInFlight.get(cacheKey) === req) {
            historyInFlight.delete(cacheKey);
          }
        });
      historyInFlight.set(cacheKey, req);
    }

    req
      .then((payload) => {
        if (cancelled) return;
        setData(payload || null);
        setError('');
      })
      .catch((err: any) => {
        if (cancelled) return;
        setError(
          err?.response?.data?.error ||
            err?.message ||
            'Could not load price history.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    enabled,
    assetType,
    windowParam,
    quality,
    color,
    level,
    cardId,
    itemSlug,
    buildId,
    reloadTick
  ]);

  const refresh = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  return { data, loading, error, refresh };
}

export function useAICardBenchmarks({ enabled = true }: { enabled?: boolean } = {}) {
  const loadAICardBenchmarks = useAppContext(
    (v) => v.requestHelpers.loadAICardBenchmarks
  );

  const initialHit =
    enabled && benchmarksCache && Date.now() < benchmarksCache.expiresAt
      ? benchmarksCache.payload
      : null;

  const [data, setData] = useState<AICardBenchmarksPayload | null>(initialHit);
  const [loading, setLoading] = useState<boolean>(Boolean(enabled && !initialHit));

  useEffect(() => {
    if (!enabled) return;
    if (benchmarksCache && Date.now() < benchmarksCache.expiresAt) {
      setData(benchmarksCache.payload);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    if (!benchmarksInFlight) {
      const req = Promise.resolve(loadAICardBenchmarks())
        .then((payload: AICardBenchmarksPayload) => {
          benchmarksCache = {
            payload,
            expiresAt: Date.now() + CLIENT_CACHE_TTL_MS
          };
          return payload;
        })
        .finally(() => {
          if (benchmarksInFlight === req) {
            benchmarksInFlight = null;
          }
        });
      benchmarksInFlight = req;
    }

    benchmarksInFlight
      .then((payload) => {
        if (!cancelled) setData(payload || null);
      })
      .catch(() => {
        // Optional benchmark strip degrades gracefully
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  return { data, loading };
}
