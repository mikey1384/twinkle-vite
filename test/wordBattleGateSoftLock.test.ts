import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  MAX_PREPARE_POLL_TRIES,
  canSkipWakeGate,
  nextPreparePollDecision
} from '../src/containers/Chat/Body/Collect/Vocabulary/WordBattle/wake';

test('canSkipWakeGate hides skip affordance at !ready && peek, unavailable, failed, pastLimit, and awake', () => {
  // While preparing (not ready), sleep and stir advance to the next stage, so skip works.
  assert.equal(
    canSkipWakeGate({
      hasState: true,
      ready: false,
      stage: 'sleep',
      failed: false,
      unavailable: false,
      pastLimit: false
    }),
    true
  );
  assert.equal(
    canSkipWakeGate({
      hasState: true,
      ready: false,
      stage: 'stir',
      failed: false,
      unavailable: false,
      pastLimit: false
    }),
    true
  );
  // At peek before ready, advance() is a no-op -> must NOT show "tap to skip".
  assert.equal(
    canSkipWakeGate({
      hasState: true,
      ready: false,
      stage: 'peek',
      failed: false,
      unavailable: false,
      pastLimit: false
    }),
    false
  );
  // Once ready, peek and yawn can skip forward toward awake.
  assert.equal(
    canSkipWakeGate({
      hasState: true,
      ready: true,
      stage: 'peek',
      failed: false,
      unavailable: false,
      pastLimit: false
    }),
    true
  );
  assert.equal(
    canSkipWakeGate({
      hasState: true,
      ready: true,
      stage: 'yawn',
      failed: false,
      unavailable: false,
      pastLimit: false
    }),
    true
  );
  // Unavailable, failed, pastLimit, missing state, or awake are never skippable.
  assert.equal(
    canSkipWakeGate({
      hasState: true,
      ready: false,
      stage: 'sleep',
      failed: false,
      unavailable: true,
      pastLimit: false
    }),
    false
  );
  assert.equal(
    canSkipWakeGate({
      hasState: true,
      ready: false,
      stage: 'sleep',
      failed: true,
      unavailable: false,
      pastLimit: false
    }),
    false
  );
  assert.equal(
    canSkipWakeGate({
      hasState: false,
      ready: false,
      stage: 'sleep',
      failed: false,
      unavailable: false,
      pastLimit: false
    }),
    false
  );
  assert.equal(
    canSkipWakeGate({
      hasState: true,
      ready: true,
      stage: 'awake',
      failed: false,
      unavailable: false,
      pastLimit: false
    }),
    false
  );
  assert.equal(
    canSkipWakeGate({
      hasState: true,
      ready: true,
      stage: 'sleep',
      failed: false,
      unavailable: false,
      pastLimit: true
    }),
    false
  );
});

test('nextPreparePollDecision transitions to fail once preparing polling exhausts MAX_PREPARE_POLL_TRIES', () => {
  assert.equal(MAX_PREPARE_POLL_TRIES, 60);
  assert.equal(nextPreparePollDecision({ status: 'preparing', tries: 0 }), 'poll');
  assert.equal(nextPreparePollDecision({ status: 'preparing', tries: 59 }), 'poll');
  assert.equal(nextPreparePollDecision({ status: 'preparing', tries: 60 }), 'fail');
  assert.equal(nextPreparePollDecision({ status: 'preparing', tries: 61 }), 'fail');
  assert.equal(nextPreparePollDecision({ status: 'unavailable', tries: 0 }), 'stop');
  assert.equal(nextPreparePollDecision({ status: 'ready', tries: 0 }), 'stop');
  assert.equal(nextPreparePollDecision({ status: 'off', tries: 0 }), 'stop');
});

test('WordBattleGate wires unavailable state, preparing poll exhaustion, and canSkipWakeGate cleanly', () => {
  const repoRoot = fileURLToPath(new URL('..', import.meta.url));
  const source = readFileSync(
    path.join(repoRoot, 'src/containers/Chat/Body/Collect/Vocabulary/WordBattle/index.tsx'),
    'utf8'
  );
  // Unavailable / off states stop wake animation, show calm copy, and omit Shh... / tap to skip.
  assert.match(source, /const unavailable = state\?\.status === 'unavailable' \|\| state\?\.status === 'off';/);
  assert.match(source, /stopped:\s*failed \|\| unavailable \|\| !state/);
  assert.match(source, /No battle available for this word right now\./);
  assert.match(source, /\{unavailable \? null : failed \?/);
  // Polling exhaustion transitions cleanly into failed state with Retry button.
  assert.match(source, /const pollDecision = nextPreparePollDecision\(/);
  assert.match(source, /else if \(pollDecision === 'fail'\)\s*\{\s*setFailed\(true\);/);
  assert.match(source, />\s*Try again\s*</);
  // skippable delegates to canSkipWakeGate (hiding tap to skip at !ready && stage === 'peek').
  assert.match(source, /const skippable = canSkipWakeGate\(/);
  assert.match(source, /tabIndex=\{skippable \? 0 : undefined\}/);
  assert.match(source, /role=\{skippable \? 'button' : undefined\}/);
  assert.match(source, /onClick=\{skippable \? advance : undefined\}/);
});
