export type MarketAssetType = 'ai_card' | 'material' | 'project_share';
export type MarketHistoryWindow = '7d' | '30d' | '90d';
export type MarketHistoryScope =
  | 'card'
  | 'color_quality'
  | 'quality_fallback'
  | 'quality'
  | 'color'
  | 'all'
  | 'material'
  | 'project_share';

export type AICardQuality =
  | 'common'
  | 'superior'
  | 'rare'
  | 'elite'
  | 'legendary';

export interface DailyPricePoint {
  dayStart: number;
  medianPrice: number;
  minPrice: number;
  maxPrice: number;
  volumeCoins: number;
  tradeCount: number;
  totalQty: number;
}

export interface RecentMarketSale {
  id: number;
  priceCoins: number;
  unitPriceCoins: number;
  quantity: number;
  timestamp: number;
  label?: string;
  quality?: string | null;
  level?: number;
  cardId?: number;
}

export interface MarketPriceHistoryPayload {
  assetType: MarketAssetType;
  scope: MarketHistoryScope;
  requestedWindow: MarketHistoryWindow;
  effectiveWindow: MarketHistoryWindow;
  expandedWindow: boolean;
  lowSample: boolean;
  subject: {
    label: string;
    quality?: AICardQuality | null;
    color?: string | null;
    level?: number | null;
    cardId?: number | null;
    itemSlug?: string | null;
    buildId?: number | null;
  };
  medianPrice: number | null;
  latestPrice: number | null;
  p25Price: number | null;
  p75Price: number | null;
  minPrice: number | null;
  maxPrice: number | null;
  saleCount: number;
  totalQty: number;
  totalVolumeCoins: number;
  deltaPct: number | null;
  series: DailyPricePoint[];
  recentSales: RecentMarketSale[];
  generatedAt: number;
}

export interface AICardQualityBenchmark {
  quality: AICardQuality;
  medianPrice: number | null;
  p25Price: number | null;
  p75Price: number | null;
  minPrice: number | null;
  maxPrice: number | null;
  saleCount: number;
  effectiveWindow: '30d' | '90d';
  lowSample: boolean;
  sparkline: number[];
}

export interface AICardBenchmarksPayload {
  generatedAt: number;
  benchmarks: Record<AICardQuality, AICardQualityBenchmark>;
}

export interface MarketPriceHistoryRequestParams {
  assetType: MarketAssetType;
  window?: MarketHistoryWindow;
  quality?: string | null;
  color?: string | null;
  level?: number | null;
  cardId?: number | null;
  itemSlug?: string | null;
  buildId?: number | null;
}
