import { isRevealedDiscoverCard } from '~/helpers/aiCardDisplay';

// Explore Discover keeps its shelves in ExploreContext (Mikey 12-09): Back to
// /explore paints the last snapshot at once, and a stale snapshot refreshes
// in the background. New content waits behind a "New updates available"
// pill instead of reshuffling shelves under the viewer.
export const DISCOVER_STALE_MS = 2 * 60 * 1000;
export const MAX_SHELF_ITEMS = 8;
const FRESH_WINDOW_SECONDS = 90 * 86_400;

export type DiscoverReflectionsStatus = 'loading' | 'ready' | 'error';
export type DiscoverNewspaperStatus = 'loading' | 'ready' | 'unavailable';
export type DiscoverTradeMarketStatus = 'loading' | 'ready' | 'unavailable';

export interface DiscoverShelves {
  newspaper: any | null;
  newspaperStatus: DiscoverNewspaperStatus;
  tradeMarketSummary: any | null;
  tradeMarketSummaryStatus: DiscoverTradeMarketStatus;
  spotlightCard: any | null;
  featuredCards: any[];
  buyNowCards: any[];
  subjects: any[];
  videos: any[];
  builds: any[];
  reflections: any[];
  reflectionsStatus: DiscoverReflectionsStatus;
}

export interface DiscoverState extends DiscoverShelves {
  aiCardTab?: 'featured' | 'forSale';
  viewerId: number | null;
  // the first shelves have answered (the page stops showing its loader)
  loaded: boolean;
  // when the displayed snapshot was fetched (ms); 0 = never
  fetchedAt: number;
  // a newer snapshot that differs from what is shown, applied on request
  pendingUpdate: { shelves: DiscoverShelves; fetchedAt: number } | null;
}

export const emptyDiscoverShelves: DiscoverShelves = {
  newspaper: null,
  newspaperStatus: 'loading',
  tradeMarketSummary: null,
  tradeMarketSummaryStatus: 'loading',
  spotlightCard: null,
  featuredCards: [],
  buyNowCards: [],
  subjects: [],
  videos: [],
  builds: [],
  reflections: [],
  reflectionsStatus: 'loading'
};

export const initialDiscoverState: DiscoverState = {
  ...emptyDiscoverShelves,
  viewerId: null,
  loaded: false,
  fetchedAt: 0,
  pendingUpdate: null
};

export interface DiscoverHelpers {
  getNewspaperCurrent?: () => Promise<any>;
  loadTradeMarketSummary?: () => Promise<any>;
  loadAICards: () => Promise<any>;
  loadDiscoverAICards?: (args: { limit?: number }) => Promise<any>;
  loadFilteredAICards: (args: any) => Promise<any>;
  loadFeaturedSubjects: () => Promise<any>;
  loadByUserUploads: (args: any) => Promise<any>;
  loadRecommendedUploads: (args: any) => Promise<any>;
  loadDiscoverVideos?: (args: { limit?: number }) => Promise<any>;
  loadPublicBuilds?: (args: any) => Promise<any>;
  loadFeeds: (args: any) => Promise<any>;
}

export function getItemTimestamp(item: any): number {
  return Number(
    item?.lastInteraction ||
      item?.timeStamp ||
      item?.updatedAt ||
      item?.createdAt ||
      0
  );
}

export function selectFreshOrRecent(
  items: any[],
  limit = MAX_SHELF_ITEMS
): any[] {
  const nowSec = Math.floor(Date.now() / 1000);
  const cutoff = nowSec - FRESH_WINDOW_SECONDS;
  const deduped: any[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (!item?.id) continue;
    const key = String(item.id);
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }
  const fresh = deduped.filter((item) => {
    const ts = getItemTimestamp(item);
    return ts === 0 || ts >= cutoff;
  });
  return fresh.slice(0, limit);
}

function uniqueById(items: any[], limit = MAX_SHELF_ITEMS) {
  const seen = new Set<number>();
  const result: any[] = [];
  for (const item of items) {
    const id = Number(item?.id || 0);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    result.push(item);
    if (result.length >= limit) break;
  }
  return result;
}

// Fresh Recommended & Trending Videos, in the API's order. Continue Watching
// and the legacy featured playlists are never mixed in.
export async function loadTrendingVideos(helpers: DiscoverHelpers) {
  try {
    const ranked = await helpers.loadDiscoverVideos?.({ limit: 12 });
    const videos = uniqueById(
      Array.isArray(ranked?.videos) ? ranked.videos : []
    );
    if (Array.isArray(ranked?.videos)) return videos;
  } catch {
    // fall through to the recommended uploads
  }
  try {
    const recommended = await helpers.loadRecommendedUploads({
      contentType: 'video',
      limit: 12
    });
    return uniqueById(
      Array.isArray(recommended?.results) ? recommended.results : []
    );
  } catch {
    return [];
  }
}

