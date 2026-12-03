import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatBuildRewardProposalSummary,
  getBuildRewardOfferedIdentity,
  formatBuildRewardRulesSummary,
  getBuildRewardReviewBannerText,
  getBuildRewardReviewManagementPath,
  getBuildRewardReviewStatusLabel,
  normalizeBuildRewardReviewStatus,
  parseBuildRewardReviewFocusId,
  summarizeBuildRewardRules
} from '../src/helpers/buildRewardReviewCard';

test('rule summary reports the count and the largest per-rule amounts', () => {
  assert.deepEqual(
    summarizeBuildRewardRules([
      { id: 'a', title: 'A', xp: 100, coins: 5 },
      { id: 'b', title: 'B', xp: 2500, coins: 0 },
      { id: 'c', title: 'C', xp: 0, coins: 40 }
    ]),
    { ruleCount: 3, maxXP: 2500, maxCoins: 40 }
  );
  assert.equal(
    formatBuildRewardRulesSummary([
      { id: 'a', title: 'A', xp: 100, coins: 5 },
      { id: 'b', title: 'B', xp: 2500, coins: 0 },
      { id: 'c', title: 'C', xp: 0, coins: 40 }
    ]),
    '3 rules · up to 2,500 XP & 40 Coins each'
  );
  assert.equal(
    formatBuildRewardRulesSummary([{ id: 'a', title: 'A', xp: 10, coins: 0 }]),
    '1 rule · up to 10 XP each'
  );
  assert.equal(
    formatBuildRewardRulesSummary([{ id: 'a', title: 'A', coins: 3 }]),
    '1 rule · up to 3 Coins each'
  );
});

test('missing or malformed rules never produce NaN or crash the card', () => {
  // A request carries no rules until the reviewer writes them at approval.
  assert.equal(
    formatBuildRewardRulesSummary(undefined),
    'Earning rules set by the admin at approval'
  );
  assert.equal(
    formatBuildRewardRulesSummary([]),
    'Earning rules set by the admin at approval'
  );
  assert.deepEqual(
    summarizeBuildRewardRules([
      { xp: 'lots' as unknown as number, coins: null },
      {} as any
    ]),
    { ruleCount: 2, maxXP: 0, maxCoins: 0 }
  );
  assert.equal(
    formatBuildRewardRulesSummary([{ xp: -5, coins: NaN }]),
    '1 rule'
  );
});

test('status is normalized to the review states the server records', () => {
  for (const status of [
    'pending',
    'changes_offered',
    'approved',
    'resolved_without_rewards',
    'rejected',
    'superseded',
    'revoked'
  ]) {
    assert.equal(normalizeBuildRewardReviewStatus(status), status);
  }
  assert.equal(normalizeBuildRewardReviewStatus(undefined), 'pending');
  assert.equal(normalizeBuildRewardReviewStatus('APPROVED'), 'pending');
  assert.equal(
    getBuildRewardReviewBannerText('pending'),
    'Sent for XP & Coin reward review'
  );
  assert.equal(
    getBuildRewardReviewStatusLabel('pending'),
    'Waiting for review'
  );
  // Older approvals may still be unpublished, and a published app can be hidden later.
  assert.equal(getBuildRewardReviewStatusLabel('approved'), 'Approved');
  assert.equal(
    getBuildRewardReviewBannerText('approved'),
    'Reward release approved'
  );
  assert.equal(
    getBuildRewardReviewStatusLabel('resolved_without_rewards'),
    'Published without rewards'
  );
  assert.equal(
    getBuildRewardReviewBannerText('resolved_without_rewards'),
    'Reward review closed · published without rewards'
  );
  assert.equal(
    getBuildRewardReviewStatusLabel('changes_offered'),
    'Waiting for the creator'
  );
  assert.equal(
    getBuildRewardReviewBannerText('changes_offered'),
    'The admin suggested changes'
  );
  assert.equal(
    getBuildRewardReviewBannerText('rejected', false, true),
    'Reward review closed · changes declined'
  );
  assert.equal(getBuildRewardReviewStatusLabel('rejected'), 'Declined');
  assert.equal(getBuildRewardReviewStatusLabel('superseded'), 'Closed');
  assert.equal(getBuildRewardReviewStatusLabel('revoked'), 'Revoked');
});

test('the card deep-links to the Management approvals panel on that review', () => {
  assert.equal(
    getBuildRewardReviewManagementPath(42),
    '/management?rewardReview=42'
  );
  assert.equal(getBuildRewardReviewManagementPath(0), '/management');
  assert.equal(parseBuildRewardReviewFocusId('?rewardReview=42'), 42);
  assert.equal(parseBuildRewardReviewFocusId('?rewardReview=abc'), 0);
  assert.equal(parseBuildRewardReviewFocusId(''), 0);
});

test('the proposal chip counts changed files without ever showing contents', () => {
  assert.equal(formatBuildRewardProposalSummary(null), 'No file changes');
  assert.equal(
    formatBuildRewardProposalSummary({
      diffSummary: { total: 3, added: 1, updated: 2, deleted: 0 }
    }),
    '3 files changed · 1 added'
  );
  assert.equal(
    formatBuildRewardProposalSummary({
      changedFiles: [{ path: '/index.html', status: 'updated' }]
    }),
    '1 file changed'
  );
  assert.equal(
    formatBuildRewardProposalSummary({
      diffSummary: { total: 2, added: 0, updated: 1, deleted: 1 }
    }),
    '2 files changed · 1 removed'
  );
  // A new name or thumbnail is part of what the offer changes.
  assert.equal(
    formatBuildRewardProposalSummary({
      diffSummary: { total: 1, added: 0, updated: 1, deleted: 0 },
      title: 'Word Forge'
    }),
    '1 file changed · new name'
  );
  assert.equal(
    formatBuildRewardProposalSummary({
      diffSummary: { total: 0 },
      title: 'Word Forge',
      thumbnailUrl: 'https://cdn.example/t.jpg'
    }),
    'New name · new thumbnail'
  );
});

test('a name or thumbnail the app already has is no offered change', () => {
  assert.deepEqual(
    getBuildRewardOfferedIdentity({
      proposedTitle: 'Infinity Craft',
      proposedThumbnailUrl: 'https://cdn/x.png',
      currentTitle: ' Infinity   Craft ',
      currentThumbnailUrl: 'https://cdn/x.png'
    }),
    { title: '', thumbnailUrl: '' }
  );
  // A case-only rename is a rename (accepting it applies it).
  assert.equal(
    getBuildRewardOfferedIdentity({
      proposedTitle: 'Infinity Craft',
      currentTitle: 'infinity craft'
    }).title,
    'Infinity Craft'
  );
  assert.deepEqual(
    getBuildRewardOfferedIdentity({
      proposedTitle: 'Infinity Craft',
      proposedThumbnailUrl: 'https://cdn/y.png',
      currentTitle: 'my game',
      currentThumbnailUrl: 'https://cdn/x.png'
    }),
    { title: 'Infinity Craft', thumbnailUrl: 'https://cdn/y.png' }
  );
  assert.equal(
    formatBuildRewardProposalSummary(
      { title: 'Infinity Craft', thumbnailUrl: 'https://cdn/y.png' },
      { title: 'Infinity Craft', thumbnailUrl: '' }
    ),
    'New thumbnail'
  );
});
