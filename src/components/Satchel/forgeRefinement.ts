import { isDistilledEssenceSlug } from '~/helpers/aiCardDistillation';

// Upward refinements (API 2.7.66) output a top distill catalyst.
export function isCatalystRefinementRecipe(recipe: {
  category?: string;
  outputConfig?: Record<string, any> | null;
}) {
  return (
    recipe?.category === 'catalyst_transmute' &&
    isDistilledEssenceSlug(String(recipe.outputConfig?.itemSlug || ''))
  );
}

// The craft response's grant, or the completed job's copy of it.
export function getForgeGrantedItem(result: any) {
  const granted =
    result?.grantedItem || result?.job?.outputPayload?.grantedItem || null;
  if (!granted || typeof granted !== 'object' || !granted.itemSlug) {
    return null;
  }
  return granted as {
    itemSlug: string;
    name: string;
    quantity: number;
    balanceAfter: number;
  };
}
