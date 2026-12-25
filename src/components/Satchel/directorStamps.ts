import type { ForgeIngredientDetail, ForgeRecipe, ForgeStatePayload } from './types';

export type DirectorStamps = NonNullable<ForgeStatePayload['directorStamps']>;
export type DirectorStampOption = DirectorStamps['directors'][number];
export type StampLevel = 'easy' | 'normal' | 'hard' | 'gold';
export const STAMP_LEVELS: { level: StampLevel; label: string }[] = [
  { level: 'easy', label: 'Easy' },
  { level: 'normal', label: 'Normal' },
  { level: 'hard', label: 'Hard' },
  { level: 'gold', label: 'Gold' }
];

// Mastery opens every look and never runs out.
export function getStampState(director: DirectorStampOption, level: StampLevel) {
  if (director.gold) return 'ready';
  return director.stamps.find((stamp) => stamp.level === level)?.state || 'locked';
}

export function parseStamp(stamp: string, stamps?: DirectorStamps | null) {
  const at = stamp.lastIndexOf(':');
  const director = stamps?.directors.find(({ examKey }) => examKey === stamp.slice(0, at));
  const option = STAMP_LEVELS.find(({ level }) => level === stamp.slice(at + 1));
  return director && option ? { director, ...option } : null;
}

// A stamp adds its cost to the recipe, or to the row the recipe already has.
export function addStampCost(recipe: ForgeRecipe, cost: ForgeIngredientDetail): ForgeIngredientDetail[] {
  const more = (ing: ForgeIngredientDetail) => {
    const required = ing.required + cost.required;
    return { ...ing, required, missing: Math.max(0, required - ing.available) };
  };
  return recipe.ingredientsDetailed.some(({ itemSlug }) => itemSlug === cost.itemSlug)
    ? recipe.ingredientsDetailed.map((ing) => (ing.itemSlug === cost.itemSlug ? more(ing) : ing))
    : [...recipe.ingredientsDetailed, cost];
}
