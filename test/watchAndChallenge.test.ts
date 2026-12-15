import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAlsoWatch,
  canWatchJoinable,
  createSocialJoinableStore,
  createSocialWalkupStore,
  inPlaceWalkupResult,
  joinActions,
  isJoinAttemptId,
  readJoinable,
  readOwnJoinable,
  reconcileInPlaceWalkup,
  returnToWatchVisit,
  visitLine,
  visitNoteShown,
  walkUpRequestOptions,
  watchedHostJoinable,
  watchOverlayChallengeAction,
  type Joinable,
  type SocialVisit
} from '../src/helpers/socialWalkups';
import {
  groupLiveNowApps,
  liveNowRowChoice,
  liveNowRowWatchChoice,
  liveNowTapChoice,
  pickerArrowTarget,
  primaryPickerExpanded,
  rowVerb
} from '../src/helpers/liveNow';
import {
  canAutoFocusRuntimeFrame,
  socialLaunchFocusKey
} from '../src/containers/Build/PreviewPanel/helpers/runtimeFrameFocus';

// Watch + Challenge While Watching (work/feat-20261210-watch-and-challenge).

const ME = 7;
const inApp = (joinable?: any, id = 1) => ({
  kind: 'app',
  id,
  title: `App ${id}`,
  thumbnailUrl: null,
  ...(joinable ? { joinable } : {})
});
const member = (id: number, activity: any) => ({
  id,
  username: `user${id}`,
  profilePicUrl: `/pic/${id}.png`,
  isOnline: true,
  isAway: false,
  activity
});
const statusOf = (...entries: any[]) =>
  Object.fromEntries(entries.map((entry) => [entry.id, entry]));
const group = (chatStatus: any) =>
  groupLiveNowApps({ chatStatus, myId: ME, hiddenUserIds: [] });

const openWatchable1v1 = {
  state: 'open',
  label: 'In the Ring · Open',
  mode: '1v1',
  watchable: true
};
const open1v1 = { state: 'open', label: 'Looking for a game', mode: '1v1' };
const openWatchableCoop = { state: 'open', label: '', mode: 'coop', watchable: true };
const busyWatchable = { state: 'busy-watchable', label: '', mode: '1v1' };
const host = { id: 11, username: 'jaden15', profilePicUrl: null };

// ---- reading joinables ------------------------------------------------------

test('readJoinable keeps watchable only for an open queue or keyed drop-in room', () => {
  assert.equal(readJoinable(inApp(openWatchable1v1))?.watchable, true);
  assert.equal(readJoinable(inApp(openWatchableCoop))?.watchable, true);
  for (const joinable of [
    { ...busyWatchable, watchable: true },
    { state: 'busy', label: '', mode: '1v1', watchable: true },
    { state: 'open', label: '', mode: 'room', watchable: true },
    { state: 'open', label: '', mode: 'watch', watchable: true },
    { state: 'open', label: '', mode: '1v1', watchable: 'yes' }
  ]) {
    const read = readJoinable(inApp(joinable));
    assert.ok(read, JSON.stringify(joinable));
    assert.equal('watchable' in read!, false, JSON.stringify(joinable));
  }
  // Never a key from other members' presence.
  const leaked = readJoinable(
    inApp({ ...openWatchable1v1, watchRoomKey: 'ring-1', roomKey: 'x' })
  );
  assert.equal(leaked?.watchRoomKey, undefined);
  assert.equal(leaked?.roomKey, undefined);
});

test('readOwnJoinable passes a valid watchRoomKey through for open and busy-watchable', () => {
  assert.equal(
    readOwnJoinable({ ...open1v1, watchRoomKey: 'ring:abc-1.2_3' })?.watchRoomKey,
    'ring:abc-1.2_3'
  );
  assert.equal(
    readOwnJoinable({ ...busyWatchable, watchRoomKey: 'ring-9' })?.watchRoomKey,
    'ring-9'
  );
  assert.equal(
    readOwnJoinable({ state: 'busy-watchable', label: '', mode: 'watch', watchRoomKey: 'w1' })
      ?.watchRoomKey,
    'w1'
  );
  // Not for a room, an open watch-only member, a busy member, or a bad key.
  for (const payload of [
    { state: 'open', label: '', mode: 'room', watchRoomKey: 'w1' },
    { state: 'busy-watchable', label: '', mode: 'room', watchRoomKey: 'w1' },
    { state: 'open', label: '', mode: 'watch', watchRoomKey: 'w1' },
    { state: 'busy', label: '', mode: '1v1', watchRoomKey: 'w1' },
    { ...open1v1, watchRoomKey: '' },
    { ...open1v1, watchRoomKey: 'has space' },
    { ...open1v1, watchRoomKey: 'x'.repeat(65) },
    { ...open1v1, watchRoomKey: 42 }
  ]) {
    assert.equal(
      readOwnJoinable(payload)?.watchRoomKey,
      undefined,
      JSON.stringify(payload)
    );
  }
  // An app never claims watchable itself: the server derives it.
  assert.equal(
    readOwnJoinable({ ...open1v1, watchable: true, watchRoomKey: 'k' })?.watchable,
    undefined
  );
});

