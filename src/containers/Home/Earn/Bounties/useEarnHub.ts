import { useEffect, useRef, useState } from 'react';
import { useAppContext, useHomeContext, useKeyContext } from '~/contexts';
import {
  captureViewerCredential,
  earnHubCacheKey,
  readAuthCredential,
  readEarnHub
} from '~/contexts/Home/earnCache';

// Share concurrent reads between the bounty shelf and reward boards. The last
// good response per viewer + period lives in HomeContext (earnHubByKey), so
// coming back to /earn paints the shelf on the first frame while a background
// read refreshes it in place. A failed read never wipes that copy, and an
// account switch or logout clears it (RESET_FEEDS). Every read is bound to the
// credential of the viewer it is cached under: if another tab switches
// accounts while it is in flight (before this tab's userId catches up), the
// response is dropped instead of being stored under the old viewer's key.

export type EarnHubPeriod = 'day' | 'week' | 'all';

export interface EarnHubRule {
  id: string;
  title: string;
  // How to earn it, in the player's words (rewards.json); older servers and
  // rules without one leave it out.
  howTo?: string;
  // The app's section header and repeat-rule key (rewards.json); the rewards
  // dialog groups by them (rewardGroups.ts). Older servers leave them out.
  category?: string;
  series?: string;
  // completion rules: the least time between starting and earning it.
  minSeconds?: number;
  // How many times one member can ever earn it; absent = once every day.
  maxLifetimeClaims?: number;
  lifetime?: { limit: number; remaining: number };
  xp: number;
  coins: number;
  verifier:
    'numeric-quiz' | 'completion' | 'generated-quiz' | 'archive-rematch';
  available: boolean;
  earnedToday: { xp: number; coins: number; attempt: number } | null;
  attemptsToday: number;
}
export interface EarnHubApp {
  buildId: number;
  title: string;
  ownerId: number;
  ownerUsername: string | null;
  thumbnailUrl: string | null;
  isFavorited?: boolean;
  allRewardsCollected?: boolean;
  kind: 'quiz' | 'completion' | 'mixed';
  maxXP: number;
  maxCoins: number;
  minXP: number;
  budgets: {
    userDailyXP: number;
    userDailyCoins: number;
    userDailyClaims: number | null;
  };
  today: {
    xp: number;
    coins: number;
    claims: number;
    earnedRules: number;
    openRules: number;
    capReached: boolean;
    // What is still up for grabs here today, within the daily budgets.
    possible?: { xp: number; coins: number };
    // Whether a right answer to today's daily rematch would still pay this
    // member; only for apps with an unearned rematch. Older servers leave it out.
    rematchOpen?: boolean;
  };
  rules: EarnHubRule[];
  // Present once the server ranks the shelf; apps then arrive already sorted
  // by rank. Older servers leave it out and the shelf stays unranked.
  popularity?: EarnHubAppPopularity;
}
export interface EarnHubAppPopularity {
  rank: number;
  score: number;
  playersThisWeek: number;
  earnersThisWeek: number;
  favorites: number;
  isNew: boolean;
  approvedAt: number;
}
export interface EarnHubEarner {
  rank: number;
  userId: number;
  username: string | null;
  profilePicUrl: string | null;
  xp: number;
  coins: number;
  claims: number;
  apps: number;
}
export interface EarnHubCreator {
  rank: number;
  userId: number;
  username: string | null;
  xp: number;
  coins: number;
  players: number;
  apps: string[];
}
// "Recommended for you" (Mikey 10-08): good apps this member hasn't tried,
// best first, each with why. Older servers leave it out.
export type EarnRecommendationReason =
  | { kind: 'maker'; maker: string | null; relatedTitle: string | null }
  | { kind: 'players-like-you'; relatedTitle: string }
  | { kind: 'new' }
  | { kind: 'loved' }
  | { kind: 'try' };
export interface EarnRecommendation {
  buildId: number;
  score: number;
  reason: EarnRecommendationReason;
}
export interface EarnHub {
  dayKey: string;
  period: EarnHubPeriod;
  // This member's XP today from every app together, and the most one day
  // allows. Older servers leave it out.
  allAppsToday?: { xp: number; limit: number };
  apps: EarnHubApp[];
  recommendations?: EarnRecommendation[];
  // "Jump back in": this member's recently used apps, latest first
  recentBuildIds?: number[];
  standings: EarnHubStandings;
  creators: { period: EarnHubPeriod; entries: EarnHubCreator[] };
}
export interface EarnHubStandings {
  period: EarnHubPeriod;
  entries: EarnHubEarner[];
  me: EarnHubEarner | null;
  nextCursor?: string | null;
}

const requests = new Map<string, Promise<EarnHub | null>>();
const refreshers = new Map<string, Set<() => void>>();
let refreshTimer: ReturnType<typeof setTimeout> | undefined;
let dayTimer: ReturnType<typeof setTimeout> | undefined;

function refreshEarnHub(key: string) {
  requests.delete(key);
  refreshers.get(key)?.forEach((refresh) => refresh());
}

