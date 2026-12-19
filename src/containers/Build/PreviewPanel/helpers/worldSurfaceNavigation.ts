export const WORLD_NAV_SURFACES = [
  'build',
  'arcade',
  'videos',
  'news',
  'magazine',
  'market'
] as const;

export type WorldNavSurface = (typeof WORLD_NAV_SURFACES)[number];

const ALLOWED_ARCADE_BROWSE_MODES: ReadonlySet<string> = new Set([
  'recent',
  'leaderboard'
]);

const ALLOWED_MARKET_TABS: ReadonlySet<string> = new Set([
  'auction',
  'satchel',
  'forge',
  'my_trades'
]);

const ALLOWED_MARKET_CATEGORIES: ReadonlySet<string> = new Set([
  'materials',
  'ai_cards',
  'project_shares'
]);

export type WorldSurfaceResolution =
  | { ok: true; surface: WorldNavSurface; path: string }
  | { ok: false; code: string; message: string };

export function resolveWorldSurfacePath(
  surface: unknown,
  params?: Record<string, unknown> | null
): WorldSurfaceResolution {
  const normalized =
    typeof surface === 'string' ? surface.trim().toLowerCase() : '';
  const safeParams =
    params && typeof params === 'object' && !Array.isArray(params)
      ? params
      : {};

  switch (normalized) {
    case 'build':
      return { ok: true, surface: 'build', path: '/build' };
    case 'arcade': {
      const rawBrowseMode =
        typeof safeParams.browseMode === 'string'
          ? safeParams.browseMode.trim().toLowerCase()
          : '';
      const path = ALLOWED_ARCADE_BROWSE_MODES.has(rawBrowseMode)
        ? `/build/community/${rawBrowseMode}`
        : '/build/community';
      return { ok: true, surface: 'arcade', path };
    }
    case 'videos':
      return { ok: true, surface: 'videos', path: '/videos' };
    case 'news':
      return { ok: true, surface: 'news', path: '/newspaper' };
    case 'magazine':
      return { ok: true, surface: 'magazine', path: '/magazine' };
    case 'market': {
      const search = new URLSearchParams();
      const rawTab =
        typeof safeParams.tab === 'string'
          ? safeParams.tab.trim().toLowerCase()
          : '';
      const rawCategory =
        typeof safeParams.category === 'string'
          ? safeParams.category.trim().toLowerCase()
          : '';
      if (ALLOWED_MARKET_TABS.has(rawTab)) {
        search.set('tab', rawTab);
      }
      if (ALLOWED_MARKET_CATEGORIES.has(rawCategory)) {
        search.set('category', rawCategory);
      }
      const query = search.toString();
      return {
        ok: true,
        surface: 'market',
        path: query ? `/trade?${query}` : '/trade'
      };
    }
    default:
      return {
        ok: false,
        code: 'INVALID_WORLD_SURFACE',
        message: `Unknown Twinkle surface "${normalized || '(empty)'}".`
      };
  }
}
