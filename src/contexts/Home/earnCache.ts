import type { RecommendationNoteSession } from '~/components/RecommendationStatus';
import { authTokenBelongsToUser } from '~/helpers/authTokenIdentity';

// XP & KP (/earn) state that should survive leaving the page and coming back:
// the last Earn Hub per period, the selected standings tab and reward-board
// period, the Bounties toggle and both Community previews. Everything belongs
// to one viewer. Readers check the viewer stamp, writers drop another viewer's
// copies, and RESET_FEEDS (run on every account switch and logout) clears it.

export type EarnBoardTab = 'members' | 'apps' | 'creators';
export type EarnRewardBoardPeriod = 'day' | 'week' | 'all';

export interface SecondLookCache {
  fullList?: boolean;
  viewerId: number;
  posts: any[];
  scoutSummary: any | null;
  fetchedAt: number;
}

export interface EarnSubject {
  id: number;
  contentType: 'subject';
  uploader: { id: number; username: string; profilePicUrl?: string };
  rootType?: string;
  rootId?: number;
  title?: string;
  description?: string;
  numComments?: number;
  isClosed?: boolean;
  isClosedBy?: unknown;
  isDeleted?: boolean;
}

export interface CommunityCache {
  viewerId: number;
  subjects: EarnSubject[] | null;
  fullSubjects?: EarnSubject[];
  skipped: { subject: string[]; secondLook: string[] };
  replied: number[];
  pendingReply?: number | null;
  replyError?: number | null;
  // A completed item can disappear from the server's next batch. Keep the
  // exact snapshot on screen separately from the refreshed list until Next.
  active: {
    subject?: { key: string; post: EarnSubject };
    secondLook?: { key: string; post: any; note?: RecommendationNoteSession };
  };
}

export function readCommunityCache(
  state: Partial<EarnHomeState>,
  viewerId: number
) {
  const cache = state.communityCache;
  return viewerId && cache?.viewerId === viewerId ? cache : null;
}

// Preserve server order within each group, including timestamp ties.
export function openSubjects(rows: EarnSubject[], viewerId: number) {
  return rows
    .filter(
      (row) =>
        row?.id &&
        row.contentType === 'subject' &&
        !row.isClosed &&
        !row.isClosedBy &&
        !row.isDeleted &&
        row.uploader?.id &&
        Number(row.uploader.id) !== viewerId
    )
    .sort((a, b) => Number(b.numComments === 0) - Number(a.numComments === 0));
}

function communityFor(state: EarnHomeState, viewerId: number): CommunityCache {
  return (
    readCommunityCache(state, viewerId) || {
      viewerId,
      subjects: null,
      skipped: { subject: [], secondLook: [] },
      replied: [],
      active: {}
    }
  );
}

function nextPreview<
  T extends {
    id: number;
    contentType: string;
    uploader?: { id: number };
    isDeleted?: boolean;
  }
>(posts: T[], skipped: string[]) {
  const post = posts.find(
    (item) =>
      item?.id &&
      item.contentType &&
      item.uploader?.id &&
      !item.isDeleted &&
      !skipped.includes(secondLookPostKey(item))
  );
  return post ? { key: secondLookPostKey(post), post } : undefined;
}

export interface EarnHomeState {
  communityCache: CommunityCache | null;
  // `${viewerId}:${period}` -> EarnHub. Only one viewer's keys at a time.
  earnHubByKey: Record<string, any>;
  // The viewer earnBoardTab / earnRewardBoardPeriod / earnBountiesShowAll
  // were set by (0 = nobody).
  earnUiViewerId: number;
  earnBoardTab: EarnBoardTab;
  earnRewardBoardPeriod: EarnRewardBoardPeriod;
  earnBountiesShowAll: boolean;
  secondLookCache: SecondLookCache | null;
  fullSecondLookCache: SecondLookCache | null;
}

export const DEFAULT_EARN_BOARD_TAB: EarnBoardTab = 'members';
export const DEFAULT_EARN_REWARD_BOARD_PERIOD: EarnRewardBoardPeriod = 'week';
const REWARD_BOARD_PERIODS: EarnRewardBoardPeriod[] = ['day', 'week', 'all'];

export const initialEarnHomeState: EarnHomeState = {
  earnHubByKey: {},
  earnUiViewerId: 0,
  earnBoardTab: DEFAULT_EARN_BOARD_TAB,
  earnRewardBoardPeriod: DEFAULT_EARN_REWARD_BOARD_PERIOD,
  earnBountiesShowAll: false,
  communityCache: null,
  secondLookCache: null,
  fullSecondLookCache: null
};

export function earnHubCacheKey(
  viewerId: number | null | undefined,
  period: string
) {
  return `${Number(viewerId || 0)}:${period}`;
}

function viewerOfKey(key: string) {
  return Number(String(key).split(':')[0] || 0);
}

