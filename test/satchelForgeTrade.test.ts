import assert from 'node:assert/strict';
import test from 'node:test';
import {
  coinPouchName,
  dropTitle,
  rarityOf,
  sealName,
  summarizeLoot,
  xpCrystalName
} from '../src/containers/Chat/Body/Collect/Vocabulary/WordBattle/loot';
import {
  emptyBundle,
  hasTradeAssets,
  isInterestOnlyTrade,
  normalizeBundle,
  summarizeBundle,
  tradeTermsKey
} from '../src/containers/Chat/Trade/helpers/terms';
import {
  getSatchelIconUri,
  getSatchelRarityMeta
} from '../src/components/Satchel/itemArt';

test('Word Battle loot summary supports Satchel materials sorted from poor to legendary with recipe hints', () => {
  const summary = summarizeLoot({
    kind: 'xp',
    amount: 7000,
    reward: { xp: 7000, coins: 700, basePoints: 5 },
    drops: [
      {
        kind: 'satchel_item',
        itemSlug: 'prismatic_lexicon_heart',
        name: 'Prismatic Lexicon Heart',
        category: 'catalyst',
        rarity: 'legendary',
        iconKey: 'prismatic_lexicon_heart',
        quantity: 1,
        tradable: true,
        flavorText: 'Mythic relic',
        newBalance: 2,
        recipeHint: {
          recipeSlug: 'forge_wb_black_legendary',
          recipeName: 'Legendary Word Battle Black Card',
          owned: 2,
          required: 2,
          ready: true
        }
      },
      {
        kind: 'satchel_item',
        itemSlug: 'ink_dust',
        name: 'Ink Dust',
        category: 'reagent',
        rarity: 'common',
        iconKey: 'ink_dust',
        quantity: 7,
        tradable: true,
        flavorText: 'Dust',
        newBalance: 24
      },
      {
        kind: 'satchel_item',
        itemSlug: 'curio_silent_k_lint',
        name: 'Silent-K Pocket Lint',
        category: 'curio',
        rarity: 'poor',
        iconKey: 'curio_lint',
        quantity: 1,
        tradable: true,
        flavorText: 'Lint',
        newBalance: 1
      }
    ]
  });

  assert.deepEqual(
    summary.drops.map((d) => (d.kind === 'satchel_item' ? d.itemSlug : d.kind)),
    ['curio_silent_k_lint', 'ink_dust', 'prismatic_lexicon_heart']
  );
  assert.equal(rarityOf(summary.drops[0]), 'poor');
  assert.equal(rarityOf(summary.drops[1]), 'common');
  assert.equal(rarityOf(summary.drops[2]), 'legendary');
  assert.equal(dropTitle(summary.drops[1]), 'Ink Dust ×7');
  assert.equal(dropTitle(summary.drops[2]), 'Prismatic Lexicon Heart');

  assert.equal(coinPouchName(700), 'Royal Treasury Coffer');
  assert.equal(xpCrystalName(7000), 'Astral XP Prism');
  assert.equal(sealName(5), "Grandmaster's Crown Tome");
});

test('Trade terms helpers normalize, summarize, and key Satchel materials cleanly', () => {
  assert.deepEqual(emptyBundle().materials, []);
  const oneMat = normalizeBundle({
    coins: 0,
    materials: [
      { itemSlug: 'boss_lexicon_core', quantity: 2, name: 'Boss Lexicon Core' }
    ]
  });
  assert.equal(hasTradeAssets(oneMat), true);
  assert.equal(summarizeBundle(oneMat), '2 Boss Lexicon Core');
  assert.equal(
    isInterestOnlyTrade({ type: 'trade', offer: oneMat }),
    false
  );

  const multiMat = normalizeBundle({
    coins: 500,
    materials: [
      { itemSlug: 'ink_dust', quantity: 30, name: 'Ink Dust' },
      { itemSlug: 'boss_lexicon_core', quantity: 2, name: 'Boss Lexicon Core' }
    ]
  });
  assert.equal(summarizeBundle(multiMat), '500 coins + 32 materials');
  assert.deepEqual(
    multiMat.materials?.map((m) => m.itemSlug),
    ['boss_lexicon_core', 'ink_dust']
  );

  // Key equality is order-independent on materials
  const keyA = tradeTermsKey({
    id: 1,
    from: 10,
    to: 20,
    type: 'trade',
    offer: multiMat,
    want: emptyBundle()
  });
  const keyB = tradeTermsKey({
    id: 1,
    from: 10,
    to: 20,
    type: 'trade',
    offer: {
      coins: 500,
      materials: [
        { itemSlug: 'boss_lexicon_core', quantity: 2 },
        { itemSlug: 'ink_dust', quantity: 30 }
      ]
    },
    want: emptyBundle()
  });
  assert.equal(keyA, keyB);
});

test('Satchel pixel art and rarity helpers cover every seeded icon key', () => {
  for (const key of [
    'ink_dust',
    'parchment_essence',
    'curio_lint',
    'curio_quote',
    'curio_vowel',
    'curio_comma',
    'curio_apostrophe',
    'silent_letter_fossil',
    'root_word_amber',
    'mythic_vowel_shard',
    'syntax_crystal',
    'boss_lexicon_core',
    'prismatic_lexicon_heart',
    'hourglass_dew',
    'scholars_lens',
    'aegis_feather',
    'boss_crest'
  ]) {
    assert.ok(
      getSatchelIconUri(key).startsWith('data:image/svg+xml'),
      `expected SVG data URI for ${key}`
    );
  }
  assert.equal(getSatchelRarityMeta('legendary').color, '#ffd34d');
  assert.equal(getSatchelRarityMeta('epic').color, '#c27bff');
});
