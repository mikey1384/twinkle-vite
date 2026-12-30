// Canonical client-side registry for Twinkle's reusable live UI spotlight
// (`spotlight_ui`), safe allowlisted deep-links, and strictly privacy-safe
// `screenContext` extraction. Mirrors twinkle-api
// helpers/ai/websiteAgent/guideTargets.ts (kept free of React/app imports so
// Node unit tests can import it directly).

export const TWINKLE_GUIDE_ATTRIBUTE = 'data-twinkle-guide';

export const TWINKLE_GUIDE_TARGET_IDS = [
  // Arena & AI Story
  'arena-train-card',
  'arena-battles-card',
  'arena-today-card',
  'ai-story-row',
  'ai-story-level-picker',
  'ai-story-read-btn',
  'ai-story-listen-btn',
  'ai-story-start-btn',
  // Core Twinkle surfaces
  'wand-button',
  'wordle-button',
  'ai-cards-entry',
  // AI Cards, Satchel, The Forge & Auction House (multi-step tours)
  'ai-cards-my-cards',
  'ai-cards-saved',
  'satchel-entry',
  'forge-recipes',
  'satchel-materials',
  'auction-house-tab',
  'lumine-build-entry',
  'daily-reflection-entry',
  'missions-entry',
  'earn-entry',
  // Feature tours (2026-12-29): one real spot for each feature Zero and Ciel
  // can explain, so a Wand card shows it instead of describing it
  'arena-entry',
  'grammarbles-entry',
  'chess-entry',
  'home-post-box',
  'image-button',
  'today-gains',
  'today-goals',
  'ai-energy-battery',
  'settings-karma',
  'settings-donor-license',
  'settings-reward-boost',
  'settings-username',
  'settings-profile-pictures',
  'settings-notifications',
  'settings-ai-apps',
  'earn-bounties',
  'grammarbles-modes',
  'achievements-level',
  'people-search',
  'groups-search',
  'friends-list',
  'profile-picture',
  'profile-theme',
  'profile-tabs',
  'build-new',
  'prompt-studio',
  'explore-tabs',
  'newspaper-cover',
  'trade-mine',
  'word-input',
  'word-den',
  'app-screen',
  'magazine-cover',
  'bridge-paths',
  'lumine-idea',
  'profile-avatar',
  'profile-hagwon'
] as const;

export type TwinkleGuideTargetId = (typeof TWINKLE_GUIDE_TARGET_IDS)[number];

const GUIDE_TARGET_SET = new Set<string>(TWINKLE_GUIDE_TARGET_IDS);

export const TWINKLE_GUIDE_TARGET_LABELS: Record<TwinkleGuideTargetId, string> = {
  'arena-train-card': 'Train',
  'arena-battles-card': 'Arena Battles',
  'arena-today-card': "Today's Challenge",
  'ai-story-row': 'AI Story',
  'ai-story-level-picker': 'Story level',
  'ai-story-read-btn': 'Read',
  'ai-story-listen-btn': 'Listen',
  'ai-story-start-btn': 'Read or Listen',
  'wand-button': 'Wand button',
  'wordle-button': 'Wordle',
  'ai-cards-entry': 'AI Cards',
  'ai-cards-my-cards': 'My cards',
  'ai-cards-saved': 'Saved',
  'satchel-entry': 'Satchel & Forge',
  'forge-recipes': 'The Forge',
  'satchel-materials': 'Satchel',
  'auction-house-tab': 'Auction House',
  'lumine-build-entry': 'Build',
  'daily-reflection-entry': "Today's Q",
  'missions-entry': 'Missions',
  'earn-entry': 'XP & KP',
  'arena-entry': 'Arena',
  'grammarbles-entry': 'Grammarbles',
  'chess-entry': 'Chess',
  'home-post-box': 'Post Something',
  'image-button': 'Pictures and files',
  'today-gains': 'Today’s XP, Coins and KP',
  'today-goals': 'Daily goals',
  'ai-energy-battery': 'AI Energy',
  'settings-karma': 'Karma Points',
  'settings-donor-license': 'Donor License',
  'settings-reward-boost': 'Reward Boost',
  'settings-username': 'Change username',
  'settings-profile-pictures': 'Profile pictures',
  'settings-notifications': 'Notifications',
  'settings-ai-apps': 'Connected AI apps',
  'earn-bounties': 'Bounties',
  'grammarbles-modes': 'Grammarbles games',
  'achievements-level': 'Your level',
  'people-search': 'Find people',
  'groups-search': 'Groups',
  'friends-list': 'My Friends',
  'profile-picture': 'Profile picture and frame',
  'profile-theme': 'Change theme',
  'profile-tabs': 'Profile tabs',
  'build-new': 'New Build',
  'prompt-studio': 'Design your AI',
  'explore-tabs': 'Explore tabs',
  'newspaper-cover': 'Today’s paper',
  'trade-mine': 'My Trades',
  'word-input': 'Word box',
  'word-den': 'Den',
  'app-screen': 'The app',
  'magazine-cover': 'Twinkle Magazine',
  'bridge-paths': 'Bridge Builder paths',
  'lumine-idea': 'Tell Lumine your idea',
  'profile-avatar': 'My avatar',
  'profile-hagwon': 'My hagwon branch'
};

