import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorldBridgeReporter } from '../src/containers/Build/PreviewPanel/helpers/worldBridgeReports.ts';

function harness() {
  let at = 0;
  let connected = true;
  let timers: Array<{ at: number; run: () => void }> = [];
  const sent: Array<any> = [];
  const report = createWorldBridgeReporter({
    emit: (data) => sent.push({ at, ...data }),
    isConnected: () => connected,
    now: () => at,
    schedule: (run, ms) => timers.push({ at: at + ms, run })
  });
  return {
    report,
    sent,
    setConnected: (value: boolean) => (connected = value),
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

test('different failures stay apart, five at most per batch', () => {
  const h = harness();
  for (let i = 0; i < 12; i += 1) h.report(drop(`world:${i}`));
  h.advanceTo(1_000);
  assert.equal(h.sent.length, 5);
  h.advanceTo(21_000);
  assert.equal(h.sent.length, 12);
});

test('reports made offline wait, then still leave a few at a time', () => {
  const h = harness();
  h.setConnected(false);
  for (let i = 0; i < 12; i += 1) h.report(drop(`world:${i}`));
  h.advanceTo(25_000);
  assert.equal(h.sent.length, 0);
  h.setConnected(true);
  h.advanceTo(31_000);
  assert.equal(h.sent.length, 5);
});

test('one page sends 200 reports at most', () => {
  const h = harness();
  for (let i = 0; i < 400; i += 1) {
    h.report(drop(`world:${i}`));
    h.advanceTo((i + 1) * 10_000);
  }
  assert.equal(h.sent.length, 200);
});