function refreshVisibleEarnHubs() {
  if (document.visibilityState === 'hidden' || refreshTimer !== undefined)
    return;
  // Returning to a tab can emit focus, pageshow and visibilitychange together.
  refreshTimer = setTimeout(() => {
    refreshTimer = undefined;
    if (document.visibilityState === 'hidden') return;
    refreshers.forEach((_listeners, key) => refreshEarnHub(key));
  }, 50);
}

function scheduleNextRewardDay() {
  const now = new Date();
  const nextDay = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1
  );
  dayTimer = setTimeout(
    () => {
      refreshVisibleEarnHubs();
      scheduleNextRewardDay();
    },
    nextDay - now.getTime() + 50
  );
}

function subscribeToEarnHub(key: string, refresh: () => void) {
  if (refreshers.size === 0) {
    window.addEventListener('focus', refreshVisibleEarnHubs);
    window.addEventListener('pageshow', refreshVisibleEarnHubs);
    window.addEventListener('online', refreshVisibleEarnHubs);
    document.addEventListener('visibilitychange', refreshVisibleEarnHubs);
    scheduleNextRewardDay();
  }
  const listeners = refreshers.get(key) || new Set<() => void>();
  listeners.add(refresh);
  refreshers.set(key, listeners);
  return () => {
    listeners.delete(refresh);
    if (listeners.size === 0) {
      refreshers.delete(key);
      requests.delete(key);
    }
    if (refreshers.size > 0) return;
    window.removeEventListener('focus', refreshVisibleEarnHubs);
    window.removeEventListener('pageshow', refreshVisibleEarnHubs);
    window.removeEventListener('online', refreshVisibleEarnHubs);
    document.removeEventListener('visibilitychange', refreshVisibleEarnHubs);
    clearTimeout(refreshTimer);
    clearTimeout(dayTimer);
    refreshTimer = undefined;
    dayTimer = undefined;
  };
}

function loadEarnHubOnce(
  key: string,
  viewerId: number,
  readCredential: () => string | null,
  load: () => Promise<unknown>
) {
  const pending = requests.get(key);
  if (pending) return pending;
  const request: Promise<EarnHub | null> = Promise.resolve()
    .then(async () => {
      if (requests.get(key) !== request) return null;
      // Shared by every consumer of this key, so they all get one verdict.
      const stillBound = captureViewerCredential(readCredential, viewerId);
      if (!stillBound()) return null;
      const data: any = await load();
      return stillBound() ? data : null;
    })
    .then((data: any) =>
      data && Array.isArray(data.apps) ? (data as EarnHub) : null
    )
    .catch(() => null)
    .finally(() => {
      if (requests.get(key) === request) requests.delete(key);
    });
  requests.set(key, request);
  return request;
}

// Bounties renders nothing until the server lists an approved app. A cached
// empty shelf stays hidden through a background refresh as well (no heading +
// YourAppCard flash that vanishes when the refresh lands); only a cold load
// (no hub yet) keeps the section up for its spinner.
export function isBountiesShelfHidden(
  hub: Pick<EarnHub, 'apps'> | null | undefined,
  loading: boolean
) {
  return hub ? hub.apps.length === 0 : !loading;
}

export function useEarnHub(period: EarnHubPeriod = 'week') {
  const userId = useKeyContext((v) => v.myState.userId);
  const loadRewardEarnHub = useAppContext(
    (v) => v.requestHelpers.loadRewardEarnHub
  );
  const auth = useAppContext((v) => v.requestHelpers.auth);
  const cachedHub: EarnHub | null = useHomeContext((v) =>
    readEarnHub(v.state, userId, period)
  );
  const onSetEarnHub = useHomeContext((v) => v.actions.onSetEarnHub);
  const loadRef = useRef(loadRewardEarnHub);
  loadRef.current = loadRewardEarnHub;
  const authRef = useRef(auth);
  authRef.current = auth;
  const commitRef = useRef(onSetEarnHub);
  commitRef.current = onSetEarnHub;
  const key = earnHubCacheKey(userId, period);
  const [state, setState] = useState<{ key: string; loading: boolean }>({
    key,
    loading: !!userId
  });
  useEffect(() => {
    if (!userId) return;
    let active = true;
    let sequence = 0;
    const unsubscribe = subscribeToEarnHub(key, load);
    void load();
    return () => {
      active = false;
      unsubscribe();
    };

    async function load() {
      const requestSequence = ++sequence;
      setState({ key, loading: true });
      const readCredential = () => readAuthCredential(authRef.current);
      const hub = await loadEarnHubOnce(key, userId, readCredential, () =>
        loadRef.current({ period })
      );
      if (!active || requestSequence !== sequence) return;
      // Fresh data replaces the cached hub in place; a failed read (null)
      // keeps whatever this viewer already sees. The commit re-checks that
      // the active credential still belongs to this viewer.
      if (hub && captureViewerCredential(readCredential, userId)()) {
        commitRef.current({ key, hub });
      }
      setState({ key, loading: false });
    }
  }, [key, period, userId]);
  return {
    hub: userId ? cachedHub : null,
    // True while any read is in flight, including a background refresh over
    // a cached hub; consumers show a spinner only when `loading && !hub`.
    loading: !!userId && (state.key !== key || state.loading),
    reload: () => refreshEarnHub(key)
  };
}
