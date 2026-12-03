import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createLitePresenceReporter,
  LITE_ACTIVITY_HEARTBEAT_MS,
  LITE_INTERACTION_THROTTLE_MS
} from '../src/liteHost/presenceReporter';
import { TWINKLE_SOCKET_AUTH_READY_EVENT } from '../src/constants/socketEvents';
import { createSocialJoinableStore } from '../src/helpers/socialWalkups';
import { USER_ACTIVITY_INPUT_EVENT } from '../src/helpers/userActivity';

function createFakeTarget() {
  const listeners = new Map<string, Set<(event: any) => void>>();
  return {
    addEventListener(type: string, fn: any) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener(type: string, fn: any) {
      listeners.get(type)?.delete(fn);
    },
    dispatch(type: string, event: any = {}) {
      for (const fn of listeners.get(type) || []) {
        fn({ type, ...event });
      }
    }
  };
}

function createFakeSocket() {
  const emitted: Array<{ event: string; payload: any; ack?: any }> = [];
  const listeners = new Map<string, Set<(...args: any[]) => void>>();
  return {
    emitted,
    emit(event: string, payload?: any, ack?: any) {
      emitted.push({ event, payload, ack });
    },
    timeout() {
      return {
        emit(event: string, payload?: any, ack?: any) {
          emitted.push({ event, payload, ack });
        }
      };
    },
    on(event: string, fn: (...args: any[]) => void) {
      let set = listeners.get(event);
      if (!set) {
        set = new Set();
        listeners.set(event, set);
      }
      set.add(fn);
    },
    off(event: string, fn: (...args: any[]) => void) {
      listeners.get(event)?.delete(fn);
    },
    trigger(event: string, ...args: any[]) {
      for (const fn of listeners.get(event) || []) fn(...args);
    }
  };
}

