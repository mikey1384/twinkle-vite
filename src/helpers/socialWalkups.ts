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
}

export const DROP_IN_MODE = 'room';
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
  const roomKey = payload?.roomKey;
  if (
    (joinable.mode === DROP_IN_MODE || joinable.state === 'busy-watchable') &&
    typeof roomKey === 'string' &&
    roomKey.length > 0 &&
    roomKey.length <= DROP_IN_ROOM_KEY_MAX &&
    ROOM_KEY_PATTERN.test(roomKey)
  )
    joinable.roomKey = roomKey;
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
      : {})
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
  // A room (mode 'room') never uses the queue, in any state. Open: Join
  // drops the visitor straight in (or, with no held key, just opens the app).
  // In a match or full: shown busy, no Join and no "Join next"; at most they
  // can watch. A watch-only member is only ever watched.
  if (isRoom(joinable) || isWatchOnly(joinable)) {
    if (!primary) return [];
    if (primary.verb === 'join')
      return [{ intent: 'play', label: `Join ${username} in ${appTitle}` }];
    return [
      {
        intent: 'watch',
        label: isWatchOnly(joinable) ? `Watch ${username}` : 'Watch'
      }
    ];
  }
  if (primary?.verb === 'play')
    return [{ intent: 'play', label: `Play ${appTitle} with ${username}` }];
  if (primary?.verb === 'challenge')
    return [{ intent: 'play', label: `Challenge ${username} to ${appTitle}` }];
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
          previous.roomKey === joinable.roomKey)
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

export interface SocialBuildState {
  // for the member being joined
  waiting: WaitingVisitor[];
  banner: (WaitingVisitor & { shownAt: number }) | null;
  // for the member who walked up
  visit: SocialVisit | null;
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
      ...(event.challengerBusy === true ? { challengerBusy: true } : {})
    };
    // Host accepted from Twinkle's banner: store match for the host's app frame
    // without creating a visitor toast for the host.
    if (role === 'host') return { ...state, match, hostNote: null };
    // A drop-in needs no word over the app: the visitor is simply in.
    if (dropIn) return { ...state, match, visit: null };
    return {
      ...state,
      match,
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
        status:
          event.declined === true
            ? 'declined'
            : event.timedOut === true
              ? 'timed_out'
              : event.missed === true
                ? 'missed'
                : 'released'
      }
    };
  }
  return state;
}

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
      write(buildId, applySocialWalkupEvent(read(buildId), event, now()));
    },
    // An event this page learned itself (a drop-in answer) rather than over
    // the socket: applied like one and handed to an app frame that is
    // already running (a kept-alive app), as social_walkup_event would be.
    deliver(event: any) {
      const buildId = Number(event?.buildId || 0);
      if (!buildId) return;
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
      if (visit?.status === 'waiting' && visit.host?.id) {
        recentlyCancelled.delete(`${buildId}:${visit.host.id}`);
      }
      write(buildId, {
        ...read(buildId),
        visit,
        match: !visit || visit.status === 'waiting' ? null : read(buildId).match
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
