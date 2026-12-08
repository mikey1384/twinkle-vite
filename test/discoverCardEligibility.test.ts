import assert from 'node:assert/strict';
import test from 'node:test';
import { isRevealedDiscoverCard } from '../src/helpers/aiCardDisplay';

test('only a revealed, non-burned card with a finished image can enter Discover', () => {
  const card = { id: 2, imagePath: '/image.png' };
  for (const flags of [
    { isBurned: 1 }, { isMystery: 1 }, { isMysteryCard: true },
    { isTotalMystery: 1, isMystery: 1 }, { quality: '???' },
    { imagePath: 'generating' }, { imagePath: 'Generating...' }, { imagePath: ' ' }
  ]) {
    assert.equal(isRevealedDiscoverCard({ ...card, ...flags }), false);
  }
  assert.equal(isRevealedDiscoverCard(null), false);
  assert.equal(isRevealedDiscoverCard(card), true);
  assert.equal(isRevealedDiscoverCard({ ...card, isBurned: '0', isMystery: '0' }), true);
  assert.equal(isRevealedDiscoverCard({ ...card, isTotalMystery: 1, isMystery: 0 }), true);
});