export function isTwinkleGuideTarget(value: unknown): value is TwinkleGuideTargetId {
  return typeof value === 'string' && GUIDE_TARGET_SET.has(value);
}

export const SAFE_TWINKLE_ROUTE_MAX = 200;

const SAFE_ROUTE_PATH_PATTERNS: RegExp[] = [
  /^\/$/,
  /^\/explore$/,
  /^\/ai-cards$/,
  /^\/videos(\/\d+)?$/,
  /^\/links(\/\d+)?$/,
  /^\/subjects(\/\d+)?$/,
  /^\/playlists\/\d+$/,
  /^\/missions(\/[a-z0-9-]{1,64})?$/,
  /^\/build$/,
  /^\/app\/\d+$/,
  /^\/users\/[A-Za-z0-9_.-]{1,40}$/,
  /^\/arena$/,
  /^\/grammarbles$/,
  /^\/daily-reflection$/,
  /^\/earn$/,
  /^\/achievements$/,
  /^\/apprentice$/,
  /^\/ai-stories\/\d+$/,
  /^\/prompts$/
];

const ALLOWED_ARENA_MODES = new Set(['train', 'battles', 'arena', 'today']);
const ALLOWED_ARENA_TRAIN_TOOLS = new Set(['ai-story', 'deck', 'skills', 'paper']);
const ALLOWED_REFLECTION_MODES = new Set(['classic', 'training', 'free', 'pictures']);
export const ALLOWED_AI_CARD_PANELS = new Set(['forge', 'satchel', 'auction-house']);
const ALLOWED_APP_ADDRESS_SCREENS = new Set(['find', 'buy', 'connect', 'status']);
const SAFE_DOMAIN_PATTERN =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const SAFE_FIND_NAME_OR_DOMAIN_PATTERN =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;

// Pages a tour may show that a Wand card's plan may not open by itself: the
// ring and caption only point; every tap there stays the member's own.
const TOUR_ONLY_ROUTES = new Set([
  '/settings',
  '/trade',
  '/friends',
  '/users',
  '/groups',
  '/newspaper',
  '/magazine',
  '/chat/vocabulary',
  '/achievements/bridge-builder'
]);

/** Where a tour step may go: every safe route plus the tour-only pages. */
export function sanitizeGuideTourRoute(rawPath: unknown): string | null {
  const trimmed = typeof rawPath === 'string' ? rawPath.trim() : '';
  return TOUR_ONLY_ROUTES.has(trimmed) ? trimmed : sanitizeSafeTwinkleRoute(rawPath);
}

