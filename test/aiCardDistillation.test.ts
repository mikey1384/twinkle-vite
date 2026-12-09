import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DISTILLED_ESSENCE_GUIDES,
  getAICardDistillationYield,
  isDistillMaterialSlug,
  isDistilledEssenceSlug
} from '../src/helpers/aiCardDistillation';

// 2.7.66: every live color × quality distills (the spectator mirror of the
// API table; the owner's UI uses card.distillationYield from the server).
test('spectator distillation mirror covers all 30 cells with the 2.7.66 compound yields', () => {
  assert.deepEqual(getAICardDistillationYield({ level: 3, quality: 'elite' }), {
    itemSlug: 'rare_spark',
    itemName: 'Rare Spark',
    rarity: 'rare',
    iconKey: 'rare_spark',
    quantity: 4,
    colorLabel: 'Orange',
    qualityLabel: 'Elite',
    items: [
      { itemSlug: 'rare_spark', itemName: 'Rare Spark', rarity: 'rare', iconKey: 'rare_spark', quantity: 4 },
      { itemSlug: 'ink_dust', itemName: 'Ink Dust', rarity: 'common', iconKey: 'ink_dust', quantity: 30 }
    ]
  });
  // the case that returns 409 DISTILL_YIELD_CHANGED for a v1 confirmation
  assert.deepEqual(
    getAICardDistillationYield({ level: 4, quality: 'rare' })?.items.map((i) => [i.itemSlug, i.quantity]),
    [['rare_spark', 1], ['ink_dust', 45]]
  );
  for (let level = 1; level <= 6; level++) {
    for (const quality of ['common', 'superior', 'rare', 'elite', 'legendary']) {
      assert.ok(getAICardDistillationYield({ level, quality }), `${level} ${quality}`);
    }
  }
  assert.equal(getAICardDistillationYield({ level: 5, quality: '???' }), null);
  assert.equal(getAICardDistillationYield({ level: 0, quality: 'rare' }), null);

  for (const slug of ['rare_spark', 'elite_prism', 'solar_relic'] as const) {
    assert.equal(isDistilledEssenceSlug(slug), true);
    assert.ok(DISTILLED_ESSENCE_GUIDES[slug].shortRule.includes('Forge'));
  }
  assert.equal(isDistilledEssenceSlug('ink_dust'), false);
  assert.equal(isDistillMaterialSlug('ink_dust'), true);
  assert.equal(isDistillMaterialSlug('parchment_essence'), true);
  assert.equal(isDistillMaterialSlug('bound_ink_ingot'), false);
});
