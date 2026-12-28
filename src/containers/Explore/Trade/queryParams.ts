import type { AuctionCategory } from '~/components/Satchel/AuctionHousePanel';
import type { SatchelModalInitialTab } from '~/components/Satchel/TwinkleTradeWorkspace';

const TAB_ALIASES: Record<string, SatchelModalInitialTab> = {
  feed: 'feed',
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
  project?: number;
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

  const item = params.get('item') || '';
  const project = Number(params.get('project')) || 0;
  // Trade opens on its feed. A link that names a category or an item goes
  // straight to the Auction House.
  const tab =
    TAB_ALIASES[rawTab] ||
    (CATEGORY_ALIASES[rawCategory] || item ? 'auction' : 'feed');
  const category = CATEGORY_ALIASES[rawCategory] || 'materials';
  return {
    tab,
    category,
    // The open material, only where one can be open.
    ...(tab === 'auction' &&
    category === 'materials' &&
    /^[a-z0-9_]{1,64}$/.test(item)
      ? { item }
      : {}),
    // One project's shares, from a link about it.
    ...(tab === 'auction' &&
    category === 'project_shares' &&
    Number.isSafeInteger(project) &&
    project > 0
      ? { project }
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
  // The feed is what a bare /trade opens. A category or item implies the
  // Auction House, so only its opening list needs the tab spelled out.
  if (
    tab !== 'feed' &&
    (tab !== 'auction' || (category === 'materials' && !item))
  ) {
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

// Straight to the thing that was traded, not the list it is in.
export function tradeTargetPath({
  category,
  targetId
}: {
  category: AuctionCategory;
  targetId?: number | string;
}): string {
  if (!targetId) return `/trade?category=${category}`;
  const id = encodeURIComponent(targetId);
  if (category === 'materials') return `/trade?item=${id}`;
  if (category === 'ai_cards') return `/ai-cards/?cardId=${id}`;
  return `/trade?category=project_shares&project=${id}`;
}
