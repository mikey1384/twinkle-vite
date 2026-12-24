import type { AuctionHouseBuyOrder, AuctionHouseCommodity } from './types';

interface QuoteLevel {
  unitPrice: number;
  quantity: number;
  hasMine?: boolean;
}

// Pure Auction House market helpers (book ordering, filters, bid escrow,
// Instant Sell quotes, idempotent request IDs). Every number shown from these
// is a preview; balances and inventory always come from the server response.

export type MarketFilter =
  | 'all'
  | 'in_bag'
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary';

// Server limits (twinkle-api auctionHouseBuyOrders).
export const AH_MAX_BID_QTY = 9999;
export const AH_MAX_BID_UNIT_PRICE = 10_000_000;
export const AH_MAX_BID_TOTAL = 2_000_000_000;

export function isCommodityActiveMarket(c: AuctionHouseCommodity): boolean {
  if (typeof c.hasActiveMarket === 'boolean') return c.hasActiveMarket;
  return (
    (Number(c.marketTotalAvailable) || Number(c.totalAvailable) || 0) > 0 ||
    (Number(c.totalBuyOrderQty) || 0) > 0
  );
}

// Active markets first; otherwise keep the server's order (stable).
export function sortCommoditiesForMarket(
  list: AuctionHouseCommodity[]
): AuctionHouseCommodity[] {
  const active: AuctionHouseCommodity[] = [];
  const quiet: AuctionHouseCommodity[] = [];
  for (const c of list) (isCommodityActiveMarket(c) ? active : quiet).push(c);
  return [...active, ...quiet];
}

export function filterCommodities(
  list: AuctionHouseCommodity[],
  { filter, search }: { filter: MarketFilter; search: string }
): AuctionHouseCommodity[] {
  const q = search.trim().toLowerCase();
  return list.filter((c) => {
    if (filter === 'in_bag') {
      if ((Number(c.myAvailableQuantity) || 0) <= 0) return false;
    } else if (filter !== 'all' && c.rarity !== filter) {
      return false;
    }
    if (
      q &&
      !c.name.toLowerCase().includes(q) &&
      !String(c.flavorText || '').toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });
}

export function computeBuyOrderEscrow(quantity: number, unitPrice: number) {
  const qty = Math.max(0, Math.floor(Number(quantity) || 0));
  const price = Math.max(0, Math.floor(Number(unitPrice) || 0));
  const totalCoins = qty * price;
  const problem =
    qty < 1 || price < 1
      ? 'missing'
      : qty > AH_MAX_BID_QTY
        ? 'qty'
        : price > AH_MAX_BID_UNIT_PRICE
          ? 'price'
          : totalCoins > AH_MAX_BID_TOTAL
            ? 'total'
            : null;
  return { quantity: qty, unitPrice: price, totalCoins, problem };
}

// The best offer from anyone else: the price to match or outbid. Your own
// orders share the public levels, so subtract them; until they are known, a
// level holding any of yours is skipped.
export function topBidFromOthers(
  c: Pick<AuctionHouseCommodity, 'buyOrderLevels' | 'highestBuyOrderPrice'>,
  myOrders: Array<
    Pick<AuctionHouseBuyOrder, 'unitPrice' | 'qtyRemaining'>
  > | null
): number | null {
  if (!Array.isArray(c.buyOrderLevels)) return c.highestBuyOrderPrice ?? null;
  for (const level of [...c.buyOrderLevels].sort(
    (a, b) => b.unitPrice - a.unitPrice
  )) {
    if (!level.hasMine) return level.unitPrice;
    if (!myOrders) continue;
    const mine = myOrders
      .filter((o) => o.unitPrice === level.unitPrice)
      .reduce((sum, o) => sum + o.qtyRemaining, 0);
    if (mine > 0 && level.quantity > mine) return level.unitPrice;
  }
  return null;
}

export interface InstantSellQuote {
  requestedQuantity: number;
  fillableQuantity: number;
  totalCoins: number;
  // the lowest level the quote reaches: passed as slippage protection
  minUnitPrice: number | null;
  topUnitPrice: number | null;
  sellableTotal: number;
}

// The server's executable levels already exclude your own bids, restricted
// buyers and full stacks. Older payloads only have the public book; there a
// level holding any bid of yours is skipped (a mixed level doesn't say how
// much is someone else's), so the quote stays a floor, never a promise.
export function instantSellLevelsFor(
  c: Pick<AuctionHouseCommodity, 'executableBuyOrderLevels' | 'buyOrderLevels'>
): QuoteLevel[] {
  if (Array.isArray(c.executableBuyOrderLevels)) return c.executableBuyOrderLevels;
  return c.buyOrderLevels || [];
}

export function computeInstantSellQuote(
  levels: QuoteLevel[] | undefined,
  quantity: number
): InstantSellQuote {
  const requested = Math.max(0, Math.floor(Number(quantity) || 0));
  const eligible = (levels || [])
    .filter(
      (l) =>
        !l.hasMine &&
        Math.floor(Number(l.quantity) || 0) > 0 &&
        Math.floor(Number(l.unitPrice) || 0) > 0
    )
    .sort((a, b) => b.unitPrice - a.unitPrice);
  const sellableTotal = eligible.reduce(
    (sum, l) => sum + Math.floor(Number(l.quantity) || 0),
    0
  );
  let remaining = requested;
  let totalCoins = 0;
  let minUnitPrice: number | null = null;
  for (const level of eligible) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, Math.floor(level.quantity));
    totalCoins += take * Math.floor(level.unitPrice);
    minUnitPrice = Math.floor(level.unitPrice);
    remaining -= take;
  }
  return {
    requestedQuantity: requested,
    fillableQuantity: requested - remaining,
    totalCoins,
    minUnitPrice,
    topUnitPrice: eligible.length ? Math.floor(eligible[0].unitPrice) : null,
    sellableTotal
  };
}