test('the joinable store notices a changed watchRoomKey', () => {
  const store = createSocialJoinableStore();
  let calls = 0;
  store.subscribe(() => calls++);
  store.set(5, readOwnJoinable({ ...open1v1, watchRoomKey: 'a' }));
  store.set(5, readOwnJoinable({ ...open1v1, watchRoomKey: 'a' }));
  assert.equal(calls, 1);
  store.set(5, readOwnJoinable({ ...open1v1, watchRoomKey: 'b' }));
  assert.equal(calls, 2);
  assert.equal(store.get(5)?.watchRoomKey, 'b');
  store.set(5, readOwnJoinable(open1v1));
  assert.equal(calls, 3);
  assert.equal(store.get(5)?.watchRoomKey, undefined);
});

test('canAlsoWatch / canWatchJoinable', () => {
  const read = (joinable: any) => readJoinable(inApp(joinable));
  assert.equal(canAlsoWatch(read(openWatchable1v1)), true);
  assert.equal(canAlsoWatch(read(open1v1)), false);
  assert.equal(canAlsoWatch(read(busyWatchable)), false);
  assert.equal(canAlsoWatch(null), false);
  assert.equal(canWatchJoinable(read(busyWatchable)), true);
  assert.equal(canWatchJoinable(read(openWatchable1v1)), true);
  assert.equal(canWatchJoinable(read(open1v1)), false);
  assert.equal(canWatchJoinable(read({ state: 'busy', label: '', mode: '1v1' })), false);
  assert.equal(canWatchJoinable(undefined), false);
});

// ---- the profile popup ------------------------------------------------------

test('joinActions offers Challenge and Watch for an open watchable 1v1, only Challenge otherwise', () => {
  const args = { appTitle: 'In the Ring', username: 'jaden15' };
  assert.deepEqual(
    joinActions({ ...args, joinable: readJoinable(inApp(openWatchable1v1))! }),
    [
      { intent: 'play', label: 'Challenge jaden15 to In the Ring' },
      { intent: 'watch', label: 'Watch' }
    ]
  );
  assert.deepEqual(joinActions({ ...args, joinable: readJoinable(inApp(open1v1))! }), [
    { intent: 'play', label: 'Challenge jaden15 to In the Ring' }
  ]);
  assert.deepEqual(
    joinActions({ ...args, joinable: readJoinable(inApp(openWatchableCoop))! }),
    [
      { intent: 'play', label: 'Play In the Ring with jaden15' },
      { intent: 'watch', label: 'Watch' }
    ]
  );
  // Busy-watchable is unchanged: Watch, then Play next.
  assert.deepEqual(
    joinActions({ ...args, joinable: readJoinable(inApp(busyWatchable))! }),
    [
      { intent: 'watch', label: 'Watch' },
      { intent: 'next', label: 'Play next' }
    ]
  );
});

// ---- Live now -----------------------------------------------------------------

test('Live now: one open watchable member gives Challenge plus a one-tap Watch', () => {
  const [row] = group(statusOf(member(11, inApp(openWatchable1v1))));
  assert.equal(rowVerb(row), 'challenge');
  const primary = liveNowRowChoice(row);
  assert.ok(primary.kind === 'walk');
  assert.equal(primary.intent, 'play');
  const watch = liveNowRowWatchChoice(row);
  assert.ok(watch.kind === 'walk');
  assert.equal(watch.member.id, 11);
  assert.equal(watch.intent, 'watch');
  const tap = liveNowTapChoice('watch', row);
  assert.ok(tap.kind === 'walk');
  assert.equal(tap.member.id, 11);
  assert.equal(tap.intent, 'watch');
});

test('Live now: two or more watchable people make Watch open the picker with just them', () => {
  const [row] = group(
    statusOf(
      member(11, inApp(openWatchable1v1)),
      member(12, inApp(openWatchable1v1)),
      member(13, inApp(open1v1)),
      member(14, inApp(busyWatchable))
    )
  );
  assert.equal(rowVerb(row), 'challenge');
  const watch = liveNowRowWatchChoice(row);
  assert.ok(watch.kind === 'pick');
  assert.deepEqual(
    watch.members.map((entry) => entry.id),
    [11, 12, 14]
  );
  const tap = liveNowTapChoice('watch', row);
  assert.ok(tap.kind === 'pick');
  assert.equal(tap.verb, 'watch');
  assert.deepEqual(tap.members.map((entry) => entry.id), [11, 12, 14]);
});

