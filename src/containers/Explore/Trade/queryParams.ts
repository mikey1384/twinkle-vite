import type { AuctionCategory } from '~/components/Satchel/AuctionHousePanel';
import type { SatchelModalInitialTab } from '~/components/Satchel/TwinkleTradeWorkspace';

const TAB_ALIASES: Record<string, SatchelModalInitialTab> = {
  auction: 'auction',
  'auction-house': 'auction',
  satchel: 'satchel',
  forge: 'forge',
  my_trades: 'my_trades',
  'my-trades': 'my_trades'
};

const CATEGORY_ALIASES: Record<string, AuctionCategory> = {
  materials: 'materials',
  ai_cards: 'ai_cards',
  'ai-cards': 'ai_cards',
  project_shares: 'project_shares',
  'project-shares': 'project_shares',
  shares: 'project_shares'
};

export function parseTradeSearchParams(
  input: string | URLSearchParams
): {
  tab: SatchelModalInitialTab;
  category: AuctionCategory;
  item?: string;
} {
  const params =
    typeof input === 'string'
      ? new URLSearchParams(input.startsWith('?') ? input.slice(1) : input)
      : input;
  const rawTab = String(params.get('tab') || '')
    .trim()
    .toLowerCase();
  const rawCategory = String(params.get('category') || '')
    .trim()
    .toLowerCase();

  const tab = TAB_ALIASES[rawTab] || 'auction';
  const category = CATEGORY_ALIASES[rawCategory] || 'materials';
  const item = params.get('item') || '';
  return {
    tab,
    category,
    // The open material, only where one can be open.
    ...(tab === 'auction' &&
    category === 'materials' &&
    /^[a-z0-9_]{1,64}$/.test(item)
      ? { item }
      : {})
  };
}

export function buildTradeSearchParams({
  tab,
  category,
  item
}: {
  tab: SatchelModalInitialTab;
  category: AuctionCategory;
  item?: string | null;
}): URLSearchParams {
  const next = new URLSearchParams();
  if (tab && tab !== 'auction') {
    next.set('tab', tab);
  }
  if (tab === 'auction' && category && category !== 'materials') {
    next.set('category', category);
  }
  if (tab === 'auction' && category === 'materials' && item) {
    next.set('item', item);
  }
  return next;
}