test('LiteHost presence reporter emits app activity, joinable updates, throttled game-interaction, and clears cleanly', () => {
  let time = 100_000;
  let authReady = false;
  let walkupsAllowed = true;
  const win = createFakeTarget();
  const docTarget = createFakeTarget();
  const doc: any = {
    visibilityState: 'visible',
    addEventListener: docTarget.addEventListener,
    removeEventListener: docTarget.removeEventListener
  };
  const sock = createFakeSocket();
  const store = createSocialJoinableStore();
  let intervalFn: (() => void) | null = null;
  const timeouts: Array<{ fn: () => void; ms: number; cleared: boolean }> = [];

  const reporter = createLitePresenceReporter({
    buildId: 42,
    userId: 7,
    getWalkupsAllowed: () => walkupsAllowed,
    socket: sock as any,
    win: win as any,
    doc,
    store,
    isAuthReady: (uid) => authReady && uid === 7,
    now: () => time,
    scheduleTimeout: (fn, ms) => {
      const entry = { fn, ms, cleared: false };
      timeouts.push(entry);
      return entry as any;
    },
    cancelTimeout: (id: any) => {
      if (id) id.cleared = true;
    },
    scheduleInterval: (fn, ms) => {
      assert.equal(ms, LITE_ACTIVITY_HEARTBEAT_MS);
      intervalFn = fn;
      return 1 as any;
    },
    cancelInterval: () => {
      intervalFn = null;
    }
  });

  // Not auth-ready yet -> no emits yet
  assert.equal(sock.emitted.length, 0);

  // Cold-load interaction inside iframe before auth-ready is buffered
  win.dispatch(USER_ACTIVITY_INPUT_EVENT, { detail: { buildId: 42 } });
  assert.equal(sock.emitted.length, 0);

  // Wrong buildId input is ignored
  win.dispatch(USER_ACTIVITY_INPUT_EVENT, { detail: { buildId: 99 } });

  // Socket finishes binding -> flushes buffered game-interaction AND reports set_user_activity
  time += 1000;
  authReady = true;
  win.dispatch(TWINKLE_SOCKET_AUTH_READY_EVENT);
  assert.equal(sock.emitted.length, 2);
  assert.deepEqual(sock.emitted[0], {
    event: 'presence_user_action',
    payload: { type: 'game-interaction' },
    ack: undefined
  });
  assert.equal(sock.emitted[1].event, 'set_user_activity');
  assert.deepEqual(sock.emitted[1].payload, { kind: 'app', id: 42 });
  sock.emitted[1].ack?.(null, { ok: true });

  // Second interaction inside throttle window is suppressed
  time += 5000;
  win.dispatch('pointerdown', { isTrusted: true });
  assert.equal(sock.emitted.length, 2);

  // Untrusted input is always ignored even past throttle window
  time += LITE_INTERACTION_THROTTLE_MS;
  win.dispatch('pointerdown', { isTrusted: false });
  assert.equal(sock.emitted.length, 2);

  // Trusted interaction past throttle window emits game-interaction
  win.dispatch('keydown', { isTrusted: true });
  assert.equal(sock.emitted.length, 3);
  assert.deepEqual(sock.emitted[2].payload, { type: 'game-interaction' });

  // Twinkle.social.setJoinable publishes joinable state immediately
  store.set(42, { state: 'open', mode: 'room', label: 'Ready', roomKey: 'rk-1' });
  assert.equal(sock.emitted.length, 4);
  assert.deepEqual(sock.emitted[3].payload, {
    kind: 'app',
    id: 42,
    joinable: { state: 'open', mode: 'room', label: 'Ready', roomKey: 'rk-1' }
  });
  sock.emitted[3].ack?.(null, { ok: true });

  // Disabling walkupsAllowed strips joinable immediately
  walkupsAllowed = false;
  reporter.notifyPolicyChanged();
  assert.equal(sock.emitted.length, 5);
  assert.deepEqual(sock.emitted[4].payload, { kind: 'app', id: 42 });
  sock.emitted[4].ack?.(null, { ok: true });

  // Heartbeat emits while visible, skips while hidden
  intervalFn?.();
  assert.equal(sock.emitted.length, 6);
  sock.emitted[5].ack?.(null, { ok: true });
  doc.visibilityState = 'hidden';
  intervalFn?.();
  assert.equal(sock.emitted.length, 6);

  // Returning visible renews activity immediately
  doc.visibilityState = 'visible';
  docTarget.dispatch('visibilitychange');
  assert.equal(sock.emitted.length, 7);
  sock.emitted[6].ack?.(null, { ok: true });

  // online_acknowledged forces fresh report
  sock.trigger('online_acknowledged');
  assert.equal(sock.emitted.length, 8);
  sock.emitted[7].ack?.(null, { ok: true });

  // Failed ack schedules bounded retry
  sock.trigger('online_acknowledged');
  assert.equal(sock.emitted.length, 9);
  sock.emitted[8].ack?.(null, { ok: false, retryAfterMs: 2000 });
  assert.equal(timeouts.length, 1);
  assert.equal(timeouts[0].ms, 2000);
  timeouts[0].fn();
  assert.equal(sock.emitted.length, 10);

  // Disconnect resets interaction throttle so a freshly reconnected socket
  // re-qualifies immediately instead of stalling for 30 s
  sock.trigger('disconnect');
  authReady = false;
  time += 1000;
  win.dispatch(USER_ACTIVITY_INPUT_EVENT, { detail: { buildId: 42 } });
  authReady = true;
  win.dispatch(TWINKLE_SOCKET_AUTH_READY_EVENT);
  assert.deepEqual(sock.emitted[10], {
    event: 'presence_user_action',
    payload: { type: 'game-interaction' },
    ack: undefined
  });
  assert.equal(sock.emitted[11].event, 'set_user_activity');

  // Stop / sign-out clears activity with null
  reporter.stop();
  assert.equal(sock.emitted.at(-1)?.event, 'set_user_activity');
  assert.equal(sock.emitted.at(-1)?.payload, null);
});
