import type { SatchelRarity } from './itemArt';

export interface RecipeUsageSummary {
  recipeSlug: string;
  recipeName: string;
  category: string;
  rarity: string;
  outputType: string;
  requiredQty: number;
}

export interface SatchelItem {
  itemSlug: string;
  name: string;
  category:
    | 'curio'
    | 'reagent'
    | 'shard'
    | 'core'
    | 'catalyst'
    | 'consumable'
    | 'trophy';
  rarity: SatchelRarity;
  tradable: boolean;
  stackCap: number | null;
  disenchantIntoSlug: string | null;
  disenchantIntoName?: string | null;
  disenchantQty: number;
  iconKey: string;
  flavorText: string;
  tags: string[];
  sourceTags: string[];
  visualMeta: Record<string, any> | null;
  quantity: number;
  lockedQuantity: number;
  availableQuantity: number;
  firstAcquiredAt: number;
  updatedAt: number;
  usedInRecipes: RecipeUsageSummary[];
}

export interface ForgeIngredientDetail {
  itemSlug: string;
  name: string;
  rarity: SatchelRarity;
  iconKey: string;
  sourceTags?: string[];
  visualMeta?: Record<string, any> | null;
  required: number;
  owned: number;
  available: number;
  locked: number;
  missing: number;
}

export interface ForgeRecipe {
  slug: string;
  name: string;
  category: string;
  rarity: SatchelRarity;
  outputType: string;
  outputConfig: Record<string, any>;
  description: string;
  sortOrder: number;
  ingredientsDetailed: ForgeIngredientDetail[];
  craftable: boolean;
  blockedReason: string | null;
  outputItemMeta?: {
    itemSlug: string;
    name: string;
    rarity: SatchelRarity;
    iconKey: string;
    owned: number;
    stackCap: number | null;
  } | null;
}

export interface ForgeStatePayload {
  recipes: ForgeRecipe[];
  recentJobs: Array<{
    id: number;
    recipeSlug: string;
    status: string;
    outputType: string;
    outputRefId: number | null;
    outputPayload: Record<string, any> | null;
    createdAt: number;
    completedAt: number | null;
  }>;
  satchel: {
    items: SatchelItem[];
    totalStacks: number;
    totalEscrowed: number;
    inkDustBalance: number;
    updatedAt: number;
  };
  conqueredWords: Array<{ word: string; wordLevel: number }>;
}