test('Live now: no second button without an open watchable member, or when the row already says Watch', () => {
  const [plain] = group(statusOf(member(11, inApp(open1v1))));
  assert.deepEqual(liveNowRowWatchChoice(plain), { kind: 'none' });
  // Open (not watchable) + someone busy-watchable: the row stays Challenge
  // with its one button, exactly as before.
  const [mixed] = group(
    statusOf(member(11, inApp(open1v1)), member(12, inApp(busyWatchable)))
  );
  assert.equal(rowVerb(mixed), 'challenge');
  assert.deepEqual(liveNowRowWatchChoice(mixed), { kind: 'none' });
  const [watching] = group(statusOf(member(12, inApp(busyWatchable))));
  assert.equal(rowVerb(watching), 'watch');
  assert.deepEqual(liveNowRowWatchChoice(watching), { kind: 'none' });
  assert.deepEqual(liveNowRowWatchChoice({ choices: [] }), { kind: 'none' });
});

// ---- watching inside the app ------------------------------------------------

test('watchOverlayChallengeAction: Join only a separate open room, preserve Challenge, Play and Play next', () => {
  const read = (joinable: any) => readJoinable(inApp(joinable));
  assert.deepEqual(watchOverlayChallengeAction(read({
    state: 'open', label: '', mode: 'room', dropIn: true, watchable: true
  })), { intent: 'play', verb: 'join', label: 'Join' });
  assert.deepEqual(watchOverlayChallengeAction(read(open1v1)), {
    intent: 'play',
    verb: 'challenge',
    label: 'Challenge'
  });
  assert.deepEqual(watchOverlayChallengeAction(read(openWatchableCoop)), {
    intent: 'play',
    verb: 'play',
    label: 'Play'
  });
  assert.deepEqual(watchOverlayChallengeAction(read(busyWatchable)), {
    intent: 'next',
    verb: 'play',
    label: 'Play next'
  });
  for (const joinable of [
    { state: 'busy-watchable', label: '', mode: 'watch' },
    { state: 'busy-watchable', label: '', mode: 'room' },
    { state: 'open', label: '', mode: 'room', dropIn: true },
    { state: 'open', label: '', mode: 'room', watchable: true },
    { state: 'busy', label: '', mode: '1v1' }
  ]) {
    assert.equal(watchOverlayChallengeAction(read(joinable)), null, JSON.stringify(joinable));
  }
  assert.equal(watchOverlayChallengeAction(null), null);
});

test('the watched host: live presence first, the visit copy when unknown, nothing once they left', () => {
  const fallback = readJoinable(inApp(busyWatchable, 5)) as Joinable;
  assert.equal(watchedHostJoinable({ presence: undefined, buildId: 5, fallback }), fallback);
  assert.deepEqual(
    watchedHostJoinable({
      presence: { isOnline: true, activity: inApp(open1v1, 5) },
      buildId: 5,
      fallback
    }),
    readJoinable(inApp(open1v1, 5))
  );
  // Another app, offline, or no activity: no Challenge.
  assert.equal(
    watchedHostJoinable({
      presence: { isOnline: true, activity: inApp(open1v1, 6) },
      buildId: 5,
      fallback
    }),
    null
  );
  assert.equal(
    watchedHostJoinable({
      presence: { isOnline: false, activity: inApp(open1v1, 5) },
      buildId: 5,
      fallback
    }),
    null
  );
  assert.equal(
    watchedHostJoinable({ presence: { isOnline: true }, buildId: 5, fallback }),
    null
  );
});

const watchVisit: SocialVisit = {
  host,
  status: 'watch',
  walkupId: null,
  joinable: readJoinable(inApp(openWatchable1v1, 5)),
  appTitle: 'In the Ring',
  roomKey: 'ring-abc'
};

