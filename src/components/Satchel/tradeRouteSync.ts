import type { AuctionCategory } from './AuctionHousePanel';

export type SatchelModalInitialTab =
  | 'feed'
  | 'auction'
  | 'satchel'
  | 'forge'
  | 'my_trades';

export interface TradeRouteState {
  tab: SatchelModalInitialTab;
  category: AuctionCategory;
  // A material to open on arrival, on phones, where it is a page of its own.
  item?: string;
}

/**
 * Distinguishes an external route/modal prop change (which should reset
 * cross-tab jump intents) from the workspace's own state reflected back via
 * URL query params (which must preserve ahSellSlug / ahFocusSlug / forgeRecipeSlug).
 */
export function shouldSyncExternalTradeProps({
  wasActive,
  isActive,
  incoming,
  lastEmitted
}: {
  wasActive: boolean;
  isActive: boolean;
  incoming: TradeRouteState;
  lastEmitted: TradeRouteState | null;
}): { shouldSync: boolean; consumeEmitted: boolean } {
  if (!isActive) return { shouldSync: false, consumeEmitted: false };
  if (!wasActive) return { shouldSync: true, consumeEmitted: true };
  if (
    lastEmitted &&
    lastEmitted.tab === incoming.tab &&
    (incoming.tab !== 'auction' || lastEmitted.category === incoming.category)
  ) {
    return { shouldSync: false, consumeEmitted: true };
  }
  return { shouldSync: true, consumeEmitted: true };
}