// Loads every shelf; each patch is handed to onShelf as it arrives (the first
// visit fills in progressively). Resolves once all shelves have answered.
export async function loadDiscoverShelves(
  helpers: DiscoverHelpers,
  {
    isCancelled,
    onShelf
  }: {
    isCancelled: () => boolean;
    onShelf: (patch: Partial<DiscoverShelves> & { loaded?: boolean }) => void;
  }
) {
  const emit = (patch: Partial<DiscoverShelves> & { loaded?: boolean }) => {
    if (!isCancelled()) onShelf(patch);
  };
  const markPrimarySettled = () => emit({ loaded: true });

  async function newspaper() {
    if (!helpers.getNewspaperCurrent) {
      emit({ newspaper: null, newspaperStatus: 'unavailable' });
      return;
    }
    try {
      const state = await helpers.getNewspaperCurrent();
      emit({
        newspaper: state || null,
        newspaperStatus: state?.edition ? 'ready' : 'unavailable'
      });
    } catch {
      emit({ newspaper: null, newspaperStatus: 'unavailable' });
    }
  }

  async function tradeMarketSummary() {
    if (!helpers.loadTradeMarketSummary) {
      emit({
        tradeMarketSummary: null,
        tradeMarketSummaryStatus: 'unavailable'
      });
      return;
    }
    try {
      const summary = await helpers.loadTradeMarketSummary();
      const hasValidSummary = Boolean(summary && summary.pulse24h);
      emit({
        tradeMarketSummary: hasValidSummary ? summary : null,
        tradeMarketSummaryStatus: hasValidSummary ? 'ready' : 'unavailable'
      });
    } catch {
      emit({
        tradeMarketSummary: null,
        tradeMarketSummaryStatus: 'unavailable'
      });
    }
  }

  async function featuredCards() {
    const ranked = await helpers
      .loadDiscoverAICards?.({ limit: 12 })
      .catch(() => null);
    const rankedCards = Array.isArray(ranked?.cards)
      ? ranked.cards.filter(isRevealedDiscoverCard)
      : [];
    if (rankedCards.length || isRevealedDiscoverCard(ranked?.spotlightCard)) {
      emit({
        spotlightCard: ranked?.spotlightCard || rankedCards[0],
        featuredCards: rankedCards.slice(0, MAX_SHELF_ITEMS)
      });
      return;
    }
    const fallback = await helpers.loadAICards();
    emit({
      spotlightCard: null,
      featuredCards: Array.isArray(fallback?.cards)
        ? fallback.cards
            .filter(isRevealedDiscoverCard)
            .slice(0, MAX_SHELF_ITEMS)
        : []
    });
  }

  async function buyNowCards() {
    const res = await helpers.loadFilteredAICards({
      filters: { isBuyNow: 'true' },
      limit: 12
    });
    if (Array.isArray(res?.cards)) {
      emit({
        buyNowCards: res.cards
          .filter(isRevealedDiscoverCard)
          .slice(0, MAX_SHELF_ITEMS)
      });
    }
  }

  async function subjects() {
    const [featuredRes, byUserRes, recRes] = await Promise.allSettled([
      helpers.loadFeaturedSubjects(),
      helpers.loadByUserUploads({ contentType: 'subject', limit: 10 }),
      helpers.loadRecommendedUploads({ contentType: 'subject', limit: 10 })
    ]);
    const combined: any[] = [];
    if (featuredRes.status === 'fulfilled' && Array.isArray(featuredRes.value)) {
      combined.push(...featuredRes.value);
    }
    if (
      byUserRes.status === 'fulfilled' &&
      Array.isArray(byUserRes.value?.results)
    ) {
      combined.push(...byUserRes.value.results);
    }
    if (recRes.status === 'fulfilled' && Array.isArray(recRes.value?.results)) {
      combined.push(...recRes.value.results);
    }
    emit({ subjects: selectFreshOrRecent(combined, 6) });
  }

  async function videos() {
    emit({ videos: await loadTrendingVideos(helpers) });
  }

  async function builds() {
    if (!helpers.loadPublicBuilds) return;
    const res = await helpers.loadPublicBuilds({ sort: 'popular', limit: 8 });
    const list = Array.isArray(res?.builds)
      ? res.builds
      : Array.isArray(res?.results)
        ? res.results
        : [];
    emit({ builds: selectFreshOrRecent(list, MAX_SHELF_ITEMS) });
  }

  async function reflections() {
    try {
      const response = await helpers.loadFeeds({
        filter: 'dailyReflection',
        orderBy: 'timeStamp'
      });
      emit({
        reflections: (
          response?.data?.feeds ||
          response?.feeds ||
          []
        ).slice(0, MAX_SHELF_ITEMS),
        reflectionsStatus: 'ready'
      });
    } catch {
      emit({ reflectionsStatus: 'error' });
    }
  }

  await Promise.allSettled([
    newspaper().catch(() => {}).finally(markPrimarySettled),
    tradeMarketSummary().catch(() => {}).finally(markPrimarySettled),
    featuredCards().catch(() => {}).finally(markPrimarySettled),
    buyNowCards().catch(() => {}).finally(markPrimarySettled),
    subjects().catch(() => {}).finally(markPrimarySettled),
    videos().catch(() => {}),
    builds().catch(() => {}),
    reflections()
  ]);
}

