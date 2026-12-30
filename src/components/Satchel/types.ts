import type { SatchelRarity } from './itemArt';
import type {
  AICardQuality,
  AICardQualityBenchmark
} from '~/components/Market/types';

export interface RecipeUsageSummary {
  recipeSlug: string;
  recipeName: string;
  category: string;
  rarity: string;
  outputType: string;
  requiredQty: number;
}

export interface MaterialDropSource {
  key:
    | 'vocab_roulette'
    | 'word_battle'
    | 'arena_boss'
    | 'arena_solo'
    | 'ai_card_distill'
    | 'forge'
    | 'disenchant';
  label: string;
  detail: string;
}

export interface CatalogRecipeIngredient {
  itemSlug: string;
  name: string;
  rarity: SatchelRarity;
  iconKey: string;
  quantity: number;
}

// Canonical recipe view from the server (crafting_recipes + item_definitions).
export interface CatalogRecipe {
  slug: string;
  name: string;
  category: string;
  rarity: SatchelRarity;
  outputType: string;
  outputItemSlug: string | null;
  description: string;
  sortOrder: number;
  ingredients: CatalogRecipeIngredient[];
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
    | 'trophy'
    | 'cosmetic';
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
  // One of the locked units is on the member's avatar.
  worn?: boolean;
  availableQuantity: number;
  firstAcquiredAt: number;
  updatedAt: number;
  usedInRecipes: RecipeUsageSummary[];
  dropSources?: MaterialDropSource[];
}

export interface ForgeIngredientDetail {
  itemSlug: string;
  name: string;
  rarity: SatchelRarity;
  tradable?: boolean;
  iconKey: string;
  sourceTags?: string[];
  visualMeta?: Record<string, any> | null;
  required: number;
  owned: number;
  available: number;
  locked: number;
  missing: number;
}

// The member's username spelled with beaten monsters. An empty letter takes any.
export interface NameSealState {
  username: string;
  minLevel: number;
  letters: Array<{ letter: string; word: string | null; wordLevel: number | null }>;
  missing: string[];
  made: boolean;
  blockedReason: string | null;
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
  // Only on the Name Seal recipe.
  nameSeal?: NameSealState;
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
    recipeViews?: CatalogRecipe[];
    updatedAt: number;
  };
  conqueredWords: Array<{ word: string; wordLevel: number }>;
  // Absent until the API that knows stamps is live.
  directorStamps?: {
    cost: ForgeIngredientDetail;
    directors: Array<{
      examKey: string;
      name: string;
      looks: Record<string, string>;
      // Mastered: every stamp works and none runs out.
      gold: boolean;
      stamps: Array<{ level: string; state: 'locked' | 'ready' | 'used' }>;
    }>;
  };
}

export interface AuctionHousePriceLevel {
  unitPriceCoins: number;
  quantity: number;
  listingCount: number;
}

export interface AuctionHouseCommodity {
  itemSlug: string;
  name: string;
  category: SatchelItem['category'];
  rarity: SatchelRarity;
  iconKey: string;
  flavorText: string;
  lowestUnitPrice: number | null;
  totalAvailable: number;
  priceLevels: AuctionHousePriceLevel[];
  marketLowestUnitPrice: number | null;
  marketTotalAvailable: number;
  myListedQuantity: number;
  myAvailableQuantity: number;
  usedInRecipes?: RecipeUsageSummary[];
  dropSources?: MaterialDropSource[];
  disenchantIntoSlug?: string | null;
  disenchantIntoName?: string | null;
  disenchantQty?: number;
  // Buy-order (bid) side of the book. Top five levels, highest first; the
  // viewer's own bids are included and flagged with hasMine.
  highestBuyOrderPrice?: number | null;
  totalBuyOrderQty?: number;
  buyOrderLevels?: AuctionHouseBidLevel[];
  // What Instant Sell can actually fill: top five non-self levels, restricted
  // buyers skipped, each buyer's stack space allocated. null = nothing.
  highestExecutableBuyOrderPrice?: number | null;
  executableBuyOrderLevels?: AuctionHouseExecutableLevel[];
  lastSoldPrice?: number | null;
  lastSoldAt?: number | null;
  sourceHint?: string;
  hasActiveMarket?: boolean;
}

export interface AuctionHouseBidLevel {
  unitPrice: number;
  quantity: number;
  orderCount: number;
  hasMine: boolean;
}

export interface AuctionHouseExecutableLevel {
  unitPrice: number;
  quantity: number;
}

