import request from 'axios';
import URL from '~/constants/URL';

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
    }
  };
}
