import type { AuctionHousePriceLevel } from './types';

export interface CommodityBuyQuote {
  requestedQuantity: number;
  filledQuantity: number;
  shortfall: number;
  totalCoins: number;
  tierBreakdown: Array<{
    unitPriceCoins: number;
    quantity: number;
    subtotalCoins: number;
  }>;
}

export function computeCommodityBuyQuote(
  priceLevels: AuctionHousePriceLevel[],
  quantity: number
): CommodityBuyQuote {
  const safeQty = Math.max(0, Math.floor(Number(quantity) || 0));
  if (safeQty <= 0 || !Array.isArray(priceLevels) || priceLevels.length === 0) {
    return {
      requestedQuantity: safeQty,
      filledQuantity: 0,
      shortfall: safeQty,
      totalCoins: 0,
      tierBreakdown: []
    };
  }

  let remaining = safeQty;
  let totalCoins = 0;
  const tierBreakdown: CommodityBuyQuote['tierBreakdown'] = [];

  for (const level of priceLevels) {
    if (remaining <= 0) break;
    const avail = Math.max(0, Math.floor(Number(level.quantity) || 0));
    const unitPrice = Math.max(0, Math.floor(Number(level.unitPriceCoins) || 0));
    if (avail <= 0 || unitPrice <= 0) continue;
    const take = Math.min(remaining, avail);
    const subtotalCoins = take * unitPrice;
    tierBreakdown.push({
      unitPriceCoins: unitPrice,
      quantity: take,
      subtotalCoins
    });
    totalCoins += subtotalCoins;
    remaining -= take;
  }

  return {
    requestedQuantity: safeQty,
    filledQuantity: safeQty - remaining,
    shortfall: remaining,
    totalCoins,
    tierBreakdown
  };
}

// Mirrors the server's Auction House settlement. The live fee is 0% (sellers
// keep 100%); pass the order book's `feeRatePercent` so a future nonzero rate
// set on the server shows up here without a website change.
export const DEFAULT_AH_FEE_RATE_PERCENT = 0;

export function computeSellerProceeds(
  quantity: number,
  unitPriceCoins: number,
  feeRatePercent = DEFAULT_AH_FEE_RATE_PERCENT
): {
  grossCoins: number;
  feeCoins: number;
  netCoins: number;
} {
  const qty = Math.max(0, Math.floor(Number(quantity) || 0));
  const price = Math.max(0, Math.floor(Number(unitPriceCoins) || 0));
  const rate = Math.max(0, Math.min(100, Math.floor(Number(feeRatePercent) || 0)));
  const grossCoins = qty * price;
  const feeCoins = Math.floor((grossCoins * rate) / 100);
  const netCoins = grossCoins - feeCoins;
  return { grossCoins, feeCoins, netCoins };
}

export function formatTimeRemaining(
  expiresAtSeconds: number,
  nowSeconds = Math.floor(Date.now() / 1000)
): string {
  const diff = Math.floor(expiresAtSeconds - nowSeconds);
  if (diff <= 0) return 'Expired';
  const hours = Math.floor(diff / 3600);
  const mins = Math.floor((diff % 3600) / 60);
  // Seven-day asks and bids read better in days than "167h 59m".
  if (hours >= 72) {
    const days = Math.floor(hours / 24);
    const restHours = hours % 24;
    return restHours > 0 ? `${days}d ${restHours}h left` : `${days}d left`;
  }
  if (hours >= 1) {
    return `${hours}h ${mins}m left`;
  }
  if (mins >= 1) {
    return `${mins}m left`;
  }
  return '<1m left';
}

// The most that `coins` can buy, cheapest first.
export function computeAffordableQuantity(
  priceLevels: AuctionHousePriceLevel[],
  coins: number
): number {
  let left = Math.max(0, Math.floor(Number(coins) || 0));
  let total = 0;
  for (const level of priceLevels || []) {
    const avail = Math.max(0, Math.floor(Number(level.quantity) || 0));
    const price = Math.max(0, Math.floor(Number(level.unitPriceCoins) || 0));
    const take = price > 0 ? Math.min(avail, Math.floor(left / price)) : avail;
    total += take;
    left -= take * price;
    if (take < avail) break;
  }
  return total;
}