test('a Watch seat is bound to the original visit and can return from a cancelled picker', () => {
  let now = 10000;
  const store = createSocialWalkupStore({ now: () => now });
  const events: any[] = [];
  const joinable = readJoinable(inApp({ state: 'open', mode: 'room', dropIn: true, watchable: true }));
  const visit = { ...watchVisit, joinable };
  const binding = {
    sessionId: 'viewer-1', visit, isCurrent: () => true,
    deliver(event: any) { events.push(event); return true; }
  };
  const reply = {
    status: 'drop-in', fromWatch: true, mode: 'room', host, joinable,
    matchKey: 'server-retry', roomKey: 'player-room'
  };
  assert.equal(store.setWatchSession(5, binding, 'watching'), false);
  store.setVisit(5, visit);
  assert.ok(store.setWatchSession(5, binding, 'watching'));
  const first = store.get(5).watchSeat!;
  for (const invalid of [
    { roomKey: visit.roomKey }, { roomKey: '' }, { fromWatch: undefined },
    { host: { id: 999 } }, { joinable: busyWatchable }, { matchKey: '' }
  ]) assert.equal(store.deliverWatchJoin(5, first, { ...reply, ...invalid }), false);
  assert.equal(events.length, 0);
  assert.ok(store.deliverWatchJoin(5, first, reply));
  assert.equal(store.deliverWatchJoin(5, first, reply), false);
  assert.equal(store.get(5).match, null); // no social:state replay into a reload
  assert.equal(store.get(5).visit, visit);
  const pending = store.get(5).watchSeat!;
  assert.equal(store.deliverWatchJoin(5, pending, reply), false);
  now = pending.pendingUntil!;
  store.expireWatchJoin(5, pending);
  assert.equal(store.get(5).watchSeat?.pendingUntil, undefined);
  assert.ok(store.deliverWatchJoin(5, store.get(5).watchSeat!, reply));
  assert.ok(store.setWatchSession(5, binding, 'parked'));
  assert.equal(store.get(5).visit, null);
  store.expireWatchJoin(5, pending);
  assert.equal(store.get(5).visit, null);
  assert.equal(store.setWatchSession(5, { ...binding, sessionId: 'other' }, 'watching'), false);
  assert.ok(store.setWatchSession(5, binding, 'watching'));
  assert.equal(store.get(5).visit, visit);
  assert.equal(store.deliverWatchJoin(5, first, reply), false);
  assert.ok(store.deliverWatchJoin(5, store.get(5).watchSeat!, reply));
  assert.equal(events.length, 3);
  assert.equal(events[0].watchSessionId, 'viewer-1');
  assert.doesNotMatch(JSON.stringify(events), /ring-abc/);
  assert.ok(store.setWatchSession(5, binding, 'left'));
  assert.equal(store.setWatchSession(5, binding, 'watching'), false);
  assert.equal(store.get(5).watchSeat, undefined);
});

test('a disconnected, replaced or signed-out watcher cannot revive an old visit', () => {
  const store = createSocialWalkupStore();
  const binding = { sessionId: 'viewer', visit: watchVisit, isCurrent: () => true, deliver: () => false };
  store.setVisit(5, watchVisit);
  assert.ok(store.setWatchSession(5, binding, 'watching'));
  store.forgetWatchSession(5, 'viewer');
  assert.equal(store.get(5).watchSeat, undefined);
  assert.ok(store.setWatchSession(5, { ...binding, sessionId: 'reconnected' }, 'watching'));
  assert.equal(store.setWatchSession(5, binding, 'left'), false);
  store.setVisit(5, { ...watchVisit });
  assert.equal(store.setWatchSession(5, binding, 'watching'), false);
  store.reset();
  assert.equal(store.setWatchSession(5, binding, 'watching'), false);
});

test('challenging while watching: a sent challenge keeps the watch to go back to', () => {
  const now = 1_000_000;
  const result = inPlaceWalkupResult({
    previous: watchVisit,
    host,
    intent: 'play',
    outcome: {
      status: 'waiting',
      directChallenge: true,
      host,
      joinable: open1v1,
      walkup: { id: 'w1', ttlMs: 45_000, expiresAt: now + 45_000 }
    },
    now
  });
  assert.ok(result.kind === 'visit');
  assert.equal(result.outcome, 'waiting');
  const visit = result.visit;
  assert.equal(visit.status, 'waiting');
  assert.equal(visit.directChallenge, true);
  assert.equal(visit.watchingWhileWaiting, true);
  assert.equal(visit.watchRoomKey, 'ring-abc');
  assert.equal(visit.appTitle, 'In the Ring');
  assert.equal(visit.walkupId, 'w1');
  assert.equal(visit.localExpiresAt, now + 45_000);
  assert.equal(visitLine(visit), 'Challenge sent to jaden15');

  // Cancelled / declined / timed out: back to the same watch, same room.
  assert.deepEqual(returnToWatchVisit({ ...visit, status: 'declined' }), {
    host,
    status: 'watch',
    walkupId: null,
    joinable: open1v1,
    appTitle: 'In the Ring',
    roomKey: 'ring-abc'
  });
  // A walk-up not sent while watching has nothing to go back to.
  assert.equal(returnToWatchVisit({ ...visit, watchingWhileWaiting: undefined }), null);
  assert.equal(returnToWatchVisit(null), null);
});

test('challenging while watching: Play next queues without leaving the watch', () => {
  const busyVisit: SocialVisit = { ...watchVisit, joinable: readJoinable(inApp(busyWatchable)) };
  const result = inPlaceWalkupResult({
    previous: busyVisit,
    host,
    intent: 'next',
    outcome: {
      status: 'waiting',
      host,
      joinable: busyWatchable,
      walkup: { id: 'w2', queuePosition: 1, expiresAt: 9e12 }
    },
    now: 5
  });
  assert.ok(result.kind === 'visit');
  assert.equal(result.visit.directChallenge, undefined);
  assert.equal(result.visit.watchingWhileWaiting, true);
  assert.equal(visitLine(result.visit), "You're next · jaden15 is finishing up");
});