/**
 * Validates and canonicalizes an internal Twinkle route (pathname + allowlisted
 * query params only). Returns null on any unsafe or non-allowlisted input.
 */
export function sanitizeSafeTwinkleRoute(rawPath: unknown): string | null {
  if (typeof rawPath !== 'string') return null;
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed.length > SAFE_TWINKLE_ROUTE_MAX) return null;
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  if (/[\u0000-\u0020\u007F\\#]/.test(trimmed)) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed, 'https://twinkle.local');
  } catch {
    return null;
  }
  if (parsed.origin !== 'https://twinkle.local') return null;
  if (parsed.username || parsed.password || parsed.hash) return null;

  const rawPathname = trimmed.split('?')[0];
  if (rawPathname !== parsed.pathname) return null;
  if (
    rawPathname
      .split('/')
      .some((segment) => segment === '.' || segment === '..')
  ) {
    return null;
  }
  if (rawPathname.startsWith('/users/')) {
    const username = rawPathname.slice('/users/'.length);
    if (!username || username === '.' || username === '..') return null;
  }

  const pathname = parsed.pathname;
  if (!SAFE_ROUTE_PATH_PATTERNS.some((pattern) => pattern.test(pathname))) {
    return null;
  }

  const entries = [...parsed.searchParams.entries()];
  if (entries.length === 0) return pathname;

  if (pathname === '/ai-cards') {
    if (entries.length === 1 && parsed.searchParams.get('saved') === '1') {
      return '/ai-cards?saved=1';
    }
    // Tour deep-links only: ?panel=forge|satchel|auction-house and ?mine=1
    // (each at most once), rebuilt in a stable order.
    const out = new URLSearchParams();
    for (const [key, value] of entries) {
      if (out.has(key)) return null;
      if (key === 'panel' && ALLOWED_AI_CARD_PANELS.has(value)) out.set(key, value);
      else if (key === 'mine' && value === '1') out.set(key, value);
      else return null;
    }
    out.sort();
    return `${pathname}?${out.toString()}`;
  }

  if (pathname === '/arena') {
    const out = new URLSearchParams();
    let mode = '';
    let toolKey: 'tool' | 'play' | '' = '';
    let toolVal = '';
    for (const [key, value] of entries) {
      if (key === 'mode') {
        if (mode || !ALLOWED_ARENA_MODES.has(value)) return null;
        mode = value;
      } else if (key === 'tool' || key === 'play') {
        if (toolVal || !ALLOWED_ARENA_TRAIN_TOOLS.has(value)) return null;
        toolKey = key;
        toolVal = value;
      } else {
        return null;
      }
    }
    if (!mode) return null;
    if (toolVal && mode !== 'train') return null;
    out.set('mode', mode);
    if (toolVal && toolKey) out.set(toolKey, toolVal);
    return `/arena?${out.toString()}`;
  }

  if (pathname === '/daily-reflection') {
    if (entries.length !== 1) return null;
    const [key, value] = entries[0];
    if (key !== 'mode' || !ALLOWED_REFLECTION_MODES.has(value)) return null;
    return `/daily-reflection?mode=${value}`;
  }

  if (/^\/app\/\d+$/.test(pathname)) {
    let screen = '';
    let domain = '';
    for (const [key, value] of entries) {
      if (key === 'appAddress') {
        if (screen || !ALLOWED_APP_ADDRESS_SCREENS.has(value)) return null;
        screen = value;
      } else if (key === 'domain') {
        if (domain || value.length > 120) return null;
        domain = value.toLowerCase();
      } else {
        return null;
      }
    }
    if (!screen) return null;
    if (domain) {
      if (screen === 'find') {
        if (!SAFE_FIND_NAME_OR_DOMAIN_PATTERN.test(domain)) return null;
      } else if (screen === 'buy' || screen === 'connect') {
        if (!SAFE_DOMAIN_PATTERN.test(domain)) return null;
      } else {
        return null;
      }
    }
    const out = new URLSearchParams();
    out.set('appAddress', screen);
    if (domain) out.set('domain', domain);
    return `${pathname}?${out.toString()}`;
  }

  return null;
}

