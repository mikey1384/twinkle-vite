// "Meet people in apps" on the website (projects/arcade-walkup/SPEC.md).
//
// - Joinable presence: what an app said its viewer is doing (it arrives on
//   the member's presence activity; the server validated it).
// - Walk-ups: the page's copy of the queue for the app it is hosting, and of
//   the viewer's own walk-up. Both only mirror what the server said (the
//   walk-up answer and social_walkup_event); nothing here is decided locally.
//
// Kept free of app imports so node tests can load it.

export type JoinableState = 'open' | 'busy-watchable' | 'busy';

export interface Joinable {
  state: JoinableState;
  label: string;
  mode: string;
  // From the server's presence: this member is in a drop-in room (mode
  // 'room' with a roomKey). Join then puts a visitor straight in while the
  // state is 'open'. The roomKey itself never reaches other members.
  dropIn?: boolean;
  // Set by a 1v1 app that joins the server-minted matchKey directly on both
  // host and challenger sides via Twinkle.social.onMatchReady + joinMatch().
  matchRoom?: boolean;
  // Only on this page's OWN joinable (what its app set): sent with the
  // activity report and kept private by the server. A drop-in room's key
  // (mode 'room'), or a watch room's (any other mode while busy-watchable).
  roomKey?: string;
  // From the server's presence: this open member also lets people watch
  // (their app set a watchRoomKey). Join, Challenge or Play sits beside Watch.
  watchable?: boolean;
  // Only on this page's OWN joinable: the private watch room the app keeps
  // open while it accepts players (open) or plays (busy-watchable).
  // Sent with the activity report; the server never shares it.
  watchRoomKey?: string;
}

export const DROP_IN_MODE = 'room';
// A successful user selection is distinct from its reusable server match.
// This is only a delivery identifier. It grants no access to a room.
export function newJoinAttemptId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
    byte.toString(16).padStart(2, '0')
  ).join('');
}

export function isJoinAttemptId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
}

export const DROP_IN_ROOM_KEY_MAX = 64;
const ROOM_KEY_PATTERN = /^[A-Za-z0-9._:-]+$/;

/** A room key as the server hands it over (the Twinkle.world charset). */
export function isSocialRoomKey(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= DROP_IN_ROOM_KEY_MAX &&
    ROOM_KEY_PATTERN.test(value)
  );
}

/** What this page's app asked for (social:set-joinable), with its roomKey. */
export function readOwnJoinable(payload: any): Joinable | null {
  const joinable = readJoinable({ kind: 'app', joinable: payload });
  if (!joinable) return null;
  delete joinable.dropIn;
  // The server derives watchable from the watchRoomKey; an app never says it.
  delete joinable.watchable;
  const roomKey = payload?.roomKey;
  if (
    (joinable.mode === DROP_IN_MODE || joinable.state === 'busy-watchable') &&
    isSocialRoomKey(roomKey)
  )
    joinable.roomKey = roomKey;
  const watchRoomKey = payload?.watchRoomKey;
  if (
    isSocialRoomKey(watchRoomKey) &&
    (joinable.mode === DROP_IN_MODE
      ? joinable.state === 'open' && joinable.roomKey && watchRoomKey !== joinable.roomKey
      : joinable.state === 'busy-watchable' ||
        (joinable.state === 'open' && joinable.mode !== WATCH_ONLY_MODE))
  )
    joinable.watchRoomKey = watchRoomKey;
  return joinable;
}

export function readJoinable(activity: any): Joinable | null {
  const joinable = activity?.kind === 'app' ? activity.joinable : null;
  if (!joinable || typeof joinable !== 'object') return null;
  if (
    joinable.state !== 'open' &&
    joinable.state !== 'busy-watchable' &&
    joinable.state !== 'busy'
  )
    return null;
  return {
    state: joinable.state,
    label: typeof joinable.label === 'string' ? joinable.label : '',
    mode: typeof joinable.mode === 'string' ? joinable.mode : '',
    ...(joinable.dropIn === true ? { dropIn: true } : {}),
    ...(joinable.mode === CHALLENGE_MODE && joinable.matchRoom === true
      ? { matchRoom: true }
      : {}),
    ...(canAlsoWatch(joinable) ? { watchable: true } : {})
  };
}

const GAME_MODES = new Set(['1v1', 'versus', 'duel', 'match', 'pvp']);
export function isGameMode(mode: string) {
  return GAME_MODES.has(mode);
}

// A watch-only member (mode 'watch'): a single-player game people can
// spectate. Joining them is watching; nobody is queued and the host never
// accepts anyone. Only 'busy-watchable' offers anything (the server reads
// 'open' or 'busy' with mode 'watch' as closed).
export const WATCH_ONLY_MODE = 'watch';
export function isWatchOnly(joinable: Joinable) {
  return joinable.mode === WATCH_ONLY_MODE;
}
function isRoom(joinable: Joinable) {
  return !!joinable.dropIn || joinable.mode === DROP_IN_MODE;
}

/** Open for a challenge (or a game) AND watchable: both are offered. */
export function canAlsoWatch(joinable: Joinable | null | undefined): boolean {
  return (
    joinable?.state === 'open' &&
    joinable.watchable === true &&
    !isWatchOnly(joinable) &&
    (joinable.mode === DROP_IN_MODE ? joinable.dropIn === true : !joinable.dropIn)
  );
}

/** Anyone a Watch tap can reach: busy-watchable, or open and watchable. */
export function canWatchJoinable(joinable: Joinable | null | undefined): boolean {
  return joinable?.state === 'busy-watchable' || canAlsoWatch(joinable);
}

/**
 * The button on the "Watching {host}" bar inside the app: challenge (or
 * play with) the host while they are open, or be next while they play.
 * An open drop-in room with a separate spectator channel can also offer
 * Join. Its app must confirm the live viewer session before we show it.
 */
export function watchOverlayChallengeAction(
  joinable: Joinable | null | undefined
): { intent: 'play' | 'next'; label: string; verb: JoinVerb } | null {
  if (!joinable || isWatchOnly(joinable)) return null;
  if (isRoom(joinable))
    return joinable.mode === DROP_IN_MODE && canAlsoWatch(joinable)
      ? { intent: 'play', verb: 'join', label: JOIN_VERB_LABELS.join }
      : null;
  if (joinable.state === 'open')
    return {
      intent: 'play',
      verb: joinable.mode === CHALLENGE_MODE ? 'challenge' : 'play',
      label: joinable.mode === CHALLENGE_MODE ? 'Challenge' : 'Play'
    };
  if (joinable.state === 'busy-watchable')
    return { intent: 'next', verb: 'play', label: 'Play next' };
  return null;
}