export function readEarnHub(
  state: Partial<EarnHomeState> | null | undefined,
  viewerId: number | null | undefined,
  period: string
) {
  const viewer = Number(viewerId || 0);
  if (!viewer) return null;
  return state?.earnHubByKey?.[earnHubCacheKey(viewer, period)] || null;
}

export function readEarnBoardTab(
  state: Partial<EarnHomeState> | null | undefined,
  viewerId: number | null | undefined
): EarnBoardTab {
  const viewer = Number(viewerId || 0);
  if (!viewer || state?.earnUiViewerId !== viewer)
    return DEFAULT_EARN_BOARD_TAB;
  return state.earnBoardTab || DEFAULT_EARN_BOARD_TAB;
}

export function readEarnRewardBoardPeriod(
  state: Partial<EarnHomeState> | null | undefined,
  viewerId: number | null | undefined
): EarnRewardBoardPeriod {
  const viewer = Number(viewerId || 0);
  if (!viewer || state?.earnUiViewerId !== viewer) {
    return DEFAULT_EARN_REWARD_BOARD_PERIOD;
  }
  return state.earnRewardBoardPeriod || DEFAULT_EARN_REWARD_BOARD_PERIOD;
}

export function readEarnBountiesShowAll(
  state: Partial<EarnHomeState> | null | undefined,
  viewerId: number | null | undefined
) {
  const viewer = Number(viewerId || 0);
  if (!viewer || state?.earnUiViewerId !== viewer) return false;
  return !!state.earnBountiesShowAll;
}

export function readSecondLookCache(
  state: Partial<EarnHomeState> | null | undefined,
  viewerId: number | null | undefined,
  fullList = false
) {
  const viewer = Number(viewerId || 0);
  const cache = fullList ? state?.fullSecondLookCache : state?.secondLookCache;
  if (!viewer || !cache || cache.viewerId !== viewer) return null;
  return cache;
}

// Binds a read to the viewer it will be cached under. The credential is read
// once when the read starts; the returned check passes only while that same
// credential is still active and was issued to `viewerId`. Another tab
// switching accounts replaces the token before this tab's session userId
// catches up, so a response that resolves after that (or was sent with the
// other account's token) is never stored under this viewer's cache key.
export function captureViewerCredential(
  readCredential: () => string | null | undefined,
  viewerId: number | null | undefined
) {
  const viewer = Number(viewerId || 0);
  let credential: string | null | undefined;
  try {
    credential = readCredential();
  } catch {
    credential = null;
  }
  const bound = !!viewer && authTokenBelongsToUser(credential, viewer);
  return function stillBound() {
    if (!bound) return false;
    try {
      return readCredential() === credential;
    } catch {
      return false;
    }
  };
}

export function readAuthCredential(
  auth: (() => any) | null | undefined
): string | null {
  const value = auth?.()?.headers?.authorization;
  return typeof value === 'string' && value ? value : null;
}

// "Worth recommending?": a background refresh that started before the viewer
// recommended (or un-recommended) a post must not put that post's older
// recommendations back. `overrides` maps `${contentType}:${id}` to the
// viewer's confirmed recommendations and the mutation version that set them;
// only mutations newer than `sinceVersion` (the version when the refresh
// started) are kept over the refreshed copy.
export function secondLookPostKey(post: { contentType?: any; id?: any }) {
  return `${String(post?.contentType)}:${Number(post?.id)}`;
}

export function mergeSecondLookRefresh(
  loaded: any[],
  overrides: Map<string, { recommendations: any[]; version: number }>,
  sinceVersion: number
) {
  return loaded.map((post) => {
    const override = overrides.get(secondLookPostKey(post));
    if (!override || override.version <= sinceVersion) return post;
    return { ...post, recommendations: override.recommendations };
  });
}

function earnUiFor(state: any, viewer: number) {
  const sameViewer = state.earnUiViewerId === viewer;
  return {
    earnUiViewerId: viewer,
    earnBoardTab: sameViewer
      ? state.earnBoardTab || DEFAULT_EARN_BOARD_TAB
      : DEFAULT_EARN_BOARD_TAB,
    earnRewardBoardPeriod: sameViewer
      ? state.earnRewardBoardPeriod || DEFAULT_EARN_REWARD_BOARD_PERIOD
      : DEFAULT_EARN_REWARD_BOARD_PERIOD,
    earnBountiesShowAll: sameViewer ? !!state.earnBountiesShowAll : false
  };
}