test('challenging while watching: cooldown or unavailable is only a toast; the watch visit stays', () => {
  const store = createSocialWalkupStore({ now: () => 1 });
  store.setVisit(5, watchVisit);
  for (const [outcome, message] of [
    [
      { status: 'later', host, joinable: open1v1 },
      'Give jaden15 a moment before challenging again.'
    ],
    [
      { status: 'unavailable', host, joinable: null },
      "jaden15 isn't available to challenge right now."
    ],
    [null, "jaden15 isn't available to challenge right now."],
    // A waiting answer about someone else is not ours.
    [
      { status: 'waiting', host: { ...host, id: 99 }, joinable: open1v1 },
      "jaden15 isn't available to challenge right now."
    ]
  ] as const) {
    const result = inPlaceWalkupResult({
      previous: store.get(5).visit,
      host,
      intent: 'play',
      outcome,
      now: 2
    });
    assert.ok(result.kind === 'toast');
    assert.equal(result.message, message);
  }
  // Nothing above touched the store: the watch (and its room) is intact.
  assert.equal(store.get(5).visit, watchVisit);
  const later = inPlaceWalkupResult({
    previous: watchVisit,
    host,
    intent: 'next',
    outcome: { status: 'later', host, joinable: busyWatchable },
    now: 2
  });
  assert.ok(later.kind === 'toast');
  assert.equal(later.outcome, 'later');
});

test('a challenge sent while watching becomes the active direct challenge, then a match', () => {
  const store = createSocialWalkupStore({ now: () => 10 });
  store.setVisit(5, watchVisit);
  const result = inPlaceWalkupResult({
    previous: watchVisit,
    host,
    intent: 'play',
    outcome: {
      status: 'waiting',
      directChallenge: true,
      host,
      joinable: open1v1,
      walkup: { id: 'w3', ttlMs: 45_000 }
    },
    now: 10
  });
  assert.ok(result.kind === 'visit');
  store.setVisit(5, result.visit);
  assert.equal(store.getActiveDirectChallenge()?.buildId, 5);
  store.apply({ type: 'matchReady', buildId: 5, matchKey: 'm1', mode: '1v1', host });
  assert.equal(store.get(5).visit?.status, 'matched');
  assert.equal(store.get(5).match?.matchKey, 'm1');
  // A late "released" for the walk-up, after going back to watching, is
  // ignored (the watch visit has no walkupId).
  store.setVisit(5, returnToWatchVisit({ ...result.visit, status: 'declined' }));
  store.apply({ type: 'released', buildId: 5, walkupId: 'w3', declined: true });
  assert.equal(store.get(5).visit?.status, 'watch');
});

// ---- Gate 2 fixes ----------------------------------------------------------

const waitingFromWatch = (walkupId = 'w9'): SocialVisit => {
  const result = inPlaceWalkupResult({
    previous: watchVisit,
    host,
    intent: 'play',
    outcome: {
      status: 'waiting',
      directChallenge: true,
      host,
      joinable: open1v1,
      walkup: { id: walkupId, ttlMs: 45_000 }
    },
    now: 1
  });
  assert.ok(result.kind === 'visit');
  return result.visit;
};

test('late waiting answer: shown only while still watching in the app as the same member', () => {
  const base = {
    sameViewer: true,
    onAppRoute: true,
    before: watchVisit,
    current: watchVisit,
    hostId: host.id,
    release: null
  };
  assert.equal(reconcileInPlaceWalkup(base), 'apply');
  // signed out / another account meanwhile
  assert.equal(reconcileInPlaceWalkup({ ...base, sameViewer: false }), 'drop');
  // left /app/:buildId before the answer: take the walk-up back
  assert.equal(reconcileInPlaceWalkup({ ...base, onAppRoute: false }), 'withdraw');
  // the app's state was cleared (left and came back) or the watch moved on
  assert.equal(reconcileInPlaceWalkup({ ...base, current: null }), 'withdraw');
  assert.equal(
    reconcileInPlaceWalkup({
      ...base,
      current: { ...watchVisit, host: { ...host, id: 99 } }
    }),
    'withdraw'
  );
  // a decline beat the HTTP answer over the socket
  assert.equal(reconcileInPlaceWalkup({ ...base, release: 'declined' }), 'ended');
});

test('late waiting answer never overwrites matched / declined or drops the match', () => {
  const store = createSocialWalkupStore({ now: () => 5 });
  store.setVisit(5, watchVisit);
  const before = store.get(5).visit;
  // matchReady arrives before walkUpToMember resolves
  store.apply({ type: 'matchReady', buildId: 5, matchKey: 'm7', mode: '1v1', host });
  const current = store.get(5).visit;
  assert.equal(current?.status, 'matched');
  assert.equal(
    reconcileInPlaceWalkup({
      sameViewer: true,
      onAppRoute: true,
      before,
      current,
      hostId: host.id,
      release: null
    }),
    'keep'
  );
  assert.equal(store.get(5).match?.matchKey, 'm7');
  // a cancelled match (matchCancelled) also moved it on: keep
  store.apply({ type: 'matchCancelled', buildId: 5, matchKey: 'm7' });
  assert.equal(
    reconcileInPlaceWalkup({
      sameViewer: true,
      onAppRoute: true,
      before,
      current: store.get(5).visit,
      hostId: host.id,
      release: null
    }),
    'keep'
  );
});

