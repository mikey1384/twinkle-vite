import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendStackItems,
  dayForPost,
  getDailyStacks,
  groupStackItems
} from '../src/helpers/homeDailyStacks';
import {
  getTopHomeFeedIds,
  prependUniqueHomeFeeds
} from '../src/helpers/homeFeedFreshness';

const timeStamp = Date.UTC(2026, 11, 20) / 1000;
const dayIndex = dayForPost(timeStamp);
const bounty = (id: number, buildId = 5) => ({
  contentType: 'bounty',
  contentId: id,
  feedId: id,
  uploaderId: 42,
  timeStamp,
  previewContent: { buildId }
});
const tag = (kind: string, count = 5) => ({ kind, count, dayIndex });

test('unmarked filter results never trigger the old same-user pile', () => {
  const { stacks, hidden } = getDailyStacks([bounty(1), bounty(2), bounty(3)]);
  assert.equal(stacks.size, 0);
  assert.equal(hidden.size, 0);
});

test('an authoritative head spans apps and retained rows but leaves recommendations and comments visible', () => {
  const { stacks, hidden } = getDailyStacks([
    bounty(1),
    { ...bounty(2), dailyStack: tag('bounty') },
    { ...bounty(3), totalRecommendations: '1' },
    { ...bounty(4), contentType: 'comment', rootType: 'bounty' },
    bounty(5, 100),
    { ...bounty(6), dailyStack: tag('bounty') },
    { ...bounty(7), timeStamp: timeStamp - 1 }
  ]);
  assert.deepEqual([...stacks.keys()], [1]);
  assert.deepEqual([...hidden], [5, 0, 4]);
  assert.equal(dayForPost(timeStamp - 1), dayIndex - 1);
});

test('separate learning stacks exclude listening, battles and invalid markers', () => {
  const reading = {
    ...bounty(1),
    contentType: 'aiStory',
    previewContent: { isListening: 0, difficulty: 4 }
  };
  const today = {
    ...bounty(2),
    contentType: 'arenaChallenge',
    previewContent: { kind: 'today' }
  };
  const { stacks, hidden } = getDailyStacks([
    { ...reading, dailyStack: tag('reading') },
    { ...today, dailyStack: tag('today') },
    { ...reading, previewContent: { isListening: 1 } },
    { ...today, previewContent: { kind: 'battle' } },
    { ...reading, previewContent: { isListening: 0, difficulty: 1 } },
    { ...bounty(3), dailyStack: tag('bounty', 0) },
    { ...bounty(4), dailyStack: tag('reading') }
  ]);
  assert.deepEqual([...stacks.keys()], [0, 1]);
  assert.deepEqual([...hidden], [4]);
});

test('a refresh honors the server minimum and hides duplicates only within its UTC day', () => {
  const feeds = prependUniqueHomeFeeds(
    [{ ...bounty(8), dailyStack: tag('bounty', 4) }],
    [
      { ...bounty(7), dailyStack: tag('bounty') },
      { ...bounty(6), timeStamp: timeStamp - 1, lastInteraction: timeStamp },
      { ...bounty(5), timeStamp: String(timeStamp) },
      { ...bounty(4), timeStamp: timeStamp + 86399 },
      { ...bounty(3), timeStamp: timeStamp + 86400 }
    ]
  );
  const { stacks, hidden } = getDailyStacks(feeds);
  assert.deepEqual([...stacks.values()], [tag('bounty', 4)]);
  assert.deepEqual([...hidden], [1, 3, 4]);
  assert.deepEqual(getTopHomeFeedIds(feeds), [8, 6, 3]);
});

test('overlapping expansion pages keep one post per feed ID and group apps', () => {
  const rows = appendStackItems(
    [bounty(1), bounty(2, 7)],
    [bounty(2, 7), bounty(3), bounty(3)]
  );
  assert.deepEqual(
    groupStackItems('bounty', rows).map((g) => g.map((row) => row.feedId)),
    [[1, 3], [2]]
  );
  assert.deepEqual(groupStackItems('today', rows), [rows]);
});
