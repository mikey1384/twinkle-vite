import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorldBridgeReporter } from '../src/containers/Build/PreviewPanel/helpers/worldBridgeReports.ts';

function harness() {
  let at = 0;
  let connected = true;
  let timers: Array<{ at: number; run: () => void }> = [];
  let listeners: Array<() => void> = [];
  const sent: Array<any> = [];
  const report = createWorldBridgeReporter({
    emit: (data) => {
      if (data.messageType === 'world:broken') throw new Error('no');
      sent.push({ at, ...data });
    },
    isConnected: () => connected,
    onceConnected: (run) => listeners.push(run),
    now: () => at,
    schedule: (run, ms) => timers.push({ at: at + ms, run })
  });
  return {
    report,
    sent,
    pending: () => timers.length + listeners.length,
    setConnected(value: boolean) {
      connected = value;
      if (value) listeners.splice(0).forEach((run) => run());
    },
    advanceTo(target: number) {
      for (;;) {
        const next = timers
          .filter((timer) => timer.at <= target)
          .sort((a, b) => a.at - b.at)[0];
        if (!next) break;
        timers = timers.filter((timer) => timer !== next);
        at = next.at;
        next.run();
      }
      at = target;
    }
  };
}

const drop = (messageType = 'world:update-presence') => ({
  buildId: 363,
  worldKey: 'main',
  outcome: 'nonce_drop',
  stage: 'gate',
  messageType,
  hadNonce: true
});

test('a game failing 60 times a second sends a few counted reports', () => {
  const h = harness();
  for (let t = 0; t < 30_000; t += 1000 / 60) {
    h.advanceTo(t);
    h.report(drop());
  }
  h.advanceTo(60_000);
  assert.ok(h.sent.length <= 5);
  const total = h.sent.reduce((sum, item) => sum + item.repeatCount, 0);
  assert.equal(total, 1800);
});

test('the first failure leaves at once, the rest five at most per batch', () => {
  const h = harness();
  for (let i = 0; i < 12; i += 1) h.report(drop(`world:${i}`));
  assert.equal(h.sent.length, 1);
  h.advanceTo(10_000);
  assert.equal(h.sent.length, 6);
  h.advanceTo(30_000);
  assert.equal(h.sent.length, 12);
  assert.equal(h.pending(), 0);
});

test('offline, nothing runs until the connection is back', () => {
  const h = harness();
  h.setConnected(false);
  for (let i = 0; i < 12; i += 1) h.report(drop(`world:${i}`));
  assert.equal(h.pending(), 1);
  h.advanceTo(60_000);
  assert.equal(h.sent.length, 0);
  assert.equal(h.pending(), 1);
  h.setConnected(true);
  assert.equal(h.sent.length, 5);
});

test('one page sends 200 reports at most, then stops completely', () => {
  const h = harness();
  for (let i = 0; i < 400; i += 1) {
    h.report(drop(`world:${i}`));
    h.advanceTo((i + 1) * 10_000);
  }
  assert.equal(h.sent.length, 200);
  assert.equal(h.pending(), 0);
});

test('odd values from a game never throw and never merge', () => {
  const h = harness();
  const loop: any = {};
  loop.self = loop;
  h.report({ ...drop(), worldKey: loop });
  h.report({ ...drop(), worldKey: { toString: null, valueOf: null } });
  h.report({ ...drop(), worldKey: { id: 'a' } });
  h.report({ ...drop(), worldKey: 'a\nb', roomKey: 'c' });
  h.report({ ...drop(), worldKey: 'a', roomKey: 'b\nc' });
  h.advanceTo(10_000);
  assert.equal(h.sent.length, 4);
});

test('one report that cannot be sent does not hold back the others', () => {
  const h = harness();
  h.setConnected(false);
  h.report(drop('world:broken'));
  h.report(drop('world:1'));
  h.setConnected(true);
  assert.equal(h.sent.length, 1);
  assert.equal(h.pending(), 0);
});
