import { makesBlackCard } from './nameSeal';
import type {
  CatalogRecipe,
  CatalogRecipeIngredient,
  ForgeRecipe,
  SatchelItem
} from './types';

// Pure recipe-progress math shared by the Auction House, Satchel and trade
// views. Every count comes from canonical server state (Satchel available
// quantities); `deltaQty` is only the hypothetical change the member is
// considering (+N when buying, −N when selling) and is never written anywhere.

export interface RecipeIngredientProgress extends CatalogRecipeIngredient {
  owned: number;
  after: number;
  isFocus: boolean;
  satisfiedBefore: boolean;
  satisfiedAfter: boolean;
}

export interface RecipeProgress {
  recipe: CatalogRecipe;
  ingredients: RecipeIngredientProgress[];
  focusRequired: number;
  readyBefore: boolean;
  readyAfter: boolean;
  completesWithDelta: boolean;
  missingAfter: Array<{ itemSlug: string; name: string; quantity: number }>;
}

export function buildOwnedBySlug(
  items: Array<Pick<SatchelItem, 'itemSlug' | 'availableQuantity'>>
): Record<string, number> {
  const owned: Record<string, number> = {};
  for (const item of items || []) {
    owned[item.itemSlug] = Math.max(0, Math.floor(item.availableQuantity || 0));
  }
  return owned;
}

// Adapts Forge payload recipes (ingredientsDetailed) to the catalog shape so
// older API responses without `recipeViews` still drive the inspector.
export function catalogRecipesFromForge(recipes: ForgeRecipe[]): CatalogRecipe[] {
  return (recipes || []).map((recipe) => ({
    slug: recipe.slug,
    name: recipe.name,
    category: recipe.category,
    rarity: recipe.rarity,
    outputType: recipe.outputType,
    outputItemSlug:
      recipe.outputType === 'satchel_item'
        ? String(recipe.outputConfig?.itemSlug || '') || null
        : null,
    description: recipe.description,
    sortOrder: recipe.sortOrder,
    ingredients: recipe.ingredientsDetailed.map((ing) => ({
      itemSlug: ing.itemSlug,
      name: ing.name,
      rarity: ing.rarity,
      iconKey: ing.iconKey,
      quantity: ing.required
    }))
  }));
}

export function computeRecipeProgress({
  recipes,
  ownedBySlug,
  focusSlug,
  deltaQty = 0
}: {
  recipes: CatalogRecipe[];
  ownedBySlug: Record<string, number>;
  focusSlug: string;
  deltaQty?: number;
}): RecipeProgress[] {
  const delta = Math.trunc(Number(deltaQty) || 0);
  const result: RecipeProgress[] = [];
  for (const recipe of recipes || []) {
    const focusIngredient = recipe.ingredients.find(
      (ing) => ing.itemSlug === focusSlug
    );
    if (!focusIngredient) continue;
    const ingredients = recipe.ingredients.map((ing) => {
      const owned = Math.max(0, ownedBySlug[ing.itemSlug] || 0);
      const isFocus = ing.itemSlug === focusSlug;
      const after = isFocus ? Math.max(0, owned + delta) : owned;
      return {
        ...ing,
        owned,
        after,
        isFocus,
        satisfiedBefore: owned >= ing.quantity,
        satisfiedAfter: after >= ing.quantity
      };
    });
    const readyBefore = ingredients.every((ing) => ing.satisfiedBefore);
    const readyAfter = ingredients.every((ing) => ing.satisfiedAfter);
    result.push({
      recipe,
      ingredients,
      focusRequired: focusIngredient.quantity,
      readyBefore,
      readyAfter,
      completesWithDelta: delta > 0 && readyAfter && !readyBefore,
      missingAfter: ingredients
        .filter((ing) => !ing.satisfiedAfter)
        .map((ing) => ({
          itemSlug: ing.itemSlug,
          name: ing.name,
          quantity: ing.quantity - ing.after
        }))
    });
  }
  return result.sort((a, b) => a.recipe.sortOrder - b.recipe.sortOrder);
}

/**
 * How many of `focusSlug` the member must buy so this recipe becomes ready.
 * Returns null when other ingredients are still short (buying this item alone
 * can't finish it) or when they already have enough.
 */
export function computeQtyToComplete({
  recipe,
  ownedBySlug,
  focusSlug
}: {
  recipe: CatalogRecipe;
  ownedBySlug: Record<string, number>;
  focusSlug: string;
}): number | null {
  let focusShort = 0;
  for (const ing of recipe.ingredients) {
    const owned = Math.max(0, ownedBySlug[ing.itemSlug] || 0);
    if (ing.itemSlug === focusSlug) {
      focusShort = Math.max(0, ing.quantity - owned);
    } else if (owned < ing.quantity) {
      return null;
    }
  }
  return focusShort > 0 ? focusShort : null;
}

export interface SellShortageWarning {
  recipeSlug: string;
  recipeName: string;
  keep: number;
  required: number;
}

// A recipe counts as "close" when the member already holds at least half of
// the other ingredients it needs (measured in pieces, capped per ingredient).
const CLOSE_TO_RECIPE_RATIO = 0.5;

/**
 * Warns when selling `sellQty` would drop the member below what a recipe needs
 * of this item, for recipes they already qualify for or are close to.
 */
export function computeSellShortage({
  recipes,
  ownedBySlug,
  focusSlug,
  sellQty
}: {
  recipes: CatalogRecipe[];
  ownedBySlug: Record<string, number>;
  focusSlug: string;
  sellQty: number;
}): SellShortageWarning | null {
  const qty = Math.max(0, Math.floor(Number(sellQty) || 0));
  if (qty <= 0) return null;
  const owned = Math.max(0, ownedBySlug[focusSlug] || 0);
  const keep = Math.max(0, owned - qty);
  let best: (SellShortageWarning & { score: number }) | null = null;
  for (const recipe of recipes || []) {
    const focus = recipe.ingredients.find((ing) => ing.itemSlug === focusSlug);
    if (!focus) continue;
    if (owned < focus.quantity || keep >= focus.quantity) continue;
    const others = recipe.ingredients.filter((ing) => ing.itemSlug !== focusSlug);
    const needed = others.reduce((sum, ing) => sum + ing.quantity, 0);
    const held = others.reduce(
      (sum, ing) =>
        sum + Math.min(ing.quantity, Math.max(0, ownedBySlug[ing.itemSlug] || 0)),
      0
    );
    const score = needed > 0 ? held / needed : 1;
    if (score < CLOSE_TO_RECIPE_RATIO) continue;
    if (!best || score > best.score) {
      best = {
        recipeSlug: recipe.slug,
        recipeName: recipe.name,
        keep,
        required: focus.quantity,
        score
      };
    }
  }
  if (!best) return null;
  const { score: _score, ...warning } = best;
  return warning;
}

export function describeRecipeOutput(recipe: CatalogRecipe): string {
  if (makesBlackCard(recipe.outputType)) return 'Black AI Card';
  if (recipe.category === 'battle_consumable') return 'Battle Craft';
  if (recipe.category === 'catalyst_transmute') return 'Catalyst';
  return 'Satchel item';
}

export function recipeOutputIconKey(recipe: CatalogRecipe): string {
  if (makesBlackCard(recipe.outputType)) return 'black_card';
  return recipe.outputItemSlug || 'chest';
}
