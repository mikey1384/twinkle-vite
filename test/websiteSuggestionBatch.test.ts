import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import {
  watchSuggestion,
  type Milestone
} from '../src/containers/Chat/Message/MessageBody/websiteSuggestionBatch';

type Row = Parameters<typeof watchSuggestion>[0];
const source = { messageId: 5, viewerId: 10, authorId: 3, text: 'Try this!' };
const sourceHash = createHash('sha256')
  .update(JSON.stringify([source.messageId, source.authorId, source.text]))
  .digest('hex');
const history: Milestone[] = [{ status: 'picked', createdAt: 100 }];
const result = [{ messageId: source.messageId, sourceHash, history }];

function mount(t: import('node:test').TestContext) {
  Object.assign(globalThis, {
    window: new EventTarget(),
    document: new EventTarget()
  });
  const cleanups: (() => void)[] = [];
  t.after(() => {
    cleanups.forEach((stop) => stop());
    Reflect.deleteProperty(globalThis, 'window');
    Reflect.deleteProperty(globalThis, 'document');
  });
  return (row: Row) => {
    const stop = watchSuggestion(row);
    cleanups.push(stop);
    return stop;
  };
}

test('coalesces mounted messages, bounds batches and isolates accounts', async (t) => {
  const watch = mount(t);
  const calls: [number, number[]][] = [];
  const load: Row['load'] = async (viewerId, ids) => {
    calls.push([viewerId, ids]);
    return [];
  };
  const row = { ...source, load, update: () => {} };
  for (let i = 1; i <= 101; i++) watch({ ...row, messageId: i });
  watch({ ...row, viewerId: 11 });
  await wait(80);
  assert.deepEqual(calls, [
    [10, Array.from({ length: 100 }, (_, i) => i + 1)],
    [10, [101]],
    [11, [5]]
  ]);
});

test('an edited or removed message cannot inherit a status', async (t) => {
  const watch = mount(t);
  let resolve!: (rows: typeof result) => void;
  const pending = new Promise<typeof result>((done) => (resolve = done));
  const states: Milestone[][] = [];
  const row = {
    ...source,
    load: async () => pending,
    update: (events: Milestone[]) => states.push(events)
  };
  const stop = watch(row);
  await wait(70);
  stop();
  watch({ ...row, text: 'Something else' });
  resolve(result);
  await wait(90);
  assert.deepEqual(states, [[]]);
});

test('a failed refresh clears the status and slower stale reads cannot restore it', async (t) => {
  const watch = mount(t);
  let resolve!: (rows: typeof result) => void;
  const pending = new Promise<typeof result>((done) => (resolve = done));
  const states: Milestone[][] = [];
  let calls = 0;
  watch({
    ...source,
    load: async () => {
      ++calls;
      if (calls === 1) return result;
      if (calls === 2) return pending;
      throw new Error('Failed refresh');
    },
    update: (events) => states.push(events)
  });
  await wait(100);
  window.dispatchEvent(new Event('online'));
  await wait(80);
  window.dispatchEvent(new Event('online'));
  await wait(80);
  resolve(result);
  await wait(40);
  assert.deepEqual(states, [history, []]);
});

test('invalid identifiers cannot poison a valid batch', async (t) => {
  const watch = mount(t);
  const calls: [number, number[]][] = [];
  const load: Row['load'] = async (viewerId, ids) => {
    calls.push([viewerId, ids]);
    return [];
  };
  const row = { ...source, load, update: () => {} };
  for (const invalid of [-2, 0, 1.1, NaN, '5' as unknown as number]) {
    watch({ ...row, messageId: invalid });
    watch({ ...row, viewerId: invalid });
  }
  watch(row);
  await wait(90);
  assert.deepEqual(calls, [[10, [5]]]);
});

test('retry keeps history open, excludes departed rows and fails closed after one retry', async (t) => {
  const watch = mount(t);
  const calls: number[][] = [];
  const states: Milestone[][] = [];
  const load: Row['load'] = async (_, ids) => {
    calls.push(ids);
    if (calls.length === 1 || calls.length === 3) return result;
    if (calls.length === 2) throw { response: { status: 503 } };
    throw { code: 'ERR_NETWORK' };
  };
  watch({ ...source, load, update: (events) => states.push(events) });
  const stop = watch({ ...source, messageId: 6, load, update: () => {} });
  await wait(100);
  window.dispatchEvent(new Event('online'));
  await wait(100);
  stop();
  assert.deepEqual(states, [history]);
  await wait(400);
  assert.deepEqual(calls, [[5, 6], [5, 6], [5]]);
  assert.deepEqual(states, [history, history]);
  window.dispatchEvent(new Event('online'));
  await wait(490);
  assert.equal(calls.length, 5);
  assert.deepEqual(states.at(-1), []);
});

test('a new access refusal cancels a pending timeout retry immediately', async (t) => {
  const watch = mount(t);
  let calls = 0;
  const states: Milestone[][] = [];
  watch({
    ...source,
    load: async () => {
      if (++calls === 1) throw { code: 'ECONNABORTED' };
      throw { response: { status: 403 } };
    },
    update: (events) => states.push(events)
  });
  await wait(100);
  window.dispatchEvent(new Event('online'));
  await wait(100);
  assert.deepEqual(states, [[]]);
  await wait(425);
  assert.equal(calls, 2);
});
