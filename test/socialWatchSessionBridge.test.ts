import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { transformSync } from 'esbuild';
import { isForegroundOnlyPreviewRequestType } from '../src/containers/Build/PreviewPanel/helpers/previewRequestPolicy';
import { createSocialWalkupStore, type SocialVisit } from '../src/helpers/socialWalkups';

// Run the same world binding and message case as the published frame.
// The SDK and Watch bar have their own tests. This checks the boundary
// between them, including the actual destination of an authorized Join.
const source = readFileSync(
  new URL('../src/containers/Build/PreviewPanel/hooks/useHostBridge.ts', import.meta.url),
  'utf8'
);
function between(start: string, end: string) {
  const i = source.indexOf(start);
  const j = source.indexOf(end, i);
  assert.ok(i !== -1 && j > i);
  return source.slice(i, j);
}
const track = between('    function trackWorldSession(', '    function leaveWorldSessionsForWindow(');
const acknowledge = between("          case 'social:watch-session':", "          case 'social:set-joinable':");
const fixture = new Function('socialWalkupStore', 'frame', 'ctx',
  transformSync([
    'const activeWorldSessions = new Map(), activeBuild = { id: 5 }, userId = 7, fromTargetWindow = true;',
    "const previewMessageNonce = 'first', sourceFrame = 'primary', messageTargetFrameRef = ctx.frame;",
    'const previewHostVisibleRef = ctx.visible, previewAuth = { userIdRef: ctx.user, buildRef: ctx.build };',
    'const isSocialAvailable = () => ctx.available, normalizeBuildRuntimeWorldKey = value => value;',
    "const getMessageTargetBridgeForWindow = () => ({ previewNonce: ctx.nonce, targetOrigin: 'https://app.test' });",
    'const rtcTransport = { closeSession() {} };',
    track,
    'function report(payload, sourceWindow = frame) {',
    "  let response; switch ('social:watch-session') {",
    acknowledge,
    '  } return response.applied;',
    '}',
    'return { trackWorldSession, forgetWorldSession, report };'
  ].join('\n'), { loader: 'ts' }).code
);

function setup(now = Date.now) {
  const store = createSocialWalkupStore({ now });
  const posted: any[] = [];
  const frame = { postMessage: (...args: any[]) => posted.push(args) };
  const ctx = {
    visible: { current: true }, user: { current: 7 }, available: true, nonce: 'first',
    frame: { current: 'primary' }, build: { current: { id: 5 } }
  };
  const host = { id: 10, username: 'Vale', profilePicUrl: null };
  const joinable = { state: 'open' as const, mode: 'room', label: '', watchable: true, dropIn: true };
  const visit: SocialVisit = { status: 'watch', host, joinable, roomKey: 'view', walkupId: null };
  store.setVisit(5, visit);
  const binding = fixture(store, frame, ctx);
  const update = { sessionId: 'sid', hostUserId: host.id, state: 'watching' };
  const track = (custom = {}) => binding.trackWorldSession({
    buildId: 5, sourceWindow: frame, watchVisit: visit,
    response: { session: { sessionId: 'sid', buildId: 5, userId: 7, roomKey: 'view', ...custom } }
  });
  const deliver = () => store.deliverWatchJoin(5, store.get(5).watchSeat!, {
    status: 'drop-in', mode: 'room', fromWatch: true, host, joinable,
    matchKey: 'match', roomKey: 'seat'
  });
  return { store, posted, ctx, binding, update, track, deliver, visit };
}

test('only a matching server session, signed-in member, frame and original Watch may expose Join', () => {
  const { store, binding, update, track, ctx, visit } = setup();
  assert.equal(binding.report(update), false);
  for (const wrong of [{ buildId: 9 }, { userId: 8 }, { roomKey: 'other' }]) {
    track(wrong);
    assert.equal(binding.report(update), false);
  }
  track();
  ctx.available = false;
  assert.equal(binding.report(update), false);
  ctx.available = true;
  assert.equal(binding.report(update, {}), false);
  assert.equal(binding.report({ ...update, hostUserId: 99 }), false);
  assert.equal(binding.report({ ...update, state: 'open' }), false);
  store.setVisit(5, { ...visit });
  assert.equal(binding.report(update), false);
  assert.equal(store.get(5).watchSeat, undefined);
});