/**
 * Plain-language label for a Twinkle route so Wand action cards never display
 * raw internal URL paths like `/arena?mode=train&tool=ai-story`.
 */
export function friendlyTwinklePageName(rawPath: string): string {
  const path = sanitizeSafeTwinkleRoute(rawPath) || String(rawPath || '').trim();
  if (path === '/') return 'Home';
  if (path === '/arena') return 'Arena';
  if (path === '/arena?mode=train') return 'Arena · Train';
  if (
    path === '/arena?mode=train&tool=ai-story' ||
    path === '/arena?mode=train&play=ai-story'
  ) {
    return 'AI Story in Arena';
  }
  if (
    path === '/arena?mode=train&tool=deck' ||
    path === '/arena?mode=train&play=deck'
  ) {
    return 'Missed-question deck';
  }
  if (
    path === '/arena?mode=train&tool=skills' ||
    path === '/arena?mode=train&play=skills'
  ) {
    return 'Exam skills & drills';
  }
  if (
    path === '/arena?mode=train&tool=paper' ||
    path === '/arena?mode=train&play=paper'
  ) {
    return 'Send a real paper';
  }
  if (path === '/arena?mode=battles' || path === '/arena?mode=arena') {
    return 'Arena Battles';
  }
  if (path === '/arena?mode=today') return "Today's Challenge";
  if (path === '/grammarbles') return 'Grammarbles';
  if (path === '/daily-reflection') return 'Daily Reflection';
  if (path === '/daily-reflection?mode=classic') return 'Daily Reflection · Classic';
  if (path === '/daily-reflection?mode=training') return 'Daily Reflection · Training';
  if (path === '/daily-reflection?mode=free') return 'Daily Reflection · Free Page';
  if (path === '/daily-reflection?mode=pictures') return 'Daily Reflection · My pictures';
  if (path === '/build') return 'Lumine Build';
  if (path === '/ai-cards?panel=forge') return 'The Forge';
  if (path === '/ai-cards?panel=satchel') return 'Satchel';
  if (path === '/ai-cards?panel=auction-house') return 'Auction House';
  if (path === '/ai-cards?mine=1') return 'My AI Cards';
  if (path === '/ai-cards?saved=1') return 'Saved AI Cards';
  if (path === '/ai-cards' || path.startsWith('/ai-cards?')) return 'AI Cards';
  if (path === '/missions' || path.startsWith('/missions/')) return 'Missions';
  if (path === '/earn') return 'Earn';
  if (path === '/explore') return 'Explore';
  if (path === '/achievements') return 'Achievements';
  if (path === '/apprentice') return 'Apprentice';
  if (path === '/prompts') return 'AI Prompts';
  if (path.startsWith('/app/')) return 'this app';
  if (path === '/users/Lumine') return 'Lumine’s page';
  if (path.startsWith('/users/')) return 'their profile';
  if (path.startsWith('/videos')) return 'Videos';
  if (path.startsWith('/links')) return 'Links';
  if (path.startsWith('/subjects')) return 'Subjects';
  if (path.startsWith('/playlists/')) return 'the playlist';
  if (path.startsWith('/ai-stories/')) return 'AI Story';
  return 'Twinkle';
}

/**
 * Parses `/arena` query parameters cleanly, supporting both canonical
 * `?mode=battles` / `?mode=train&tool=ai-story` and legacy `?mode=arena` /
 * `?mode=train&play=ai-story`.
 */
export function parseArenaQuery(search: string | URLSearchParams): {
  view: 'choose' | 'today' | 'train' | 'arena';
  activity: string | null;
} {
  const params =
    typeof search === 'string' ? new URLSearchParams(search) : search;
  const rawView = params.get('mode');
  const view: 'choose' | 'today' | 'train' | 'arena' =
    rawView === 'train' || rawView === 'today'
      ? rawView
      : rawView === 'arena' || rawView === 'battles'
        ? 'arena'
        : 'choose';
  const activity =
    view === 'train' ? params.get('play') || params.get('tool') || null : null;
  return { view, activity };
}

