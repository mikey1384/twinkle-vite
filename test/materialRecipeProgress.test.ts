import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOwnedBySlug,
  computeQtyToComplete,
  computeRecipeProgress,
  computeSellShortage
} from '../src/components/Satchel/recipeProgress';
import type { CatalogRecipe } from '../src/components/Satchel/types';

function ing(itemSlug: string, quantity: number) {
  return {
    itemSlug,
    name: itemSlug.replace(/_/g, ' '),
    rarity: 'rare' as const,
    iconKey: itemSlug,
    quantity
  };
}

const superior: CatalogRecipe = {
  slug: 'forge_wb_black_superior',
  name: 'Superior Word Battle Black Card',
  category: 'black_ai_card',
  rarity: 'uncommon',
  outputType: 'word_battle_black_card',
  outputItemSlug: null,
  description: '',
  sortOrder: 20,
  ingredients: [
    ing('bound_ink_ingot', 2),
    ing('silent_letter_fossil', 15),
    ing('root_word_amber', 12)
  ]
};
const rare: CatalogRecipe = {
  slug: 'forge_wb_black_rare',
  name: 'Rare Word Battle Black Card',
  category: 'black_ai_card',
  rarity: 'rare',
  outputType: 'word_battle_black_card',
  outputItemSlug: null,
  description: '',
  sortOrder: 30,
  ingredients: [
    ing('arcane_lexicon_seal', 2),
    ing('mythic_vowel_shard', 8),
    ing('syntax_crystal', 6),
    ing('rare_spark', 2)
  ]
};
const elite: CatalogRecipe = {
  slug: 'forge_wb_black_elite',
  name: 'Elite Word Battle Black Card',
  category: 'black_ai_card',
  rarity: 'epic',
  outputType: 'word_battle_black_card',
  outputItemSlug: null,
  description: '',
  sortOrder: 40,
  ingredients: [
    ing('arcane_lexicon_seal', 6),
    ing('boss_lexicon_core', 25),
    ing('prismatic_lexicon_heart', 2),
    ing('elite_prism', 3)
  ]
};
const recipes = [elite, superior, rare];

test('buying enough of the last missing ingredient completes the recipe live', () => {
  const owned = buildOwnedBySlug([
    { itemSlug: 'bound_ink_ingot', availableQuantity: 2 },
    { itemSlug: 'silent_letter_fossil', availableQuantity: 15 }
  ]);
  const at11 = computeRecipeProgress({
    recipes,
    ownedBySlug: owned,
    focusSlug: 'root_word_amber',
    deltaQty: 11
  });
  assert.deepEqual(at11.map((p) => p.recipe.slug), ['forge_wb_black_superior']);
  assert.equal(at11[0].completesWithDelta, false);
  assert.deepEqual(at11[0].missingAfter, [
    { itemSlug: 'root_word_amber', name: 'root word amber', quantity: 1 }
  ]);

  const at12 = computeRecipeProgress({
    recipes,
    ownedBySlug: owned,
    focusSlug: 'root_word_amber',
    deltaQty: 12
  })[0];
  assert.equal(at12.readyBefore, false);
  assert.equal(at12.readyAfter, true);
  assert.equal(at12.completesWithDelta, true);
  const amber = at12.ingredients.find((i) => i.isFocus)!;
  assert.equal(amber.owned, 0);
  assert.equal(amber.after, 12);

  assert.equal(
    computeQtyToComplete({
      recipe: superior,
      ownedBySlug: owned,
      focusSlug: 'root_word_amber'
    }),
    12
  );
});

test('buy-to-complete is offered only when this item is the last thing missing', () => {
  const owned = buildOwnedBySlug([
    { itemSlug: 'bound_ink_ingot', availableQuantity: 2 },
    { itemSlug: 'silent_letter_fossil', availableQuantity: 3 }
  ]);
  assert.equal(
    computeQtyToComplete({
      recipe: superior,
      ownedBySlug: owned,
      focusSlug: 'root_word_amber'
    }),
    null
  );
  // Already enough of the focus item: nothing to buy.
  assert.equal(
    computeQtyToComplete({
      recipe: superior,
      ownedBySlug: { ...owned, silent_letter_fossil: 15, root_word_amber: 12 },
      focusSlug: 'root_word_amber'
    }),
    null
  );
});

test('selling warns when it drops you below a recipe you are close to', () => {
  const owned = {
    arcane_lexicon_seal: 4,
    mythic_vowel_shard: 8,
    syntax_crystal: 4,
    rare_spark: 2,
    boss_lexicon_core: 2,
    elite_prism: 1
  };
  // Keep 1 of 4 seals; Rare needs 2 and you hold most of its other pieces.
  assert.deepEqual(
    computeSellShortage({
      recipes,
      ownedBySlug: owned,
      focusSlug: 'arcane_lexicon_seal',
      sellQty: 3
    }),
    {
      recipeSlug: 'forge_wb_black_rare',
      recipeName: 'Rare Word Battle Black Card',
      keep: 1,
      required: 2
    }
  );
  // Selling 2 still keeps 2: no warning.
  assert.equal(
    computeSellShortage({
      recipes,
      ownedBySlug: owned,
      focusSlug: 'arcane_lexicon_seal',
      sellQty: 2
    }),
    null
  );
  // Far from every recipe that uses it: no warning (Elite needs 6 seals and
  // you hold little of its other pieces).
  assert.equal(
    computeSellShortage({
      recipes,
      ownedBySlug: { arcane_lexicon_seal: 6 },
      focusSlug: 'arcane_lexicon_seal',
      sellQty: 6
    }),
    null
  );
});

test('selling progress shows the reduced count without going negative', () => {
  const [progress] = computeRecipeProgress({
    recipes: [rare],
    ownedBySlug: { arcane_lexicon_seal: 1 },
    focusSlug: 'arcane_lexicon_seal',
    deltaQty: -5
  });
  const seal = progress.ingredients.find((i) => i.isFocus)!;
  assert.equal(seal.after, 0);
  assert.equal(progress.completesWithDelta, false);
});
