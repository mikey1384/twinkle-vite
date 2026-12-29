// A material, item, wearable or Project Share sale, told in the two members'
// chat (twinkle-api controllers/inventory/saleNotices.ts).
export interface MarketSalePayload {
  name: string;
  quantity: number;
  coins: number;
  buyerId: number;
  sellerId: number;
  itemSlug?: string;
  iconKey?: string;
  buildId?: number;
}

function positiveInteger(value: unknown) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : 0;
}

export function normalizeMarketSale(value: any): MarketSalePayload | null {
  const sale = {
    name: String(value?.name || ''),
    quantity: positiveInteger(value?.quantity),
    coins: positiveInteger(value?.coins),
    buyerId: positiveInteger(value?.buyerId),
    sellerId: positiveInteger(value?.sellerId)
  };
  if (Object.values(sale).some((part) => !part)) return null;
  if (value.kind === 'item' && value.itemSlug) {
    return {
      ...sale,
      itemSlug: String(value.itemSlug),
      iconKey: String(value.iconKey || value.itemSlug)
    };
  }
  const buildId = positiveInteger(value.buildId);
  return value.kind === 'projectShare' && buildId ? { ...sale, buildId } : null;
}

// "3 shares of Red Square", "2 Ink Dust", or just "Ink Dust" for one.
export function tradedThingName({
  name,
  quantity,
  buildId
}: {
  name: string;
  quantity: number;
  buildId?: number;
}) {
  const count = quantity.toLocaleString('en-US');
  if (buildId) return `${count} ${quantity === 1 ? 'share' : 'shares'} of ${name}`;
  return quantity === 1 ? name : `${count} ${name}`;
}