/** The few words shown next to a face. The app's own label when it gave one. */
export function joinableBadge(joinable: Joinable) {
  if (joinable.label) return joinable.label;
  if (isWatchOnly(joinable)) return 'Playing, come watch';
  if (joinable.state === 'open')
    return isGameMode(joinable.mode) ? 'Looking for a game' : 'Come join';
  if (joinable.state === 'busy-watchable')
    return isGameMode(joinable.mode) ? 'In a game, come watch' : 'Busy, come watch';
  return isGameMode(joinable.mode) ? 'In a game' : 'Busy right now';
}

export type JoinIntent = 'play' | 'next' | 'watch';
export interface JoinAction {
  intent: JoinIntent;
  label: string;
}

// What tapping does, in one word (Live now's row button). Derived from the
// state and mode the app set; apps never name the button themselves.
//
//   state           mode                     verb    tap
//   open            'room' (drop-in)         Join    walk straight in
//   open            '1v1' (head-to-head)     Challenge walk up; the member answers it
//   open            any other queue mode     Play    walk up (you're next)
//   busy-watchable  any, incl. room/watch    Watch   watch, never queued
//   busy            any                      -       nothing to tap
//   open / busy     'watch'                  -       (read as closed)
//   closed / none   -                        -       nothing to tap
export type JoinVerb = 'join' | 'play' | 'challenge' | 'watch';
export const JOIN_VERB_LABELS: Record<JoinVerb, string> = {
  join: 'Join',
  play: 'Play',
  challenge: 'Challenge',
  watch: 'Watch'
};
// A head-to-head game (mode '1v1') is a challenge the member accepts or
// declines (Baduk, 11-25); other queue modes stay Play.
export const CHALLENGE_MODE = '1v1';
export interface PrimaryJoinAction {
  verb: JoinVerb;
  intent: 'play' | 'watch';
}
export function primaryJoinAction(
  joinable: Joinable | null | undefined
): PrimaryJoinAction | null {
  if (!joinable) return null;
  if (joinable.state === 'busy-watchable') return { verb: 'watch', intent: 'watch' };
  if (joinable.state !== 'open' || isWatchOnly(joinable)) return null;
  // Only advertise Join for a room when the server confirmed a private roomKey
  // (dropIn: true); a keyless mode:'room' always fails dropIn() with room_no_key.
  if (isRoom(joinable)) {
    return joinable.dropIn === true ? { verb: 'join', intent: 'play' } : null;
  }
  return joinable.mode === CHALLENGE_MODE
    ? { verb: 'challenge', intent: 'play' }
    : { verb: 'play', intent: 'play' };
}

/**
 * The watched host as presence has them now: their live joinable while they
 * are still in this app, the watch visit's copy when presence knows nothing
 * of them, and null once presence shows them offline or somewhere else.
 */
export function watchedHostJoinable({
  presence,
  buildId,
  fallback
}: {
  presence: { isOnline?: boolean; activity?: any } | null | undefined;
  buildId: number;
  fallback: Joinable | null;
}): Joinable | null {
  if (!presence) return fallback;
  const activity = presence.activity;
  if (
    presence.isOnline === false ||
    activity?.kind !== 'app' ||
    Number(activity.id) !== buildId
  )
    return null;
  return readJoinable(activity);
}

const VERB_RANK: Record<JoinVerb, number> = { join: 0, play: 1, challenge: 1, watch: 2 };

/**
 * The row's one button when several members are in the same app: the best
 * action anyone offers (Join, then Play, then Watch), from the first member
 * offering it. Null when nobody has anything to tap.
 */
export function bestJoinAction<M extends { joinable?: Joinable | null }>(
  members: M[]
): (PrimaryJoinAction & { member: M }) | null {
  let best: (PrimaryJoinAction & { member: M }) | null = null;
  for (const member of members) {
    const action = primaryJoinAction(member.joinable);
    if (action && (!best || VERB_RANK[action.verb] < VERB_RANK[best.verb]))
      best = { ...action, member };
  }
  return best;
}

/**
 * What a member can do about someone who is joinable (the profile popup).
 * The first action is the row's verb (primaryJoinAction). Busy: be next (the
 * host is never interrupted), and watch if the app lets people watch. Rooms
 * and watch-only members never use the queue.
 */
export function joinActions({
  joinable,
  appTitle,
  username
}: {
  joinable: Joinable;
  appTitle: string;
  username: string;
}): JoinAction[] {
  const primary = primaryJoinAction(joinable);
  const alsoWatch: JoinAction[] = canAlsoWatch(joinable)
    ? [{ intent: 'watch', label: 'Watch' }]
    : [];
  // A room (mode 'room') never uses the queue, in any state. Open: Join
  // drops the visitor straight in (or, with no held key, just opens the app).
  // In a match or full: shown busy, no Join and no "Join next"; at most they
  // can watch. A watch-only member is only ever watched.
  if (isRoom(joinable) || isWatchOnly(joinable)) {
    if (!primary) return [];
    if (primary.verb === 'join')
      return [
        { intent: 'play', label: `Join ${username} in ${appTitle}` },
        ...alsoWatch
      ];
    return [
      {
        intent: 'watch',
        label: isWatchOnly(joinable) ? `Watch ${username}` : 'Watch'
      }
    ];
  }
  if (primary?.verb === 'play')
    return [
      { intent: 'play', label: `Play ${appTitle} with ${username}` },
      ...alsoWatch
    ];
  if (primary?.verb === 'challenge')
    return [
      { intent: 'play', label: `Challenge ${username} to ${appTitle}` },
      ...alsoWatch
    ];
  const next: JoinAction = { intent: 'next', label: 'Play next' };
  return primary?.verb === 'watch'
    ? [{ intent: 'watch', label: 'Watch' }, next]
    : [next];
}

// ---- the joinable state this page's app asked for ---------------------------

/** One per page: buildId -> what that app's frame last set. */
export function createSocialJoinableStore() {
  const byBuild = new Map<number, Joinable>();
  const listeners = new Set<() => void>();
  return {
    set(buildId: number, joinable: Joinable | null) {
      const previous = byBuild.get(buildId) || null;
      if (
        (!previous && !joinable) ||
        (previous &&
          joinable &&
          previous.state === joinable.state &&
          previous.label === joinable.label &&
          previous.mode === joinable.mode &&
          previous.matchRoom === joinable.matchRoom &&
          previous.roomKey === joinable.roomKey &&
          previous.watchRoomKey === joinable.watchRoomKey)
      )
        return;
      if (joinable) byBuild.set(buildId, joinable);
      else byBuild.delete(buildId);
      for (const listener of listeners) listener();
    },
    get(buildId: number) {
      return byBuild.get(buildId) || null;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }
  };
}
export const socialJoinableStore = createSocialJoinableStore();

