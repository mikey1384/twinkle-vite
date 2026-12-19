import { useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppContext } from '~/contexts';
import { useToast } from '~/contexts/Toast';
import { trackEvent } from '~/helpers/analytics';
import { isAnalyticsForegroundActive } from '~/helpers/analyticsActivity';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';
import {
  CHALLENGE_MODE,
  inPlaceWalkupResult,
  isSocialRoomKey,
  joinNotice,
  newJoinAttemptId,
  reconcileInPlaceWalkup,
  socialLaunchTarget,
  socialJoinableStore,
  socialWalkupStore,
  walkUpRequestOptions,
  type JoinIntent,
  type JoinVerb,
  type SocialMatchReady,
  type SocialPerson,
  type SocialVisit,
  type WatchSeat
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
    joinAttemptId?: string;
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
      ...(outcome.joinAttemptId ? { joinAttemptId: outcome.joinAttemptId } : {}),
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
    // Sent from the "Watching {host}" bar inside the app: never navigate
    // (that would reload the frame and drop the watch stream).
    stayInPlace?: boolean;
    // Explicit Join can take a room seat while the visitor is watching.
    verb?: JoinVerb;
    watchJoin?: { seat: WatchSeat; signal: AbortSignal };
  }): Promise<void> {
    const { buildId, host, intent, source, appTitle } = args;
    const { visit: previousVisit, watchSeat } = socialWalkupStore.get(buildId);
    const watchGeneration = socialWalkupStore.getGeneration();
    const watchPath = window.location.pathname;
    const alreadyInThisApp = isOnAppRoute(location.pathname, buildId);
    const stayInPlace =
      args.stayInPlace === true ||
      (alreadyInThisApp &&
        previousVisit?.status === 'watch' &&
        previousVisit.host.id === host.id &&
        (intent === 'play' || intent === 'next'));
    // What the answer is checked against when it arrives (in place only):
    // the same signed-in member, still in this app, and the visit as it was.
    const requestedFrom = stayInPlace
      ? {
          generation: socialWalkupStore.getGeneration(),
          visit: previousVisit
        }
      : null;
    const watchJoin = args.watchJoin;
    const isLiveJoin = () =>
      watchJoin &&
      !watchJoin.signal.aborted &&
      !document.hidden &&
      requestedFrom?.generation === socialWalkupStore.getGeneration() &&
      isOnAppRoute(window.location.pathname, buildId) &&
      socialWalkupStore.get(buildId).watchSeat === watchJoin.seat &&
      socialWalkupStore.get(buildId).visit === watchJoin.seat.visit &&
      watchJoin.seat.isCurrent() &&
      watchJoin.seat.phase === 'watching' &&
      !watchJoin.seat.pendingUntil &&
      watchJoin.seat.visit.host.id === host.id &&
      isSocialRoomKey(watchJoin.seat.visit.roomKey);
    if (watchJoin && (args.verb !== 'join' || intent !== 'play' || !isLiveJoin())) return;
    // Feature Health (watch_challenge): counts only, e.g. "card:play:in_place".
    // Only a real Challenge (a head-to-head the member must answer) counts as
    // one; a room Join or a queue Play is neither Watch nor Challenge.
    const healthDetail = `${source}:${intent}${stayInPlace ? ':in_place' : ''}`;
    let isChallenge = intent !== 'watch' && args.verb === 'challenge';
    if (isChallenge) reportChallengeClicked(healthDetail);
    const answer = await walkUpToMember({
      buildId,
      hostUserId: host.id,
      intent,
      ...(watchJoin ? { fromWatchRoomKey: watchJoin.seat.visit.roomKey } : {}),
      ...walkUpRequestOptions({ stayInPlace, verb: args.verb })
    });
    // Both delivery routes and all replays of this selection use one ID.
    // Twinkle may deliberately reuse the server match for another tap.
    const outcome = !watchJoin && intent === 'play' && answer?.status === 'drop-in' &&
        answer.host?.id === host.id && answer.mode === 'room' && isSocialRoomKey(answer.roomKey)
      ? { ...answer, joinAttemptId: newJoinAttemptId() }
      : answer;
    if (intent === 'watch' || (watchSeat && !stayInPlace)) {
      const current = socialWalkupStore.get(buildId);
      if (socialWalkupStore.getGeneration() !== watchGeneration ||
          (watchSeat && current.watchSeat !== watchSeat) ||
          current.visit !== previousVisit ||
          (current.watchSeat && !current.watchSeat.isCurrent()) ||
          (previousVisit?.status === 'watch' || watchSeat) &&
            (document.hidden || window.location.pathname !== watchPath)) return;
    }
    if (watchJoin) {
      if (requestedFrom?.generation !== socialWalkupStore.getGeneration()) return;
      // Older servers could have seen the host change to a queue mid-tap.
      // Never leave a queue behind or reinterpret this tap as a challenge.
      if (outcome?.status === 'waiting' && outcome.walkup?.id)
        void walkAwayFromMember({ buildId, walkupId: outcome.walkup.id });
      if (!isLiveJoin()) return;
      const joined = socialWalkupStore.deliverWatchJoin(buildId, watchJoin.seat, outcome);
      if (isAnalyticsForegroundActive()) {
        trackEvent('social_walkup', {
          app_id: buildId, intent, entry_surface: source, outcome: joined ? 'drop-in' : 'unavailable'
        });
      }
      if (!joined) showToast({
        message: outcome?.status === 'retry'
          ? "Couldn't check the room. Tap Join to try again."
          : 'No seat available right now. You can keep watching.',
        duration: 4000
      });
      return;
    }
    // A head-to-head the caller could not name (a card's "again") shows
    // itself in the answer.
    if (intent !== 'watch' && !isChallenge && outcome?.directChallenge === true) {
      isChallenge = true;
      reportChallengeClicked(healthDetail);
    }
    const challengeHealthDetail = isChallenge ? healthDetail : null;
    const notice = joinNotice(outcome?.status, host.username);
    if (notice) {
      // A Watch whose host is gone is not a challenge error.
      if (challengeHealthDetail) {
        reportChallengeError(challengeHealthDetail, notice.kind);
      }
      if (isAnalyticsForegroundActive()) {
        trackEvent('social_walkup', {
          app_id: buildId,
          intent,
          outcome: notice.kind,
          entry_surface: source
        });
      }
      showToast({
        message: notice.message,
        duration: 8000,
        onClick:
          notice.kind === 'retry'
            ? () => void walkUp(args)
            : stayInPlace
              ? undefined
              : () => navigate(`/app/${buildId}`)
      });
      return;
    }
    if (requestedFrom) {
      return landInPlace({
        buildId,
        host,
        intent,
        source,
        appTitle,
        outcome,
        requestedFrom,
        challengeHealthDetail
      });
    }
    return land({
      buildId,
      host,
      intent,
      source,
      appTitle,
      outcome,
      challengeHealthDetail
    });
  };

  // A challenge (or Play next) sent while watching inside /app/:buildId. The
  // app frame is never reloaded: the watch stream keeps running, the bar
  // over it says where the walk-up stands, and a match arrives through
  // onMatchReady. Anything short of a walk-up leaves the watch visit alone.
  function landInPlace({
    buildId,
    host,
    intent,
    source,
    appTitle,
    outcome,
    requestedFrom,
    challengeHealthDetail
  }: {
    buildId: number;
    host: SocialPerson;
    intent: JoinIntent;
    source: 'live_now' | 'profile' | 'card';
    appTitle?: string;
    outcome: any;
    requestedFrom: { generation: number; visit: SocialVisit | null };
    challengeHealthDetail: string | null;
  }) {
    const sameViewer =
      socialWalkupStore.getGeneration() === requestedFrom.generation;
    // The router's location in this closure is from when the tap happened;
    // where the member is now is the window's.
    const onAppRoute = isOnAppRoute(window.location.pathname, buildId);
    const current = socialWalkupStore.get(buildId).visit;
    const result = inPlaceWalkupResult({
      previous: requestedFrom.visit,
      host,
      intent,
      appTitle,
      outcome,
      now: Date.now()
    });
    if (result.kind === 'drop-in') {
      if (!sameViewer) return;
      if (!onAppRoute || current !== requestedFrom.visit) {
        // They left before the room let them in: let the host's room go.
        void cancelSocialMatch({ buildId, matchKey: outcome.matchKey });
        return;
      }
      if (isAnalyticsForegroundActive()) {
        trackEvent('social_walkup', {
          app_id: buildId,
          intent,
          outcome: 'drop-in',
          entry_surface: source
        });
      }
      // Already in this app: the running frame joins the room through
      // onMatchReady, no reload.
      socialWalkupStore.deliver({
        type: 'matchReady',
        buildId,
        matchKey: outcome.matchKey,
        joinAttemptId: outcome.joinAttemptId,
        mode: outcome.mode || 'room',
        host: outcome.host,
        dropIn: true,
        roomKey: outcome.roomKey
      });
      return;
    }
    if (isAnalyticsForegroundActive()) {
      trackEvent('social_walkup', {
        app_id: buildId,
        intent,
        outcome: result.outcome,
        entry_surface: source
      });
    }
    if (result.kind === 'toast') {
      // A challenge from the Watch bar the host can't take now (busy or
      // gone; a 'later' cooldown is not a failure).
      if (challengeHealthDetail && result.outcome !== 'later') {
        reportChallengeError(challengeHealthDetail, result.outcome);
      }
      if (!sameViewer) return;
      // The watch visit (and the stream under it) stays exactly as it was.
      showToast({ message: result.message, duration: 4000 });
      return;
    }
    // A decline (or time-out) can beat the HTTP answer over the socket.
    const release = socialWalkupStore.takeRecentRelease(result.visit.walkupId);
    const decision = reconcileInPlaceWalkup({
      sameViewer,
      onAppRoute,
      before: requestedFrom.visit,
      current,
      hostId: host.id,
      release
    });
    if (decision === 'drop' || decision === 'keep') return;
    if (decision === 'withdraw') {
      // Gone from the app before the answer came: take the walk-up back
      // instead of leaving a wait behind.
      if (result.visit.walkupId) {
        if (result.visit.directChallenge) {
          socialWalkupStore.noteChallengeCancelled(buildId, host.id);
        }
        void walkAwayFromMember({ buildId, walkupId: result.visit.walkupId });
      }
      return;
    }
    if (decision === 'ended' && release) {
      // Its note shows, then the watch comes back (watchingWhileWaiting).
      socialWalkupStore.setVisit(buildId, { ...result.visit, status: release });
      return;
    }
    const { visit } = result;
    const isDirectChallenge = visit.directChallenge === true;
    if (isDirectChallenge) {
      // Only one direct challenge at a time: one sent elsewhere is withdrawn.
      const prevDirect = socialWalkupStore.getActiveDirectChallenge();
      if (prevDirect && prevDirect.buildId !== buildId) {
        if (prevDirect.visit.status === 'waiting' && prevDirect.visit.walkupId) {
          socialWalkupStore.noteChallengeCancelled(
            prevDirect.buildId,
            prevDirect.visit.host.id
          );
          void walkAwayFromMember({
            buildId: prevDirect.buildId,
            walkupId: prevDirect.visit.walkupId
          });
        } else if (
          prevDirect.visit.status === 'matched' &&
          prevDirect.match?.matchKey
        ) {
          void cancelSocialMatch({
            buildId: prevDirect.buildId,
            matchKey: prevDirect.match.matchKey
          });
        }
        socialWalkupStore.setVisit(prevDirect.buildId, null);
      }
    }
    socialWalkupStore.setVisit(buildId, visit);
  }

  function land({
    buildId,
    host,
    intent,
    source,
    appTitle,
    outcome,
    challengeHealthDetail
  }: {
    buildId: number;
    host: SocialPerson;
    intent: JoinIntent;
    source: 'live_now' | 'profile' | 'card';
    appTitle?: string;
    outcome: any;
    challengeHealthDetail: string | null;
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
      socialWalkupStore.deliver({
        type: 'matchReady',
        buildId,
        matchKey: outcome.matchKey,
        joinAttemptId: outcome.joinAttemptId,
        mode: outcome.mode || 'room',
        host: outcome.host,
        dropIn: true,
        roomKey: outcome.roomKey
      });
      if (isAnalyticsForegroundActive()) {
        trackEvent('social_walkup', {
          app_id: buildId,
          intent,
          outcome: 'drop-in',
          entry_surface: source
        });
      }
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
    if (challengeHealthDetail && !hasVisit) {
      reportChallengeError(challengeHealthDetail, 'unavailable');
    }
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
    const watchSeat = socialWalkupStore.get(buildId).watchSeat;
    const renewed = intent === 'watch' &&
      socialWalkupStore.renewWatch(buildId, watchSeat ?? previous, visit);
    if (!renewed) {
      socialWalkupStore.setVisit(
        buildId,
        hasVisit || source === 'card' ? visit : null
      );
    }
    if (isAnalyticsForegroundActive()) {
      trackEvent('social_walkup', {
        app_id: buildId,
        intent,
        outcome: visit.status,
        entry_surface: source
      });
    }
    // Bounded 1v1 challenge: stay on Home (or the current page) with the
    // global floating pill until the host accepts, so unanswered or declined
    // challenges never rip the user away or land on a stale kept-alive screen.
    const alreadyInThisApp = isOnAppRoute(location.pathname, buildId);
    if (isDirectChallenge && !alreadyInThisApp) {
      return;
    }
    // Feature Health: a Watch that really begins (it opens the app on the
    // host's watch target), never a Watch that found nothing to watch.
    if (intent === 'watch' && canTarget && visit.status === 'watch') {
      reportFeatureHealth({
        feature: 'watch_challenge',
        outcome: 'spectate_started',
        detail: source
      });
    }
    // A confirmed viewer already has its target. Before confirmation the
    // previous connection might have failed. Let the frame retry in place
    // without adding a history entry or replacing a pending World visit.
    if (renewed && alreadyInThisApp) {
      if (!watchSeat) {
        navigate(location, {
          replace: true,
          state: { ...location.state, buildLaunchTarget: socialLaunchTarget(buildId, visit) }
        });
      }
      return;
    }
    navigate(`/app/${buildId}`, {
      state: canTarget ? { buildLaunchTarget: socialLaunchTarget(buildId, visit) } : null
    });
  }
}

function reportChallengeClicked(detail: string) {
  reportFeatureHealth({
    feature: 'watch_challenge',
    outcome: 'challenge_clicked',
    detail
  });
}

function reportChallengeError(detail: string, reason: string) {
  reportFeatureHealth({
    feature: 'watch_challenge',
    outcome: 'challenge_error',
    detail: `${detail}:${reason}`
  });
}

function isOnAppRoute(pathname: string, buildId: number) {
  return (
    pathname === `/app/${buildId}` || pathname.startsWith(`/app/${buildId}/`)
  );
}
