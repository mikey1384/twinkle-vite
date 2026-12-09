import assert from 'node:assert/strict';
import test from 'node:test';
import { createHomeFeedImpressions } from '../src/helpers/homeFeedImpressions.ts';
import { getTopHomeFeedIds } from '../src/helpers/homeFeedFreshness.ts';

test('dwell must be continuous and a quick open counts immediately', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const reports: number[][] = [];
  const tracker = createHomeFeedImpressions<string>(new Map(), (ids) => reports.push(ids));
  tracker.startDwell('first', 1);
  t.mock.timers.tick(1199);
  tracker.cancelDwell('first');
  tracker.startDwell('first', 1);
  tracker.markFeedSeen(2);
  t.mock.timers.tick(1199);
  tracker.pause();
  assert.deepEqual(reports, [[2]]);

  tracker.startDwell('first', 1);
  t.mock.timers.tick(600);
  tracker.startDwell('first', 1);
  t.mock.timers.tick(600);
  tracker.pause();
  assert.deepEqual(reports, [[2], [1]]);
  tracker.markFeedSeen(1);
  tracker.markFeedSeen(2);
  tracker.pause();
  assert.equal(reports.length, 2);
});

test('flush after four seconds, cap each batch at 40, and dedupe across Home remounts', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const reports: number[][] = [];
  const record = (ids: number[]) => reports.push(ids);
  const viewer = new Map<number, number>();
  const tracker = createHomeFeedImpressions(viewer, record);
  for (const invalid of [0, -1, 3.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    tracker.markFeedSeen(invalid);
  }
  const ids = Array.from({ length: 83 }, (_, index) => index + 1);
  tracker.markFeedSeen(1);
  t.mock.timers.tick(3999);
  ids.forEach(tracker.markFeedSeen);
  assert.deepEqual(reports, []);
  t.mock.timers.tick(1);
  assert.deepEqual(reports, [ids.slice(0, 40), ids.slice(40, 80), ids.slice(80)]);

  tracker.markFeedSeen(84);
  tracker.pause();
  const returning = createHomeFeedImpressions(viewer, record);
  returning.markFeedSeen(84);
  returning.pause();
  const otherViewer = createHomeFeedImpressions(new Map(), record);
  otherViewer.markFeedSeen(84);
  otherViewer.pause();
  t.mock.timers.tick(4000);
  assert.deepEqual(reports.slice(3), [[84], [84]]);
});

test('a resurfaced post can be marked by dwell or click after ten minutes', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 0 });
  const reports: number[][] = [];
  const tracker = createHomeFeedImpressions<string>(new Map(), (ids) => reports.push(ids));
  tracker.markFeedSeen(1);
  tracker.markFeedSeen(2);
  tracker.pause();
  t.mock.timers.tick(10 * 60 * 1000 - 1);
  tracker.markFeedSeen(1);
  tracker.pause();
  assert.deepEqual(reports, [[1, 2]]);

  t.mock.timers.tick(1);
  tracker.startDwell('resurfaced', 1);
  tracker.markFeedSeen(2);
  t.mock.timers.tick(1200);
  tracker.pause();
  assert.deepEqual(reports, [[1, 2], [2, 1]]);
});

test('the top snapshot keeps the first ten valid IDs in display order', () => {
  const ordered = Array.from({ length: 14 }, (_, index) => 28 - index);
  const feeds = [true, null, 0, -1, NaN, 2.5, Number.MAX_SAFE_INTEGER + 1, ...ordered.map(String)]
    .map((feedId) => ({ feedId, contentId: 1 }));
  assert.deepEqual(getTopHomeFeedIds(feeds), ordered.slice(0, 10));
  assert.deepEqual(getTopHomeFeedIds(undefined), []);
});