/** The activity report for the socket: the app intent plus its joinable. */
export function withJoinable<T extends { kind: string; id: any } | null>(
  activity: T,
  {
    walkupsAllowed,
    store = socialJoinableStore
  }: {
    walkupsAllowed: boolean;
    store?: ReturnType<typeof createSocialJoinableStore>;
  }
) {
  if (!activity || activity.kind !== 'app' || !walkupsAllowed) return activity;
  const joinable = store.get(Number(activity.id));
  return joinable ? { ...activity, joinable } : activity;
}

// ---- walk-ups ---------------------------------------------------------------

export interface SocialPerson {
  id: number;
  username: string;
  profilePicUrl: string | null;
}

export interface WaitingVisitor {
  id: string;
  user: SocialPerson;
  queuePosition: number;
  createdAt?: number;
  expiresAt: number;
  // Server-computed relative TTL (ms) so client timers never break on clock skew.
  ttlMs?: number;
  // Client-local deadline computed from ttlMs on receipt.
  localExpiresAt?: number;
  directChallenge?: boolean;
}

// The viewer's own walk-up in an app.
export interface SocialVisit {
  host: SocialPerson;
  // waiting: you're next / challenging. later: not right now.
  // watch: came to watch, not queued. unavailable: they are not here.
  // matched: playing together. released: the host left while you waited.
  // missed: the host's accept ended your walk-up without letting you in.
  // declined: the host declined a 1v1 challenge.
  // timed_out: the 45s 1v1 challenge expired unanswered.
  // cancelled: an accepted match was cancelled before joining.
  status:
    | 'waiting'
    | 'later'
    | 'watch'
    | 'unavailable'
    | 'matched'
    | 'released'
    | 'missed'
    | 'declined'
    | 'timed_out'
    | 'cancelled';
  walkupId: string | null;
  createdAt?: number;
  expiresAt?: number;
  // Client-local deadline (immune to client/server clock skew).
  localExpiresAt?: number;
  // Total duration (ms) for smooth CSS progress bar / ring animations.
  ttlMs?: number;
  joinable: Joinable | null;
  // Bounded 45s 1v1 challenge: challenger waits on their current page (e.g.
  // Home) until accepted, then opens the app directly into matchKey.
  directChallenge?: boolean;
  appTitle?: string;
  // watch: the host's private watch room, when the server handed one over
  // (only to a visitor allowed to watch). Goes to the app's launch target.
  roomKey?: string;
  // Sent from the "Watching {host}" bar inside the app (a challenge or Play
  // next): the watch stream keeps running underneath, and once the walk-up
  // ends without a match the visit goes back to watching (watchRoomKey).
  watchingWhileWaiting?: boolean;
  watchRoomKey?: string;
  // waiting: the member tapped Cancel and the withdrawal is still on its way.
  // A matchReady for this host meanwhile is dropped (and the match cancelled)
  // instead of pulling them into a game they just cancelled.
  cancelling?: boolean;
}

/** What a 'released' socket event says happened to a walk-up. */
export type SocialReleaseStatus = 'declined' | 'timed_out' | 'missed' | 'released';

export function releaseStatus(event: any): SocialReleaseStatus {
  return event?.declined === true
    ? 'declined'
    : event?.timedOut === true
      ? 'timed_out'
      : event?.missed === true
        ? 'missed'
        : 'released';
}

/**
 * A walk-up sent from the "Watching {host}" bar just came back 'waiting'
 * from the server. Whether to show it depends on what happened while the
 * request was in flight:
 * - 'drop': the member signed out or switched accounts; nothing to touch.
 * - 'withdraw': they left the app (or its state was cleared, or the watch
 *   moved to someone else): take the new walk-up back, show nothing.
 * - 'keep': a socket event already moved the visit on (matched, declined,
 *   cancelled...): never put it back to 'waiting' or drop its match.
 * - 'ended': the walk-up was already released (declined, timed out) before
 *   the answer arrived: show that end, not a wait nobody can end.
 * - 'apply': show the wait.
 */
export function reconcileInPlaceWalkup({
  sameViewer,
  onAppRoute,
  before,
  current,
  hostId,
  release
}: {
  sameViewer: boolean;
  onAppRoute: boolean;
  before: SocialVisit | null;
  current: SocialVisit | null;
  hostId: number;
  release: SocialReleaseStatus | null;
}): 'drop' | 'withdraw' | 'keep' | 'ended' | 'apply' {
  if (!sameViewer) return 'drop';
  if (!onAppRoute) return 'withdraw';
  if (current !== before) {
    if (!current || current.host.id !== hostId) return 'withdraw';
    if (current.status !== 'watch') return 'keep';
  }
  if (release) return 'ended';
  return 'apply';
}

/**
 * What this page tells the server it can take when walking up. In place (a
 * challenge or Play next from the Watch bar) asks for the queue only: a host
 * who switched to an open room mid-request must not drop the member into it
 * unseen. An explicit Join while watching the host does request a seat.
 */
export function walkUpRequestOptions({
  stayInPlace,
  verb
}: {
  stayInPlace: boolean;
  verb?: JoinVerb;
}) {
  return { dropIn: !stayInPlace || verb === 'join', directChallenge: true } as const;
}

/**
 * Whether the visit's note shows over the app. A note fades by itself after
 * a moment (expiredFor) or the member closes it with × (dismissedFor); both
 * remember the visit key they were for. Only the fade gives way: a watch bar
 * that faded while the host was busy comes back once it has something to
 * offer (pinned: Challenge / Play / Play next). A × stays closed.
 */
export function visitNoteShown({
  visitKey,
  expiredFor,
  dismissedFor,
  pinned
}: {
  visitKey: string;
  expiredFor: string;
  dismissedFor: string;
  pinned: boolean;
}): boolean {
  if (!visitKey || dismissedFor === visitKey) return false;
  return pinned || expiredFor !== visitKey;
}

/**
 * The watch visit to go back to once a walk-up sent while watching ends
 * without a match (cancelled, declined, timed out, released). Null for any
 * other visit.
 */
export function returnToWatchVisit(visit: SocialVisit | null): SocialVisit | null {
  if (!visit?.watchingWhileWaiting) return null;
  return {
    host: visit.host,
    status: 'watch',
    walkupId: null,
    joinable: visit.joinable,
    ...(visit.appTitle ? { appTitle: visit.appTitle } : {}),
    ...(visit.watchRoomKey ? { roomKey: visit.watchRoomKey } : {})
  };
}