test('the authorized event goes only to the current visible frame and expires with its session', () => {
  const { store, binding, update, track, deliver, posted, ctx } = setup();
  track();
  assert.ok(binding.report(update));
  ctx.user.current = 9;
  assert.equal(deliver(), false);
  ctx.user.current = 7;
  ctx.visible.current = false;
  assert.equal(deliver(), false);
  ctx.visible.current = true;
  ctx.nonce = 'retired';
  assert.equal(deliver(), false);
  ctx.nonce = 'first';
  assert.ok(deliver());
  assert.equal(posted.length, 1);
  assert.equal(posted[0][1], 'https://app.test');
  assert.equal(posted[0][0].payload.watchSessionId, 'sid');
  assert.equal(posted[0][0].payload.watchJoinCount, 1);
  assert.ok(binding.report({ ...update, state: 'parked' }));
  assert.ok(binding.report(update));
  assert.ok(deliver());
  assert.equal(posted[1][0].payload.watchJoinCount, 2);
  binding.forgetWorldSession('sid');
  assert.equal(binding.report(update), false);
  assert.equal(store.get(5).watchSeat, undefined);
});

test('a covered viewer returns to the same live frame, with no delivery until visible', () => {
  const { store, binding, update, track, ctx, visit, deliver, posted } = setup();
  track();
  assert.ok(binding.report(update));
  ctx.visible.current = false;
  assert.ok(store.suspendWatch(5, 7));
  const original = store.get(5).watchSeat!;
  assert.equal(store.get(5).visit, visit);
  assert.equal(deliver(), false);
  assert.equal(store.suspendWatch(5, 8), null);
  for (const other of [
    { ...visit, roomKey: 'other' },
    { ...visit, host: { ...visit.host, id: 99 } },
    { ...visit, status: 'later' as const }
  ]) assert.equal(store.renewWatch(5, original, other), false);
  const fresh = { ...visit, appTitle: 'Again' };
  assert.ok(store.renewWatch(5, original, fresh));
  assert.equal(store.renewWatch(5, original, { ...visit }), false);
  assert.equal(store.get(5).visit, fresh);
  assert.equal(deliver(), false);
  ctx.visible.current = true;
  assert.ok(deliver());
  assert.equal(posted.length, 1);
  // The original frame remains the only source of lifecycle updates.
  ctx.visible.current = false;
  assert.equal(isForegroundOnlyPreviewRequestType('social:watch-session'), false);
  assert.equal(isForegroundOnlyPreviewRequestType('social:accept'), true);
  assert.ok(binding.report({ ...update, state: 'parked' }));
  assert.ok(store.suspendWatch(5, 7));
  const parked = store.get(5).watchSeat!;
  const reselected = { ...visit };
  assert.ok(store.renewWatch(5, parked, reselected));
  ctx.visible.current = true;
  assert.equal(store.get(5).visit, null);
  assert.equal(deliver(), false);
  assert.ok(binding.report(update));
  assert.equal(store.get(5).visit, reselected);
  assert.ok(deliver());
  assert.equal(posted[1][0].payload.watchJoinCount, 2);
  ctx.visible.current = false;
  assert.ok(binding.report({ ...update, state: 'left' }));
  assert.equal(binding.report(update), false);
  assert.equal(store.get(5).visit, null);
});

test('covering or selecting Watch again during World.join retains only the pending room visit', () => {
  const { store, binding, update, track, ctx, visit, deliver } = setup();
  ctx.visible.current = false;
  assert.equal(store.suspendWatch(5, 7), visit);
  assert.equal(store.renewWatch(5, visit, { ...visit, roomKey: 'other' }), false);
  assert.ok(store.renewWatch(5, visit, { ...visit }));
  assert.equal(store.get(5).visit, visit);
  assert.equal(store.get(5).watchSeat, undefined);
  track();
  assert.ok(binding.report(update));
  assert.equal(deliver(), false);
  ctx.visible.current = true;
  assert.ok(deliver());
  for (const mode of ['1v1', 'queue']) {
    const legacy = { ...visit, joinable: { ...visit.joinable!, mode } };
    store.setVisit(5, legacy);
    assert.equal(store.suspendWatch(5, 7), null);
    assert.equal(store.renewWatch(5, legacy, { ...legacy }), false);
  }
});