// Reducer cases for the earn slice; returns undefined for other actions.
export function reduceEarnHomeState(
  state: any,
  action: { type: string; [key: string]: any }
) {
  switch (action.type) {
    case 'SET_EARN_HUB': {
      const key = String(action.key || '');
      const viewer = viewerOfKey(key);
      // A failed or empty read never replaces what the viewer already sees.
      if (!viewer || !action.hub || !Array.isArray(action.hub.apps)) {
        return state;
      }
      const current = state.earnHubByKey || {};
      if (current[key] === action.hub) return state;
      const next: Record<string, any> = {};
      for (const existingKey of Object.keys(current)) {
        if (viewerOfKey(existingKey) === viewer) {
          next[existingKey] = current[existingKey];
        }
      }
      next[key] = action.hub;
      return { ...state, earnHubByKey: next };
    }
    case 'SET_EARN_BOARD_TAB': {
      const viewer = Number(action.viewerId || 0);
      if (!viewer) return state;
      const sameViewer = state.earnUiViewerId === viewer;
      if (sameViewer && state.earnBoardTab === action.tab) return state;
      return {
        ...state,
        ...earnUiFor(state, viewer),
        earnBoardTab: action.tab || DEFAULT_EARN_BOARD_TAB
      };
    }
    case 'SET_EARN_REWARD_BOARD_PERIOD': {
      const viewer = Number(action.viewerId || 0);
      if (!viewer || !REWARD_BOARD_PERIODS.includes(action.period)) {
        return state;
      }
      const sameViewer = state.earnUiViewerId === viewer;
      if (sameViewer && state.earnRewardBoardPeriod === action.period) {
        return state;
      }
      return {
        ...state,
        ...earnUiFor(state, viewer),
        earnRewardBoardPeriod: action.period
      };
    }
    case 'SET_EARN_BOUNTIES_SHOW_ALL': {
      const viewer = Number(action.viewerId || 0);
      if (!viewer) return state;
      const sameViewer = state.earnUiViewerId === viewer;
      if (sameViewer && !!state.earnBountiesShowAll === !!action.showAll) {
        return state;
      }
      return {
        ...state,
        ...earnUiFor(state, viewer),
        earnBountiesShowAll: !!action.showAll
      };
    }
    case 'UPDATE_EARN_COMMUNITY': {
      const viewerId = Number(action.viewerId);
      if (!viewerId) return state;
      const current = readCommunityCache(state, viewerId);
      // Late writes must never recreate a queue after an account reset.
      if (!current && !Array.isArray(action.subjects)) return state;
      const cache = communityFor(state, viewerId);
      const next = { ...cache, active: { ...cache.active } };
      if (action.finishReply) {
        const { subjectId, outcome } = action.finishReply;
        if (cache.pendingReply !== subjectId) return state;
        next.pendingReply = null;
        next.replyError = outcome === 'failed' ? subjectId : null;
        if (outcome === 'posted') {
          next.replied = [...cache.replied, subjectId].slice(-60);
        }
      }
      if (action.pendingReply) {
        if (action.pendingReply !== cache.active.subject?.post.id) return state;
        next.pendingReply = action.pendingReply;
        next.replyError = null;
      }
      if (action.editReply && action.editReply === cache.replyError)
        next.replyError = null;
      if (Array.isArray(action.subjects)) {
        next[action.fullList ? 'fullSubjects' : 'subjects'] = openSubjects(
          action.subjects,
          viewerId
        );
      }
      if (action.secondLook) {
        const pinned = cache.active.secondLook;
        if (!pinned || action.secondLook.key !== pinned.key) return state;
        const { recommendations, note } = action.secondLook;
        if (recommendations) {
          const mine = recommendations.some(
            (row: { userId: number }) => Number(row.userId) === viewerId
          );
          next.active.secondLook = {
            ...pinned,
            post: { ...pinned.post, recommendations },
            note: mine ? pinned.note : undefined
          };
        } else {
          next.active.secondLook = { ...pinned, note };
        }
      }
      if (action.skip) {
        const section: keyof CommunityCache['skipped'] = action.skip.section;
        if (cache.active[section]?.key !== action.skip.key) return state;
        next.skipped = {
          ...cache.skipped,
          [section]: [...cache.skipped[section], action.skip.key].slice(-60)
        };
        if (section === 'subject') {
          if (cache.pendingReply) return state;
          next.replyError = null;
          delete next.active.subject;
        } else {
          next.active.secondLook = nextPreview(
            readSecondLookCache(state, viewerId)?.posts || [],
            next.skipped.secondLook
          );
        }
      }
      next.active.subject ??= nextPreview(
        (next.subjects || []).filter((post) => !next.replied.includes(post.id)),
        next.skipped.subject
      );
      return { ...state, communityCache: next };
    }
    case 'SET_SECOND_LOOK_CACHE': {
      const cache = action.cache as SecondLookCache | null;
      if (cache && !Number(cache.viewerId || 0)) return state;
      if (!cache)
        return { ...state, secondLookCache: null, fullSecondLookCache: null };
      // See all deliberately includes dismissed posts. It must never seed a preview.
      if (cache.fullList) return { ...state, fullSecondLookCache: cache };
      if (state.secondLookCache === cache) return state;
      const community = communityFor(state, cache.viewerId);
      const secondLook =
        community.active.secondLook ||
        nextPreview(cache.posts, community.skipped.secondLook);
      return {
        ...state,
        secondLookCache: cache,
        communityCache: {
          ...community,
          active: { ...community.active, secondLook }
        }
      };
    }
    default:
      return undefined;
  }
}