/**
 * What a walk-up sent from the "Watching {host}" bar (a challenge or Play
 * next, inside the app) becomes, without leaving the app or reloading it:
 * - the server queued it ('waiting'): the visit to show over the stream,
 *   remembering the watch it came from so it can go back to watching;
 * - anything else (cooldown, full queue, not available): a gentle toast,
 *   and the watch visit is left exactly as it was.
 */
export function inPlaceWalkupResult({
  previous,
  host,
  intent,
  appTitle,
  outcome,
  now
}: {
  previous: SocialVisit | null;
  host: SocialPerson;
  intent: JoinIntent;
  appTitle?: string;
  outcome: any;
  now: number;
}):
  | { kind: 'toast'; outcome: 'later' | 'watch' | 'unavailable'; message: string }
  | { kind: 'drop-in'; outcome: 'drop-in' }
  | { kind: 'visit'; outcome: 'waiting'; visit: SocialVisit } {
  // Explicit Join allows a drop-in. A host who
  // switched to an open room mid-request may still let them straight in:
  // that is a real join, handled as one, never a silent orphan.
  if (
    outcome?.status === 'drop-in' &&
    Number(outcome.host?.id) === host.id &&
    typeof outcome.matchKey === 'string' &&
    typeof outcome.roomKey === 'string'
  )
    return { kind: 'drop-in', outcome: 'drop-in' };
  if (outcome?.status !== 'waiting' || Number(outcome.host?.id) !== host.id) {
    const status =
      outcome?.status === 'later'
        ? 'later'
        : outcome?.status === 'watch'
          ? 'watch'
          : 'unavailable';
    return {
      kind: 'toast',
      outcome: status,
      message:
        status === 'later'
          ? intent === 'next'
            ? `${host.username} can't take anyone next right now.`
            : `Give ${host.username} a moment before challenging again.`
          : `${host.username} isn't available to challenge right now.`
    };
  }
  const watching =
    previous?.status === 'watch' && previous.host.id === host.id ? previous : null;
  const isDirectChallenge = outcome.directChallenge === true;
  const rawTtlMs = Number(outcome.walkup?.ttlMs);
  const ttlMs =
    Number.isFinite(rawTtlMs) && rawTtlMs > 0
      ? Math.min(15 * 60_000, rawTtlMs)
      : isDirectChallenge
        ? 45_000
        : undefined;
  const title = appTitle || watching?.appTitle;
  const watchRoomKey = watching?.roomKey || watching?.watchRoomKey;
  return {
    kind: 'visit',
    outcome: 'waiting',
    visit: {
      host: outcome.host,
      status: 'waiting',
      walkupId: outcome.walkup?.id || null,
      ...(isDirectChallenge ? { createdAt: now } : {}),
      expiresAt: outcome.walkup?.expiresAt,
      ...(ttlMs !== undefined ? { ttlMs, localExpiresAt: now + ttlMs } : {}),
      joinable: outcome.joinable || null,
      ...(isDirectChallenge ? { directChallenge: true } : {}),
      ...(title ? { appTitle: title } : {}),
      ...(watching
        ? {
            watchingWhileWaiting: true,
            ...(isSocialRoomKey(watchRoomKey) ? { watchRoomKey } : {})
          }
        : {})
    }
  };
}

// What the app receives through Twinkle.notifications.getLaunchTarget().
export function socialLaunchTarget(buildId: number, visit: SocialVisit) {
  return {
    source: 'social',
    buildId,
    target: {
      kind: 'social',
      hostUserId: visit.host.id,
      hostUsername: visit.host.username,
      // waiting | later | watch | unavailable (then 'unavailable' or
      // 'declined' once the walk-up ended, settledSocialLaunchTarget)
      status: visit.status,
      hostJoinable: visit.joinable,
      // the host's private watch room (status 'watch' only)
      ...(visit.status === 'watch' && visit.roomKey ? { roomKey: visit.roomKey } : {})
    }
  };
}

export interface SocialMatchReady {
  matchKey: string;
  joinAttemptId?: string;
  mode: string;
  role?: 'host' | 'challenger';
  host: SocialPerson;
  opponent?: SocialPerson;
  visitor?: SocialPerson;
  at: number;
  // a drop-in: the visitor's app joins the host's roomKey
  dropIn?: boolean;
  roomKey?: string;
  // host accepted while challenger was mid-game (e.g. Grammarbles)
  challengerBusy?: boolean;
  // challenger entered the match app and picked up matchReady
  joined?: boolean;
}

// Someone walked straight into this member's open room from Live now.
export interface SocialArrival {
  matchKey: string;
  user: SocialPerson;
  shownAt: number;
}

export interface SocialHostNote {
  text: string;
  at: number;
}

// Memory only. The bridge binds the visit to the frame and world session
// that actually joined the private spectator room. Never a launch target.
interface WatchBinding {
  sessionId: string;
  visit: SocialVisit;
  isCurrent: (viewerId?: number) => boolean;
  deliver: (event: Record<string, unknown>) => boolean;
}

export interface WatchSeat extends WatchBinding {
  // A renewed Watch can refresh the bar, but SDK reports must still come
  // from the exact original World session and its original visit.
  sourceVisit: SocialVisit;
  phase: 'watching' | 'parked';
  pendingUntil?: number;
}

function isRoomWatch(visit: SocialVisit | null): visit is SocialVisit {
  return visit?.status === 'watch' && isSocialRoomKey(visit.roomKey) &&
    (visit.joinable?.mode === DROP_IN_MODE || visit.joinable?.mode === WATCH_ONLY_MODE);
}

const WATCH_JOIN_ACK_MS = 4000;

export interface SocialBuildState {
  // for the member being joined
  waiting: WaitingVisitor[];
  banner: (WaitingVisitor & { shownAt: number }) | null;
  // for the member who walked up
  visit: SocialVisit | null;
  watchSeat?: WatchSeat;
  match: SocialMatchReady | null;
  // for the member whose open room someone dropped into: a passing toast
  arrival: SocialArrival | null;
  // gentle one-line host-side status note (e.g. "No worries — we'll let mikey know.")
  hostNote?: SocialHostNote | null;
}

export const EMPTY_SOCIAL_STATE: SocialBuildState = Object.freeze({
  waiting: [],
  banner: null,
  visit: null,
  match: null,
  arrival: null,
  hostNote: null
}) as SocialBuildState;

function isVisitor(value: any): value is WaitingVisitor {
  return (
    !!value &&
    typeof value.id === 'string' &&
    Number(value.user?.id) > 0 &&
    typeof value.user.username === 'string'
  );
}

