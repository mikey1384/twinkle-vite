import { useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppContext } from '~/contexts';
import { useToast } from '~/contexts/Toast';
import { trackEvent } from '~/helpers/analytics';
import {
  CHALLENGE_MODE,
  isSocialRoomKey,
  joinNotice,
  socialLaunchTarget,
  socialJoinableStore,
  socialWalkupStore,
  type JoinIntent,
  type SocialMatchReady,
  type SocialPerson,
  type SocialVisit
} from '~/helpers/socialWalkups';

/** This page's walk-up state for one app (host queue and own visit). */
export function useSocialBuildState(buildId: number) {
  return useSyncExternalStore(socialWalkupStore.subscribe, () =>
    socialWalkupStore.get(buildId)
  );
}

/** Any active direct 1v1 challenge across apps (for the global Home pill). */
export function useActiveDirectChallenge() {
  return useSyncExternalStore(
    socialWalkupStore.subscribe,
    socialWalkupStore.getActiveDirectChallenge
  );
}

/** What this page's app last asked for with Twinkle.social.setJoinable. */
export function useOwnJoinable(buildId: number) {
  return useSyncExternalStore(socialJoinableStore.subscribe, () =>
    socialJoinableStore.get(buildId)
  );
}

// An accepted direct 1v1 challenge: open the app straight into the match room.
export function matchedLaunchTarget(
  buildId: number,
  match: Pick<SocialMatchReady, 'matchKey' | 'mode' | 'host'>
) {
  return {
    source: 'social',
    buildId,
    target: {
      kind: 'social',
      hostUserId: match.host.id,
      hostUsername: match.host.username,
      status: 'accepted',
      matchKey: match.matchKey,
      mode: match.mode
    }
  };
}

// A drop-in (the host is in an open room): the visitor's app joins roomKey.
export function dropInLaunchTarget(
  buildId: number,
  outcome: {
    host: SocialPerson;
    joinable: any;
    matchKey: string;
    roomKey: string;
  }
) {
  return {
    source: 'social',
    buildId,
    target: {
      kind: 'social',
      hostUserId: outcome.host.id,
      hostUsername: outcome.host.username,
      status: 'drop-in',
      hostJoinable: outcome.joinable,
      roomKey: outcome.roomKey,
      matchKey: outcome.matchKey
    }
  };
}

/**
 * Walk up to a member in an app, then open the app aimed at them: next in
 * line, watching, dropped into their room, or (after a neutral refusal)
 * simply playing on their own. Two answers do not open the app
 * (INCIDENT 2026-11-22): 'retry' (Twinkle could not check or join just now)
 * and 'gone' (the host is not in the app any more). The member is told so,
 * with a tap to try again or to open the app anyway.
 */
