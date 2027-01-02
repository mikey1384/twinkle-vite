import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeResults } from '../src/containers/Explore/Search/mergeResults';

const hit = (contentType: string, id: number, searchRank: number, timeStamp: number) => ({ contentType, id, searchRank, timeStamp });
const ids = (pages: any[]) => mergeResults(pages).results.map((r) => `${r.contentType}:${r.id}`);

test('the best match comes first whatever kind of post it is, then the newest', () => {
  assert.deepEqual(
    ids([
      { type: 'video', results: [hit('video', 1, 2, 50), hit('video', 2, 2, 90)], loadMoreButton: false },
      { type: 'subject', results: [hit('subject', 1, 0, 10), hit('subject', 3, 2, 70)], loadMoreButton: false }
    ]),
    ['subject:1', 'video:2', 'subject:3', 'video:1']
  );
});

test('looser matches give way to a true one, and have no next page then', () => {
  const pages: any[] = [
    { type: 'video', results: [hit('video', 1, 3, 99)], loadMoreButton: true },
    { type: 'subject', results: [hit('subject', 2, 1, 1)], loadMoreButton: true }
  ];
  assert.deepEqual(ids(pages), ['subject:2']);
  assert.deepEqual(mergeResults(pages).more, ['subject']);
  assert.deepEqual(ids([pages[0]]), ['video:1']);
});