export interface AuctionHouseBuyOrder {
  id: number;
  buyerUserId: number;
  itemSlug: string;
  unitPrice: number;
  qtyTotal: number;
  qtyRemaining: number;
  escrowedCoins: number;
  status: 'active' | 'filled' | 'cancelled' | 'expired';
  expiresAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface AuctionHouseInstantFill {
  tradeId: number;
  buyOrderId: number;
  buyerUserId: number;
  quantity: number;
  unitPrice: number;
  grossCoins: number;
}

export interface AuctionHouseCommoditiesPayload {
  commodities: AuctionHouseCommodity[];
  recipes?: CatalogRecipe[];
  feeRatePercent: number;
  listingDurationHours: number;
  updatedAt: number;
}

export interface AuctionHouseListing {
  id: number;
  sellerUserId: number;
  itemSlug: string;
  itemName: string;
  rarity: SatchelRarity;
  iconKey: string;
  quantityTotal: number;
  quantityRemaining: number;
  unitPriceCoins: number;
  status: 'active' | 'sold' | 'cancelled' | 'expired';
  expiresAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface AuctionHouseFill {
  tradeId: number;
  listingId: number;
  sellerUserId: number;
  quantity: number;
  unitPriceCoins: number;
  grossCoins: number;
  feeCoins: number;
  sellerNetCoins: number;
}

export interface AuctionHouseTradeHistoryItem {
  id: number;
  // exactly one identifies the source: a listing (ask) or a buy order (bid)
  listingId: number | null;
  buyOrderId?: number | null;
  role: 'buy' | 'sell';
  itemSlug: string;
  itemName: string;
  rarity: SatchelRarity;
  iconKey: string;
  quantity: number;
  unitPriceCoins: number;
  grossCoins: number;
  feeCoins: number;
  sellerNetCoins: number;
  counterpartyUserId: number;
  counterpartyUsername: string;
  createdAt: number;
}

export interface ReclaimedExpiredItem {
  listingId: number;
  itemSlug: string;
  itemName: string;
  quantity: number;
}

export interface MyAuctionHousePayload {
  activeListings: AuctionHouseListing[];
  pastListings: AuctionHouseListing[];
  recentTrades: AuctionHouseTradeHistoryItem[];
  reclaimedItems: ReclaimedExpiredItem[];
  maxActiveListings: number;
  feeRatePercent: number;
  listingDurationHours: number;
  updatedAt: number;
  buyOrders?: AuctionHouseBuyOrder[];
  maxActiveBuyOrders?: number;
  reclaimedBuyOrders?: AuctionHouseBuyOrder[];
  refundedCoins?: number;
  coins?: number;
  hasMoreExpiredBuyOrders?: boolean;
}

export type TradeMarketCategory = 'project_shares' | 'ai_cards' | 'materials';

export interface MarketPulse24h {
  activeListings: number;
  trades24h: number;
  coinVolume24h: number;
  activeBids: number;
}

export interface ProjectShareTopMover {
  buildId: number;
  title: string;
  founderUsername: string;
  thumbnailUrl: string | null;
  priceCoins: number;
  priceSource: 'last_trade' | 'ask' | 'bid';
  deltaPct: number | null;
  trades24h: number;
  coinVolume24h: number;
  openListings: number;
  sharesForSale: number;
  bestBidCoins: number | null;
  sparkline?: number[];
}

export interface ProjectSharesMarketSummary {
  activeMarkets: number;
  activeListings: number;
  activeBids: number;
  activeOrders: number;
  trades24h: number;
  coinVolume24h: number;
  topMovers: ProjectShareTopMover[];
}

export interface AICardMarketHighlight {
  imagePath?: string | null;
  edition?: number;
  cardId: number;
  label: string;
  quality: string | null;
  level: number;
  priceCoins: number;
  createdAt?: number;
}

export interface AICardsMarketSummary {
  activeListings: number;
  activeBids: number;
  floorPrice: number | null;
  trades24h: number;
  coinVolume24h: number;
  biggestSale24h: AICardMarketHighlight | null;
  hotListings: AICardMarketHighlight[];
  qualityBenchmarks?: Record<AICardQuality, AICardQualityBenchmark>;
}

export interface MaterialTrendingItem {
  itemSlug: string;
  name: string;
  rarity: string;
  iconKey: string;
  floorPrice: number | null;
  lastTradePrice: number | null;
  deltaPct: number | null;
  activeListings: number;
  totalQty: number;
  trades24h: number;
  coinVolume24h: number;
  sparkline?: number[];
}

export interface MaterialsMarketSummary {
  activeListings: number;
  activeBids: number;
  floorPrice: number | null;
  trades24h: number;
  coinVolume24h: number;
  trendingItems: MaterialTrendingItem[];
}

export interface MarketTapeItem {
  aiCard?: AICardMarketHighlight;
  material?: Pick<MaterialTrendingItem, 'itemSlug' | 'rarity'> & {
    iconKey?: string;
    quantity?: number;
  };
  kind: 'trade' | 'listing';
  category: TradeMarketCategory;
  label: string;
  sublabel: string;
  priceCoins: number;
  deltaPct: number | null;
  createdAt: number;
  targetId?: number | string;
}

export interface TradeMarketSummaryPayload {
  generatedAt: number;
  pulse24h: MarketPulse24h;
  projectShares: ProjectSharesMarketSummary;
  aiCards: AICardsMarketSummary;
  materials: MaterialsMarketSummary;
  recentTape: MarketTapeItem[];
}

// Why some of an item can't be used right now: it's on the member's avatar, in
// an open trade, or both.
export function describeHeld({
  lockedQuantity,
  worn
}: Pick<SatchelItem, 'lockedQuantity' | 'worn'>, mine = true) {
  const inTrade = lockedQuantity - (worn ? 1 : 0);
  return [worn && (mine ? 'You’re wearing it' : 'They’re wearing it'), inTrade > 0 && `${inTrade} escrowed`]
    .filter(Boolean)
    .join(', ');
}