export interface AskAvailableDetails {
  itemSlug: string;
  unitPriceCoins: number;
  quantity: number;
  maxTotalCoins: number;
}

// HTTP 409 ASK_AVAILABLE from POST /inventory/ah/buy-orders: nothing was
// debited; a cheaper (non-self) ask can be bought instead.
export function readAskAvailable(error: any): AskAvailableDetails | null {
  if (error?.code !== 'ASK_AVAILABLE') return null;
  const d = error?.details;
  const unitPriceCoins = Math.floor(Number(d?.unitPriceCoins) || 0);
  const quantity = Math.floor(Number(d?.quantity) || 0);
  const maxTotalCoins = Math.floor(Number(d?.maxTotalCoins) || 0);
  if (!d?.itemSlug || unitPriceCoins < 1 || quantity < 1 || maxTotalCoins < 1) {
    return null;
  }
  return { itemSlug: String(d.itemSlug), unitPriceCoins, quantity, maxTotalCoins };
}

export function makeAhRequestId(prefix: string, slug: string) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${slug.slice(0, 18)}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${slug.slice(0, 18)}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

// Unanswered writes belong to the member and exact request, across panel
// lifetimes. A late response may settle only its own request ID.
const unresolvedTrades = new Map<string, string>();

export function beginTradeRequest(
  userId: number,
  action:
    | 'ahbid'
    | 'ahbuy'
    | 'ahsell'
    | 'ahlist'
    | 'sharebid'
    | 'sharebuy'
    | 'sharesell'
    | 'sharelist',
  slug: string,
  quantity: number,
  price: number
) {
  const key = JSON.stringify([userId, action, slug, quantity, price]);
  const id = unresolvedTrades.get(key) ?? makeAhRequestId(action, slug);
  unresolvedTrades.set(key, id);
  function settle() {
    if (unresolvedTrades.get(key) === id) unresolvedTrades.delete(key);
  }
  return {
    id,
    settle,
    reject(error: { status?: number } | null) {
      // A timeout isn't an answer: the trade may have gone through.
      const status = Number(error?.status);
      const refused = status >= 400 && status < 500 && status !== 408;
      if (refused) settle();
      return refused;
    }
  };
}

export function prettifyItemSlug(slug: string) {
  return String(slug || '')
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