export interface SafeScreenContext {
  path: string;
  visibleGuideTargets: TwinkleGuideTargetId[];
}

export function sanitizeSafeScreenContextPath(
  rawPath: unknown,
  rawSearch?: unknown
): string | null {
  if (typeof rawPath !== 'string') return null;
  const searchPart =
    typeof rawSearch === 'string' && rawSearch.trim()
      ? rawSearch.trim().startsWith('?')
        ? rawSearch.trim()
        : `?${rawSearch.trim()}`
      : '';
  const combined =
    searchPart && !rawPath.includes('?') ? `${rawPath.trim()}${searchPart}` : rawPath.trim();
  if (!combined || combined.length > SAFE_TWINKLE_ROUTE_MAX) return null;
  if (!combined.startsWith('/') || combined.startsWith('//')) return null;
  if (/[\u0000-\u0020\u007F\\#]/.test(combined)) return null;

  const pathname = combined.split('?')[0];
  if (
    pathname
      .split('/')
      .some((segment) => segment === '.' || segment === '..')
  ) {
    return null;
  }
  // Collapse private or ID-bearing routes before checking open_page routes.
  if (pathname === '/chat' || pathname.startsWith('/chat/')) return '/chat';
  if (pathname === '/build' || pathname.startsWith('/build/')) return '/build';
  if (pathname === '/app' || pathname.startsWith('/app/')) return '/app';
  if (pathname === '/users' || pathname.startsWith('/users/')) return '/users';
  if (pathname === '/ai-stories' || pathname.startsWith('/ai-stories/')) return '/ai-stories';
  if (pathname === '/playlists' || pathname.startsWith('/playlists/')) return '/playlists';
  if (pathname === '/videos' || pathname.startsWith('/videos/')) return '/videos';
  if (pathname === '/links' || pathname.startsWith('/links/')) return '/links';
  if (pathname === '/subjects' || pathname.startsWith('/subjects/')) return '/subjects';

  const exact = sanitizeSafeTwinkleRoute(combined);
  // Same normalization as twinkle-api's guideTargets.ts (kept in exact parity,
  // see test/multiStepGuideTour.test.ts): AI Cards with search filters (owner
  // names, words) is not an allowlisted route, so it reports no path at all.
  if (exact) return exact;

  if (pathname === '/arena') {
    const query = combined.includes('?') ? combined.slice(combined.indexOf('?') + 1) : '';
    const params = new URLSearchParams(query);
    const mode = params.get('mode') || '';
    if (ALLOWED_ARENA_MODES.has(mode)) {
      const tool = params.get('tool') || params.get('play') || '';
      if (mode === 'train' && ALLOWED_ARENA_TRAIN_TOOLS.has(tool)) {
        return `/arena?mode=train&tool=${tool}`;
      }
      return `/arena?mode=${mode}`;
    }
    return '/arena';
  }
  if (pathname === '/daily-reflection') {
    const query = combined.includes('?') ? combined.slice(combined.indexOf('?') + 1) : '';
    const mode = new URLSearchParams(query).get('mode') || '';
    if (ALLOWED_REFLECTION_MODES.has(mode)) {
      return `/daily-reflection?mode=${mode}`;
    }
    return '/daily-reflection';
  }
  if (pathname === '/settings') return '/settings';
  if (pathname === '/missions' || pathname.startsWith('/missions/')) {
    return '/missions';
  }
  return null;
}

interface GuideDomElement {
  getAttribute(name: string): string | null;
  closest(selector: string): unknown;
  getClientRects(): { length: number };
  getBoundingClientRect(): { width: number; height: number };
}

interface GuideDomRoot {
  querySelectorAll(selector: string): ArrayLike<GuideDomElement>;
}

const EXCLUDED_GUIDE_CONTAINERS = '[data-wand-demo], [data-website-agent-ui]';

function isGuideElementRendered(el: GuideDomElement): boolean {
  if (el.closest(EXCLUDED_GUIDE_CONTAINERS)) return false;
  if (!el.getClientRects().length) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

/**
 * Whether a spotlight's tracked element still is its guide anchor: still on
 * the page AND still carrying the same `data-twinkle-guide` value. Controls
 * that move the anchor between buttons (SatchelModal's Satchel / Forge pills)
 * keep the old button connected, so connected alone is not enough.
 */
export function isGuideTargetElementCurrent(
  element:
    | { isConnected: boolean; getAttribute(name: string): string | null }
    | null
    | undefined,
  guideTarget?: TwinkleGuideTargetId
): boolean {
  if (!element?.isConnected) return false;
  if (!guideTarget) return true;
  return element.getAttribute(TWINKLE_GUIDE_ATTRIBUTE) === guideTarget;
}

/**
 * Finds the live DOM element for a validated guide target ID (never accepts
 * arbitrary selectors).
 */
export function findGuideSpotlightTargetElement<T extends GuideDomElement = Element>(
  target: unknown,
  root?: GuideDomRoot
): T | null {
  if (!isTwinkleGuideTarget(target)) return null;
  const doc = root ?? (typeof document !== 'undefined' ? document : null);
  if (!doc) return null;
  const candidates = Array.from(
    doc.querySelectorAll(`[${TWINKLE_GUIDE_ATTRIBUTE}="${target}"]`)
  );
  let fallback: GuideDomElement | null = null;
  for (const el of candidates) {
    if (!isGuideElementRendered(el)) continue;
    if (
      target === 'wand-button' &&
      el.closest('[data-scroll-anchor-id="profile-home:message-board"]')
    ) {
      return el as unknown as T;
    }
    fallback ||= el;
  }
  // Fallback for wand-button on older comment boxes carrying data-wand-trigger
  if (!fallback && target === 'wand-button') {
    for (const el of Array.from(doc.querySelectorAll('button[data-wand-trigger]'))) {
      if (!isGuideElementRendered(el)) continue;
      if (el.closest('[data-scroll-anchor-id="profile-home:message-board"]')) {
        return el as unknown as T;
      }
      fallback ||= el;
    }
  }
  return (fallback as unknown as T) || null;
}

/**
 * Collects strictly privacy-safe screen context: ONLY the sanitized allowlisted
 * route path and currently rendered allowlisted `data-twinkle-guide` IDs.
 * Never scrapes page text, messages, or private data.
 */
export function collectSafeScreenContext(
  loc?: { pathname?: string; search?: string },
  root?: GuideDomRoot
): SafeScreenContext | null {
  const locationObj =
    loc ?? (typeof window !== 'undefined' ? window.location : null);
  const rawPath = `${locationObj?.pathname || '/'}${locationObj?.search || ''}`;
  const path = sanitizeSafeScreenContextPath(rawPath);
  const doc = root ?? (typeof document !== 'undefined' ? document : null);
  const visibleGuideTargets: TwinkleGuideTargetId[] = [];
  const seen = new Set<string>();
  if (doc) {
    const nodes = Array.from(doc.querySelectorAll(`[${TWINKLE_GUIDE_ATTRIBUTE}]`));
    for (const node of nodes) {
      if (visibleGuideTargets.length >= 20) break;
      const value = node.getAttribute(TWINKLE_GUIDE_ATTRIBUTE);
      if (!isTwinkleGuideTarget(value) || seen.has(value)) continue;
      if (!isGuideElementRendered(node)) continue;
      seen.add(value);
      visibleGuideTargets.push(value);
    }
  }
  // Never fabricate path '/' on non-allowlisted pages (e.g. /management, /parent).
  if (!path) return null;
  return {
    path,
    visibleGuideTargets
  };
}
