import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createReadTimes } from '../src/containers/Chat/Body/Collect/Vocabulary/WordBattle/readTimes';

test('times a meaning from showing to Next, leaves out hidden time, and sends each batch once', () => {
  let at = 1000;
  const times = createReadTimes(() => at);
  assert.equal(times.take(), null);
  times.show('r0');
  at += 400;
  times.show('r0');
  at += 300;
  times.done();
  times.show('w1');
  at += 1000;
  times.setHidden(true);
  at += 60000;
  times.setHidden(false);
  at += 500;
  times.done();
  times.done();
  assert.deepEqual(times.take(), { r0: 700, w1: 1500 });
  assert.equal(times.take(), null);
  // Left without Next: not a reading.
  times.show('l');
  at += 9000;
  times.drop('l');
  times.done();
  assert.equal(times.take(), null);
  // The word list adds up when it is scrolled back to, and the turn that won
  // the battle closing behind it changes nothing.
  times.show('end');
  at += 2000;
  times.drop('r2');
  times.done();
  times.show('end');
  at += 1000;
  times.done();
  assert.deepEqual(times.take(), { r0: 700, w1: 1500, end: 3000 });
});
