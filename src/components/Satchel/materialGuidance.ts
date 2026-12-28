import type {
  AuctionHouseCommodity,
  ForgeIngredientDetail,
  ForgeStatePayload,
  MaterialDropSource,
  SatchelItem
} from './types';

// What a member can be told about a material they lack. Facts come from the
// server (its drop tables build `dropSources`); nothing is restated here.

const MAX_HINT_SOURCES = 3;

export interface MarketAvailability {
  // Why it can't be bought now, worded as in the Auction House. Null when it
  // can be, or when the market isn't known.
  shortage: string | null;
  buyLabel: 'Buy in Trade' | 'Post buy order';
}

// Pass no commodity unless the market was read for this visit: an old count is
// not a fact, so anything unknown falls back to "Buy in Trade".
export function describeMarket(
  commodity?: AuctionHouseCommodity
): MarketAvailability {
  if (commodity?.totalAvailable !== 0) {
    return { shortage: null, buyLabel: 'Buy in Trade' };
  }
  return {
    shortage:
      commodity.myListedQuantity > 0
        ? `only your ${commodity.myListedQuantity} listed`
        : 'none for sale',
    buyLabel: 'Post buy order'
  };
}

// "Word Battles, Arena Bosses, or Trade", or "Word Battles, Arena Bosses ·
// none for sale".
export function describeSources(
  places: string[],
  { shortage }: MarketAvailability
) {
  const list = places.join(', ');
  return shortage ? `${list} · ${shortage}` : `${list}, or Trade`;
}

export function describeWhereToGet({
  dropSources,
  tradable,
  market
}: {
  dropSources?: MaterialDropSource[];
  tradable?: boolean;
  market: MarketAvailability;
}): string | null {
  const labels = [
    ...new Set((dropSources || []).map((source) => source.label))
  ].slice(0, MAX_HINT_SOURCES);
  if (tradable === false) return labels.join(', ') || null;
  return labels.length ? describeSources(labels, market) : market.shortage;
}

// The Satchel lists only what a member owns. This is the same view of a
// material they own none of, from the Auction House's catalog (every tradable
// material, sold or not). Until that arrives, or if it fails, the Forge's own
// ingredient still names it.
export function buildUnownedItem({
  itemSlug,
  commodity,
  forgeState
}: {
  itemSlug: string;
  commodity?: AuctionHouseCommodity;
  forgeState: ForgeStatePayload | null;
}): SatchelItem | null {
  const ingredient = findIngredient(forgeState, itemSlug);
  const known = commodity || ingredient;
  if (!known) return null;
  return {
    itemSlug,
    name: known.name,
    category: commodity?.category || 'reagent',
    rarity: known.rarity,
    tradable: commodity ? true : ingredient?.tradable !== false,
    stackCap: null,
    disenchantIntoSlug: commodity?.disenchantIntoSlug ?? null,
    disenchantIntoName: commodity?.disenchantIntoName ?? null,
    disenchantQty: commodity?.disenchantQty ?? 0,
    iconKey: known.iconKey,
    flavorText: commodity?.flavorText || '',
    tags: [],
    sourceTags: ingredient?.sourceTags || [],
    visualMeta: ingredient?.visualMeta ?? null,
    quantity: 0,
    lockedQuantity: 0,
    availableQuantity: 0,
    firstAcquiredAt: 0,
    updatedAt: 0,
    usedInRecipes: commodity?.usedInRecipes?.length
      ? commodity.usedInRecipes
      : recipesUsing(forgeState, itemSlug),
    dropSources: commodity?.dropSources || []
  };
}

function findIngredient(
  forgeState: ForgeStatePayload | null,
  itemSlug: string
): ForgeIngredientDetail | undefined {
  for (const recipe of forgeState?.recipes || []) {
    const found = recipe.ingredientsDetailed.find(
      (ing) => ing.itemSlug === itemSlug
    );
    if (found) return found;
  }
  const cost = forgeState?.directorStamps?.cost;
  return cost?.itemSlug === itemSlug ? cost : undefined;
}

function recipesUsing(forgeState: ForgeStatePayload | null, itemSlug: string) {
  return (forgeState?.recipes || []).flatMap((recipe) => {
    const used = recipe.ingredientsDetailed.find(
      (ing) => ing.itemSlug === itemSlug
    );
    return used
      ? [
          {
            recipeSlug: recipe.slug,
            recipeName: recipe.name,
            category: recipe.category,
            rarity: recipe.rarity,
            outputType: recipe.outputType,
            requiredQty: used.required
          }
        ]
      : [];
  });
}
