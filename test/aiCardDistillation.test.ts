import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DISTILLED_ESSENCE_GUIDES,
  getAICardDistillationYield,
  isDistilledEssenceSlug
} from '../src/helpers/aiCardDistillation';

test('client distillation preview matches server Color × Quality matrix and rejects Black/Blue/Pink/Common/Superior', () => {
  assert.deepEqual(
    getAICardDistillationYield({ level: 3, quality: 'rare' }),
    {
      itemSlug: 'rare_spark',
      itemName: 'Rare Spark',
      rarity: 'rare',
      iconKey: 'rare_spark',
      quantity: 1,
      colorLabel: 'Orange',
      qualityLabel: 'Rare'
    }
  );
  assert.equal(getAICardDistillationYield({ level: 4, quality: 'rare' })?.quantity, 2);
  assert.equal(getAICardDistillationYield({ level: 5, quality: 'rare' })?.quantity, 3);
  assert.equal(getAICardDistillationYield({ level: 3, quality: 'elite' }), null);
  assert.equal(getAICardDistillationYield({ level: 4, quality: 'elite' })?.itemSlug, 'elite_prism');
  assert.equal(getAICardDistillationYield({ level: 4, quality: 'elite' })?.quantity, 1);
  assert.equal(getAICardDistillationYield({ level: 5, quality: 'elite' })?.quantity, 2);
  assert.equal(getAICardDistillationYield({ level: 3, quality: 'legendary' }), null);
  assert.equal(getAICardDistillationYield({ level: 4, quality: 'legendary' })?.itemSlug, 'solar_relic');
  assert.equal(getAICardDistillationYield({ level: 4, quality: 'legendary' })?.quantity, 1);
  assert.equal(getAICardDistillationYield({ level: 5, quality: 'legendary' })?.quantity, 2);

  for (const invalid of [
    { level: 1, quality: 'rare' },
    { level: 2, quality: 'elite' },
    { level: 5, quality: 'common' },
    { level: 5, quality: 'superior' },
    { level: 6, quality: 'rare' },
    { level: 6, quality: 'elite' },
    { level: 6, quality: 'legendary' }
  ]) {
    assert.equal(getAICardDistillationYield(invalid), null);
  }

  for (const slug of ['rare_spark', 'elite_prism', 'solar_relic'] as const) {
    assert.equal(isDistilledEssenceSlug(slug), true);
    assert.ok(DISTILLED_ESSENCE_GUIDES[slug].shortRule.length > 10);
  }
  assert.equal(isDistilledEssenceSlug('ink_dust'), false);
});
