import axios, { AxiosRequestConfig } from 'axios';
import labelledRequest from './axiosInstance';
import URL from '~/constants/URL';
import { withErrorDetails } from '~/helpers/requestErrorDetails';

// Coins leave the member on these four, so the server must hear when the tap
// was Zero's or Ciel's (it refuses those). Posts are never retried.
const SPENDS_COINS = /\/inventory\/ah\/(buy|buy-orders|shares\/buy|shares\/bids)$/;
const request = {
  get: axios.get,
  post(url: string, data?: unknown, config?: AxiosRequestConfig) {
    return SPENDS_COINS.test(url)
      ? labelledRequest.post(url, data, config)
      : axios.post(url, data, config);
  }
};

export default function inventoryRequestHelpers({
  auth,
  handleError
}: {
  auth: () => any;
  handleError: (error: unknown) => Promise<never>;
}) {
  return {
    async loadEmojiKeyboard() {
      try {
        const { data } = await request.get(`${URL}/emoji`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadEmojiMonsters({ cursor = 0, search = '' }: { cursor?: number; search?: string }) {
      try {
        const { data } = await request.get(
          `${URL}/emoji/monsters?cursor=${cursor}&search=${encodeURIComponent(search)}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadEmojiCraftCards(cursor = 0) {
      try {
        const { data } = await request.get(`${URL}/emoji/cards?cursor=${cursor}`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async craftCardEmoji(cardId: number, confirmedEnergyCostPercent: number) {
      try {
        const { data } = await request.post(`${URL}/emoji/craft`, { cardId, confirmedEnergyCostPercent }, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadSatchel() {
      try {
        const { data } = await request.get(`${URL}/inventory/satchel`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async disenchantMaterial({
      itemSlug,
      quantity,
      clientRequestId
    }: {
      itemSlug: string;
      quantity: number;
      clientRequestId: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/inventory/disenchant`,
          { itemSlug, quantity, clientRequestId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadForgeState() {
      try {
        const { data } = await request.get(`${URL}/inventory/forge`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async forgeRecipe({
      recipeSlug,
      clientRequestId,
      chosenWord,
      stamp,
      memberName
    }: {
      recipeSlug: string;
      clientRequestId: string;
      chosenWord?: string;
      stamp?: string;
      memberName?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/inventory/forge/craft`,
          { recipeSlug, clientRequestId, chosenWord, stamp, memberName },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async useBattleConsumable({
      playId,
      itemSlug,
      clientRequestId,
      questionIndex,
      rehunt = false
    }: {
      playId: number;
      itemSlug: string;
      clientRequestId: string;
      questionIndex?: number;
      rehunt?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/vocabulary/battle/consumable`,
          { playId, itemSlug, clientRequestId, questionIndex, rehunt },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadTradeMaterials({
      partnerId,
      type
    }: {
      partnerId: number;
      type: 'offer' | 'want';
    }) {
      try {
        const { data } = await request.get(
          `${URL}/inventory/trade-materials?partnerId=${partnerId}&type=${type}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAuctionHouseCommodities() {
      try {
        const { data } = await request.get(
          `${URL}/inventory/ah/commodities`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async listAuctionHouseItem({
      itemSlug,
      quantity,
      unitPriceCoins,
      clientRequestId
    }: {
      itemSlug: string;
      quantity: number;
      unitPriceCoins: number;
      clientRequestId: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/inventory/ah/list`,
          { itemSlug, quantity, unitPriceCoins, clientRequestId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async buyAuctionHouseCommodity({
      itemSlug,
      quantity,
      maxTotalCoins,
      clientRequestId
    }: {
      itemSlug: string;
      quantity: number;
      maxTotalCoins: number;
      clientRequestId: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/inventory/ah/buy`,
          { itemSlug, quantity, maxTotalCoins, clientRequestId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async cancelAuctionHouseListing(listingId: number) {
      try {
        const { data } = await request.post(
          `${URL}/inventory/ah/cancel/${listingId}`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMyAuctionHouseActivity() {
      try {
        const { data } = await request.get(`${URL}/inventory/ah/mine`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Buy orders (bids). A 409 ASK_AVAILABLE carries `details` (the cheaper
    // ask to confirm), which the shared error shape doesn't keep, so it is
    // re-attached here.
    async createAuctionHouseBuyOrder({
      itemSlug,
      quantity,
      unitPrice,
      clientRequestId
    }: {
      itemSlug: string;
      quantity: number;
      unitPrice: number;
      clientRequestId: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/inventory/ah/buy-orders`,
          { itemSlug, quantity, unitPrice, clientRequestId },
          auth()
        );
        return data;
      } catch (error) {
        return withErrorDetails(error, handleError);
      }
    },
    async instantSellAuctionHouseItem({
      itemSlug,
      quantity,
      minUnitPrice,
      clientRequestId
    }: {
      itemSlug: string;
      quantity: number;
      minUnitPrice: number;
      clientRequestId: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/inventory/ah/instant-sell`,
          { itemSlug, quantity, minUnitPrice, clientRequestId },
          auth()
        );
        return data;
      } catch (error) {
        return withErrorDetails(error, handleError);
      }
    },
    async cancelAuctionHouseBuyOrder(orderId: number) {
      try {
        const { data } = await request.post(
          `${URL}/inventory/ah/buy-orders/${orderId}/cancel`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async reclaimAuctionHouseBuyOrders() {
      try {
        const { data } = await request.post(
          `${URL}/inventory/ah/buy-orders/reclaim`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async reclaimExpiredAuctionListings() {
      try {
        const { data } = await request.post(
          `${URL}/inventory/ah/reclaim`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadTradeMarketSummary() {
      try {
        const { data } = await request.get(
          `${URL}/inventory/ah/market-summary`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadTradeFeed({
      category,
      cursor
    }: {
      category?: string;
      cursor?: string | null;
    } = {}) {
      const params = new URLSearchParams();
      if (category && category !== 'all') params.set('category', category);
      if (cursor) params.set('cursor', cursor);
      try {
        const { data } = await request.get(
          `${URL}/inventory/ah/feed?${params}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMarketPriceHistory({
      assetType,
      window,
      quality,
      color,
      level,
      cardId,
      itemSlug,
      buildId
    }: {
      assetType: 'ai_card' | 'material' | 'project_share';
      window?: '7d' | '30d' | '90d';
      quality?: string | null;
      color?: string | null;
      level?: number | null;
      cardId?: number | null;
      itemSlug?: string | null;
      buildId?: number | null;
    }) {
      try {
        const params: Record<string, string | number> = { assetType };
        if (window) params.window = window;
        if (quality) params.quality = quality;
        if (color) params.color = color;
        if (level != null) params.level = level;
        if (cardId != null) params.cardId = cardId;
        if (itemSlug) params.itemSlug = itemSlug;
        if (buildId != null) params.buildId = buildId;
        const { data } = await request.get(
          `${URL}/inventory/ah/price-history`,
          { params }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAICardBenchmarks() {
      try {
        const { data } = await request.get(
          `${URL}/inventory/ah/ai-card-benchmarks`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAuctionHouseProjectShares() {
      try {
        const { data } = await request.get(
          `${URL}/inventory/ah/shares`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async listAuctionHouseProjectShares({
      buildId,
      shares,
      unitPriceCoins,
      clientRequestId
    }: {
      buildId: number;
      shares: number;
      unitPriceCoins: number;
      clientRequestId: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/inventory/ah/shares/list`,
          { buildId, shares, unitPriceCoins, clientRequestId },
          auth()
        );
        return data;
      } catch (error) {
        return withErrorDetails(error, handleError);
      }
    },
    async buyAuctionHouseProjectShares({
      listingId,
      shares,
      maxTotalCoins,
      clientRequestId
    }: {
      listingId: number;
      shares?: number;
      maxTotalCoins?: number;
      clientRequestId: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/inventory/ah/shares/buy`,
          { listingId, shares, maxTotalCoins, clientRequestId },
          auth()
        );
        return data;
      } catch (error) {
        return withErrorDetails(error, handleError);
      }
    },
    async cancelAuctionHouseProjectShareListing(listingId: number) {
      try {
        const { data } = await request.post(
          `${URL}/inventory/ah/shares/cancel/${listingId}`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async createAuctionHouseProjectShareBid({
      buildId,
      shares,
      unitPriceCoins,
      clientRequestId
    }: {
      buildId: number;
      shares: number;
      unitPriceCoins: number;
      clientRequestId: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/inventory/ah/shares/bids`,
          { buildId, shares, unitPriceCoins, clientRequestId },
          auth()
        );
        return data;
      } catch (error) {
        return withErrorDetails(error, handleError);
      }
    },
    async cancelAuctionHouseProjectShareBid(bidId: number) {
      try {
        const { data } = await request.post(
          `${URL}/inventory/ah/shares/bids/${bidId}/cancel`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async instantSellAuctionHouseProjectShares({
      buildId,
      shares,
      minUnitPriceCoins,
      clientRequestId
    }: {
      buildId: number;
      shares: number;
      minUnitPriceCoins?: number;
      clientRequestId: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/inventory/ah/shares/sell-to-bids`,
          { buildId, shares, minUnitPriceCoins, clientRequestId },
          auth()
        );
        return data;
      } catch (error) {
        return withErrorDetails(error, handleError);
      }
    }
  };
}