test('a release for a walk-up the page has not heard back about is remembered once', () => {
  let clock = 100;
  const store = createSocialWalkupStore({ now: () => clock });
  store.setVisit(5, watchVisit);
  store.apply({ type: 'released', buildId: 5, walkupId: 'w9', declined: true });
  // the watch visit is untouched (no walkupId yet)
  assert.equal(store.get(5).visit?.status, 'watch');
  assert.equal(store.takeRecentRelease('w9'), 'declined');
  assert.equal(store.takeRecentRelease('w9'), null);
  store.apply({ type: 'released', buildId: 5, walkupId: 'w10', timedOut: true });
  clock += 3 * 60_000;
  assert.equal(store.takeRecentRelease('w10'), null);
  // a reset (another member) bumps the generation and forgets them
  const generation = store.getGeneration();
  store.apply({ type: 'released', buildId: 5, walkupId: 'w11' });
  store.reset();
  assert.equal(store.getGeneration(), generation + 1);
  assert.equal(store.takeRecentRelease('w11'), null);
});

test('cancel guard: socket hook and app bridge agree, in either order', () => {
  const store = createSocialWalkupStore({ now: () => 50 });
  const waiting = waitingFromWatch();
  store.setVisit(5, waiting);
  const event = { type: 'matchReady', buildId: 5, matchKey: 'm2', mode: '1v1', host };
  // still waiting, nothing cancelled: the match goes through
  assert.equal(store.shouldDropMatchReady(event), false);
  // Cancel tapped: the withdrawal is still on its way (cancelling)
  store.setVisit(5, { ...waiting, cancelling: true });
  store.noteChallengeCancelled(5, host.id);
  // the bridge hears it first, then the socket hook: both drop it
  assert.equal(store.shouldDropMatchReady(event), true);
  assert.equal(store.shouldDropMatchReady(event), true);
  // a host-side, drop-in, or other match is never dropped
  assert.equal(store.shouldDropMatchReady({ ...event, matchKey: 'm3', role: 'host' }), false);
  assert.equal(
    store.shouldDropMatchReady({ ...event, matchKey: 'm4', dropIn: true, roomKey: 'r' }),
    false
  );
  // the note was spent: a later fresh match for a new challenge goes through
  assert.equal(store.shouldDropMatchReady({ ...event, matchKey: 'm5' }), false);
});

test('cancel guard: after cancel the visit is back to watching and a racing match is dropped', () => {
  const store = createSocialWalkupStore({ now: () => 60 });
  const waiting = waitingFromWatch();
  store.setVisit(5, waiting);
  store.noteChallengeCancelled(5, host.id);
  store.setVisit(5, returnToWatchVisit(waiting));
  const event = { type: 'matchReady', buildId: 5, matchKey: 'm6', mode: '1v1', host };
  assert.equal(store.shouldDropMatchReady(event), true);
  assert.equal(store.get(5).visit?.status, 'watch');
  assert.equal(store.get(5).match, null);
});

test('a failed withdrawal keeps the challenge unless the guard already ended it', () => {
  const store = createSocialWalkupStore({ now: () => 70 });
  const waiting = waitingFromWatch();
  store.setVisit(5, { ...waiting, cancelling: true });
  store.noteChallengeCancelled(5, host.id);
  // nothing dropped: the cancel is forgotten, the challenge stays
  assert.equal(store.forgetChallengeCancelled(5, host.id), true);
  store.setVisit(5, waiting);
  assert.equal(
    store.shouldDropMatchReady({ type: 'matchReady', buildId: 5, matchKey: 'm8', host }),
    false
  );
  // dropped a match while cancelling: the challenge did end
  store.setVisit(5, { ...waiting, cancelling: true });
  store.noteChallengeCancelled(5, host.id);
  assert.equal(
    store.shouldDropMatchReady({ type: 'matchReady', buildId: 5, matchKey: 'm9', host }),
    true
  );
  assert.equal(store.forgetChallengeCancelled(5, host.id), false);
});

test('a cancelling visit keeps its pending cancel (setVisit does not clear it)', () => {
  const store = createSocialWalkupStore({ now: () => 80 });
  const waiting = waitingFromWatch();
  store.setVisit(5, waiting);
  store.noteChallengeCancelled(5, host.id);
  store.setVisit(5, { ...waiting, cancelling: true });
  assert.equal(store.forgetChallengeCancelled(5, host.id), true);
});

