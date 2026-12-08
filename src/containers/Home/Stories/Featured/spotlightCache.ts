// Home's Spotlight carousel as last shown, kept in HomeContext so coming back
// to Home paints "#1 Hottest Today" at once. Another viewer's copy, an empty
// one, or one older than the TTL is ignored (that reloads with the skeleton
// instead of painting a stale board).
export const SPOTLIGHT_CACHE_TTL_MS = 15 * 60 * 1000;

export interface SpotlightCache<Item = any> {
  viewerId: number;
  items: Item[];
  nextOffset: number | null;
  currentIndex: number;
  fetchedAt: number;
}

export function readSpotlightCache<Item>(
  cache: SpotlightCache<Item> | null | undefined,
  viewerId: number,
  now = Date.now()
): SpotlightCache<Item> | null {
  if (!cache || Number(cache.viewerId) !== viewerId) return null;
  if (!Array.isArray(cache.items) || cache.items.length === 0) return null;
  if (!(now - Number(cache.fetchedAt || 0) < SPOTLIGHT_CACHE_TTL_MS)) {
    return null;
  }
  return cache;
}
