import request from 'axios';
import URL from '~/constants/URL';
import { withErrorDetails } from '~/helpers/requestErrorDetails';

export default function inventoryRequestHelpers({
  auth,
  handleError
}: {
  auth: () => any;
  handleError: (error: unknown) => Promise<never>;
}) {
  return {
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
      chosenWord
    }: {
      recipeSlug: string;
      clientRequestId: string;
      chosenWord?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/inventory/forge/craft`,
          { recipeSlug, clientRequestId, chosenWord },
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
