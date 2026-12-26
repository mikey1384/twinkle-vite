import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';
import type { StampLevel } from './directorStamps';
import type { ForgeIngredientDetail } from './types';

// What the server can't see in the Forge, for the daily run: closed codes
// only, best effort, never shown. The server keeps its own record of presses,
// refusals and cards (twinkle-api helpers/inventory/forgeTelemetry.ts).

// Once a day per page load, except an opened Forge (at most one a minute).
const today = () => Math.floor(Date.now() / 86_400_000);

export function reportForgeOpened() {
  reportFeatureHealth({ feature: 'forge', outcome: 'opened' });
}

export function reportStampLook(state: 'ready' | 'used' | 'locked', level: StampLevel) {
  reportFeatureHealth({
    feature: 'forge',
    outcome: 'looked',
    detail: state === 'locked' && level === 'gold' ? 'gold_locked' : state,
    attemptKey: today()
  });
}

export function reportStampSet(craftable: boolean, recipeSlug: string, ingredients: ForgeIngredientDetail[]) {
  if (craftable) {
    reportFeatureHealth({ feature: 'forge', outcome: 'stamp_set', attemptKey: today() });
    return;
  }
  const short = ingredients.filter((ing) => ing.missing > 0);
  if (!short.length) return;
  reportFeatureHealth({
    feature: 'forge',
    outcome: 'blocked',
    detail: 'materials',
    meta: Object.fromEntries(short.map((ing) => [ing.itemSlug, ing.missing])),
    attemptKey: `${today()}:${recipeSlug}`
  });
}

export function reportNothingToForge(reason: 'no_recipe' | 'stamps_hidden') {
  reportFeatureHealth({ feature: 'forge', outcome: 'blocked', detail: reason, attemptKey: today() });
}

// Only a press the server never answered. It counts the rest itself. A lost
// connection reads as status 500 here, and a gateway's own 502-504 has no code.
export function reportForgeNoAnswer(error: any, kind: 'stamp' | 'card' | 'craft') {
  const status = Number(error?.status);
  const gateway = status >= 502 && status <= 504 && !error?.code;
  if (status > 0 && !error?.isTransportError && !gateway) return;
  reportFeatureHealth({ feature: 'forge', outcome: 'no_answer', detail: kind });
}
