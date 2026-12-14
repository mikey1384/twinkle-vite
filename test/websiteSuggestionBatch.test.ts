import {
  confirmsAnswer,
  validThread
} from '../src/helpers/websiteSuggestionThread';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import {
  refreshSuggestion,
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

test('a private question needs no public history and an old batch cannot overwrite a saved answer', async (t) => {
  const watch = mount(t);
  const question = { sequence: 1, kind: 'question' } as const;
  const answer = { sequence: 2, kind: 'answer' } as const;
  const original = [
    { messageId: source.messageId, sourceHash, history: [], thread: question }
  ];
  let resolve!: (rows: typeof original) => void;
  const pending = new Promise<typeof original>((done) => (resolve = done));
  let calls = 0;
  const hints: unknown[] = [];
  watch({
    ...source,
    load: async () => {
      if (++calls === 1) return original;
      if (calls === 2) return pending;
      return [{ ...original[0], thread: answer }];
    },
    update: (events, hint) => hints.push([events, hint])
  });
  await wait(100);
  window.dispatchEvent(new Event('online'));
  await wait(90);
  refreshSuggestion(source.viewerId, source.messageId);
  resolve(original);
  await wait(100);
  assert.deepEqual(hints, [
    [[], { ...question, sourceHash }],
    [[], { ...answer, sourceHash }]
  ]);
});

test('thread snapshots match the original message and cover the known sequence in order', () => {
  const question = {
    sequence: 1,
    kind: 'question',
    text: 'Which one?',
    createdAt: 1
  } as const;
  const answer = {
    sequence: 2,
    kind: 'answer',
    text: 'First one.',
    createdAt: 2
  } as const;
  const thread = {
    messageId: source.messageId,
    sourceHash,
    sourceFingerprint: 'f'.repeat(64),
    sequence: 2,
    entries: [question, answer]
  };
  assert.ok(validThread(thread, source.messageId, sourceHash, 2));
  assert.equal(validThread(thread, source.messageId, sourceHash, 3), false);
  assert.equal(validThread(thread, source.messageId, 'other hash', 2), false);
  assert.equal(validThread(thread, source.messageId + 1, sourceHash, 2), false);
  assert.equal(
    validThread(
      { ...thread, entries: [answer, question] },
      source.messageId,
      sourceHash,
      2
    ),
    false
  );
});

test('a timed-out owner answer is confirmed only at its immutable slot, even after more updates', () => {
  const draft = {
    operationId: 'abc',
    expectedSequence: 1,
    kind: 'answer',
    text: ' Yes ',
    sourceFingerprint: 'f'.repeat(64)
  } as const;
  const thread = {
    messageId: source.messageId,
    sourceHash,
    sourceFingerprint: draft.sourceFingerprint,
    sequence: 3,
    entries: [
      {
        sequence: 1,
        kind: 'question' as const,
        text: 'Proceed?',
        createdAt: 1
      },
      { sequence: 2, kind: 'answer' as const, text: 'Yes', createdAt: 2 },
      { sequence: 3, kind: 'update' as const, text: 'Yes', createdAt: 3 }
    ]
  };
  assert.ok(confirmsAnswer(thread, draft));
  assert.equal(
    confirmsAnswer(thread, { ...draft, expectedSequence: 2 }),
    false
  );
  assert.equal(
    confirmsAnswer(thread, { ...draft, sourceFingerprint: 'd'.repeat(64) }),
    false
  );
  assert.equal(
    confirmsAnswer(thread, { ...draft, text: 'Actually wait' }),
    false
  );
  assert.equal(
    confirmsAnswer(thread, { ...draft, expectedSequence: 3 }),
    false
  );
});

test('an outage preserves a dialogue draft until a confirmed access denial', async (t) => {
  const watch = mount(t);
  const updates: unknown[] = [];
  let calls = 0;
  watch({
    ...source,
    hasDialogue: () => true,
    load: async () => {
      if (++calls === 1)
        return [{ ...result[0], thread: { sequence: 1, kind: 'question' } }];
      throw { response: { status: calls < 4 ? 503 : 403 } };
    },
    update: (events, hint) => updates.push([events, hint?.kind])
  });
  await wait(95);
  window.dispatchEvent(new Event('online'));
  await wait(500);
  assert.equal(calls, 3);
  assert.deepEqual(updates, [[history, 'question']]);
  window.dispatchEvent(new Event('online'));
  await wait(95);
  assert.deepEqual(updates, [
    [history, 'question'],
    [[], undefined]
  ]);
});