function normalizeVisitor(entry: WaitingVisitor, now: number): WaitingVisitor {
  const ttlMs =
    typeof entry.ttlMs === 'number' && Number.isFinite(entry.ttlMs)
      ? Math.max(0, Math.min(15 * 60_000, entry.ttlMs))
      : entry.directChallenge
        ? 45_000
        : undefined;
  return {
    ...entry,
    ...(ttlMs !== undefined
      ? { ttlMs, localExpiresAt: entry.localExpiresAt ?? now + ttlMs }
      : {})
  };
}

/** One server event applied to a build's state. Pure. */
export function applySocialWalkupEvent(
  state: SocialBuildState,
  event: any,
  now = Date.now()
): SocialBuildState {
  if (!event || typeof event !== 'object') return state;
  if (event.type === 'queue') {
    const waiting = (Array.isArray(event.waiting) ? event.waiting : [])
      .filter(isVisitor)
      .map((entry: WaitingVisitor) => normalizeVisitor(entry, now));
    const arrived = isVisitor(event.arrived)
      ? normalizeVisitor(event.arrived, now)
      : null;
    // The banner follows its visitor: it goes when they leave or are let in.
    const banner = arrived
      ? { ...arrived, shownAt: now }
      : state.banner &&
          waiting.some((entry: WaitingVisitor) => entry.id === state.banner!.id)
        ? state.banner
        : null;
    return { ...state, waiting, banner };
  }
  if (event.type === 'dropIn' && typeof event.matchKey === 'string') {
    const user = event.visitor;
    if (!(Number(user?.id) > 0) || typeof user.username !== 'string') return state;
    return {
      ...state,
      arrival: {
        matchKey: event.matchKey,
        user: {
          id: Number(user.id),
          username: user.username,
          profilePicUrl: user.profilePicUrl || null
        },
        shownAt: now
      }
    };
  }
  if (event.type === 'matchReady' && typeof event.matchKey === 'string') {
    const role: 'host' | 'challenger' =
      event.role === 'host' ? 'host' : 'challenger';
    const host: SocialPerson = {
      id: Number(event.host?.id) || 0,
      username: String(event.host?.username || ''),
      profilePicUrl: event.host?.profilePicUrl || null
    };
    const visitor =
      event.visitor && Number(event.visitor.id) > 0
        ? {
            id: Number(event.visitor.id),
            username: String(event.visitor.username || ''),
            profilePicUrl: event.visitor.profilePicUrl || null
          }
        : undefined;
    const opponent =
      event.opponent && Number(event.opponent.id) > 0
        ? {
            id: Number(event.opponent.id),
            username: String(event.opponent.username || ''),
            profilePicUrl: event.opponent.profilePicUrl || null
          }
        : role === 'host'
          ? visitor
          : host;
    const dropIn = event.dropIn === true && typeof event.roomKey === 'string';
    const match: SocialMatchReady = {
      matchKey: event.matchKey,
      mode: typeof event.mode === 'string' ? event.mode : '',
      role,
      host,
      ...(opponent ? { opponent } : {}),
      ...(visitor ? { visitor } : {}),
      at: now,
      ...(dropIn ? { dropIn: true, roomKey: event.roomKey } : {}),
      ...(dropIn && role === 'challenger' && event.mode === DROP_IN_MODE &&
          event.fromWatch !== true && isJoinAttemptId(event.joinAttemptId)
        ? { joinAttemptId: event.joinAttemptId } : {}),
      ...(event.challengerBusy === true ? { challengerBusy: true } : {})
    };
    // Host accepted from Twinkle's banner: store match for the host's app frame
    // without creating a visitor toast for the host.
    if (role === 'host') return { ...state, match, hostNote: null, watchSeat: undefined };
    // A normal drop-in from Home replaces the note. The running spectator
    // frame still owns its independent binding until it parks or leaves.
    if (dropIn) {
      const seat = state.watchSeat;
      const keep = seat && match.mode === DROP_IN_MODE &&
        seat.sourceVisit.host.id === host.id && isSocialRoomKey(match.roomKey) &&
        seat.sourceVisit.roomKey !== match.roomKey;
      return {
        ...state, match, visit: null,
        watchSeat: keep && seat.phase === 'watching'
          ? { ...seat, pendingUntil: now + WATCH_JOIN_ACK_MS }
          : keep ? seat : undefined
      };
    }
    return {
      ...state,
      match,
      watchSeat: undefined,
      visit: state.visit
        ? { ...state.visit, status: 'matched' }
        : { host, status: 'matched', walkupId: null, joinable: null }
    };
  }
  if (event.type === 'matchJoined' && typeof event.matchKey === 'string') {
    if (!state.match || state.match.matchKey !== event.matchKey) return state;
    return {
      ...state,
      match: { ...state.match, challengerBusy: false, joined: true }
    };
  }
  if (event.type === 'matchCancelled' && typeof event.matchKey === 'string') {
    if (!state.match || state.match.matchKey !== event.matchKey) return state;
    if (state.match.role === 'host') {
      const name =
        state.match.opponent?.username || state.match.visitor?.username || 'They';
      return {
        ...state,
        match: null,
        hostNote: { text: `${name} had to go`, at: now }
      };
    }
    return {
      ...state,
      match: null,
      visit: state.visit ? { ...state.visit, status: 'cancelled' } : null
    };
  }
  if (event.type === 'released') {
    if (!state.visit || state.visit.walkupId !== event.walkupId) return state;
    return {
      ...state,
      visit: {
        ...state.visit,
        status: releaseStatus(event)
      }
    };
  }
  return state;
}

const RECENT_RELEASE_MS = 2 * 60_000;
const DROPPED_MATCH_MS = 2 * 60_000;