test('Watch bar: a fade gives way when Challenge comes on offer; a × stays closed', () => {
  const key = '11:watch';
  // faded while the host was busy (nothing to offer)
  assert.equal(
    visitNoteShown({ visitKey: key, expiredFor: key, dismissedFor: '', pinned: false }),
    false
  );
  // the host is open (or busy-watchable in a queue mode) again: back
  assert.equal(
    visitNoteShown({ visitKey: key, expiredFor: key, dismissedFor: '', pinned: true }),
    true
  );
  // closed with ×: stays closed even with Challenge on offer
  assert.equal(
    visitNoteShown({ visitKey: key, expiredFor: '', dismissedFor: key, pinned: true }),
    false
  );
  // a different visit after a × shows
  assert.equal(
    visitNoteShown({
      visitKey: '11:waiting',
      expiredFor: '',
      dismissedFor: key,
      pinned: false
    }),
    true
  );
  assert.equal(
    visitNoteShown({ visitKey: '', expiredFor: '', dismissedFor: '', pinned: true }),
    false
  );
});

test('Live now: the main button reports its own picker, Watch included', () => {
  // primary says Watch and its picker is open
  assert.equal(
    primaryPickerExpanded({ pickerOpen: true, pickerVerb: 'watch', primaryVerb: 'watch' }),
    true
  );
  // primary says Challenge, the separate Watch picker is open
  assert.equal(
    primaryPickerExpanded({
      pickerOpen: true,
      pickerVerb: 'watch',
      primaryVerb: 'challenge'
    }),
    false
  );
  assert.equal(
    primaryPickerExpanded({
      pickerOpen: true,
      pickerVerb: 'challenge',
      primaryVerb: 'challenge'
    }),
    true
  );
  assert.equal(
    primaryPickerExpanded({ pickerOpen: false, pickerVerb: null, primaryVerb: 'watch' }),
    false
  );
});

test('Live now picker: arrows go row to row on dual-action rows, keeping the column', () => {
  const rows = [['c1', 'w1'], ['c2'], ['c3', 'w3'], []];
  assert.equal(pickerArrowTarget({ rows, active: 'c1', step: 1 }), 'c2');
  // from Watch, down to a row without Watch: its only button
  assert.equal(pickerArrowTarget({ rows, active: 'w1', step: 1 }), 'c2');
  // down again: Challenge (column 0)
  assert.equal(pickerArrowTarget({ rows, active: 'c2', step: 1 }), 'c3');
  assert.equal(pickerArrowTarget({ rows, active: 'w3', step: -1 }), 'c2');
  // the last row with a button stays put; empty rows are skipped
  assert.equal(pickerArrowTarget({ rows, active: 'w3', step: 1 }), 'w3');
  assert.equal(pickerArrowTarget({ rows, active: 'c1', step: -1 }), 'c1');
  // from outside the rows
  assert.equal(pickerArrowTarget({ rows, active: null, step: 1 }), 'c1');
  assert.equal(pickerArrowTarget({ rows, active: null, step: -1 }), 'c3');
  assert.equal(pickerArrowTarget({ rows: [[]], active: null, step: 1 }), null);
});

test('only an explicit in-place Join permits a player seat while watching', () => {
  for (const verb of ['join', 'play', 'challenge', 'watch'] as const) {
    assert.equal(walkUpRequestOptions({ stayInPlace: true, verb }).dropIn, verb === 'join');
  }
});

test('in-place challenge requests are queue-only (dropIn: false)', () => {
  assert.deepEqual(walkUpRequestOptions({ stayInPlace: true }), {
    dropIn: false,
    directChallenge: true
  });
  assert.deepEqual(walkUpRequestOptions({ stayInPlace: false }), {
    dropIn: true,
    directChallenge: true
  });
});

test('in place: a drop-in answer is handled as a join, not a silent toast', () => {
  const result = inPlaceWalkupResult({
    previous: watchVisit,
    host,
    intent: 'play',
    outcome: { status: 'drop-in', host, matchKey: 'mk', roomKey: 'room-1' },
    now: 1
  });
  assert.equal(result.kind, 'drop-in');
});

// ---- runtime iframe focus ----------------------------------------------------

const fakeElement = (matches: string[], extra: Record<string, any> = {}) => ({
  ...extra,
  closest: (selector: string) =>
    selector
      .split(',')
      .map((part) => part.trim())
      .some((part) => matches.includes(part))
      ? {}
      : null
});

test('runtime frame focus: only when nobody is typing or in a modal / drawer', () => {
  assert.equal(canAutoFocusRuntimeFrame({ activeElement: null }), true);
  // body, or the Challenge button just pressed
  assert.equal(canAutoFocusRuntimeFrame({ activeElement: fakeElement([]) }), true);
  for (const field of ['input', 'textarea', 'select', '[contenteditable="true"]']) {
    assert.equal(
      canAutoFocusRuntimeFrame({ activeElement: fakeElement([field]) }),
      false,
      field
    );
  }
  assert.equal(
    canAutoFocusRuntimeFrame({ activeElement: fakeElement([], { isContentEditable: true }) }),
    false
  );
  assert.equal(
    canAutoFocusRuntimeFrame({ activeElement: fakeElement(['[role="dialog"]']) }),
    false
  );
  assert.equal(
    canAutoFocusRuntimeFrame({ activeElement: fakeElement(['[aria-modal="true"]']) }),
    false
  );
  assert.equal(
    canAutoFocusRuntimeFrame({ activeElement: fakeElement(['[data-drawer]']) }),
    false
  );
  // any Twinkle modal open
  assert.equal(
    canAutoFocusRuntimeFrame({ activeElement: null, openModalCount: 1 }),
    false
  );
});