test('a normal same-host drop-in may park and return, with no stale offer or expired ACK reviving a seat', () => {
  let now = 10000;
  const { store, binding, update, track, ctx, visit, deliver } = setup(() => now);
  track();
  assert.ok(binding.report(update));
  const ordinary = {
    type: 'matchReady', buildId: 5, mode: 'room', matchKey: 'join', host: visit.host,
    roomKey: 'players', dropIn: true
  };
  ctx.visible.current = false;
  assert.ok(store.suspendWatch(5, 7));
  store.deliver(ordinary);
  const pending = store.get(5).watchSeat!;
  assert.equal(store.get(5).visit, null);
  assert.equal(store.get(5).match?.matchKey, 'join');
  ctx.visible.current = true;
  assert.ok(binding.report({ ...update, state: 'parked' }));
  now = pending.pendingUntil!;
  store.expireWatchJoin(5, pending);
  assert.equal(store.get(5).visit, null);
  assert.equal(store.get(5).match, null);
  assert.ok(binding.report(update));
  assert.equal(store.get(5).visit, visit);
  store.deliver(ordinary);
  const missed = store.get(5).watchSeat!;
  now = missed.pendingUntil!;
  store.expireWatchJoin(5, missed);
  assert.equal(store.get(5).visit, visit);
  assert.ok(deliver());
  store.deliver(ordinary);
  assert.ok(binding.report({ ...update, state: 'parked' }));
  binding.forgetWorldSession('sid');
  assert.equal(binding.report(update), false);
  assert.equal(store.get(5).watchSeat, undefined);
  assert.equal(store.get(5).visit, null);
});

test('a different host, mode, or invalid room never inherits a spectator binding', () => {
  for (const change of [
    { host: { id: 11 } }, { mode: '1v1' }, { roomKey: 'view' }, { roomKey: '' },
    { role: 'host' }, { dropIn: false }
  ]) {
    const { store, binding, update, track, visit } = setup();
    track();
    assert.ok(binding.report(update));
    store.deliver({
      type: 'matchReady', buildId: 5, mode: 'room', matchKey: 'join',
      host: visit.host, roomKey: 'players', dropIn: true, ...change
    });
    assert.equal(store.get(5).watchSeat, undefined);
    assert.equal(binding.report({ ...update, state: 'parked' }), false);
  }
});

test('the covered seat cannot be renewed after a viewer, session, frame or visit replacement', () => {
  for (const replace of [
    ({ ctx }: ReturnType<typeof setup>) => { ctx.user.current = 8; },
    ({ ctx }: ReturnType<typeof setup>) => { ctx.nonce = 'different'; },
    ({ ctx }: ReturnType<typeof setup>) => { ctx.frame.current = 'secondary'; },
    ({ ctx }: ReturnType<typeof setup>) => { ctx.build.current.id = 99; },
    ({ ctx }: ReturnType<typeof setup>) => { ctx.available = false; },
    ({ binding }: ReturnType<typeof setup>) => binding.forgetWorldSession('sid'),
    ({ store, visit }: ReturnType<typeof setup>) => store.setVisit(5, { ...visit }),
    ({ store }: ReturnType<typeof setup>) => store.clear(5),
    ({ store }: ReturnType<typeof setup>) => store.reset()
  ]) {
    const f = setup();
    f.track();
    assert.ok(f.binding.report(f.update));
    const seat = f.store.get(5).watchSeat!;
    f.ctx.visible.current = false;
    assert.ok(f.store.suspendWatch(5, 7));
    replace(f);
    f.ctx.visible.current = true;
    assert.equal(f.store.renewWatch(5, seat, { ...f.visit }), false);
    assert.equal(f.binding.report(f.update), false);
    assert.equal(f.posted.length, 0);
  }
});