export function useWalkUp() {
  const navigate = useNavigate();
  const location = useLocation();
  const showToast = useToast();
  const walkUpToMember = useAppContext((v) => v.requestHelpers.walkUpToMember);
  const walkAwayFromMember = useAppContext((v) => v.requestHelpers.walkAwayFromMember);
  const cancelSocialMatch = useAppContext((v) => v.requestHelpers.cancelSocialMatch);
  return async function walkUp(args: {
    buildId: number;
    host: SocialPerson;
    intent: JoinIntent;
    source: 'live_now' | 'profile' | 'card';
    appTitle?: string;
  }): Promise<void> {
    const { buildId, host, intent, source, appTitle } = args;
    const outcome = await walkUpToMember({
      buildId,
      hostUserId: host.id,
      intent,
      // this page can take a drop-in (the host is in an open room)
      dropIn: true,
      // this page handles bounded 45s 1v1 challenges while staying on Home
      directChallenge: true
    });
    const notice = joinNotice(outcome?.status, host.username);
    if (notice) {
      trackEvent('social_walkup', {
        app_id: buildId,
        intent,
        outcome: notice.kind,
        source
      });
      showToast({
        message: notice.message,
        duration: 8000,
        onClick:
          notice.kind === 'retry'
            ? () => void walkUp(args)
            : () => navigate(`/app/${buildId}`)
      });
      return;
    }
    return land({ buildId, host, intent, source, appTitle, outcome });
  };

  function land({
    buildId,
    host,
    intent,
    source,
    appTitle,
    outcome
  }: {
    buildId: number;
    host: SocialPerson;
    intent: JoinIntent;
    source: 'live_now' | 'profile' | 'card';
    appTitle?: string;
    outcome: any;
  }) {
    if (
      outcome?.status === 'drop-in' &&
      outcome.host?.id === host.id &&
      typeof outcome.matchKey === 'string' &&
      typeof outcome.roomKey === 'string'
    ) {
      // One tap and they're in: no queue, no note over the app. The app
      // gets the match through onMatchReady and the launch target.
      const previous = socialWalkupStore.get(buildId).visit;
      if (previous?.status === 'waiting' && previous.walkupId) {
        void walkAwayFromMember({ buildId, walkupId: previous.walkupId });
      }
      socialWalkupStore.setVisit(buildId, null);
      socialWalkupStore.deliver({
        type: 'matchReady',
        buildId,
        matchKey: outcome.matchKey,
        mode: outcome.mode || 'room',
        host: outcome.host,
        dropIn: true,
        roomKey: outcome.roomKey
      });
      trackEvent('social_walkup', {
        app_id: buildId,
        intent,
        outcome: 'drop-in',
        source
      });
      navigate(`/app/${buildId}`, {
        state: { buildLaunchTarget: dropInLaunchTarget(buildId, outcome) }
      });
      return;
    }
    // Direct 1v1 challenge hit cooldown/queue cap while host is open in the
    // lobby: keep the challenger on Home with a gentle note instead of ripping
    // them into /app/:buildId saying "still in a game".
    if (
      intent === 'play' &&
      outcome?.status === 'later' &&
      outcome.joinable?.state === 'open' &&
      outcome.joinable?.mode === CHALLENGE_MODE
    ) {
      showToast({
        message: `Give ${host.username} a moment before challenging again.`,
        duration: 4000
      });
      return;
    }
    const hasVisit =
      (outcome?.status === 'waiting' ||
        outcome?.status === 'later' ||
        outcome?.status === 'watch') &&
      outcome.host?.id === host.id;
    const canTarget =
      hasVisit &&
      (outcome.status !== 'later' || outcome.joinable?.state === 'busy-watchable');
    const isDirectChallenge =
      outcome?.status === 'waiting' && outcome?.directChallenge === true;
    const now = Date.now();
    const rawTtlMs = Number(outcome?.walkup?.ttlMs);
    const ttlMs =
      Number.isFinite(rawTtlMs) && rawTtlMs > 0
        ? Math.min(15 * 60_000, rawTtlMs)
        : isDirectChallenge
          ? 45_000
          : undefined;
    const visit: SocialVisit = hasVisit
      ? {
          host: outcome.host,
          status: outcome.status,
          walkupId: outcome.walkup?.id || null,
          ...(isDirectChallenge ? { createdAt: now } : {}),
          expiresAt: outcome.walkup?.expiresAt,
          ...(ttlMs !== undefined
            ? { ttlMs, localExpiresAt: now + ttlMs }
            : {}),
          joinable: outcome.joinable,
          ...(isDirectChallenge ? { directChallenge: true } : {}),
          ...(appTitle ? { appTitle } : {}),
          ...(outcome.status === 'watch' && isSocialRoomKey(outcome.roomKey)
            ? { roomKey: outcome.roomKey }
            : {})
        }
      : { host, status: 'unavailable', walkupId: null, joinable: null };
    const previous = socialWalkupStore.get(buildId).visit;
    if (intent === 'watch' && previous?.status === 'waiting' && previous.walkupId) {
      void walkAwayFromMember({ buildId, walkupId: previous.walkupId });
    }
    if (isDirectChallenge) {
      const prevDirect = socialWalkupStore.getActiveDirectChallenge();
      if (
        prevDirect &&
        (prevDirect.buildId !== buildId || prevDirect.visit.host.id !== host.id)
      ) {
        if (prevDirect.visit.status === 'waiting' && prevDirect.visit.walkupId) {
          socialWalkupStore.noteChallengeCancelled(
            prevDirect.buildId,
            prevDirect.visit.host.id
          );
          if (prevDirect.buildId !== buildId) {
            void walkAwayFromMember({
              buildId: prevDirect.buildId,
              walkupId: prevDirect.visit.walkupId
            });
          }
        } else if (
          prevDirect.visit.status === 'matched' &&
          prevDirect.match?.matchKey
        ) {
          void cancelSocialMatch({
            buildId: prevDirect.buildId,
            matchKey: prevDirect.match.matchKey
          });
        }
        if (prevDirect.buildId !== buildId) {
          socialWalkupStore.setVisit(prevDirect.buildId, null);
        }
      }
    }
    socialWalkupStore.setVisit(
      buildId,
      hasVisit || source === 'card' ? visit : null
    );
    trackEvent('social_walkup', {
      app_id: buildId,
      intent,
      outcome: visit.status,
      source
    });
    // Bounded 1v1 challenge: stay on Home (or the current page) with the
    // global floating pill until the host accepts, so unanswered or declined
    // challenges never rip the user away or land on a stale kept-alive screen.
    const alreadyInThisApp =
      location.pathname === `/app/${buildId}` ||
      location.pathname.startsWith(`/app/${buildId}/`);
    if (isDirectChallenge && !alreadyInThisApp) {
      return;
    }
    navigate(`/app/${buildId}`, {
      state: canTarget ? { buildLaunchTarget: socialLaunchTarget(buildId, visit) } : null
    });
  }
}
