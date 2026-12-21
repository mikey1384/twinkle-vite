import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createPreviewQueue,
  publicGroupLinkId
} from '../src/helpers/publicGroupPreviews';

test('only the exact chat route resolves, and query and fragment stay out of the lookup', () => {
  assert.equal(publicGroupLinkId('/chat/157510311?tab=now#here'), 157510311);
  assert.equal(publicGroupLinkId('/chat/123/'), 123);
  for (const link of [
    '/chat/0', '/chat/abc', '/chat/1e3', '/chat/23/thread', '/chat/12foo',
    '/chat/ai-cards?cardId=1', '/chat/9999999999999999999999999', '//example.org/chat/11'
  ]) assert.equal(publicGroupLinkId(link), null);
});

test('one batch per viewer, shared in flight, no reuse after revocation or error', async () => {
  const queue = createPreviewQueue();
  const group = { pathId: 2, channelName: 'Art', thumbPath: null, memberCount: 1 };
  const calls: number[][] = [];
  const lookup = async (ids: number[]) => {
    calls.push(ids);
    return [group];
  };
  const first = queue.read(1, 2, lookup);
  const missing = queue.read(1, 3, lookup);
  assert.equal(queue.read(1, 2, lookup), first);
  assert.equal(await queue.read(4, 2, async () => []), undefined);
  assert.equal(await first, group);
  assert.equal(await missing, undefined);
  assert.deepEqual(calls, [[2, 3]]);
  assert.equal(await queue.read(1, 2, async () => []), undefined);
  assert.equal(await queue.read(1, 2, async () => { throw Error(); }), undefined);
  assert.equal(await queue.read(1, 2, lookup), group);
});

test('a long feed is split into bounded batches', async () => {
  const queue = createPreviewQueue();
  const lengths: number[] = [];
  await Promise.all(Array.from({ length: 67 }, (_, i) =>
    queue.read(1, i + 1, async ids => {
      lengths.push(ids.length);
      return [];
    })
  ));
  assert.deepEqual(lengths, [32, 32, 3]);
});