test('runtime frame focus: social match launch targets get a key, others none', () => {
  const target = (status: string, extra: Record<string, any> = {}) => ({
    source: 'social',
    buildId: 1340,
    target: { kind: 'social', hostUserId: 11, status, ...extra }
  });
  assert.equal(
    socialLaunchFocusKey(target('accepted', { matchKey: 'm1' })),
    'accepted:11:m1'
  );
  assert.equal(
    socialLaunchFocusKey(target('drop-in', { matchKey: 'm2' })),
    'drop-in:11:m2'
  );
  const a = 'a'.repeat(32);
  const b = 'b'.repeat(32);
  assert.equal(isJoinAttemptId(a), true);
  assert.equal(isJoinAttemptId('not-an-id'), false);
  assert.notEqual(
    socialLaunchFocusKey(target('drop-in', { matchKey: 'm2', joinAttemptId: a })),
    socialLaunchFocusKey(target('drop-in', { matchKey: 'm2', joinAttemptId: b }))
  );
  assert.equal(
    socialLaunchFocusKey(target('accepted', { matchKey: 'm1', joinAttemptId: a })),
    'accepted:11:m1'
  );
  const store = createSocialWalkupStore();
  const room = { type: 'matchReady', buildId: 5, mode: 'room', dropIn: true, roomKey: 'seat', host, matchKey: 'm2' };
  store.deliver({ ...room, joinAttemptId: b });
  assert.equal(store.get(5).match?.joinAttemptId, b);
  store.deliver({ ...room, joinAttemptId: 'malformed' });
  assert.equal(store.get(5).match?.joinAttemptId, undefined);
  assert.equal(socialLaunchFocusKey(target('matched')), 'matched:11:');
  // a new match is a new key (focus again)
  assert.notEqual(
    socialLaunchFocusKey(target('accepted', { matchKey: 'm1' })),
    socialLaunchFocusKey(target('accepted', { matchKey: 'm3' }))
  );
  assert.equal(socialLaunchFocusKey(target('waiting')), null);
  assert.equal(socialLaunchFocusKey(target('watch')), null);
  assert.equal(socialLaunchFocusKey({ source: 'notification', target: {} }), null);
  assert.equal(socialLaunchFocusKey(null), null);
});

test('Join and Watch use distinct keys, profile actions and Live now intents', () => {
  const room = { state: 'open', mode: 'room', label: 'Walking the Citadel' };
  const offer = { ...room, roomKey: 'player-seat', watchRoomKey: 'audience' };
  assert.deepEqual(readOwnJoinable(offer), offer);
  assert.equal(readOwnJoinable({ ...offer, watchRoomKey: offer.roomKey })?.watchRoomKey, undefined);
  const presence = { ...room, dropIn: true, watchable: true };
  const joinable = readJoinable(inApp({ ...offer, ...presence }))!;
  assert.deepEqual(joinable, presence);
  assert.deepEqual(joinActions({ joinable, username: 'Ash', appTitle: 'Dark Citadel' }), [
    { intent: 'play', label: 'Join Ash in Dark Citadel' },
    { intent: 'watch', label: 'Watch' }
  ]);
  const [row] = group(statusOf(member(11, inApp(presence))));
  assert.equal(rowVerb(row), 'join');
  const play = liveNowRowChoice(row);
  assert.ok(play.kind === 'walk');
  assert.equal(play.intent, 'play');
  const watch = liveNowRowWatchChoice(row);
  assert.ok(watch.kind === 'walk');
  assert.equal(watch.intent, 'watch');
  const [closed] = group(statusOf(member(11, inApp({ ...room, dropIn: true }))));
  assert.equal(liveNowTapChoice('watch', closed).kind, 'gone');
});

test('Live now keeps a full watch-only room reachable next to a Join-only room', () => {
  const [row] = group(
    statusOf(
      member(11, inApp({ state: 'open', mode: 'room', dropIn: true, label: '' })),
      member(12, inApp({ state: 'busy-watchable', mode: 'watch', label: '' }))
    )
  );
  const join = liveNowRowChoice(row);
  const watch = liveNowRowWatchChoice(row);
  assert.ok(join.kind === 'walk' && join.intent === 'play');
  assert.equal(join.member.id, 11);
  assert.ok(watch.kind === 'walk');
  assert.equal(watch.member.id, 12);
});