// Collects a whole snapshot without touching what is on screen.
export async function fetchDiscoverSnapshot(
  helpers: DiscoverHelpers,
  base: DiscoverShelves,
  isCancelled: () => boolean
): Promise<DiscoverShelves> {
  const next: DiscoverShelves = { ...base };
  await loadDiscoverShelves(helpers, {
    isCancelled,
    onShelf: ({ loaded: _loaded, ...patch }) => Object.assign(next, patch)
  });
  return next;
}

function idsOf(items: any[], key = 'id') {
  return (items || [])
    .map((item) => String(item?.[key] ?? ''))
    .filter(Boolean)
    .sort()
    .join(',');
}

// What a viewer would notice: which items each shelf holds. Order shuffles
// and count ticks alone are not worth interrupting them for.
export function discoverShelvesSignature(shelves: DiscoverShelves) {
  const edition = shelves.newspaper?.edition;
  return [
    `n:${edition?.id ?? ''}:${edition?.revisionNumber ?? ''}`,
    `s:${shelves.spotlightCard?.id ?? ''}`,
    `f:${idsOf(shelves.featuredCards)}`,
    `b:${idsOf(shelves.buyNowCards)}`,
    `j:${idsOf(shelves.subjects)}`,
    `v:${idsOf(shelves.videos)}`,
    `a:${idsOf(shelves.builds)}`,
    `r:${idsOf(shelves.reflections, 'contentId')}`
  ].join('|');
}

export function discoverShelvesDiffer(a: DiscoverShelves, b: DiscoverShelves) {
  return discoverShelvesSignature(a) !== discoverShelvesSignature(b);
}

// Refresh the data behind the same cards while keeping their visual order.
export function refreshDisplayedShelves(shown: DiscoverShelves, next: DiscoverShelves): DiscoverShelves {
  function inOrder(previous: any[], fresh: any[], key = 'id') {
    const byId = new Map(fresh.map(item => [String(item[key]), item]));
    return previous.map(item => byId.get(String(item[key])));
  }
  return {
    ...next,
    featuredCards: inOrder(shown.featuredCards, next.featuredCards),
    buyNowCards: inOrder(shown.buyNowCards, next.buyNowCards),
    subjects: inOrder(shown.subjects, next.subjects),
    videos: inOrder(shown.videos, next.videos),
    builds: inOrder(shown.builds, next.builds),
    reflections: inOrder(shown.reflections, next.reflections, 'contentId')
  };
}

export function pickDiscoverShelves(state: DiscoverShelves): DiscoverShelves {
  return {
    newspaper: state.newspaper,
    newspaperStatus: state.newspaperStatus,
    tradeMarketSummary: state.tradeMarketSummary,
    tradeMarketSummaryStatus: state.tradeMarketSummaryStatus,
    spotlightCard: state.spotlightCard,
    featuredCards: state.featuredCards,
    buyNowCards: state.buyNowCards,
    subjects: state.subjects,
    videos: state.videos,
    builds: state.builds,
    reflections: state.reflections,
    reflectionsStatus: state.reflectionsStatus
  };
}

// The snapshot is this viewer's and is older than the staleness window
// (counting a waiting update as fresh data already in hand).
export function discoverNeedsRefresh(
  state: DiscoverState,
  viewerId: number,
  now = Date.now()
) {
  if (state.viewerId !== viewerId || !state.fetchedAt) return false;
  const newest = Math.max(state.fetchedAt, state.pendingUpdate?.fetchedAt || 0);
  return now - newest >= DISCOVER_STALE_MS;
}

export function discoverHasSnapshot(state: DiscoverState, viewerId: number) {
  return state.viewerId === viewerId && state.fetchedAt > 0;
}
