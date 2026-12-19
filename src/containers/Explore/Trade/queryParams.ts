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

  return {
    tab: TAB_ALIASES[rawTab] || 'auction',
    category: CATEGORY_ALIASES[rawCategory] || 'materials'
  };
}

export function buildTradeSearchParams({
  tab,
  category
}: {
  tab: SatchelModalInitialTab;
  category: AuctionCategory;
}): URLSearchParams {
  const next = new URLSearchParams();
  if (tab && tab !== 'auction') {
    next.set('tab', tab);
  }
  if (tab === 'auction' && category && category !== 'materials') {
    next.set('category', category);
  }
  return next;
}