/** One per page: every app this tab hosts or walked up in. */
export function createSocialWalkupStore({
  now = Date.now
}: { now?: () => number } = {}) {
  const byBuild = new Map<number, SocialBuildState>();
  const listeners = new Set<() => void>();
  const playNowListeners = new Set<
    (buildId: number, visitor: WaitingVisitor) => void
  >();
  const eventListeners = new Set<(event: any) => void>();
  // Tracks which buildIds currently have an inline LiveNow card mounted on screen
  // so GlobalSocialChallengeBar never shows a duplicate waiting/ended widget.
  const inlineHosts = new Map<number, number>();
  // Briefly remembers challenger-cancelled direct challenges (buildId:hostId -> at)
  // so a racing matchReady right after Cancel can immediately notify the host.
  const recentlyCancelled = new Map<string, number>();
  // matchReady events already dropped by the cancel guard (matchKey -> at).
  // The page's socket hook and the app frame's bridge both ask the guard
  // about the same event, in either order, and must get the same answer.
  const droppedMatchKeys = new Map<string, number>();
  // 'released' events by walkupId (-> status, at), even for a walk-up this
  // page has not heard back about yet: a decline can beat the HTTP answer.
  const recentReleases = new Map<
    string,
    { status: SocialReleaseStatus; at: number }
  >();
  // Bumped on reset (sign-out, another account): answers to requests sent
  // before it belong to someone else.
  let generation = 0;
  function rememberRelease(event: any) {
    if (event?.type !== 'released' || typeof event.walkupId !== 'string') return;
    const at = now();
    recentReleases.set(event.walkupId, { status: releaseStatus(event), at });
    for (const [key, entry] of recentReleases) {
      if (at - entry.at > RECENT_RELEASE_MS) recentReleases.delete(key);
    }
  }
  let activeDirectChallengeSnapshot: {
    buildId: number;
    visit: SocialVisit;
    match: SocialMatchReady | null;
  } | null = null;
  function recomputeDirectChallengeSnapshot() {
    let found: {
      buildId: number;
      visit: SocialVisit;
      match: SocialMatchReady | null;
    } | null = null;
    for (const [buildId, state] of byBuild.entries()) {
      if (state.visit?.directChallenge) {
        found = { buildId, visit: state.visit, match: state.match };
        break;
      }
    }
    if (
      found &&
      activeDirectChallengeSnapshot &&
      found.buildId === activeDirectChallengeSnapshot.buildId &&
      found.visit === activeDirectChallengeSnapshot.visit &&
      found.match === activeDirectChallengeSnapshot.match
    ) {
      return;
    }
    activeDirectChallengeSnapshot = found;
  }
  function write(buildId: number, next: SocialBuildState) {
    if (next === (byBuild.get(buildId) || EMPTY_SOCIAL_STATE)) return;
    if (next.watchSeat && !next.watchSeat.isCurrent())
      next = { ...next, watchSeat: undefined };
    byBuild.set(buildId, next);
    recomputeDirectChallengeSnapshot();
    for (const listener of listeners) listener();
  }
  const read = (buildId: number) => byBuild.get(buildId) || EMPTY_SOCIAL_STATE;
  return {
    get: read,
    getActiveDirectChallenge: () => activeDirectChallengeSnapshot,
    hasInlineChallengeHost(buildId: number) {
      return (inlineHosts.get(buildId) || 0) > 0;
    },
    registerInlineChallengeHost(buildId: number) {
      if (!(buildId > 0)) return () => {};
      inlineHosts.set(buildId, (inlineHosts.get(buildId) || 0) + 1);
      for (const listener of listeners) listener();
      let released = false;
      return () => {
        if (released) return;
        released = true;
        const next = (inlineHosts.get(buildId) || 1) - 1;
        if (next <= 0) inlineHosts.delete(buildId);
        else inlineHosts.set(buildId, next);
        for (const listener of listeners) listener();
      };
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    apply(event: any) {
      const buildId = Number(event?.buildId || 0);
      if (!buildId) return;
      rememberRelease(event);
      write(buildId, applySocialWalkupEvent(read(buildId), event, now()));
    },
    // An event this page learned itself (a drop-in answer) rather than over
    // the socket: applied like one and handed to an app frame that is
    // already running (a kept-alive app), as social_walkup_event would be.
    deliver(event: any) {
      const buildId = Number(event?.buildId || 0);
      if (!buildId) return;
      rememberRelease(event);
      write(buildId, applySocialWalkupEvent(read(buildId), event, now()));
      for (const listener of eventListeners) listener(event);
    },
    onEvent(listener: (event: any) => void) {
      eventListeners.add(listener);
      return () => {
        eventListeners.delete(listener);
      };
    },
    dismissArrival(buildId: number) {
      if (read(buildId).arrival)
        write(buildId, { ...read(buildId), arrival: null });
    },
    setHostNote(buildId: number, text: string | null) {
      const current = read(buildId);
      write(buildId, {
        ...current,
        hostNote: text ? { text, at: now() } : null
      });
    },
    clearMatch(buildId: number, matchKey?: string) {
      const current = read(buildId);
      if (!current.match) return;
      if (matchKey && current.match.matchKey !== matchKey) return;
      write(buildId, { ...current, match: null });
    },
    setWaiting(buildId: number, waiting: WaitingVisitor[]) {
      write(
        buildId,
        applySocialWalkupEvent(
          read(buildId),
          { type: 'queue', waiting, arrived: null },
          now()
        )
      );
    },
    setVisit(buildId: number, visit: SocialVisit | null) {
      if (visit?.status === 'waiting' && !visit.cancelling && visit.host?.id) {
        recentlyCancelled.delete(`${buildId}:${visit.host.id}`);
      }
      write(buildId, {
        ...read(buildId),
        visit,
        watchSeat: visit && visit === read(buildId).visit ? read(buildId).watchSeat : undefined,
        match: !visit || visit.status === 'waiting' ? null : read(buildId).match
      });
    },
    // Comments and kept-alive pages cover the frame without ending its
    // World session. Release the other walk-up state as usual.
    suspendWatch(buildId: number, viewerId: number) {
      const { watchSeat, visit } = read(buildId);
      if (watchSeat) {
        if (!watchSeat.isCurrent(viewerId)) return null;
      } else if (!isRoomWatch(visit)) {
        return null;
      }
      // World.join or the first frame might still be in flight. Preserve
      // that selection too, but only a verified frame can create a seat.
      write(buildId, { ...EMPTY_SOCIAL_STATE, watchSeat, visit });
      return watchSeat?.sourceVisit ?? visit;
    },
    // Only an explicit, freshly checked Watch selection may renew an
    // existing viewer. Ordinary setVisit, even with a clone, invalidates it.
    renewWatch(buildId: number, expected: WatchSeat | SocialVisit | null, visit: SocialVisit) {
      const current = read(buildId);
      const seat = current.watchSeat;
      const source = seat?.sourceVisit ?? current.visit;
      if ((seat ?? current.visit) !== expected ||
          !isRoomWatch(source) || !isRoomWatch(visit) ||
          visit.host.id !== source.host.id || visit.roomKey !== source.roomKey) return false;
      if (!seat) return true; // Keep the exact visit a pending World.join captured.
      if (!seat.isCurrent()) return false;
      write(buildId, {
        ...current,
        watchSeat: { ...seat, visit },
        visit: seat.phase === 'watching' ? visit : null
      });
      return true;
    },
    setWatchSession(
      buildId: number,
      binding: WatchBinding,
      phase: 'watching' | 'parked' | 'left'
    ) {
      const current = read(buildId);
      const seat = current.watchSeat;
      const { visit, sessionId } = binding;
      if (visit.status !== 'watch' || !isSocialRoomKey(visit.roomKey) ||
          !sessionId || !binding.isCurrent() ||
          (seat && (seat.sessionId !== sessionId || seat.sourceVisit !== visit)))
        return false;
      // Once the viewer has parked or returned, no old offer for this host
      // should replay. That includes another Home tap during the picker.
      const match = seat && current.match?.dropIn && current.match.host.id === visit.host.id
        ? null : current.match;
      if (phase === 'left') {
        if (!seat && current.visit !== visit) return false;
        write(buildId, { ...current, match, watchSeat: undefined, visit: null });
        return true;
      }
      if (phase === 'parked') {
        if (!seat) return false;
        write(buildId, {
          ...current,
          match,
          watchSeat: { ...seat, phase, pendingUntil: undefined },
          visit: null
        });
        return true;
      }
      if (phase !== 'watching' || (!seat && current.visit !== visit))
        return false;
      if (seat?.phase !== 'watching') {
        const selected = seat?.visit ?? visit;
        write(buildId, {
          ...current,
          match,
          watchSeat: { ...binding, phase, sourceVisit: visit, visit: selected },
          visit: selected
        });
      }
      return true;
    },
    forgetWatchSession(buildId: number, sessionId: string) {
      // A reconnect may confirm a new session against the same Watch visit.
      // Invalidate this seat immediately, including any pending Join tap.
      const current = read(buildId);
      if (current.watchSeat?.sessionId === sessionId)
        write(buildId, { ...current, watchSeat: undefined });
    },
    deliverWatchJoin(buildId: number, seat: WatchSeat, outcome: any) {
      const current = read(buildId);
      if (current.watchSeat !== seat || seat.phase !== 'watching' || seat.pendingUntil ||
          current.visit !== seat.visit || outcome?.status !== 'drop-in' ||
          outcome.fromWatch !== true || outcome.mode !== DROP_IN_MODE ||
          outcome.host?.id !== seat.visit.host.id ||
          watchOverlayChallengeAction(outcome.joinable)?.verb !== 'join' ||
          !isSocialRoomKey(outcome.roomKey) || outcome.roomKey === seat.visit.roomKey ||
          typeof outcome.matchKey !== 'string' || !outcome.matchKey) return false;
      // Deliver only to the original live frame. No social:state replay,
      // navigation, reload, or second delivery to a kept-alive frame.
      const pendingUntil = now() + WATCH_JOIN_ACK_MS;
      if (!seat.deliver({
        type: 'matchReady', buildId, mode: DROP_IN_MODE, host: outcome.host,
        matchKey: outcome.matchKey, dropIn: true, roomKey: outcome.roomKey,
        fromWatch: true, watchSessionId: seat.sessionId, watchJoinExpiresAt: pendingUntil
      })) return false;
      // Only an explicit app acknowledgment can hide this visit. Until it
      // arrives, disable repeat taps for the lifetime of this direct event.
      write(buildId, { ...current, watchSeat: { ...seat, pendingUntil } });
      return true;
    },
    expireWatchJoin(buildId: number, seat: WatchSeat) {
      const current = read(buildId);
      if (current.watchSeat === seat && seat.phase === 'watching' &&
          seat.pendingUntil && seat.pendingUntil <= now() && seat.isCurrent())
        write(buildId, {
          ...current,
          visit: seat.visit,
          watchSeat: { ...seat, pendingUntil: undefined }
        });
    },
    // The viewer tapped "Play now" for a visitor. Only the app can start
    // anything, so this is passed on to the app (onVisitor, wantsNow: true).
    // fallbackVisitor covers legacy 1v1 apps where Socket.IO 'queue' removes
    // the visitor before the /accept HTTP response returns.
    playNow(
      buildId: number,
      visitorId: string,
      fallbackVisitor?: WaitingVisitor
    ) {
      const visitor =
        read(buildId).waiting.find((entry) => entry.id === visitorId) ||
        (fallbackVisitor && fallbackVisitor.id === visitorId
          ? fallbackVisitor
          : undefined);
      if (!visitor) return;
      for (const listener of playNowListeners) listener(buildId, visitor);
      if (read(buildId).banner) write(buildId, { ...read(buildId), banner: null });
    },
    onPlayNow(listener: (buildId: number, visitor: WaitingVisitor) => void) {
      playNowListeners.add(listener);
      return () => {
        playNowListeners.delete(listener);
      };
    },
    noteChallengeCancelled(buildId: number, hostId: number) {
      if (!(buildId > 0) || !(hostId > 0)) return;
      recentlyCancelled.set(`${buildId}:${hostId}`, now());
    },
    consumeRecentlyCancelled(buildId: number, hostId: number, windowMs = 15_000) {
      const key = `${buildId}:${hostId}`;
      const at = recentlyCancelled.get(key);
      if (!at) return false;
      recentlyCancelled.delete(key);
      return now() - at <= windowMs;
    },
    /**
     * The one cancellation guard for a challenger's matchReady, asked by
     * both the page's socket hook (which then cancels the match) and the app
     * frame's bridge (which then never forwards it): true when the member
     * cancelled this challenge a moment ago, or is cancelling it right now.
     * The first true answer is remembered by matchKey, so every listener
     * agrees whatever order they hear the event in.
     */
    shouldDropMatchReady(event: any, windowMs = 15_000) {
      if (
        event?.type !== 'matchReady' ||
        event.role === 'host' ||
        event.dropIn === true ||
        typeof event.matchKey !== 'string'
      )
        return false;
      const at = now();
      for (const [key, droppedAt] of droppedMatchKeys) {
        if (at - droppedAt > DROPPED_MATCH_MS) droppedMatchKeys.delete(key);
      }
      if (droppedMatchKeys.has(event.matchKey)) return true;
      const buildId = Number(event.buildId);
      const hostId = Number(event.host?.id);
      if (!(buildId > 0) || !(hostId > 0)) return false;
      const visit = read(buildId).visit;
      if (visit?.status === 'waiting' && !visit.cancelling) return false;
      const key = `${buildId}:${hostId}`;
      const cancelledAt = recentlyCancelled.get(key);
      if (!cancelledAt) return false;
      recentlyCancelled.delete(key);
      if (at - cancelledAt > windowMs) return false;
      droppedMatchKeys.set(event.matchKey, at);
      return true;
    },
    /**
     * A withdrawal failed: forget the pending cancel. True when it was still
     * pending; false when the guard already dropped a matchReady for it (the
     * match was cancelled, so the challenge did end).
     */
    forgetChallengeCancelled(buildId: number, hostId: number) {
      return recentlyCancelled.delete(`${buildId}:${hostId}`);
    },
    /** How a walk-up the page has not heard back about yet already ended. */
    takeRecentRelease(walkupId: string | null | undefined) {
      if (!walkupId) return null;
      const entry = recentReleases.get(walkupId);
      if (!entry) return null;
      recentReleases.delete(walkupId);
      return now() - entry.at <= RECENT_RELEASE_MS ? entry.status : null;
    },
    getGeneration() {
      return generation;
    },
    dismissBanner(buildId: number) {
      if (read(buildId).banner)
        write(buildId, { ...read(buildId), banner: null });
    },
    clear(buildId: number) {
      if (byBuild.delete(buildId)) {
        recomputeDirectChallengeSnapshot();
        for (const listener of listeners) listener();
      }
    },
    reset() {
      byBuild.clear();
      inlineHosts.clear();
      recentlyCancelled.clear();
      droppedMatchKeys.clear();
      recentReleases.clear();
      generation += 1;
      activeDirectChallengeSnapshot = null;
      for (const listener of listeners) listener();
    }
  };
}
export const socialWalkupStore = createSocialWalkupStore();

// ---- words ------------------------------------------------------------------

/** The host's banner line: "mikey wants to play!" or "mikey walked up · next game?" */
export function visitorBannerText({
  username,
  joinable
}: {
  username: string;
  joinable: Joinable | null;
}) {
  const game = isGameMode(joinable?.mode || '');
  if (!joinable || joinable.state === 'open') {
    if (joinable?.mode === CHALLENGE_MODE) return `${username} wants to play!`;
    return game ? `${username} walked up · play?` : `${username} walked in`;
  }
  return game
    ? `${username} walked up · next game?`
    : `${username} wants to join next`;
}

/**
 * The visitor's line: only where things stand. Even a host's decline reads
 * gently ("can't play right now"), never as a rejection.
 */
export function visitLine(visit: SocialVisit) {
  const name = visit.host.username;
  const game = isGameMode(visit.joinable?.mode || '');
  switch (visit.status) {
    case 'waiting':
      if (visit.watchingWhileWaiting && visit.directChallenge) {
        return `Challenge sent to ${name}`;
      }
      if (visit.joinable?.state === 'open') {
        return `Waiting for ${name}…`;
      }
      return `You're next · ${name} is finishing up`;
    case 'later':
      return game
        ? `${name}'s still in a game. Play on your own while you wait?`
        : `${name}'s busy right now. Look around while you wait?`;
    case 'watch':
      return `Watching ${name}`;
    case 'released':
    case 'unavailable':
      return `${name} isn't here right now`;
    case 'missed':
      return `${name} couldn't let you in this time. Try again later.`;
    case 'declined':
      return `${name} can't play right now. Maybe later!`;
    case 'timed_out':
      return `${name} didn't answer — might have stepped away`;
    case 'cancelled':
      return `${name} had to go`;
    case 'matched':
      return game ? `${name} accepted!` : `You're with ${name}`;
  }
}

/**
 * The launch target the app sees (Twinkle.notifications.getLaunchTarget and
 * its listener) once the walk-up it was opened for has ended: a 'waiting'
 * social target becomes 'unavailable' ('declined' when the host's app
 * declined it), so the app stops showing a wait nobody can end. Anything
 * else comes back unchanged (the same object).
 */
export function settledSocialLaunchTarget<T extends Record<string, any> | null>(
  launchTarget: T,
  visit: SocialVisit | null
): T {
  const target = launchTarget?.target;
  if (
    launchTarget?.source !== 'social' ||
    target?.kind !== 'social' ||
    target.status !== 'waiting' ||
    !visit ||
    Number(target.hostUserId) !== visit.host.id ||
    (visit.status !== 'released' &&
      visit.status !== 'missed' &&
      visit.status !== 'declined' &&
      visit.status !== 'timed_out')
  )
    return launchTarget;
  return {
    ...launchTarget,
    target: {
      ...target,
      status: visit.status === 'declined' ? 'declined' : 'unavailable'
    }
  };
}

/**
 * What the joiner is told when a Join tap could not put them in the host's
 * room (INCIDENT 2026-11-22). 'retry' is a technical failure on Twinkle's
 * side; 'gone' means the host is not in the app right now. Both are said
 * plainly instead of opening the app into a solo or saved game. Anything
 * else (including the neutral 'unavailable' of a policy refusal) is null:
 * the app opens as before.
 */
export function joinNotice(
  status: unknown,
  hostName: string
): { kind: 'retry' | 'gone'; message: string } | null {
  if (status === 'retry')
    return {
      kind: 'retry',
      message: `Couldn't join ${hostName} right now. Tap to try again.`
    };
  if (status === 'gone')
    return {
      kind: 'gone',
      message: `${hostName} isn't in there anymore. Tap to open the app anyway.`
    };
  return null;
}

/** The host's passing toast when someone dropped into their room. */
export function arrivalText(username: string) {
  return `${username} joined from Live now`;
}

export function queueChipText(count: number) {
  return count === 1 ? '1 person wants next' : `${count} people want next`;
}

// Accepted challenge banner stays available for 45s when deferred so a player
// finishing a Grammarbles / Arena round can jump in without being yanked away.
export const CHALLENGE_ACCEPTED_BANNER_TTL_MS = 45_000;

/**
 * Whether the challenger is currently inside a game, Arena, or another Build
 * app where auto-navigating on challenge accept would interrupt them.
 * Passive pages (Home, Feed, Chat, Profiles, Explore, etc.) auto-open the
 * match immediately; active games/apps keep the player in place and flip the
 * top pill to "<host> accepted! [Join match] [×]".
 */
export function shouldDeferChallengeAutoJoin({
  pathname,
  activeActivity,
  focusSurfaceCount = 0,
  gameModalOpen = false
}: {
  pathname: string;
  activeActivity?: { kind: string; id: string | number } | null;
  focusSurfaceCount?: number;
  gameModalOpen?: boolean;
}): boolean {
  if (activeActivity || focusSurfaceCount > 0 || gameModalOpen) return true;
  const normalized = String(pathname || '');
  return (
    normalized === '/grammarbles' ||
    normalized.startsWith('/grammarbles/') ||
    normalized === '/arena' ||
    normalized.startsWith('/arena/') ||
    normalized === '/app' ||
    normalized.startsWith('/app/') ||
    normalized.startsWith('/build/')
  );
}
