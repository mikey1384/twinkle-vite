import { addCommasToNumber } from '~/helpers/stringHelpers';
import type { AuctionCategory } from './AuctionHousePanel';
import type { AICardMarketHighlight } from './types';

export interface TradeFeedMember {
  id: number;
  username: string;
}

export interface TradeFeedItem {
  label: string;
  quantity: number;
  priceCoins: number; // for one
  itemSlug?: string;
  iconKey?: string;
  rarity?: string;
  aiCard?: AICardMarketHighlight;
  buildId?: number;
  thumbnailUrl?: string | null;
}

export interface TradeFeedRow {
  id: string;
  kind: 'sale' | 'listing' | 'wanted';
  category: AuctionCategory;
  // Who bought, who is selling, or who wants it.
  member: TradeFeedMember;
  // The seller in a sale, or the owner of a wanted card. Null when several.
  partner: TradeFeedMember | null;
  createdAt: number;
  count: number;
  items: TradeFeedItem[];
}

export interface TradeFeedPage {
  rows: TradeFeedRow[];
  nextCursor: string | null;
}

const PLURAL: Record<AuctionCategory, string> = {
  materials: 'materials',
  ai_cards: 'AI cards',
  project_shares: 'projects'
};

export function feedItemName(item: TradeFeedItem): string {
  if (item.aiCard) return `“${item.label}”`;
  if (item.buildId) {
    return `${addCommasToNumber(item.quantity)} ${
      item.quantity === 1 ? 'share' : 'shares'
    } of ${item.label}`;
  }
  return item.quantity === 1
    ? item.label
    : `${addCommasToNumber(item.quantity)} ${item.label}`;
}

export function feedPrice(item: TradeFeedItem): string {
  return `${addCommasToNumber(item.priceCoins)} ${
    item.priceCoins === 1 ? 'Coin' : 'Coins'
  }${item.quantity > 1 ? ' each' : ''}`;
}

// "30 materials", "shares of 3 projects", or "8 Ink Dust" when one item simply
// went at several prices.
function groupName(row: TradeFeedRow): string {
  const [first] = row.items;
  if (
    !first.aiCard &&
    row.count === row.items.length &&
    row.items.every(
      (i) => i.itemSlug === first.itemSlug && i.buildId === first.buildId
    )
  ) {
    return feedItemName({
      ...first,
      quantity: row.items.reduce((sum, i) => sum + i.quantity, 0)
    });
  }
  return `${row.category === 'project_shares' ? 'shares of ' : ''}${addCommasToNumber(row.count)} ${PLURAL[row.category]}`;
}

export function describeFeedRow(row: TradeFeedRow, myId: number) {
  const mine = row.member.id === myId;
  const [item] = row.items;
  const single = row.count === 1;
  const verb =
    row.kind === 'sale'
      ? 'bought'
      : row.kind === 'listing'
        ? mine
          ? 'are selling'
          : 'is selling'
        : mine
          ? 'want'
          : 'wants';
  const what = !single
    ? groupName(row)
    : item.aiCard
      ? `the card ${feedItemName(item)}`
      : feedItemName(item);
  const coins = feedPrice(item);
  return {
    verb,
    what,
    detail: !single
      ? ''
      : row.kind === 'wanted'
        ? `${mine ? 'You offer' : 'Offers'} ${coins}`
        : coins,
    // "300 Coins from Leo", "Offers 500 Coins to Leo"
    showPartner: single && !!row.partner
  };
}

export function feedAction(
  row: TradeFeedRow,
  myId: number,
  canSell: boolean
): { label: string; strong: boolean } {
  if (row.category === 'ai_cards') return { label: 'See card', strong: false };
  if (row.category === 'project_shares') {
    return { label: 'See shares', strong: false };
  }
  if (row.kind === 'sale') return { label: 'See price', strong: false };
  if (row.member.id === myId) return { label: 'My trades', strong: false };
  if (row.kind === 'listing') return { label: 'Buy', strong: true };
  return canSell
    ? { label: 'Sell yours', strong: true }
    : { label: 'See item', strong: false };
}
