export const WORLD_NAV_SURFACES = [
  'build',
  'arcade',
  'videos',
  'news',
  'magazine',
  'market',
  'grammarbles',
  'classrooms',
  'math-lab',
  'reflections',
  'reflections-feed',
  'ai-cards',
  'ai-cards-summon',
  'ai-cards-collection',
  'missions',
  'bounties',
  'arena',
  'store',
  'word-master',
  'monster-den'
] as const;

export type WorldNavSurface = (typeof WORLD_NAV_SURFACES)[number];

export const WORLD_MODAL_SURFACES = ['chess-puzzles', 'wordle'] as const;
export type WorldModalSurface = (typeof WORLD_MODAL_SURFACES)[number];

export const WORLD_BOARD_GAME_SURFACES = ['chess', 'omok'] as const;
export type WorldBoardGameSurface = (typeof WORLD_BOARD_GAME_SURFACES)[number];

export type WorldSurface =
  | WorldNavSurface
  | WorldModalSurface
  | WorldBoardGameSurface;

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

const ALLOWED_REFLECTION_MODES: ReadonlySet<string> = new Set([
  'classic',
  'training',
  'pictures'
]);

const ALLOWED_ARENA_MODES: ReadonlySet<string> = new Set([
  'arena',
  'train',
  'today'
]);

const ALLOWED_ARENA_PLAYS: ReadonlySet<string> = new Set([
  'deck',
  'skills',
  'ai-story',
  'drill',
  'paper'
]);

const ALLOWED_MONSTER_DEN_SECTIONS: ReadonlySet<string> = new Set([
  'escaped',
  'waiting',
  'beaten'
]);

export const WORLD_WORD_MASTER_WORD_PATTERN = /^[a-zA-Z][a-zA-Z' -]{0,47}$/;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;

function parseOptionalPositiveInt(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value > 0 ? value : undefined;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^[1-9]\d{0,11}$/.test(trimmed)) return undefined;
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
  }
  return undefined;
}

function parseOptionalPartnerUsername(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 64) return undefined;
  if (CONTROL_CHAR_PATTERN.test(trimmed)) return undefined;
  return trimmed;
}

export type WorldSurfaceResolution =
  | { ok: true; surface: WorldNavSurface; path: string }
  | { ok: false; code: string; message: string };

export type WorldSurfaceActionResolution =
  | { ok: true; kind: 'route'; surface: WorldNavSurface; path: string }
  | {
      ok: true;
      kind: 'modal';
      surface: WorldModalSurface;
      modal: WorldModalSurface;
    }
  | {
      ok: true;
      kind: 'board-game';
      surface: WorldBoardGameSurface;
      game: WorldBoardGameSurface;
      channelId?: number;
      pathId?: number;
      partnerId?: number;
      partnerUsername?: string;
    }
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
    case 'grammarbles':
      return { ok: true, surface: 'grammarbles', path: '/grammarbles' };
    case 'classrooms':
      return { ok: true, surface: 'classrooms', path: '/my-classes' };
    case 'math-lab':
      return { ok: true, surface: 'math-lab', path: '/app/2460' };
    case 'reflections': {
      const search = new URLSearchParams();
      const rawMode =
        typeof safeParams.mode === 'string'
          ? safeParams.mode.trim().toLowerCase()
          : '';
      if (ALLOWED_REFLECTION_MODES.has(rawMode)) {
        search.set('mode', rawMode);
      }
      const query = search.toString();
      return {
        ok: true,
        surface: 'reflections',
        path: query ? `/daily-reflection?${query}` : '/daily-reflection'
      };
    }
    case 'reflections-feed':
      return { ok: true, surface: 'reflections-feed', path: '/reflections' };
    case 'ai-cards':
      return { ok: true, surface: 'ai-cards', path: '/chat/ai-cards' };
    case 'ai-cards-summon':
      return { ok: true, surface: 'ai-cards-summon', path: '/chat/ai-cards' };
    case 'ai-cards-collection':
      return { ok: true, surface: 'ai-cards-collection', path: '/ai-cards' };
    case 'missions':
      return { ok: true, surface: 'missions', path: '/missions' };
    case 'bounties':
      return { ok: true, surface: 'bounties', path: '/earn' };
    case 'arena': {
      const search = new URLSearchParams();
      const rawMode =
        typeof safeParams.mode === 'string'
          ? safeParams.mode.trim().toLowerCase()
          : '';
      const rawPlay =
        typeof safeParams.play === 'string'
          ? safeParams.play.trim().toLowerCase()
          : '';
      if (ALLOWED_ARENA_MODES.has(rawMode)) {
        search.set('mode', rawMode);
      }
      if (ALLOWED_ARENA_PLAYS.has(rawPlay)) {
        search.set('play', rawPlay);
      }
      const query = search.toString();
      return {
        ok: true,
        surface: 'arena',
        path: query ? `/arena?${query}` : '/arena'
      };
    }
    case 'store':
      return { ok: true, surface: 'store', path: '/settings' };
    case 'word-master': {
      const search = new URLSearchParams();
      const rawWord =
        typeof safeParams.word === 'string' ? safeParams.word.trim() : '';
      if (WORLD_WORD_MASTER_WORD_PATTERN.test(rawWord)) {
        search.set('word', rawWord);
      }
      const query = search.toString();
      return {
        ok: true,
        surface: 'word-master',
        path: query ? `/chat/vocabulary?${query}` : '/chat/vocabulary'
      };
    }
    case 'monster-den': {
      const search = new URLSearchParams();
      search.set('tab', 'den');
      const rawSection =
        typeof safeParams.section === 'string'
          ? safeParams.section.trim().toLowerCase()
          : '';
      if (ALLOWED_MONSTER_DEN_SECTIONS.has(rawSection)) {
        search.set('section', rawSection);
      }
      const wordId = parseOptionalPositiveInt(safeParams.wordId);
      if (wordId) {
        search.set('wordId', String(wordId));
      }
      return {
        ok: true,
        surface: 'monster-den',
        path: `/chat/vocabulary?${search.toString()}`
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

export function resolveWorldSurfaceAction(
  surface: unknown,
  params?: Record<string, unknown> | null
): WorldSurfaceActionResolution {
  const normalized =
    typeof surface === 'string' ? surface.trim().toLowerCase() : '';
  const safeParams =
    params && typeof params === 'object' && !Array.isArray(params)
      ? params
      : {};

  if (normalized === 'chess-puzzles' || normalized === 'wordle') {
    return {
      ok: true,
      kind: 'modal',
      surface: normalized,
      modal: normalized
    };
  }

  if (normalized === 'chess' || normalized === 'omok') {
    const channelId = parseOptionalPositiveInt(safeParams.channelId);
    const pathId = parseOptionalPositiveInt(safeParams.pathId);
    const partnerId = parseOptionalPositiveInt(safeParams.partnerId);
    const partnerUsername = parseOptionalPartnerUsername(
      safeParams.partnerUsername
    );
    return {
      ok: true,
      kind: 'board-game',
      surface: normalized,
      game: normalized,
      ...(channelId ? { channelId } : {}),
      ...(pathId ? { pathId } : {}),
      ...(partnerId ? { partnerId } : {}),
      ...(partnerUsername ? { partnerUsername } : {})
    };
  }

  const resolvedRoute = resolveWorldSurfacePath(normalized, safeParams);
  if (!resolvedRoute.ok) {
    return resolvedRoute;
  }
  return {
    ok: true,
    kind: 'route',
    surface: resolvedRoute.surface,
    path: resolvedRoute.path
  };
}
