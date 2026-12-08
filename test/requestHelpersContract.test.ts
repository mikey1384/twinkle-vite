import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getNewestFeedLastInteraction,
  prependUniqueHomeFeeds
} from '../src/helpers/homeFeedFreshness.ts';

const VITE_ROOT = path.resolve(import.meta.dirname, '..');

test('getNewestFeedLastInteraction returns newest chronological watermark even when older woven gems sit at feeds[0..2]', () => {
  const feeds = [
    { feedId: 101, homeCardKind: 'gem', lastInteraction: 1_700_000_000 },
    { feedId: 102, homeCardKind: 'gem', lastInteraction: 1_700_010_000 },
    { feedId: 103, homeCardKind: 'gem', lastInteraction: 1_700_020_000 },
    { feedId: 201, lastInteraction: 1_700_090_000 },
    { feedId: 202, lastInteraction: 1_700_080_000 }
  ];
  assert.equal(getNewestFeedLastInteraction(feeds), 1_700_090_000);
  assert.equal(getNewestFeedLastInteraction([]), 0);
});

test('prependUniqueHomeFeeds deduplicates overlapping feedIds across incoming and existing Home feeds', () => {
  const existing = [
    { feedId: 101, homeCardKind: 'gem', title: 'Gem A' },
    { feedId: 201, title: 'Old snapshot of 201' },
    { feedId: 202, title: 'Post 202' }
  ];
  const incoming = [
    { feedId: 301, title: 'Brand new post' },
    { feedId: 201, title: 'Updated snapshot of 201' },
    { feedId: 301, title: 'Duplicate inside incoming' }
  ];
  const merged = prependUniqueHomeFeeds(incoming, existing);
  assert.deepEqual(
    merged.map((f) => f.feedId),
    [301, 201, 101, 202]
  );
  assert.equal(merged[1].title, 'Updated snapshot of 201');
});

test('recordContentReadDwell and all Karma/Earn helpers are registered in requestHelpers/index.ts', () => {
  const indexSrc = fs.readFileSync(
    path.join(VITE_ROOT, 'src/contexts/requestHelpers/index.ts'),
    'utf8'
  );
  for (const methodName of [
    'recordContentReadDwell',
    'loadSecondLookGems',
    'loadGemFeed',
    'loadPicksStatus',
    'loadKarmaPoints',
    'upgradeRecommendationBoost',
    'loadHomeSpotlight',
    'loadDiscoverAICards'
  ]) {
    assert.equal(
      indexSrc.includes(`'${methodName}'`),
      true,
      `requestHelpers/index.ts must register ${methodName}`
    );
  }
});

test('loadKarmaPoints forwards recentRecommendations, next-gen Karma breakdown, launchpad, and recommendationBoostLvl', () => {
  const userSrc = fs.readFileSync(
    path.join(VITE_ROOT, 'src/contexts/requestHelpers/user.ts'),
    'utf8'
  );
  const start = userSrc.indexOf('async loadKarmaPoints()');
  assert.ok(start >= 0, 'loadKarmaPoints method must exist');
  const slice = userSrc.slice(start, start + 1800);
  for (const field of [
    'recentRecommendations',
    'validatedScoutCount',
    'recommendNoteKarma',
    'peerHelperKarma',
    'creatorRippleKarma',
    'appReferralKarma',
    'launchpad',
    'recommendationBoostLvl'
  ]) {
    assert.equal(
      slice.includes(field),
      true,
      `loadKarmaPoints must forward ${field}`
    );
  }
});

test('DailyRewardBoostStrip buildGrammarblesRow includes Grammar Quest options for both Basic and Excellence', () => {
  const stripSrc = fs.readFileSync(
    path.join(VITE_ROOT, 'src/components/DailyRewardBoostStrip.tsx'),
    'utf8'
  );
  assert.equal(stripSrc.includes('Cleared via Grammar Quest'), true);
  assert.equal(stripSrc.includes('Grammar Quest — Excellence!'), true);
  assert.equal(
    stripSrc.includes('or a current Quest stop (70%+) or boss (B+)'),
    true
  );
  assert.equal(
    stripSrc.includes('or clear a current Quest stop with 100% or a boss with A+'),
    true
  );
});
