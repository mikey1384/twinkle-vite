// Pure state for Zero/Ciel's multi-step guided tours (`spotlight_ui` with
// `steps: [...]`): validation of the bridge payload, Back/Next/Done
// transitions, and which route changes belong to the tour itself. Kept free
// of React/app imports so Node unit tests can import it directly; the UI lives
// in containers/App/WebsiteAgentSpotlight.tsx.

import {
  isTwinkleGuideTarget,
  sanitizeGuideTourRoute,
  type TwinkleGuideTargetId
} from './guideSpotlight';

export const GUIDE_TOUR_MAX_STEPS = 6;
export const GUIDE_TOUR_CAPTION_MAX = 220;
// How long a step waits for its anchor to render (a modal opening, a tab
// switching) before it shows its caption without a ring.
export const GUIDE_TOUR_TARGET_WAIT_MS = 3_000;

export interface GuideTourStep {
  target: TwinkleGuideTargetId;
  caption: string;
  navigateTo?: string;
}

/**
 * Validates `payload.steps` from the website agent bridge. Returns null when
 * the payload is not a tour (missing, fewer than 2 steps) or any step is
 * invalid; never accepts arbitrary selectors or unsafe routes.
 */
export function normalizeGuideTourSteps(raw: unknown): GuideTourStep[] | null {
  if (!Array.isArray(raw)) return null;
  if (raw.length < 2 || raw.length > GUIDE_TOUR_MAX_STEPS) return null;
  const steps: GuideTourStep[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') return null;
    const { target, caption, navigateTo } = entry as Record<string, unknown>;
    const cleanTarget = typeof target === 'string' ? target.trim() : '';
    if (!isTwinkleGuideTarget(cleanTarget)) return null;
    const cleanCaption =
      typeof caption === 'string'
        ? caption
            .replace(/[\u0000-\u001F\u007F]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, GUIDE_TOUR_CAPTION_MAX)
        : '';
    if (!cleanCaption) return null;
    let route: string | undefined;
    if (typeof navigateTo === 'string' && navigateTo.trim()) {
      const safe = sanitizeGuideTourRoute(navigateTo.trim());
      if (!safe) return null;
      route = safe;
    } else if (navigateTo !== undefined && navigateTo !== null && navigateTo !== '') {
      return null;
    }
    steps.push({
      target: cleanTarget,
      caption: cleanCaption,
      ...(route ? { navigateTo: route } : {})
    });
  }
  return steps;
}

export interface GuideTourState {
  steps: GuideTourStep[];
  index: number;
  done: boolean;
}

export type GuideTourAction = 'next' | 'back' | 'close';

export function createGuideTourState(steps: GuideTourStep[]): GuideTourState {
  return { steps, index: 0, done: steps.length === 0 };
}

/**
 * Back/Next/Done/close. `next` on the last step finishes the tour (Done);
 * `back` on the first step stays put.
 */
export function advanceGuideTour(
  state: GuideTourState,
  action: GuideTourAction
): GuideTourState {
  if (state.done) return state;
  if (action === 'close') return { ...state, done: true };
  if (action === 'back') {
    return state.index > 0 ? { ...state, index: state.index - 1 } : state;
  }
  if (state.index >= state.steps.length - 1) return { ...state, done: true };
  return { ...state, index: state.index + 1 };
}

export function guideTourStepLabel(state: GuideTourState) {
  return `Step ${Math.min(state.index + 1, state.steps.length)} of ${state.steps.length}`;
}

export function guideTourPrimaryLabel(state: GuideTourState) {
  return state.index >= state.steps.length - 1 ? 'Done' : 'Next →';
}

// The query params a tour stop is made of (everything sanitizeGuideTourRoute
// can put in a step's navigateTo). Other params on the same page (an open
// card, a search word) are the member looking around inside the step.
const GUIDE_TOUR_ROUTE_PARAMS = [
  'panel',
  'mine',
  'saved',
  'mode',
  'tool',
  'play',
  'appAddress',
  'domain'
];

// Build and AI Prompts swap their own address for the member's last tab as
// soon as they open (`/build` → `/build/community/recent`): the same stop.
const LIST_TAB_PATH =
  /^\/(?:(build)\/(?:my|team|community|open-source)|(prompts)\/(?:my|community))(?:\/|$)/;

function listPageOf(path: string) {
  const match = LIST_TAB_PATH.exec(path);
  return match ? `/${match[1] || match[2]}` : path;
}

/**
 * Which tour stop a URL is: its page (`/ai-cards/` and `/ai-cards` are the
 * same) plus only the tour's own params, in a stable order. `/ai-cards` turns
 * `?mine=1` into `?search[owner]=<name>` as soon as it loads, so an owner
 * filter counts as `mine=1`.
 */
export function guideTourRouteKey(route: string) {
  const queryStart = route.indexOf('?');
  const path = queryStart === -1 ? route : route.slice(0, queryStart);
  const query = queryStart === -1 ? '' : route.slice(queryStart + 1);
  const trimmedPath = listPageOf(
    path.length > 1 ? path.replace(/\/+$/, '') || '/' : path
  );
  const params = new URLSearchParams(query);
  const out = new URLSearchParams();
  for (const key of GUIDE_TOUR_ROUTE_PARAMS) {
    const value = params.get(key);
    if (value !== null) out.set(key, value);
  }
  if (
    trimmedPath === '/ai-cards' &&
    !out.has('mine') &&
    params.get('search[owner]')
  ) {
    out.set('mine', '1');
  }
  out.sort();
  const qs = out.toString();
  return qs ? `${trimmedPath}?${qs}` : trimmedPath;
}

