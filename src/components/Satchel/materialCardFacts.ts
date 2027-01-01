import {
  formatCoins,
  formatCompactCoins
} from '~/components/Market/formatters';
import type { MarketPriceHistoryPayload } from '~/components/Market/types';
import type { RecipeProgress } from './recipeProgress';
import type { SatchelItem } from './types';

// What a material card says about price and ownership, in words a first-time
// trader can use. Every number is the server's.

// "1M" and "21k", not "1.0M" and "21.0k".
export function shortCoins(value: number) {
  return formatCompactCoins(value).replace(/\.0(?=[kM]$)/, '');
}

// Enough of this material, but not of the others.
export function describeStillNeeded({ missingAfter }: RecipeProgress) {
  const [first, ...rest] = missingAfter;
  if (!first) return '';
  return `Still needs ${formatCoins(first.quantity)} ${first.name}${
    rest.length ? ` and ${rest.length} more` : ''
  }`;
}

export interface MaterialPriceFacts {
  loading: boolean;
  label: string;
  coins: number | null;
  sub: string;
  // For "worth about N": only ever a price that members really paid.
  worthEach: number | null;
  now: Array<{ label: string; coins: number }>;
}

export function describeMaterialPrice({
  history,
  loading,
  failed,
  tradable,
  lowest,
  topOffer
}: {
  history: MarketPriceHistoryPayload | null;
  loading: boolean;
  failed: boolean;
  tradable: boolean;
  lowest?: number | null;
  topOffer?: number | null;
}): MaterialPriceFacts {
  const none = { loading: false, coins: null, worthEach: null, now: [] };
  if (!tradable) {
    return { ...none, label: 'Price', sub: 'Can’t be traded' };
  }
  const nowLines = [
    lowest ? { label: 'Cheapest now', coins: lowest } : null,
    topOffer ? { label: 'Best offer', coins: topOffer } : null
  ].filter((line) => line !== null);

  const median = history?.medianPrice;
  if (history && median) {
    const { saleCount, p25Price, p75Price } = history;
    const days = parseInt(history.effectiveWindow, 10);
    return {
      loading: false,
      label: history.lowSample ? 'Estimated price' : 'Usual price',
      coins: median,
      sub: history.lowSample
        ? `From only ${saleCount} ${saleCount === 1 ? 'sale' : 'sales'}`
        : p25Price && p75Price && p75Price >= p25Price * 1.1
          ? `Most sell for ${shortCoins(p25Price)}–${shortCoins(p75Price)}`
          : `${formatCoins(saleCount)} sales in ${days} days`,
      worthEach: median,
      now: nowLines
    };
  }
  if (loading) return { ...none, loading: true, label: 'Usual price', sub: '' };

  // Nobody has bought one lately, or that couldn't be read: say what the
  // Auction House has instead.
  const [first, ...rest] = nowLines;
  const why = failed ? 'Usual price didn’t load' : 'No recent sales';
  if (first) {
    return { ...none, label: first.label, coins: first.coins, sub: why, now: rest };
  }
  return { ...none, label: 'Usual price', sub: why };
}

export function describeOwned({
  available,
  item,
  unitPrice
}: {
  available: number;
  item?: Pick<SatchelItem, 'quantity' | 'lockedQuantity' | 'worn'>;
  unitPrice: number | null;
}): { count: number; sub: string } {
  const count = item?.quantity ?? available;
  const inTrades = item ? item.lockedQuantity - (item.worn ? 1 : 0) : 0;
  const sub = !count
    ? 'None yet'
    : inTrades > 0
      ? `${formatCoins(inTrades)} held in trades`
      : item?.worn
        ? 'You’re wearing it'
        : unitPrice
          ? `Worth about ${shortCoins(count * unitPrice)}`
          : 'In your bag';
  return { count, sub };
}