/** True when `actual` is the tour stop `expected` (see guideTourRouteKey). */
export function isSameGuideTourRoute(expected: string, actual: string) {
  return guideTourRouteKey(expected) === guideTourRouteKey(actual);
}

/**
 * Where a step should navigate, or null when the member is already there (or
 * the step stays on the current page).
 */
export function guideTourNavigationFor(
  step: GuideTourStep | undefined,
  currentRoute: string
): string | null {
  if (!step?.navigateTo) return null;
  return isSameGuideTourRoute(step.navigateTo, currentRoute)
    ? null
    : step.navigateTo;
}

/**
 * Moving between `/ai-cards` stops (Forge → Satchel → Auction House → My
 * cards) replaces the history entry, so browser Back leaves the page instead
 * of reopening every panel the tour passed through.
 */
export function guideTourNavigationReplaces(currentRoute: string, to: string) {
  const pageOf = (route: string) => guideTourRouteKey(route).split('?')[0];
  return pageOf(currentRoute) === '/ai-cards' && pageOf(to) === '/ai-cards';
}

export type GuideTourRouteDecision =
  | { kind: 'stay' }
  | { kind: 'jump'; index: number }
  | { kind: 'end' };

/**
 * What a route change means for a tour. Arriving at the stop the tour is on
 * (or heading to) is the tour's own move. Anywhere else is the member's:
 * browser Back/Forward onto another stop of this tour (once it is on screen)
 * jumps there, nearest stop first and the earlier one on a tie; any other
 * page ends the tour, including while it still waits for Step 1's anchor.
 */
export function guideTourRouteDecision({
  steps,
  index,
  expectedRoute,
  route,
  started
}: {
  steps: GuideTourStep[];
  index: number;
  expectedRoute: string;
  route: string;
  started: boolean;
}): GuideTourRouteDecision {
  if (isSameGuideTourRoute(expectedRoute, route)) return { kind: 'stay' };
  if (!started) return { kind: 'end' };
  let best = -1;
  steps.forEach((step, stepIndex) => {
    if (!step.navigateTo || !isSameGuideTourRoute(step.navigateTo, route)) {
      return;
    }
    if (best === -1 || Math.abs(stepIndex - index) < Math.abs(best - index)) {
      best = stepIndex;
    }
  });
  return best === -1 ? { kind: 'end' } : { kind: 'jump', index: best };
}

/**
 * The page a tour reports back to Zero/Ciel: an allowlisted route only, so
 * search filters (an owner's username, a search word) never leave the
 * browser. `/ai-cards?search[owner]=<name>` reports as `/ai-cards?mine=1`.
 */
export function safeGuideTourResultPath(route: string) {
  const exact = sanitizeGuideTourRoute(route);
  if (exact) return exact;
  const key = guideTourRouteKey(route);
  return (
    sanitizeGuideTourRoute(key) ||
    sanitizeGuideTourRoute(key.split('?')[0]) ||
    ''
  );
}

/**
 * The URL `/ai-cards` should show: which SatchelModal tab `?panel=` opens and
 * whether `?mine=1` asks for the My cards filter.
 */
export function parseAICardsTourQuery(search: string): {
  panel: 'forge' | 'satchel' | 'auction' | null;
  mine: boolean;
} {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const rawPanel = params.get('panel');
  const panel =
    rawPanel === 'forge'
      ? 'forge'
      : rawPanel === 'satchel'
        ? 'satchel'
        : rawPanel === 'auction-house'
          ? 'auction'
          : null;
  return { panel, mine: params.get('mine') === '1' };
}

/**
 * The `/ai-cards` query left after closing SatchelModal (drops `panel` so a
 * refresh or Back does not reopen it) or after turning `mine=1` into the
 * owner filter. Other params are kept byte for byte (never decoded), so a
 * value like `R%26D` stays one value instead of splitting at its `&`.
 */
export function aiCardsQueryWithout(
  search: string,
  keys: string | string[],
  extra?: Record<string, string>
) {
  const query = search.startsWith('?') ? search.slice(1) : search;
  const drop = new Set([
    ...(Array.isArray(keys) ? keys : [keys]),
    ...Object.keys(extra || {})
  ]);
  const pairs = query
    .split('&')
    .filter((pair) => pair && !drop.has(decodeQueryKey(pair.split('=')[0])));
  for (const [key, value] of Object.entries(extra || {})) {
    pairs.push(`${encodeQueryKey(key)}=${encodeURIComponent(value)}`);
  }
  return pairs.length ? `/ai-cards?${pairs.join('&')}` : '/ai-cards';
}

function decodeQueryKey(rawKey: string) {
  try {
    return decodeURIComponent(rawKey.replace(/\+/g, ' '));
  } catch {
    return rawKey;
  }
}

// AI Cards writes its filter keys with literal brackets (`search[owner]`).
function encodeQueryKey(key: string) {
  return encodeURIComponent(key).replace(/%5B/gi, '[').replace(/%5D/gi, ']');
}
