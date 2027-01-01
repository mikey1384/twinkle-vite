import { trackEvent } from '~/helpers/analytics';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import AICard from '~/components/AICard';
import Button from '~/components/Button';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import FilterBar from '~/components/FilterBar';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import { Color } from '~/constants/css';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import {
  computeAffordableQuantity,
  computeCommodityBuyQuote,
  computeSellerProceeds,
  DEFAULT_AH_FEE_RATE_PERCENT
} from './auctionHouseMath';
import {
  AH_MAX_BID_QTY,
  computeBuyOrderEscrow,
  computeInstantSellQuote,
  beginTradeRequest,
  filterCommodities,
  instantSellLevelsFor,
  isCommodityActiveMarket,
  readAskAvailable,
  sortCommoditiesForMarket,
  topBidFromOthers,
  type AskAvailableDetails,
  type MarketFilter
} from './auctionHouseMarket';
import { getSatchelIconUri, getSatchelRarityLightMeta } from './itemArt';
import MaterialRecipeInspector from './MaterialRecipeInspector';
import MaterialRecipePopover, {
  type RecipePopoverItem
} from './MaterialRecipePopover';
import {
  buildOwnedBySlug,
  computeRecipeProgress,
  computeSellShortage
} from './recipeProgress';
import {
  describeSettledTrades,
  loadSettledTradeActivity
} from './auctionHouseActivity';
import MyItemOrders from './MyItemOrders';
import TradeFold from './TradeFold';
import TradeReceipt, {
  REPEATED_TRADE_RECEIPT,
  type TradeReceiptInfo
} from './TradeReceipt';
import { useRevealOnChange } from './useRevealOnChange';
import type {
  AuctionHouseBuyOrder,
  AuctionHouseCommoditiesPayload,
  AuctionHouseCommodity,
  AuctionHouseListing,
  MyAuctionHousePayload,
  SatchelItem
} from './types';
import ProjectSharesAuctionTab, {
  type FocusProject
} from './ProjectSharesAuctionTab';
import MarketPriceChart from '~/components/Market/MarketPriceChart';
import MarketPriceGuide, {
  isOverAskPrice
} from '~/components/Market/MarketPriceGuide';
import { formatCompactCoins } from '~/components/Market/formatters';
import type { MarketHistoryWindow } from '~/components/Market/types';
import { useMarketPriceHistory } from '~/components/Market/useMarketPriceHistory';

export type AuctionCategory = 'materials' | 'ai_cards' | 'project_shares';
type RarityFilter = MarketFilter;

// Where a member was looking, for when they come back from another tab. Never
// an amount, a price or a half-filled order.
export interface AuctionHousePlace {
  userId: number;
  search: string;
  rarityFilter: RarityFilter;
  selectedSlug: string | null;
  cardSearch: string;
  cardColor: CardColorFilter;
  cardQuality: CardQualityFilter;
}
type CardColorFilter =
  | 'all'
  | 'blue'
  | 'pink'
  | 'orange'
  | 'magenta'
  | 'gold'
  | 'black';
type CardQualityFilter =
  | 'all'
  | 'common'
  | 'superior'
  | 'rare'
  | 'elite'
  | 'legendary';

const RARITY_FILTERS: Array<{ key: RarityFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'in_bag', label: 'In My Bag' },
  { key: 'common', label: 'Common' },
  { key: 'uncommon', label: 'Uncommon' },
  { key: 'rare', label: 'Rare' },
  { key: 'epic', label: 'Epic' },
  { key: 'legendary', label: 'Legendary' }
];

const CARD_COLOR_FILTERS: Array<{
  key: CardColorFilter;
  label: string;
  swatch?: string;
  swatchBorder?: string;
}> = [
  { key: 'all', label: 'All colors' },
  { key: 'blue', label: 'Blue', swatch: Color.logoBlue() },
  { key: 'pink', label: 'Pink', swatch: Color.pink() },
  { key: 'orange', label: 'Orange', swatch: Color.orange() },
  { key: 'magenta', label: 'Magenta', swatch: Color.magenta() },
  {
    key: 'gold',
    label: 'Gold',
    swatch: Color.gold(),
    swatchBorder: 'rgba(161, 98, 7, 0.45)'
  },
  { key: 'black', label: 'Black', swatch: Color.midnightBlack() }
];

const CARD_QUALITY_FILTERS: Array<{ key: CardQualityFilter; label: string }> = [
  { key: 'all', label: 'All qualities' },
  { key: 'common', label: 'Common' },
  { key: 'superior', label: 'Superior' },
  { key: 'rare', label: 'Rare' },
  { key: 'elite', label: 'Elite' },
  { key: 'legendary', label: 'Legendary' }
];

interface ThemeAccentPalette {
  accent: string;
  hover: string;
  fg: string;
  ink: string;
  tint: string;
  tintHover: string;
  border: string;
  buttonColorKey: string;
}

const THEME_ACCENT_FALLBACKS: Record<string, ThemeAccentPalette> = {
  logoBlue: {
    accent: '#418ceb',
    hover: '#327ad9',
    fg: '#ffffff',
    ink: '#2563eb',
    tint: '#eaf3fe',
    tintHover: '#dbeafe',
    border: '#bfdbfe',
    buttonColorKey: 'logoBlue'
  },
  green: {
    accent: '#28b62c',
    hover: '#209a24',
    fg: '#ffffff',
    ink: '#15803d',
    tint: '#eaf8eb',
    tintHover: '#dcfce7',
    border: '#bbf7d0',
    buttonColorKey: 'green'
  },
  orange: {
    accent: '#f97316',
    hover: '#e07600',
    fg: '#ffffff',
    ink: '#c2410c',
    tint: '#fff7ed',
    tintHover: '#ffedd5',
    border: '#fed7aa',
    buttonColorKey: 'orange'
  },
  pink: {
    accent: '#ec4899',
    hover: '#db2777',
    fg: '#ffffff',
    ink: '#be185d',
    tint: '#fdf2f8',
    tintHover: '#fce7f3',
    border: '#fbcfe8',
    buttonColorKey: 'pink'
  },
  black: {
    accent: '#1e293b',
    hover: '#0f172a',
    fg: '#ffffff',
    ink: '#1e293b',
    tint: '#f1f5f9',
    tintHover: '#e2e8f0',
    border: '#cbd5e1',
    buttonColorKey: 'black'
  },
  rose: {
    accent: '#df0066',
    hover: '#c20058',
    fg: '#ffffff',
    ink: '#be123c',
    tint: '#fff1f5',
    tintHover: '#ffe4e6',
    border: '#fecdd3',
    buttonColorKey: 'rose'
  },
  purple: {
    accent: '#8b2be2',
    hover: '#7920cb',
    fg: '#ffffff',
    ink: '#7e22ce',
    tint: '#f5f0ff',
    tintHover: '#ede9fe',
    border: '#ddd6fe',
    buttonColorKey: 'purple'
  },
  darkBlue: {
    accent: '#0046c3',
    hover: '#0039a3',
    fg: '#ffffff',
    ink: '#0046c3',
    tint: '#eef3ff',
    tintHover: '#dbeafe',
    border: '#c7d7fe',
    buttonColorKey: 'darkBlue'
  },
  vantaBlack: {
    accent: '#09090b',
    hover: '#18181b',
    fg: '#ffffff',
    ink: '#09090b',
    tint: '#f4f4f5',
    tintHover: '#e4e4e7',
    border: '#d4d4d8',
    buttonColorKey: 'vantaBlack'
  },
  red: {
    accent: '#e53935',
    hover: '#cc2c28',
    fg: '#ffffff',
    ink: '#c62828',
    tint: '#fef2f2',
    tintHover: '#fee2e2',
    border: '#fecaca',
    buttonColorKey: 'red'
  },
  gold: {
    accent: '#ffcb32',
    hover: '#f4bd18',
    fg: '#422006',
    ink: '#422006',
    tint: '#fff8e1',
    tintHover: '#fef3c7',
    border: '#fde68a',
    buttonColorKey: 'gold'
  },
  platinum: {
    accent: '#687280',
    hover: '#545d6a',
    fg: '#ffffff',
    ink: '#3e4652',
    tint: '#f1f4f8',
    tintHover: '#e2e8f0',
    border: '#cfd6e0',
    buttonColorKey: 'platinum'
  }
};

// Server-side cap (twinkle-api AH_MAX_UNIT_PRICE_COINS).
const AH_MAX_UNIT_PRICE_COINS = 10_000_000;
// SatchelModal passes this when "Sell on AH" has no specific material.
// At this width and below, the list and the open material are separate views.
const PHONE_LAYOUT_MAX_WIDTH = 860;

type FoldKey = 'recipes' | 'history' | 'orders' | 'info';
const OPEN_FOLDS_KEY = 'trade-open-sections';

// Members who like the details keep them open between visits.
function readOpenFolds(): Partial<Record<FoldKey, boolean>> {
  try {
    return JSON.parse(localStorage.getItem(OPEN_FOLDS_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

export function isPhoneLayout() {
  return (
    typeof window !== 'undefined' && window.innerWidth <= PHONE_LAYOUT_MAX_WIDTH
  );
}

function ownScroller(element: HTMLElement | null) {
  for (let el = element?.parentElement; el; el = el.parentElement) {
    if (el.id === 'App' || el === document.body) return null;
    if (/auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
  }
  return null;
}

export const OPEN_SELL_INTENT = '__OPEN_SELL__';

function sanitizeDigits(raw: string, maxLength: number) {
  return raw.replace(/\D+/g, '').replace(/^0+(?=\d)/, '').slice(0, maxLength);
}

function toPopoverItem(item: AuctionHouseCommodity): RecipePopoverItem {
  return {
    itemSlug: item.itemSlug,
    name: item.name,
    rarity: item.rarity,
    iconKey: item.iconKey,
    category: item.category,
    lowestUnitPrice: item.lowestUnitPrice,
    highestBuyOrderPrice: item.highestBuyOrderPrice,
    flavorText: item.flavorText,
    dropSources: item.dropSources,
    disenchantQty: item.disenchantQty,
    disenchantIntoName: item.disenchantIntoName
  };
}

// Numeric stepper with a text input (inputMode="numeric"), so typing never
// fights the browser's number-input caret handling. Empty input is allowed
// while typing and snaps back into range on blur.
function QuantityStepper({
  id,
  value,
  max,
  disabled,
  onChange,
  decreaseLabel,
  increaseLabel,
  showMax = false
}: {
  id: string;
  value: number;
  max: number;
  disabled?: boolean;
  onChange: (next: number) => void;
  decreaseLabel: string;
  increaseLabel: string;
  showMax?: boolean;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => {
    setDraft(String(value));
  }, [value]);
  const cap = Math.max(1, max);
  return (
    <div className={stepperRowCls}>
      <button
        type="button"
        className={stepBtnCls}
        disabled={disabled || value <= 1}
        onClick={() => onChange(Math.max(1, value - 1))}
        aria-label={decreaseLabel}
      >
        −
      </button>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        className={stepperInputCls}
        value={draft}
        disabled={disabled}
        onChange={(e) => {
          const digits = sanitizeDigits(e.target.value, 4);
          setDraft(digits);
          if (digits) onChange(Math.max(1, Math.min(cap, Number(digits))));
        }}
        onBlur={() => setDraft(String(value))}
      />
      <button
        type="button"
        className={stepBtnCls}
        disabled={disabled || value >= cap}
        onClick={() => onChange(Math.min(cap, value + 1))}
        aria-label={increaseLabel}
      >
        +
      </button>
      {showMax && (
        <button
          type="button"
          className={cx(stepBtnCls, stepMaxBtnCls)}
          disabled={disabled || value >= cap}
          onClick={() => onChange(cap)}
        >
          Max
        </button>
      )}
    </div>
  );
}

interface AuctionHousePanelProps {
  category: AuctionCategory;
  onChangeCategory: (next: AuctionCategory) => void;
  satchelItems: SatchelItem[];
  initialFocusSlug?: string | null;
  initialFocusQty?: number | null;
  initialSellSlug?: string | null;
  onClearInitialIntent?: () => void;
  onMutated: () => Promise<void>;
  onOpenMyTrades: (showPastTrades?: boolean) => void;
  // Set when the Forge sent them here to buy this ingredient.
  forgeReturnSlug?: string | null;
  onBackToRecipe?: () => void;
  lastPlace?: AuctionHousePlace | null;
  onPlaceChange?: (place: AuctionHousePlace) => void;
  focusProject?: FocusProject | null;
  onProjectFocused?: () => void;
  onInspectCard: (cardId: number) => void;
  onNavigateExternal: (path: string) => void;
  // canonical Satchel snapshot returned by an Instant Sell
  onSatchelUpdated?: (satchel: any) => void;
  // Phone item view: controlled by the page URL when given, else kept here.
  openItemSlug?: string | null;
  onOpenItemChange?: (slug: string | null) => void;
}

// A panel belongs to one member: switching accounts starts a new one, so no
// price, order, receipt or late reply carries over.
export default function AuctionHousePanel(props: AuctionHousePanelProps) {
  const userId = useKeyContext((v) => v.myState.userId);
  return <MemberAuctionHousePanel key={userId || 'signed-out'} {...props} />;
}

function MemberAuctionHousePanel({
  category,
  onChangeCategory,
  satchelItems,
  initialFocusSlug,
  initialFocusQty,
  initialSellSlug,
  onClearInitialIntent,
  onMutated,
  onOpenMyTrades,
  forgeReturnSlug,
  onBackToRecipe,
  lastPlace,
  onPlaceChange,
  focusProject,
  onProjectFocused,
  onInspectCard,
  onNavigateExternal,
  onSatchelUpdated,
  openItemSlug: routedOpenItemSlug,
  onOpenItemChange
}: AuctionHousePanelProps) {
  const userId = useKeyContext((v) => v.myState.userId);
  const username = useKeyContext((v) => v.myState.username);
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins) ?? 0;
  const { themeName: activeThemeName } = useRoleColor(undefined);
  const themePalette =
    THEME_ACCENT_FALLBACKS[activeThemeName] || THEME_ACCENT_FALLBACKS.logoBlue;
  const accentButtonColorKey = themePalette.buttonColorKey;
  const themeFallbackVars = useMemo(
    () =>
      ({
        '--ah-accent': themePalette.accent,
        '--ah-accent-hover': themePalette.hover,
        '--ah-accent-fg': themePalette.fg,
        '--ah-accent-ink': themePalette.ink,
        '--ah-accent-tint': themePalette.tint,
        '--ah-accent-tint-hover': themePalette.tintHover,
        '--ah-accent-border': themePalette.border
      }) as React.CSSProperties,
    [themePalette]
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const loadAuctionHouseCommodities = useAppContext(
    (v) => v.requestHelpers.loadAuctionHouseCommodities
  );
  const buyAuctionHouseCommodity = useAppContext(
    (v) => v.requestHelpers.buyAuctionHouseCommodity
  );
  const listAuctionHouseItem = useAppContext(
    (v) => v.requestHelpers.listAuctionHouseItem
  );
  const loadListedAICards = useAppContext(
    (v) => v.requestHelpers.loadListedAICards
  );
  const createAuctionHouseBuyOrder = useAppContext(
    (v) => v.requestHelpers.createAuctionHouseBuyOrder
  );
  const instantSellAuctionHouseItem = useAppContext(
    (v) => v.requestHelpers.instantSellAuctionHouseItem
  );
  const loadMyAuctionHouseActivity = useAppContext(
    (v) => v.requestHelpers.loadMyAuctionHouseActivity
  );
  const reclaimAuctionHouseBuyOrders = useAppContext(
    (v) => v.requestHelpers.reclaimAuctionHouseBuyOrders
  );
  const cancelAuctionHouseBuyOrder = useAppContext(
    (v) => v.requestHelpers.cancelAuctionHouseBuyOrder
  );
  const cancelAuctionHouseListing = useAppContext(
    (v) => v.requestHelpers.cancelAuctionHouseListing
  );
  const cardObj = useChatContext((v) => v.state.cardObj);
  const place = lastPlace?.userId === userId ? lastPlace : null;

  const rootRef = useRef<HTMLDivElement>(null);
  const actionCardRef = useRef<HTMLElement>(null);
  const actionErrorRef = useRef<HTMLDivElement>(null);
  const myOrdersSeqRef = useRef(0);
  const lastRefreshedAtRef = useRef(0);
  const bookSeqRef = useRef(0);
  const cardsReqSeqRef = useRef(0);
  const cardsLoadMoreInFlightRef = useRef(false);
  // Materials Order Book state
  const [bookData, setBookData] =
    useState<AuctionHouseCommoditiesPayload | null>(null);
  // Prices on screen are out of date after a purchase until the book reloads.
  const [bookStale, setBookStale] = useState(false);
  const [refreshState, setRefreshState] = useState<'idle' | 'busy' | 'done'>(
    'idle'
  );
  const [myActivity, setMyActivity] = useState<MyAuctionHousePayload | null>(
    null
  );
  const [settledNote, setSettledNote] = useState('');
  const [awayError, setAwayError] = useState('');
  const [ordersFailed, setOrdersFailed] = useState(false);
  const refreshingRef = useRef(false);
  // One trade or cancel at a time, whichever button started it.
  const tradeRef = useRef(false);
  const awayRef = useRef<HTMLDivElement>(null);
  const rarityRowRef = useRef<HTMLDivElement>(null);
  useRevealOnChange(awayRef, [awayError, settledNote].filter(Boolean).join('\n'));
  const [openFolds, setOpenFolds] = useState(readOpenFolds);
  const [raritiesShown, setRaritiesShown] = useState(false);
  const [cancellingKey, setCancellingKey] = useState('');
  const [bookError, setBookError] = useState('');
  const [search, setSearch] = useState(place?.search ?? '');
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>(
    place?.rarityFilter ?? 'all'
  );
  const [selectedSlug, setSelectedSlug] = useState<string | null>(
    initialFocusSlug || place?.selectedSlug || null
  );
  const [localOpenItemSlug, setLocalOpenItemSlug] = useState<string | null>(
    null
  );
  const openItemSlug = onOpenItemChange
    ? (routedOpenItemSlug ?? null)
    : localOpenItemSlug;
  const [panelMode, setPanelMode] = useState<'buy' | 'sell'>(
    initialSellSlug || place?.rarityFilter === 'in_bag' ? 'sell' : 'buy'
  );
  // Which side items open on in "In My Bag": Sell, until the member picks Buy.
  const bagSideRef = useRef<'buy' | 'sell'>('sell');
  const [buyQty, setBuyQty] = useState<number>(initialFocusQty || 1);
  const [buying, setBuying] = useState(false);

  // Inline sell form state (always sells the selected material)
  const [sellQty, setSellQty] = useState<number>(1);
  const [sellUnitPrice, setSellUnitPrice] = useState<string>('');
  const [listing, setListing] = useState(false);

  // Buy side: take asks now, or post a buy order (bid) sellers can fill.
  const [buyMode, setBuyMode] = useState<'now' | 'bid'>('now');
  const [bidQty, setBidQty] = useState<number>(1);
  const [bidUnitPrice, setBidUnitPrice] = useState<string>('');
  const [bidding, setBidding] = useState(false);
  // How many of an ingredient the Forge still needs, for either way of buying.
  const wantedRef = useRef<{ slug: string; qty: number } | null>(null);
  const bidAttempt = useRef(0);
  const [quotedBid, setQuotedBid] = useState<(AskAvailableDetails & {
    attempt: number;
    requestedQuantity: number;
  }) | null>(null);
  const clearBidQuote = useCallback(() => {
    bidAttempt.current++;
    setQuotedBid(null);
  }, []);

  // Sell side: Instant Sell into existing buy orders, or List for sale.
  const [sellMode, setSellMode] = useState<'now' | 'list'>('now');
  const [instantQty, setInstantQty] = useState<number>(1);
  const [instantSelling, setInstantSelling] = useState(false);

  // Feedback: a receipt replaces the form, errors sit under its button.
  const [receipt, setReceipt] = useState<TradeReceiptInfo | null>(null);
  const [actionError, setActionError] = useState('');
  useRevealOnChange(actionErrorRef, actionError);

  // AI Cards Marketplace state (server-filtered via /chat/aiCard/listed)
  const [listedCards, setListedCards] = useState<any[]>([]);
  const [cardsLoading, setCardsLoading] = useState(false);
  const [cardsLoadingMore, setCardsLoadingMore] = useState(false);
  const [cardsLoadMoreShown, setCardsLoadMoreShown] = useState(false);
  const [cardsError, setCardsError] = useState('');
  const [cardSearch, setCardSearch] = useState(place?.cardSearch ?? '');
  const [debouncedCardSearch, setDebouncedCardSearch] = useState(
    place?.cardSearch ?? ''
  );
  const cardFindRowRef = useRef<HTMLDivElement>(null);
  const [cardColor, setCardColor] = useState<CardColorFilter>(
    place?.cardColor ?? 'all'
  );
  const [cardQuality, setCardQuality] = useState<CardQualityFilter>(
    place?.cardQuality ?? 'all'
  );
  useEffect(() => {
    onPlaceChange?.({
      userId,
      search,
      rarityFilter,
      selectedSlug,
      cardSearch,
      cardColor,
      cardQuality
    });
  }, [
    onPlaceChange,
    userId,
    search,
    rarityFilter,
    selectedSlug,
    cardSearch,
    cardColor,
    cardQuality
  ]);
  const [materialChartWindow, setMaterialChartWindow] =
    useState<MarketHistoryWindow>('30d');
  const [cardChartWindow, setCardChartWindow] =
    useState<MarketHistoryWindow>('30d');
  const [cardFiltersOpen, setCardFiltersOpen] = useState(false);
  const [cardHistoryOpen, setCardHistoryOpen] = useState(false);

  // Resolves true when this read put current prices on screen.
  // One overtaken by a newer read waits for that one, so a trade never ends
  // with old prices still showing.
  const latestBookRead = useRef<Promise<boolean> | null>(null);
  const refreshCommodities = useCallback(
    (requireFresh = false) => {
      const seq = ++bookSeqRef.current;
      if (requireFresh) setBookStale(true);
      async function read(): Promise<boolean> {
        try {
          const payload: AuctionHouseCommoditiesPayload =
            await loadAuctionHouseCommodities();
          if (seq !== bookSeqRef.current) return latestBookRead.current ?? false;
          setBookData(payload);
          setBookStale(false);
          setBookError('');
          lastRefreshedAtRef.current = Date.now();
          return true;
        } catch (err: any) {
          if (seq !== bookSeqRef.current) return latestBookRead.current ?? false;
          setBookError(
            err?.message ||
              err?.response?.data?.error ||
              'Could not load the Auction House right now. Please try again.'
          );
          return false;
        }
      }
      const reading = read();
      latestBookRead.current = reading;
      return reading;
    },
    [loadAuctionHouseCommodities]
  );
  const bookLoading = !bookData && !bookError;

  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const settleRef = useRef({ onSetUserState, onMutated });
  useEffect(() => {
    settleRef.current = { onSetUserState, onMutated };
  });
  const refreshMyOrders = useCallback(async () => {
    if (!userId) return true;
    const seq = ++myOrdersSeqRef.current;
    try {
      const settled = await loadSettledTradeActivity({
        readActivity: loadMyAuctionHouseActivity,
        reclaim: reclaimAuctionHouseBuyOrders,
        applyCoins: (coins) => {
          if (typeof coins !== 'number') return;
          settleRef.current.onSetUserState({
            userId,
            newState: { twinkleCoins: coins }
          });
        },
        isCurrent: () => aliveRef.current && seq === myOrdersSeqRef.current
      });
      if (!settled || seq !== myOrdersSeqRef.current) return false;
      setMyActivity(settled.activity);
      setOrdersFailed(false);
      const note = describeSettledTrades(settled);
      if (note) setSettledNote(note);
      if (settled.reclaimedItems.length > 0) {
        await settleRef.current.onMutated();
      }
      return true;
    } catch {
      if (seq === myOrdersSeqRef.current) setOrdersFailed(true);
      return false;
    }
  }, [userId, loadMyAuctionHouseActivity, reclaimAuctionHouseBuyOrders]);

  const refreshMarket = useCallback(
    async (requireFresh = false) => {
      if (!aliveRef.current) return false;
      const [pricesOk, ordersOk] = await Promise.all([
        refreshCommodities(requireFresh),
        refreshMyOrders()
      ]);
      return pricesOk && ordersOk;
    },
    [refreshCommodities, refreshMyOrders]
  );

  useEffect(() => {
    if (category !== 'materials') return;
    void refreshMarket();
    // Coming back to the tab shows the market as it is now.
    function handleVisible() {
      if (
        document.visibilityState === 'visible' &&
        !refreshingRef.current &&
        Date.now() - lastRefreshedAtRef.current > 20_000
      ) {
        void refreshMarket();
      }
    }
    document.addEventListener('visibilitychange', handleVisible);
    return () => {
      document.removeEventListener('visibilitychange', handleVisible);
      myOrdersSeqRef.current++;
      bookSeqRef.current++;
      latestBookRead.current = null;
    };
  }, [category, refreshMarket]);

  useEffect(() => {
    if (refreshState !== 'done') return;
    const timer = setTimeout(() => setRefreshState('idle'), 2000);
    return () => clearTimeout(timer);
  }, [refreshState]);

  useEffect(() => {
    const trimmed = cardSearch.trim();
    if (!trimmed) {
      setDebouncedCardSearch('');
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedCardSearch(trimmed);
    }, 250);
    return () => clearTimeout(timer);
  }, [cardSearch]);

  const fetchListedCards = useCallback(
    async ({
      color,
      quality,
      search: searchTerm
    }: {
      color: CardColorFilter;
      quality: CardQualityFilter;
      search: string;
    }) => {
      const seq = ++cardsReqSeqRef.current;
      cardsLoadMoreInFlightRef.current = false;
      setCardsLoadingMore(false);
      setCardsLoading(true);
      setCardsError('');
      try {
        const res = await loadListedAICards({
          color: color !== 'all' ? color : undefined,
          quality: quality !== 'all' ? quality : undefined,
          search: searchTerm || undefined
        });
        if (seq !== cardsReqSeqRef.current) return;
        setListedCards(Array.isArray(res?.cards) ? res.cards : []);
        setCardsLoadMoreShown(Boolean(res?.loadMoreShown));
      } catch (err: any) {
        if (seq !== cardsReqSeqRef.current) return;
        setListedCards([]);
        setCardsLoadMoreShown(false);
        setCardsError(
          err?.message ||
            err?.response?.data?.error ||
            'Could not load listed AI Cards. Please try again.'
        );
      } finally {
        if (seq === cardsReqSeqRef.current) {
          setCardsLoading(false);
        }
      }
    },
    [loadListedAICards]
  );

  useEffect(() => {
    if (category !== 'ai_cards') return;
    void fetchListedCards({
      color: cardColor,
      quality: cardQuality,
      search: debouncedCardSearch
    });
    return () => {
      cardsReqSeqRef.current += 1;
    };
  }, [category, cardColor, cardQuality, debouncedCardSearch, fetchListedCards]);

  // React to deep-link intents from Satchel / Forge / My Trades
  // ("Sell on AH", "Buy on AH"): both open the inline Buy | Sell panel.
  useEffect(() => {
    // Signing in starts a new panel, which is the one to act on this.
    if (!userId) return;
    if (initialSellSlug) {
      if (initialSellSlug !== OPEN_SELL_INTENT) {
        setSelectedSlug(initialSellSlug);
        setSearch('');
        setRarityFilter('all');
      } else {
        // Nothing named: show what they own and let them choose.
        bagSideRef.current = 'sell';
        setSelectedSlug(null);
        setSearch('');
        setRarityFilter('in_bag');
      }
      setPanelMode('sell');
      setSellQty(1);
      setInstantQty(1);
      clearBidQuote();
      setActionError('');
      setReceipt(null);
      onClearInitialIntent?.();
      if (initialSellSlug !== OPEN_SELL_INTENT && isPhoneLayout()) {
        setOpenItem(initialSellSlug);
      }
      return;
    }
    if (initialFocusSlug) {
      setPanelMode('buy');
      setBuyMode('now');
      setSellMode('now');
      clearBidQuote();
      setSelectedSlug(initialFocusSlug);
      setSearch('');
      setRarityFilter('all');
      const wanted = Math.max(1, initialFocusQty || 1);
      wantedRef.current = { slug: initialFocusSlug, qty: wanted };
      setBuyQty(wanted);
      setBidQty(wanted);
      setOpenFolds((prev) => ({ ...prev, recipes: true }));
      setActionError('');
      setReceipt(null);
      onClearInitialIntent?.();
      if (isPhoneLayout()) setOpenItem(initialFocusSlug);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, initialFocusSlug, initialFocusQty, initialSellSlug, onClearInitialIntent, clearBidQuote]);

  // Back, Forward and links change the open material from outside.
  useEffect(() => {
    if (openItemSlug) setSelectedSlug(openItemSlug);
    setReceipt(null);
    setActionError('');
    clearBidQuote();
  }, [openItemSlug, clearBidQuote]);

  // The page restores its own scroll per URL. A chat pane or modal scrolls by
  // itself, so keep the list's place there while a material is open.
  const listScrollTopRef = useRef(0);
  useLayoutEffect(() => {
    if (!isPhoneLayout()) return;
    const scroller = ownScroller(rootRef.current);
    if (!scroller) return;
    scroller.scrollTop = openItemSlug ? 0 : listScrollTopRef.current;
  }, [openItemSlug]);

  // A material can only be sold while some is owned; fall back to Buy when the
  // canonical count reaches 0 (e.g. after listing the last one).
  const selectedOwnedQty = useMemo(() => {
    const slug = selectedSlug;
    const list = bookData?.commodities || [];
    const match = (slug && list.find((c) => c.itemSlug === slug)) || null;
    return match?.myAvailableQuantity ?? null;
  }, [bookData, selectedSlug]);
  useEffect(() => {
    if (panelMode === 'sell' && selectedOwnedQty === 0) {
      setPanelMode('buy');
    }
  }, [panelMode, selectedOwnedQty]);

  // Live markets (asks or bids) float to the top so tradable items are
  // never buried below empty ones.
  const commodities = useMemo(
    () => sortCommoditiesForMarket(bookData?.commodities || []),
    [bookData]
  );
  const recipes = useMemo(() => bookData?.recipes || [], [bookData]);
  // Recipe progress always reads the canonical Satchel snapshot.
  const ownedBySlug = useMemo(
    () => buildOwnedBySlug(satchelItems),
    [satchelItems]
  );

  const filteredCommodities = useMemo(
    () => filterCommodities(commodities, { filter: rarityFilter, search }),
    [commodities, rarityFilter, search]
  );

  const selectedCommodity: AuctionHouseCommodity | null = useMemo(() => {
    if (!commodities.length) return null;
    if (selectedSlug) {
      const match = commodities.find((c) => c.itemSlug === selectedSlug);
      if (match) return match;
    }
    return filteredCommodities[0] || commodities[0] || null;
  }, [commodities, filteredCommodities, selectedSlug]);

  const selectionSlug = selectedCommodity?.itemSlug;
  useLayoutEffect(clearBidQuote, [clearBidQuote, userId, category, selectionSlug]);
  const materialPriceHistory = useMarketPriceHistory(
    category === 'materials' && selectionSlug
      ? {
          assetType: 'material',
          itemSlug: selectionSlug,
          window: materialChartWindow
        }
      : null,
    { enabled: category === 'materials' && Boolean(selectionSlug) }
  );
  const aiCardPriceHistory = useMarketPriceHistory(
    category === 'ai_cards'
      ? {
          assetType: 'ai_card',
          quality: cardQuality !== 'all' ? cardQuality : null,
          color: cardColor !== 'all' ? cardColor : null,
          window: cardChartWindow
        }
      : null,
    { enabled: category === 'ai_cards' }
  );
  const materialMedianPrice = materialPriceHistory.data?.medianPrice ?? null;
  const askOffer = quotedBid?.itemSlug === selectionSlug
    ? quotedBid
    : null;
  // No trade starts while another runs or while prices may be out of date.
  const tradeBusy =
    bidding || buying || listing || instantSelling || !!cancellingKey;
  const tradeBlocked = tradeBusy || bookLoading || bookStale || !!bookError;
  const bidBlocked = tradeBlocked || !!askOffer;

  // What the member is looking at when a slow answer finally arrives.
  const viewRef = useRef<{ slug?: string; category?: string; open?: boolean }>(
    {}
  );
  useLayoutEffect(() => {
    viewRef.current = {
      slug: selectionSlug,
      category,
      open: !!openItemSlug
    };
  });
  function isViewing(slug: string) {
    const view = viewRef.current;
    return (
      view.slug === slug &&
      view.category === 'materials' &&
      (view.open || !isPhoneLayout())
    );
  }
  // The result shows on the material it belongs to. If the member has moved
  // on, it goes to the banner instead of landing on another material's form.
  function showTradeReceipt(
    slug: string,
    result: { duplicate?: boolean } | null | undefined,
    next: TradeReceiptInfo
  ) {
    showReceipt(
      slug,
      result?.duplicate ? { ...next, ...REPEATED_TRADE_RECEIPT } : next
    );
  }

  function showReceipt(slug: string, next: TradeReceiptInfo) {
    if (isViewing(slug)) setReceipt(next);
    else setSettledNote(`${next.title}: ${next.message}`);
  }
  function showError(slug: string, name: string, message: string) {
    if (isViewing(slug)) setActionError(message);
    else setAwayError(`${name}: ${message}`);
  }
  // No clear answer means the trade may have happened. Say so before a retry.
  function describeFailure(err: any, refused: boolean, fallback: string) {
    const message = err?.message || err?.response?.data?.error || fallback;
    return refused
      ? message
      : `${message} We can’t tell if it went through. Check your balance and My Trades before trying again.`;
  }

  // What was bought no longer needs ordering.
  function noteBought(slug: string, quantity: number) {
    const wanted = wantedRef.current;
    if (wanted?.slug !== slug) return;
    wanted.qty = Math.max(1, wanted.qty - quantity);
    if (isViewing(slug)) setBidQty(wanted.qty);
  }

  const [showAllDepth, setShowAllDepth] = useState(false);

  const maxBuyableFromBook = useMemo(() => {
    if (!selectedCommodity) return 0;
    const sumLevels = selectedCommodity.priceLevels.reduce(
      (sum, lvl) => sum + Math.max(0, Number(lvl.quantity) || 0),
      0
    );
    return Math.min(9999, sumLevels);
  }, [selectedCommodity]);

  const maxAffordable = computeAffordableQuantity(
    selectedCommodity?.priceLevels || [],
    twinkleCoins
  );
  const maxBuyQty = Math.min(maxBuyableFromBook, maxAffordable);

  // Clamp buyQty when stock changes
  useEffect(() => {
    setShowAllDepth(false);
    if (!selectedCommodity) return;
    if (maxBuyableFromBook > 0) {
      setBuyQty((prev) => Math.max(1, Math.min(prev, maxBuyableFromBook)));
    } else {
      setBuyQty(1);
    }
  }, [selectedCommodity, maxBuyableFromBook]);

  const maxSellableQty = Math.min(
    9999,
    Math.max(0, selectedCommodity?.myAvailableQuantity ?? 0)
  );
  // Price reference for the 1-tap chips: the cheapest listing from someone
  // else (undercutting yourself is never useful), else the market floor.
  const sellReferencePrice =
    selectedCommodity?.lowestUnitPrice ??
    selectedCommodity?.marketLowestUnitPrice ??
    null;
  const canUndercut =
    selectedCommodity?.lowestUnitPrice != null &&
    selectedCommodity.lowestUnitPrice > 1;

  // Prefill the inline sell form once per selected material.
  const sellPrefillSlugRef = useRef<string | null>(null);
  useEffect(() => {
    const slug = selectedCommodity?.itemSlug || null;
    if (!slug || sellPrefillSlugRef.current === slug) return;
    sellPrefillSlugRef.current = slug;
    setSellQty(1);
    if (canUndercut && selectedCommodity?.lowestUnitPrice != null) {
      setSellUnitPrice(String(selectedCommodity.lowestUnitPrice - 1));
    } else if (sellReferencePrice != null) {
      setSellUnitPrice(String(sellReferencePrice));
    } else {
      setSellUnitPrice('');
    }
  }, [selectedCommodity, canUndercut, sellReferencePrice]);

  useEffect(() => {
    if (maxSellableQty > 0) {
      setSellQty((prev) => Math.max(1, Math.min(prev, maxSellableQty)));
    }
  }, [maxSellableQty]);

  const buyQuote = useMemo(() => {
    if (!selectedCommodity) {
      return computeCommodityBuyQuote([], 0);
    }
    return computeCommodityBuyQuote(selectedCommodity.priceLevels, buyQty);
  }, [selectedCommodity, buyQty]);

  const quoteCoinsForQty = useCallback(
    (qty: number) => {
      if (!selectedCommodity) return null;
      const quote = computeCommodityBuyQuote(selectedCommodity.priceLevels, qty);
      return quote.filledQuantity === qty ? quote.totalCoins : null;
    },
    [selectedCommodity]
  );

  const parsedSellUnitPrice = Math.floor(Number(sellUnitPrice) || 0);
  const feeRatePercent =
    bookData?.feeRatePercent ?? DEFAULT_AH_FEE_RATE_PERCENT;
  const sellProceeds = useMemo(
    () => computeSellerProceeds(sellQty, parsedSellUnitPrice, feeRatePercent),
    [sellQty, parsedSellUnitPrice, feeRatePercent]
  );
  const sellShortage = useMemo(
    () =>
      selectedCommodity && panelMode === 'sell'
        ? computeSellShortage({
            recipes,
            ownedBySlug,
            focusSlug: selectedCommodity.itemSlug,
            sellQty
          })
        : null,
    [selectedCommodity, panelMode, recipes, ownedBySlug, sellQty]
  );

  // ---- Buy orders (bids) & Instant Sell ----
  const parsedBidUnitPrice = Math.floor(Number(bidUnitPrice) || 0);
  const bidEscrow = useMemo(
    () => computeBuyOrderEscrow(bidQty, parsedBidUnitPrice),
    [bidQty, parsedBidUnitPrice]
  );
  const topBidPrice = selectedCommodity?.highestBuyOrderPrice ?? null;
  const myBuyOrders = useMemo(
    () =>
      (myActivity?.buyOrders || []).filter(
        (o) => o.status === 'active' && o.itemSlug === selectionSlug
      ),
    [myActivity, selectionSlug]
  );
  const myListings = useMemo(
    () =>
      (myActivity?.activeListings || []).filter(
        (l) => l.itemSlug === selectionSlug
      ),
    [myActivity, selectionSlug]
  );
  // The offer to match or beat is someone else's, never your own.
  const rivalBidPrice = useMemo(
    () =>
      selectedCommodity
        ? topBidFromOthers(selectedCommodity, myActivity ? myBuyOrders : null)
        : null,
    [selectedCommodity, myActivity, myBuyOrders]
  );
  const lastSoldPrice = selectedCommodity?.lastSoldPrice ?? null;
  const effectiveBuyMode: 'now' | 'bid' =
    maxBuyableFromBook > 0 ? buyMode : 'bid';

  // Prefill the bid price once per material: one above the best offer while
  // still under the cheapest ask, else the last sale, else just under the ask.
  const bidPrefillSlugRef = useRef<string | null>(null);
  const bidFormSlugRef = useRef<string | null>(null);
  const bidTouchedRef = useRef(false);
  useEffect(() => {
    const slug = selectedCommodity?.itemSlug || null;
    if (!slug) return;
    // The form starts over for each material, before any early return.
    if (bidFormSlugRef.current !== slug) {
      bidFormSlugRef.current = slug;
      bidPrefillSlugRef.current = null;
      bidTouchedRef.current = false;
      setBidUnitPrice('');
      setBidQty(
        wantedRef.current?.slug === slug ? wantedRef.current.qty : 1
      );
    }
    if (bidPrefillSlugRef.current === slug) return;
    // With an offer of ours on the book, wait to learn which offers aren't.
    if (
      !myActivity &&
      !ordersFailed &&
      selectedCommodity?.buyOrderLevels?.some((level) => level.hasMine)
    ) {
      return;
    }
    bidPrefillSlugRef.current = slug;
    if (bidTouchedRef.current) return;
    const ask = selectedCommodity?.lowestUnitPrice ?? null;
    const top = rivalBidPrice;
    const last = selectedCommodity?.lastSoldPrice ?? null;
    let suggested: number | null = null;
    if (top != null) {
      suggested = ask == null || top + 1 < ask ? top + 1 : top;
    } else if (last != null) {
      suggested = ask != null && ask > 1 ? Math.min(last, ask - 1) : last;
    } else if (ask != null && ask > 1) {
      suggested = ask - 1;
    }
    setBidUnitPrice(suggested != null && suggested >= 1 ? String(suggested) : '');
  }, [selectedCommodity, rivalBidPrice, myActivity, ordersFailed]);

  const instantLevels = useMemo(
    () => (selectedCommodity ? instantSellLevelsFor(selectedCommodity) : []),
    [selectedCommodity]
  );
  const instantDepth = useMemo(
    () => computeInstantSellQuote(instantLevels, 0),
    [instantLevels]
  );
  const maxInstantQty = Math.min(maxSellableQty, instantDepth.sellableTotal);
  const instantQuote = useMemo(
    () => computeInstantSellQuote(instantLevels, instantQty),
    [instantLevels, instantQty]
  );
  useEffect(() => {
    setInstantQty((prev) => Math.max(1, Math.min(prev, Math.max(1, maxInstantQty))));
  }, [maxInstantQty]);
  const canInstantSell =
    maxInstantQty > 0 && instantDepth.topUnitPrice != null;
  const effectiveSellMode: 'now' | 'list' = canInstantSell ? sellMode : 'list';

  function applyCoins(coins: unknown) {
    if (typeof coins === 'number' && userId) {
      onSetUserState({ userId, newState: { twinkleCoins: coins } });
    }
  }

  // The page behind this panel may already belong to another member.
  async function reportMutated() {
    if (aliveRef.current) await onMutated();
  }

  async function handlePostBuyOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !selectedCommodity || bidBlocked || tradeRef.current) return;
    const escrow = bidEscrow;
    if (escrow.problem) {
      setActionError(
        escrow.problem === 'qty'
          ? `You can bid on up to ${addCommasToNumber(AH_MAX_BID_QTY)} at once.`
          : escrow.problem === 'price'
            ? `The highest bid is ${addCommasToNumber(AH_MAX_UNIT_PRICE_COINS)} Coins each.`
            : escrow.problem === 'total'
              ? 'That buy order is too large. Lower the quantity or price.'
              : 'Enter a price per item and a quantity.'
      );
      return;
    }
    if (twinkleCoins < escrow.totalCoins) {
      setActionError(
        `You need ${addCommasToNumber(
          escrow.totalCoins - twinkleCoins
        )} more Coins to post this buy order.`
      );
      return;
    }
    const slug = selectedCommodity.itemSlug;
    const name = selectedCommodity.name;
    tradeRef.current = true;
    setBidding(true);
    setActionError('');
    setReceipt(null);
    clearBidQuote();
    const attempt = bidAttempt.current;
    const request = beginTradeRequest(userId, 'ahbid', slug, escrow.quantity, escrow.unitPrice);
    try {
      const result = await createAuctionHouseBuyOrder({
        itemSlug: slug,
        quantity: escrow.quantity,
        unitPrice: escrow.unitPrice,
        clientRequestId: request.id
      });
      request.settle();
      applyCoins(result?.coins);
      if (!result?.duplicate) trackEvent('trade_action', { action: 'bid' });
      const order = result?.order;
      showTradeReceipt(slug, result, {
        title: 'Buy order posted',
        message: `${addCommasToNumber(
              order?.qtyTotal ?? escrow.quantity
            )}× ${name} at ${addCommasToNumber(
              order?.unitPrice ?? escrow.unitPrice
            )} Coins each. ${addCommasToNumber(
              order?.escrowedCoins ?? escrow.totalCoins
            )} Coins are held until it fills, you cancel, or it expires.`
      });
      if (wantedRef.current?.slug === slug) wantedRef.current = null;
      if (isViewing(slug)) setBidQty(1);
      await refreshMarket(true);
    } catch (err: any) {
      const offer = readAskAvailable(err);
      const refused = request.reject(err);
      if (offer && offer.itemSlug === slug) {
        if (attempt === bidAttempt.current && isViewing(slug)) {
          setQuotedBid({ ...offer, attempt, requestedQuantity: escrow.quantity });
        } else {
          showError(
            slug,
            name,
            'Your buy order wasn’t posted because someone is selling for that price or less. No Coins were used.'
          );
          await refreshMarket(true);
        }
        return;
      }
      showError(
        slug,
        name,
        describeFailure(err, refused, 'Could not post that buy order.')
      );
      if (!refused) await refreshMarket(true);
    } finally {
      tradeRef.current = false;
      setBidding(false);
    }
  }

  async function handleBuyAskOffer() {
    const offer = askOffer;
    if (!userId || !offer || offer.attempt !== bidAttempt.current || tradeRef.current || tradeBlocked) return;
    if (twinkleCoins < offer.maxTotalCoins) {
      setActionError(
        `You need ${addCommasToNumber(
          offer.maxTotalCoins - twinkleCoins
        )} more Coins to buy ${offer.quantity}×.`
      );
      return;
    }
    tradeRef.current = true;
    setBuying(true);
    setActionError('');
    setReceipt(null);
    const request = beginTradeRequest(userId, 'ahbuy', offer.itemSlug, offer.quantity, offer.maxTotalCoins);
    try {
      const result = await buyAuctionHouseCommodity({
        itemSlug: offer.itemSlug,
        quantity: offer.quantity,
        maxTotalCoins: offer.maxTotalCoins,
        clientRequestId: request.id
      });
      request.settle();
      applyCoins(result?.coins);
      const bought = Number(result?.quantityBought) || 0;
      if (bought > 0 && !result?.duplicate) trackEvent('trade_action', { action: 'buy' });
      const remaining = Math.max(0, offer.requestedQuantity - bought);
      const stillSelected = offer.attempt === bidAttempt.current;
      if (stillSelected) {
        clearBidQuote();
        if (remaining > 0) setBidQty(remaining);
      }
      showTradeReceipt(offer.itemSlug, result, {
        traded: true,
        title: 'Purchase complete',
        message: `Bought ${bought}× ${result?.itemName || ''} for ${addCommasToNumber(
          Number(result?.totalCoinsPaid) || 0
        )} Coins!${
          stillSelected && remaining > 0
            ? ` Want the other ${remaining}? Check the refreshed prices, then post a buy order.`
            : ''
        }`
      });
      await Promise.allSettled([refreshMarket(true), reportMutated()]);
    } catch (err: any) {
      const refused = request.reject(err);
      if (offer.attempt === bidAttempt.current) clearBidQuote();
      showError(
        offer.itemSlug,
        'Purchase',
        describeFailure(err, refused, 'Could not complete this purchase.')
      );
      await Promise.allSettled([refreshMarket(true), reportMutated()]);
    } finally {
      tradeRef.current = false;
      setBuying(false);
    }
  }

  async function handleInstantSell() {
    if (!userId || !selectedCommodity || tradeRef.current || tradeBlocked) {
      return;
    }
    const quote = instantQuote;
    if (
      quote.fillableQuantity !== instantQty ||
      quote.minUnitPrice == null ||
      instantQty > maxSellableQty
    ) {
      return;
    }
    const slug = selectedCommodity.itemSlug;
    const itemName = selectedCommodity.name;
    tradeRef.current = true;
    setInstantSelling(true);
    setActionError('');
    setReceipt(null);
    const request = beginTradeRequest(userId, 'ahsell', slug, instantQty, quote.minUnitPrice);
    try {
      const result = await instantSellAuctionHouseItem({
        itemSlug: slug,
        quantity: instantQty,
        minUnitPrice: quote.minUnitPrice,
        clientRequestId: request.id
      });
      request.settle();
      applyCoins(result?.coins);
      if (result?.satchel && aliveRef.current) onSatchelUpdated?.(result.satchel);
      const filled = Number(result?.filledQty) || 0;
      if (filled > 0 && !result?.duplicate) {
        trackEvent('trade_action', { action: 'instant_sell' });
      }
      const leftover = Math.max(0, instantQty - filled);
      showTradeReceipt(slug, result, {
        traded: true,
        soldOut: filled >= maxSellableQty,
        title: 'Sold',
        message: `Sold ${filled}× ${itemName} instantly for ${addCommasToNumber(
          Number(result?.totalCoinsEarned) || 0
        )} Coins!${
          leftover > 0 ? ` The other ${leftover} stayed in your bag.` : ''
        }`
      });
      if (isViewing(slug)) setInstantQty(1);
      await Promise.all([refreshMarket(true), reportMutated()]);
    } catch (err: any) {
      const refused = request.reject(err);
      showError(
        slug,
        itemName,
        err?.code === 'NO_MATCHING_BIDS'
          ? 'Those buy offers were just filled or changed. Prices are refreshed — take another look.'
          : describeFailure(err, refused, 'Instant Sell could not complete.')
      );
      await Promise.allSettled([refreshMarket(true), reportMutated()]);
    } finally {
      tradeRef.current = false;
      setInstantSelling(false);
    }
  }

  // Server handles color, quality, and search filtering across all listed cards;
  // hydrate locally from cardObj so real-time buys/burns/unlists reflect live.
  const visibleListedCards = useMemo(() => {
    return listedCards
      .map((c) => (cardObj?.[c.id] ? { ...c, ...cardObj[c.id] } : c))
      .filter((c) => !c.isBurned && c.isListed !== 0);
  }, [listedCards, cardObj]);

  const aiCardMedian = aiCardPriceHistory.data?.medianPrice;
  const aiCardHasChart = (aiCardPriceHistory.data?.series?.length ?? 0) >= 2;
  const hasActiveCardFilters =
    cardColor !== 'all' ||
    cardQuality !== 'all' ||
    cardSearch.trim().length > 0;

  // The search box's own delay: say what the cards below actually show.
  const shownCardFilters = [
    CARD_COLOR_FILTERS.find((c) => c.key === cardColor && c.key !== 'all')
      ?.label,
    CARD_QUALITY_FILTERS.find((f) => f.key === cardQuality && f.key !== 'all')
      ?.label,
    debouncedCardSearch.trim() && `“${debouncedCardSearch.trim()}”`
  ].filter(Boolean);

  function handleClearCardFilters() {
    // The Clear button goes away; keep keyboard focus next to it.
    cardFindRowRef.current?.querySelector('button')?.focus();

    setCardColor('all');
    setCardQuality('all');
    setCardSearch('');
    setDebouncedCardSearch('');
  }

  function toggleFold(key: FoldKey) {
    const next = { ...openFolds, [key]: !openFolds[key] };
    setOpenFolds(next);
    try {
      localStorage.setItem(OPEN_FOLDS_KEY, JSON.stringify(next));
    } catch {
      // Private browsing: the choice lasts for this visit.
    }
  }

  function setOpenItem(slug: string | null) {
    if (slug && !openItemSlug) {
      listScrollTopRef.current = ownScroller(rootRef.current)?.scrollTop ?? 0;
    }
    if (onOpenItemChange) onOpenItemChange(slug);
    else setLocalOpenItemSlug(slug);
  }

  function closeItem() {
    setReceipt(null);
    setActionError('');
    clearBidQuote();
    setOpenItem(null);
  }

  async function handleManualRefresh() {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshState('busy');
    materialPriceHistory.refresh();
    const refreshed = await refreshMarket();
    refreshingRef.current = false;
    setRefreshState(refreshed ? 'done' : 'idle');
  }

  async function cancelMyOrder(
    key: string,
    slug: string,
    name: string,
    cancel: () => Promise<TradeReceiptInfo>
  ) {
    if (tradeRef.current) return;
    tradeRef.current = true;
    setCancellingKey(key);
    setActionError('');
    try {
      showReceipt(slug, await cancel());
      await Promise.all([refreshMarket(true), reportMutated()]);
    } catch (err: any) {
      showError(
        slug,
        name,
        err?.message || 'Could not cancel that order right now. Please try again.'
      );
      await refreshMarket(true);
    } finally {
      tradeRef.current = false;
      setCancellingKey('');
    }
  }

  function handleCancelBuyOrder(order: AuctionHouseBuyOrder) {
    void cancelMyOrder(`buy:${order.id}`, order.itemSlug, 'Buy order', async () => {
      const res = await cancelAuctionHouseBuyOrder(order.id);
      applyCoins(res?.coins);
      const refunded = Number(res?.refundedCoins) || 0;
      return {
        title: 'Buy order cancelled',
        message:
          refunded > 0
            ? `${addCommasToNumber(refunded)} Coins are back in your balance.`
            : 'That buy order was already closed.'
      };
    });
  }

  function handleCancelListing(listing: AuctionHouseListing) {
    void cancelMyOrder(`sell:${listing.id}`, listing.itemSlug, 'Listing', async () => {
      const res = await cancelAuctionHouseListing(listing.id);
      const returned = Number(res?.returnedQuantity) || 0;
      return {
        title: 'Listing cancelled',
        message:
          returned > 0
            ? `${addCommasToNumber(returned)}× ${listing.itemName} went back to your bag.`
            : 'That listing was already closed.'
      };
    });
  }

  // Looking through your own things means selling; anywhere else, buying.
  function handleFilter(next: RarityFilter) {
    if (next === rarityFilter) return;
    setRarityFilter(next);
    if (next === 'in_bag') {
      bagSideRef.current = 'sell';
      if (!selectedCommodity?.myAvailableQuantity) {
        const [mine] = filterCommodities(commodities, {
          filter: 'in_bag',
          search
        });
        if (!mine) return;
        setSelectedSlug(mine.itemSlug);
        // Nothing typed for the last material follows to this one.
        setBuyQty(1);
        setBuyMode('now');
        setSellMode('now');
      }
      changePanelMode('sell');
    } else if (rarityFilter === 'in_bag') {
      changePanelMode('buy');
    }
  }

  // After the last one is sold there is nothing more to do here, and the form
  // underneath would offer to buy it back. Go on to the next thing to sell.
  function finishReceipt() {
    const soldOut = receipt?.soldOut;
    setReceipt(null);
    if (soldOut && openItemSlug && isPhoneLayout()) {
      closeItem();
      return;
    }
    if (soldOut) {
      const canSell = (c: AuctionHouseCommodity) =>
        c.itemSlug !== selectionSlug && (c.myAvailableQuantity || 0) > 0;
      const next =
        filteredCommodities.find(canSell) || commodities.find(canSell);
      if (next) {
        selectCommodity(next.itemSlug);
        setPanelMode('sell');
      }
    }
    actionCardRef.current?.focus({ preventScroll: true });
  }

  function selectCommodity(slug: string) {
    if (rarityFilter === 'in_bag') setPanelMode(bagSideRef.current);
    setSelectedSlug(slug);
    setSettledNote('');
    setAwayError('');
    setBuyQty(1);
    setActionError('');
    setReceipt(null);
    clearBidQuote();
    setBuyMode('now');
    setSellMode('now');
    if (isPhoneLayout() || openItemSlug) setOpenItem(slug);
  }

  function switchPanelMode(next: 'buy' | 'sell') {
    if (next === 'sell' && maxSellableQty <= 0) return;
    bagSideRef.current = next;
    changePanelMode(next);
  }

  function changePanelMode(next: 'buy' | 'sell') {
    setPanelMode(next);
    setActionError('');
    setReceipt(null);
    clearBidQuote();
  }

  async function handleBuy(qtyOverride?: number) {
    if (!userId || !selectedCommodity || tradeRef.current || tradeBlocked) return;
    const { itemSlug: slug, name } = selectedCommodity;
    const qty = qtyOverride ?? buyQty;
    const quote =
      qtyOverride != null
        ? computeCommodityBuyQuote(selectedCommodity.priceLevels, qty)
        : buyQuote;
    if (quote.filledQuantity !== qty || quote.totalCoins <= 0) return;
    if (twinkleCoins < quote.totalCoins) {
      setActionError(
        `You need ${addCommasToNumber(
          quote.totalCoins - twinkleCoins
        )} more Coins to buy ${qty}×.`
      );
      return;
    }
    if (qtyOverride != null) setBuyQty(qty);
    tradeRef.current = true;
    setBuying(true);
    setActionError('');
    setReceipt(null);
    const request = beginTradeRequest(userId, 'ahbuy', selectedCommodity.itemSlug, qty, quote.totalCoins);
    try {
      const result = await buyAuctionHouseCommodity({
        itemSlug: selectedCommodity.itemSlug,
        quantity: qty,
        maxTotalCoins: quote.totalCoins,
        clientRequestId: request.id
      });
      request.settle();
      applyCoins(result?.coins);
      if (result.quantityBought > 0 && !result.duplicate) trackEvent('trade_action', {action:'buy'});
      if (!result.duplicate) noteBought(slug, Number(result.quantityBought) || 0);
      showTradeReceipt(slug, result, {
        traded: true,
        title: 'Purchase complete',
        message: `Bought ${result.quantityBought}× ${result.itemName} for ${addCommasToNumber(
          result.totalCoinsPaid
        )} Coins!`
      });
      await Promise.all([refreshMarket(true), reportMutated()]);
    } catch (err: any) {
      const refused = request.reject(err);
      showError(
        slug,
        name,
        describeFailure(err, refused, 'Purchase could not complete.')
      );
      await Promise.allSettled([refreshMarket(true), reportMutated()]);
    } finally {
      tradeRef.current = false;
      setBuying(false);
    }
  }

  async function handleCreateListing(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !selectedCommodity || tradeRef.current || tradeBlocked) return;
    const { itemSlug: slug, name } = selectedCommodity;
    if (
      sellQty < 1 ||
      sellQty > maxSellableQty ||
      parsedSellUnitPrice < 1 ||
      parsedSellUnitPrice > AH_MAX_UNIT_PRICE_COINS
    ) {
      setActionError('Enter a valid quantity and price per item.');
      return;
    }
    tradeRef.current = true;
    setListing(true);
    setActionError('');
    setReceipt(null);
    const request = beginTradeRequest(userId, 'ahlist', selectedCommodity.itemSlug, sellQty, parsedSellUnitPrice);
    try {
      const result = await listAuctionHouseItem({
        itemSlug: selectedCommodity.itemSlug,
        quantity: sellQty,
        unitPriceCoins: parsedSellUnitPrice,
        clientRequestId: request.id
      });
      request.settle();
      if (result.listing?.quantityTotal > 0 && !result.duplicate) {
        trackEvent('trade_action', { action: 'list' });
      }
      showTradeReceipt(slug, result, {
        soldOut: sellQty >= maxSellableQty,
        title: 'Listed for sale',
        message: `Listed ${result.listing.quantityTotal}× ${result.listing.itemName} at ${addCommasToNumber(
          result.listing.unitPriceCoins
        )} Coins each for ${bookData?.listingDurationHours ?? 48}h.`
      });
      if (isViewing(slug)) setSellQty(1);
      // Owned counts and the order book come back from the server.
      await Promise.all([refreshMarket(true), reportMutated()]);
    } catch (err: any) {
      const refused = request.reject(err);
      showError(
        slug,
        name,
        describeFailure(err, refused, 'Could not list that material.')
      );
      if (!refused) await Promise.allSettled([refreshMarket(true), reportMutated()]);
    } finally {
      tradeRef.current = false;
      setListing(false);
    }
  }

  function countRecipesUsing(slug: string) {
    const commodity = commodities.find((c) => c.itemSlug === slug);
    if (commodity?.usedInRecipes) return commodity.usedInRecipes.length;
    return recipes.filter((r) =>
      r.ingredients.some((ing) => ing.itemSlug === slug)
    ).length;
  }

  async function handleLoadMoreCards() {
    if (
      cardsLoading ||
      cardsLoadingMore ||
      cardsLoadMoreInFlightRef.current ||
      !listedCards.length
    ) {
      return;
    }
    const last = listedCards[listedCards.length - 1];
    if (last?.askPrice == null || !last?.id) return;
    const seq = cardsReqSeqRef.current;
    cardsLoadMoreInFlightRef.current = true;
    setCardsLoadingMore(true);
    setCardsError('');
    try {
      const res = await loadListedAICards({
        lastPrice: last.askPrice,
        lastId: last.id,
        color: cardColor !== 'all' ? cardColor : undefined,
        quality: cardQuality !== 'all' ? cardQuality : undefined,
        search: debouncedCardSearch || undefined
      });
      if (seq !== cardsReqSeqRef.current) return;
      const nextCards = Array.isArray(res?.cards) ? res.cards : [];
      setListedCards((prev) => {
        const seen = new Set(prev.map((c) => c.id));
        return [...prev, ...nextCards.filter((c: any) => !seen.has(c.id))];
      });
      setCardsLoadMoreShown(Boolean(res?.loadMoreShown));
    } catch (err: any) {
      if (seq !== cardsReqSeqRef.current) return;
      setCardsError(
        err?.message ||
          err?.response?.data?.error ||
          'Could not load more AI Cards. Please try again.'
      );
    } finally {
      if (seq === cardsReqSeqRef.current) {
        cardsLoadMoreInFlightRef.current = false;
        setCardsLoadingMore(false);
      }
    }
  }

  const insufficientCoins =
    buyQuote.totalCoins > 0 && twinkleCoins < buyQuote.totalCoins;

  const refreshButton = (
    <>
    <Button
      variant="outline"
      color="darkerGray"
      tone="flat"
      uppercase={false}
      size="sm"
      className={cx(themeOutlineBtnCls, refreshBtnCls)}
      disabled={refreshState === 'busy'}
      aria-label={
        refreshState === 'busy'
          ? 'Refreshing'
          : refreshState === 'done'
            ? 'Up to date'
            : 'Refresh'
      }
      onClick={() => void handleManualRefresh()}
    >
      <Icon
        icon={
          refreshState === 'busy'
            ? 'spinner'
            : refreshState === 'done'
              ? 'check'
              : 'sync'
        }
        spin={refreshState === 'busy'}
      />
      <span>
        {refreshState === 'busy'
          ? 'Refreshing'
          : refreshState === 'done'
            ? 'Up to date'
            : 'Refresh'}
      </span>
    </Button>
      <span className={srOnlyCls} role="status">
        {refreshState === 'done' ? 'Prices are up to date' : ''}
      </span>
    </>
  );
  const staleBookBanner =
    bookError && bookData ? (
      <div className={errorBannerCls} role="alert">
        <span>{bookError}</span>
        <Button
          variant="outline"
          color="darkerGray"
          tone="flat"
          uppercase={false}
          size="sm"
          className={themeOutlineBtnCls}
          loading={refreshState === 'busy'}
          onClick={() => void handleManualRefresh()}
        >
          Retry
        </Button>
      </div>
    ) : null;

  return (
    <div
      ref={rootRef}
      className={rootCls}
      style={themeFallbackVars}
      data-phone-view={
        category === 'materials' ? (openItemSlug ? 'item' : 'list') : undefined
      }
    >
      <div className={cx(subNavRowCls, 'ah-list-part')}>
        <FilterBar
          bordered
          className={cx(categoryFilterBarCls, marketCategoryBarMobileCls)}
          style={{
            marginBottom: 0,
            flex: '1 1 300px',
            width: 'auto',
            minWidth: 0
          }}
        >
          <nav
            role="tab"
            tabIndex={0}
            aria-selected={category === 'materials'}
            className={category === 'materials' ? 'active' : ''}
            onClick={() => onChangeCategory('materials')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onChangeCategory('materials');
              }
            }}
          >
            <Icon icon="cubes" className="cat-tab-icon" />
            <span className="cat-label-long">Materials &amp; Catalysts</span>
            <span className="cat-label-short">Materials</span>
          </nav>
          <nav
            role="tab"
            tabIndex={0}
            aria-selected={category === 'ai_cards'}
            className={category === 'ai_cards' ? 'active' : ''}
            onClick={() => onChangeCategory('ai_cards')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onChangeCategory('ai_cards');
              }
            }}
          >
            <Icon icon="cards-blank" className="cat-tab-icon" />
            <span>AI Cards</span>
          </nav>
          <nav
            role="tab"
            tabIndex={0}
            aria-selected={category === 'project_shares'}
            className={category === 'project_shares' ? 'active' : ''}
            onClick={() => onChangeCategory('project_shares')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onChangeCategory('project_shares');
              }
            }}
          >
            <Icon icon="chart-pie" className="cat-tab-icon" />
            <span>Project Shares</span>
          </nav>
        </FilterBar>
      </div>

      {category === 'materials' && (settledNote || awayError) && (
        <div ref={awayRef} className={awayFeedbackCls}>
          {awayError && (
            <div className={errorBannerCls} role="alert">
              <span>{awayError}</span>
              <button
                type="button"
                className={dismissBtnCls}
                onClick={() => setAwayError('')}
              >
                OK
              </button>
            </div>
          )}
          {settledNote && (
            <div className={successBannerCls} role="status">
              <Icon icon="circle-check" />
              <span>{settledNote}</span>
              <button
                type="button"
                className={dismissBtnCls}
                onClick={() => setSettledNote('')}
              >
                OK
              </button>
            </div>
          )}
        </div>
      )}

      {category === 'project_shares' ? (
        <ProjectSharesAuctionTab
          focusProject={focusProject}
          onProjectFocused={onProjectFocused}
        />
      ) : category === 'materials' ? (
        bookLoading ? (
          <div className={loadingWrapCls}>
            <Loading text="Loading Auction House prices..." />
          </div>
        ) : bookError && !bookData ? (
          <div className={errorBannerCls} role="alert">
            <span>{bookError}</span>
            <Button
              variant="outline"
              color="darkerGray"
              tone="flat"
              uppercase={false}
              size="sm"
              className={themeOutlineBtnCls}
              loading={refreshState === 'busy'}
              onClick={() => void handleManualRefresh()}
            >
              Retry
            </Button>
          </div>
        ) : (
          <>
            {staleBookBanner && (
              <div className="ah-list-part">{staleBookBanner}</div>
            )}
            <div className={cx(itemBarCls, 'ah-item-bar')}>
              <Button
                variant="ghost"
                color="darkerGray"
                tone="flat"
                uppercase={false}
                size="sm"
                className={themeOutlineBtnCls}
                onClick={closeItem}
              >
                <Icon icon="chevron-left" />
                <span>All materials</span>
              </Button>
              {refreshButton}
            </div>
            <div className={cx(toolbarCls, 'ah-list-part')}>
              <div
                ref={rarityRowRef}
                tabIndex={-1}
                className={rarityRowCls}
                data-rarities={
                  raritiesShown || !['all', 'in_bag'].includes(rarityFilter)
                    ? 'shown'
                    : 'hidden'
                }
              >
                {RARITY_FILTERS.map((f) => {
                  const isActive = rarityFilter === f.key;
                  return (
                    <Button
                      key={f.key}
                      variant={isActive ? 'soft' : 'outline'}
                      shape="pill"
                      size="sm"
                      color={isActive ? accentButtonColorKey : 'darkerGray'}
                      tone="flat"
                      uppercase={false}
                      aria-pressed={isActive}
                      className={cx(
                        filterChipBtnCls,
                        isActive && filterChipActiveCls,
                        !['all', 'in_bag'].includes(f.key) && 'rarity-chip'
                      )}
                      onClick={() => handleFilter(f.key)}
                    >
                      {f.label}
                    </Button>
                  );
                })}
                <Button
                  variant="outline"
                  shape="pill"
                  size="sm"
                  color="darkerGray"
                  tone="flat"
                  uppercase={false}
                  className={cx(filterChipBtnCls, 'rarity-more')}
                  aria-expanded={false}
                  onClick={() => {
                    setRaritiesShown(true);
                    rarityRowRef.current?.focus({ preventScroll: true });
                  }}
                >
                  Rarity
                </Button>
              </div>
              <div className={searchRowCls}>
                <input
                  type="search"
                  className={searchInputCls}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search materials..."
                  aria-label="Search Auction House materials"
                />
                {refreshButton}
              </div>
            </div>

            <div className={splitLayoutCls}>
              <div className={cx(bookColCls, 'ah-list-part')}>
                {filteredCommodities.length === 0 ? (
                  <div className={emptyCardCls}>
                    {rarityFilter === 'in_bag' && !search.trim() ? (
                      <>
                        <p className="empty-copy">
                          Nothing in your bag to sell right now.
                        </p>
                        <Button
                          variant="outline"
                          color="darkerGray"
                          tone="flat"
                          uppercase={false}
                          onClick={() => handleFilter('all')}
                        >
                          Browse materials
                        </Button>
                      </>
                    ) : (
                      'No tradable materials match your filter.'
                    )}
                  </div>
                ) : (
                  <div className={bookListCls}>
                    {filteredCommodities.map((item) => {
                      const meta = getSatchelRarityLightMeta(item.rarity);
                      const isSelected =
                        selectedCommodity?.itemSlug === item.itemSlug;
                      const craftsCount = countRecipesUsing(item.itemSlug);
                      const popItem = toPopoverItem(item);
                      const isLive = isCommodityActiveMarket(item);
                      const topBid = item.highestBuyOrderPrice ?? null;
                      const lastSold = item.lastSoldPrice ?? null;
                      return (
                        <div
                          key={item.itemSlug}
                          role="button"
                          tabIndex={0}
                          aria-pressed={isSelected}
                          aria-label={`${item.name}${
                            item.lowestUnitPrice != null
                              ? `, lowest ask ${addCommasToNumber(item.lowestUnitPrice)} Coins`
                              : ''
                          }${
                            topBid != null
                              ? `, top buy offer ${addCommasToNumber(topBid)} Coins`
                              : ''
                          }${
                            lastSold != null
                              ? `, last sold ${addCommasToNumber(lastSold)} Coins`
                              : ''
                          }`}
                          className={cx(
                            commodityRowCls,
                            isSelected && commodityRowSelectedCls
                          )}
                          onClick={() => selectCommodity(item.itemSlug)}
                          onKeyDown={(e) => {
                            if (e.target !== e.currentTarget) return;
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              selectCommodity(item.itemSlug);
                            }
                          }}
                        >
                          <MaterialRecipePopover
                            item={popItem}
                            recipes={recipes}
                            ownedBySlug={ownedBySlug}
                            className={cx('row-icon-box', popoverIconTriggerCls)}
                            style={{
                              background: meta.bg,
                              borderColor: meta.border
                            }}
                            ariaLabel={`${item.name} details`}
                          >
                            <img
                              src={getSatchelIconUri(item.iconKey)}
                              alt=""
                              className="row-icon"
                            />
                          </MaterialRecipePopover>
                          <div className="row-main">
                            <div className="row-title-line">
                              {isLive && (
                                <span
                                  className={liveDotCls}
                                  title="Active market"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="row-name">{item.name}</span>
                              <span
                                className="rarity-badge"
                                style={{
                                  color: meta.color,
                                  background: meta.badgeBg
                                }}
                              >
                                {meta.label}
                              </span>
                            </div>
                            <div className="row-sub-line">
                              <span>
                                {item.totalAvailable > 0
                                  ? `${addCommasToNumber(item.totalAvailable)} available`
                                  : item.myListedQuantity > 0
                                    ? `Only your ${item.myListedQuantity} listed`
                                    : (item.totalBuyOrderQty ?? 0) > 0
                                      ? `${addCommasToNumber(
                                          item.totalBuyOrderQty ?? 0
                                        )} wanted`
                                      : 'None for sale'}
                              </span>
                              {lastSold != null && (
                                <span className="row-last">
                                  Last {addCommasToNumber(lastSold)}
                                </span>
                              )}
                              {item.myAvailableQuantity > 0 && (
                                <span className="row-owned">
                                  In bag: {addCommasToNumber(item.myAvailableQuantity)}
                                </span>
                              )}
                              {craftsCount > 0 && (
                                <MaterialRecipePopover
                                  item={popItem}
                                  recipes={recipes}
                                  ownedBySlug={ownedBySlug}
                                  className={cx(craftsChipCls, 'row-crafts')}
                                  ariaLabel={`${item.name} crafts ${craftsCount} recipe${
                                    craftsCount === 1 ? '' : 's'
                                  }`}
                                >
                                  <Icon icon="hammer" />
                                  <span>Crafts {craftsCount}</span>
                                </MaterialRecipePopover>
                              )}
                            </div>
                          </div>
                          <div className="row-price-col">
                            {item.lowestUnitPrice != null ? (
                              <>
                                <span className="row-price">
                                  {addCommasToNumber(item.lowestUnitPrice)}
                                </span>
                                <span className="row-price-unit">Coins each</span>
                              </>
                            ) : topBid == null ? (
                              <span className="row-price-empty">—</span>
                            ) : null}
                            {topBid != null && (
                              <span className="row-bid">
                                Offer {addCommasToNumber(topBid)}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className={cx(inspectorCardCls, 'ah-item-part')}>
                {selectedCommodity ? (
                  (() => {
                    const meta = getSatchelRarityLightMeta(
                      selectedCommodity.rarity
                    );
                    const ownedQty = selectedCommodity.myAvailableQuantity;
                    const isSell = panelMode === 'sell' && ownedQty > 0;
                    const depthLevels = showAllDepth
                      ? selectedCommodity.priceLevels
                      : selectedCommodity.priceLevels.slice(0, 3);
                    const historyData = materialPriceHistory.data;
                    const hasMaterialMedian =
                      materialMedianPrice != null && materialMedianPrice > 0;
                    const materialSeries = historyData?.series || [];
                    const hasMaterialChart = materialSeries.length >= 2;
                    const materialRangeText =
                      historyData?.p25Price != null &&
                      historyData?.p75Price != null &&
                      historyData.p75Price > historyData.p25Price
                        ? `${formatCompactCoins(
                            historyData.p25Price
                          )}–${formatCompactCoins(historyData.p75Price)}`
                        : null;
                    const askOverMedian = isOverAskPrice(
                      selectedCommodity.lowestUnitPrice,
                      materialMedianPrice
                    );
                    const recipeProgress = computeRecipeProgress({
                      recipes,
                      ownedBySlug,
                      focusSlug: selectedCommodity.itemSlug,
                      deltaQty: !isSell && maxBuyableFromBook > 0 ? buyQty : 0
                    });
                    const completesRecipe = recipeProgress.some(
                      (p) => p.completesWithDelta
                    );
                    const dropSources = selectedCommodity.dropSources || [];
                    const hasDisenchant =
                      !!selectedCommodity.disenchantQty &&
                      selectedCommodity.disenchantQty > 0;
                    const showFooter =
                      dropSources.length > 0 ||
                      Boolean(selectedCommodity.sourceHint) ||
                      hasDisenchant;

                    return (
                      <div className={panelStackCls}>
                        {/* Section 1: Compact Header + 1-Line Market Snapshot */}
                        <div
                          className={detailHeaderBlockCls}
                          data-testid="ah-detail-header"
                        >
                          <div className={selectedHeadCls}>
                            <div
                              className="sel-icon-box"
                              style={{
                                background: meta.bg,
                                borderColor: meta.border
                              }}
                            >
                              <img
                                src={getSatchelIconUri(selectedCommodity.iconKey)}
                                alt=""
                                className="sel-icon"
                              />
                            </div>
                            <div className="sel-meta">
                              <h3>{selectedCommodity.name}</h3>
                              <div className="sel-badges">
                                <span
                                  className="rarity-badge"
                                  style={{
                                    color: meta.color,
                                    background: meta.badgeBg
                                  }}
                                >
                                  {meta.label}
                                </span>
                                <span className="owned-pill">
                                  You own {addCommasToNumber(ownedQty)}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div
                            className={marketSnapshotStripCls}
                            data-testid="ah-market-snapshot"
                            aria-label="Market snapshot"
                          >
                            <div className="snap-metrics">
                              <span className="snap-item">
                                <span className="snap-label">Cheapest for sale</span>{' '}
                                <strong>
                                  {selectedCommodity.lowestUnitPrice != null
                                    ? addCommasToNumber(
                                        selectedCommodity.lowestUnitPrice
                                      )
                                    : 'None'}
                                </strong>
                              </span>
                              <span className="snap-item">
                                <span className="snap-label">Best offer</span>{' '}
                                <strong
                                  className={
                                    topBidPrice != null ? 'snap-bid' : undefined
                                  }
                                >
                                  {topBidPrice != null
                                    ? addCommasToNumber(topBidPrice)
                                    : 'None'}
                                </strong>
                                {topBidPrice != null &&
                                  myBuyOrders.length > 0 &&
                                  rivalBidPrice !== topBidPrice &&
                                  ' (yours)'}
                              </span>
                              {hasMaterialMedian ? (
                                <span className="snap-item">
                                  <span className="snap-label">
                                    Usual price
                                  </span>{' '}
                                  <strong>
                                    ~{addCommasToNumber(materialMedianPrice)}
                                  </strong>
                                </span>
                              ) : (
                                <span className="snap-item">
                                  <span className="snap-label">Last sold</span>{' '}
                                  <strong>
                                    {lastSoldPrice != null
                                      ? addCommasToNumber(lastSoldPrice)
                                      : '—'}
                                  </strong>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Section 2: Buy / Sell Action Card (Above the Fold) */}
                        <section
                          ref={actionCardRef}
                          className={actionCardCls}
                          data-testid="ah-action-card"
                          tabIndex={-1}
                          aria-label={`Trade ${selectedCommodity.name}`}
                        >
                          <FilterBar
                            bordered
                            className={cx(categoryFilterBarCls, modeSwitchCls)}
                            style={{ marginBottom: 0, width: '100%' }}
                          >
                            <nav
                              role="tab"
                              tabIndex={0}
                              aria-selected={!isSell}
                              className={!isSell ? 'active' : ''}
                              onClick={() => switchPanelMode('buy')}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  switchPanelMode('buy');
                                }
                              }}
                            >
                              <span>Buy</span>
                              <span className="mode-sub">
                                {selectedCommodity.totalAvailable > 0
                                  ? `${addCommasToNumber(
                                      selectedCommodity.totalAvailable
                                    )} listed`
                                  : 'none listed'}
                              </span>
                            </nav>
                            <nav
                              role="tab"
                              tabIndex={ownedQty > 0 ? 0 : -1}
                              aria-selected={isSell}
                              aria-disabled={ownedQty <= 0}
                              className={cx(
                                isSell ? 'active' : '',
                                ownedQty <= 0 && 'mode-disabled'
                              )}
                              onClick={() => switchPanelMode('sell')}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  switchPanelMode('sell');
                                }
                              }}
                            >
                              <span>Sell</span>
                              <span className="mode-sub">
                                {ownedQty > 0
                                  ? `You own ${addCommasToNumber(ownedQty)}`
                                  : 'none owned'}
                              </span>
                            </nav>
                          </FilterBar>

                          {receipt && (
                            <TradeReceipt
                              receipt={receipt}
                              coins={twinkleCoins}
                              onDone={finishReceipt}
                              onBackToRecipe={
                                forgeReturnSlug === selectionSlug
                                  ? onBackToRecipe
                                  : undefined
                              }
                              onOpenMyTrades={() =>
                                onOpenMyTrades(receipt.traded)
                              }
                            />
                          )}

                          {receipt ? null : isSell ? (
                            <>
                              {canInstantSell && (
                                <div
                                  className={buyModeToggleCls}
                                  role="tablist"
                                  aria-label="How to sell"
                                >
                                  <button
                                    type="button"
                                    role="tab"
                                    aria-selected={effectiveSellMode === 'now'}
                                    className={
                                      effectiveSellMode === 'now'
                                        ? 'active'
                                        : ''
                                    }
                                    onClick={() => setSellMode('now')}
                                  >
                                    Sell now
                                  </button>
                                  <button
                                    type="button"
                                    role="tab"
                                    aria-selected={effectiveSellMode === 'list'}
                                    className={
                                      effectiveSellMode === 'list'
                                        ? 'active'
                                        : ''
                                    }
                                    onClick={() => setSellMode('list')}
                                  >
                                    List for sale
                                  </button>
                                </div>
                              )}

                              {effectiveSellMode === 'now' && canInstantSell ? (
                                <div
                                  className={actionFormStackCls}
                                  aria-label={`Instant Sell ${selectedCommodity.name}`}
                                >
                                  <p className={quietHelperCls}>
                                    {addCommasToNumber(
                                      instantDepth.sellableTotal
                                    )}{' '}
                                    wanted · best offer{' '}
                                    <strong>
                                      {addCommasToNumber(
                                        instantDepth.topUnitPrice ?? 0
                                      )}{' '}
                                      Coins
                                    </strong>{' '}
                                    · 0% fee
                                  </p>
                                  <div className={fieldGroupCls}>
                                    <div className={fieldLabelRowCls}>
                                      <label htmlFor="ah-instant-qty">
                                        How many?
                                      </label>
                                      <span className="label-hint">
                                        up to {addCommasToNumber(maxInstantQty)}
                                      </span>
                                    </div>
                                    <QuantityStepper
                                      id="ah-instant-qty"
                                      value={instantQty}
                                      max={Math.max(1, maxInstantQty)}
                                      disabled={instantSelling}
                                      onChange={setInstantQty}
                                      decreaseLabel="Decrease instant sell quantity"
                                      increaseLabel="Increase instant sell quantity"
                                      showMax
                                    />
                                  </div>

                                  <div className={actionSummaryCls}>
                                    <div className="sum-row total">
                                      <span>You receive instantly</span>
                                      <strong>
                                        +
                                        {addCommasToNumber(
                                          instantQuote.totalCoins
                                        )}{' '}
                                        Coins
                                      </strong>
                                    </div>
                                    {instantQuote.minUnitPrice != null && (
                                      <p className="sum-caption">
                                        You’ll never get less than{' '}
                                        {addCommasToNumber(
                                          instantQuote.minUnitPrice
                                        )}{' '}
                                        Coins each.
                                      </p>
                                    )}
                                  </div>

                                  <button
                                    type="button"
                                    className={instantSellBtnCls}
                                    disabled={
                                      tradeBlocked ||
                                      instantQuote.fillableQuantity !==
                                        instantQty ||
                                      instantQuote.totalCoins <= 0
                                    }
                                    onClick={() => void handleInstantSell()}
                                  >
                                    <Icon
                                      icon={
                                        instantSelling ? 'spinner' : 'bolt'
                                      }
                                      spin={instantSelling}
                                    />
                                    <span>
                                      {instantSelling
                                        ? 'Selling...'
                                        : `Instant Sell (+${addCommasToNumber(
                                            instantQuote.totalCoins
                                          )} Coins)`}
                                    </span>
                                  </button>
                                </div>
                              ) : (
                                <form
                                  onSubmit={handleCreateListing}
                                  className={actionFormStackCls}
                                  aria-label={`Sell ${selectedCommodity.name}`}
                                >
                                  {sellReferencePrice == null && (
                                    <p className={quietHelperCls}>
                                      <strong>Be the first seller</strong> — set
                                      your price per item.
                                    </p>
                                  )}

                                  <div className={twoColFieldsCls}>
                                    <div className={fieldGroupCls}>
                                      <label htmlFor="ah-sell-price">
                                        Coins for each one
                                      </label>
                                      <div className={priceInputWrapCls}>
                                        <input
                                          id="ah-sell-price"
                                          type="text"
                                          inputMode="numeric"
                                          pattern="[0-9]*"
                                          autoComplete="off"
                                          maxLength={8}
                                          className={inputCls}
                                          value={sellUnitPrice}
                                          disabled={listing}
                                          placeholder="e.g. 50"
                                          onChange={(e) =>
                                            setSellUnitPrice(
                                              sanitizeDigits(e.target.value, 8)
                                            )
                                          }
                                        />
                                        <span
                                          className="unit"
                                          aria-hidden="true"
                                        >
                                          Coins
                                        </span>
                                      </div>
                                    </div>
                                    <div className={fieldGroupCls}>
                                      <label htmlFor="ah-sell-qty">
                                        How many?
                                      </label>
                                      <QuantityStepper
                                        id="ah-sell-qty"
                                        value={sellQty}
                                        max={Math.max(1, maxSellableQty)}
                                        disabled={listing}
                                        onChange={setSellQty}
                                        decreaseLabel="Decrease sell quantity"
                                        increaseLabel="Increase sell quantity"
                                        showMax
                                      />
                                    </div>
                                  </div>

                                  {(sellReferencePrice != null ||
                                    hasMaterialMedian) && (
                                    <div className={quickQtyRowCls}>
                                      {sellReferencePrice != null && (
                                        <Button
                                          variant={
                                            parsedSellUnitPrice ===
                                            sellReferencePrice
                                              ? 'soft'
                                              : 'outline'
                                          }
                                          shape="pill"
                                          size="sm"
                                          color={
                                            parsedSellUnitPrice ===
                                            sellReferencePrice
                                              ? accentButtonColorKey
                                              : 'darkerGray'
                                          }
                                          tone="flat"
                                          uppercase={false}
                                          className={cx(
                                            compactChipBtnCls,
                                            parsedSellUnitPrice ===
                                              sellReferencePrice &&
                                              filterChipActiveCls
                                          )}
                                          disabled={listing}
                                          onClick={() =>
                                            setSellUnitPrice(
                                              String(sellReferencePrice)
                                            )
                                          }
                                        >
                                          Match lowest (
                                          {addCommasToNumber(
                                            sellReferencePrice
                                          )}
                                          )
                                        </Button>
                                      )}
                                      {sellReferencePrice != null &&
                                        canUndercut && (
                                          <Button
                                            variant={
                                              parsedSellUnitPrice ===
                                              sellReferencePrice - 1
                                                ? 'soft'
                                                : 'outline'
                                            }
                                            shape="pill"
                                            size="sm"
                                            color={
                                              parsedSellUnitPrice ===
                                              sellReferencePrice - 1
                                                ? accentButtonColorKey
                                                : 'darkerGray'
                                            }
                                            tone="flat"
                                            uppercase={false}
                                            className={cx(
                                              compactChipBtnCls,
                                              parsedSellUnitPrice ===
                                                sellReferencePrice - 1 &&
                                                filterChipActiveCls
                                            )}
                                            disabled={listing}
                                            onClick={() =>
                                              setSellUnitPrice(
                                                String(sellReferencePrice - 1)
                                              )
                                            }
                                          >
                                            Undercut (
                                            {addCommasToNumber(
                                              sellReferencePrice - 1
                                            )}
                                            )
                                          </Button>
                                        )}
                                      {hasMaterialMedian && (
                                        <Button
                                          variant={
                                            parsedSellUnitPrice ===
                                            materialMedianPrice
                                              ? 'soft'
                                              : 'outline'
                                          }
                                          shape="pill"
                                          size="sm"
                                          color={
                                            parsedSellUnitPrice ===
                                            materialMedianPrice
                                              ? accentButtonColorKey
                                              : 'darkerGray'
                                          }
                                          tone="flat"
                                          uppercase={false}
                                          className={cx(
                                            compactChipBtnCls,
                                            parsedSellUnitPrice ===
                                              materialMedianPrice &&
                                              filterChipActiveCls
                                          )}
                                          disabled={listing}
                                          onClick={() =>
                                            setSellUnitPrice(
                                              String(materialMedianPrice)
                                            )
                                          }
                                        >
                                          Use ~
                                          {addCommasToNumber(
                                            materialMedianPrice
                                          )}
                                        </Button>
                                      )}
                                    </div>
                                  )}

                                  {sellShortage && (
                                    <div className={warnInlineCls} role="status">
                                      <Icon icon="exclamation-triangle" /> You’d
                                      keep {sellShortage.keep} —{' '}
                                      {sellShortage.recipeName} needs{' '}
                                      {sellShortage.required}
                                    </div>
                                  )}

                                  <div className={actionSummaryCls}>
                                    <div className="sum-row total">
                                      <span>You receive when sold</span>
                                      <strong>
                                        {addCommasToNumber(
                                          sellProceeds.netCoins
                                        )}{' '}
                                        Coins
                                      </strong>
                                    </div>
                                    {sellProceeds.feeCoins > 0 && (
                                      <div className="sum-row muted">
                                        <span>
                                          {addCommasToNumber(
                                            sellProceeds.grossCoins
                                          )}{' '}
                                          − {feeRatePercent}% fee (
                                          {addCommasToNumber(
                                            sellProceeds.feeCoins
                                          )}
                                          )
                                        </span>
                                      </div>
                                    )}
                                    <p className="sum-caption">
                                      {bookData?.listingDurationHours ?? 48}
                                      -hour listing · free to cancel anytime
                                    </p>
                                  </div>

                                  <button
                                    type="submit"
                                    className={fullPrimaryBtnCls}
                                    disabled={
                                      tradeBlocked ||
                                      sellQty < 1 ||
                                      sellQty > maxSellableQty ||
                                      parsedSellUnitPrice < 1
                                    }
                                  >
                                    <Icon
                                      icon={listing ? 'spinner' : 'tag'}
                                      spin={listing}
                                    />
                                    <span>
                                      {listing
                                        ? 'Listing...'
                                        : parsedSellUnitPrice >= 1
                                          ? `List ${sellQty}× for ${addCommasToNumber(
                                              parsedSellUnitPrice
                                            )} Coins / ea`
                                          : `List ${sellQty}×`}
                                    </span>
                                  </button>
                                </form>
                              )}
                            </>
                          ) : (
                            <>
                              {maxBuyableFromBook > 0 && (
                                <div
                                  className={buyModeToggleCls}
                                  role="tablist"
                                  aria-label="How to buy"
                                >
                                  <button
                                    type="button"
                                    role="tab"
                                    aria-selected={effectiveBuyMode === 'now'}
                                    className={
                                      effectiveBuyMode === 'now' ? 'active' : ''
                                    }
                                    onClick={() => {
                                      setBuyMode('now');
                                      clearBidQuote();
                                    }}
                                  >
                                    Buy now
                                  </button>
                                  <button
                                    type="button"
                                    role="tab"
                                    aria-selected={effectiveBuyMode === 'bid'}
                                    className={
                                      effectiveBuyMode === 'bid' ? 'active' : ''
                                    }
                                    onClick={() => setBuyMode('bid')}
                                  >
                                    Post buy order
                                  </button>
                                </div>
                              )}

                              {askOffer && (
                                <div className={askOfferCls} role="status">
                                  <div className="ao-copy">
                                    <strong>Cheaper listing available</strong>
                                    <span>
                                      {addCommasToNumber(askOffer.quantity)}×{' '}
                                      {selectedCommodity.name} at{' '}
                                      {addCommasToNumber(
                                        askOffer.unitPriceCoins
                                      )}{' '}
                                      Coins each ·{' '}
                                      {addCommasToNumber(
                                        askOffer.maxTotalCoins
                                      )}{' '}
                                      Coins total. Buy now instead?
                                    </span>
                                  </div>
                                  <div className="ao-actions">
                                    <Button
                                      variant="solid"
                                      color={accentButtonColorKey}
                                      tone="flat"
                                      uppercase={false}
                                      size="sm"
                                      className={themeSolidBtnCls}
                                      agentOwnTap
                                      loading={buying}
                                      disabled={tradeBlocked}
                                      onClick={() => void handleBuyAskOffer()}
                                    >
                                      Buy {addCommasToNumber(askOffer.quantity)}
                                      × {selectedCommodity.name} for{' '}
                                      {addCommasToNumber(
                                        askOffer.maxTotalCoins
                                      )}{' '}
                                      Coins
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      color="darkerGray"
                                      tone="flat"
                                      uppercase={false}
                                      size="sm"
                                      disabled={buying}
                                      onClick={clearBidQuote}
                                    >
                                      Not now
                                    </Button>
                                  </div>
                                </div>
                              )}

                              {effectiveBuyMode === 'bid' && (
                                <form
                                  onSubmit={handlePostBuyOrder}
                                  className={actionFormStackCls}
                                  aria-label={`Post a buy order for ${selectedCommodity.name}`}
                                >
                                  <p className={quietHelperCls}>
                                    {maxBuyableFromBook <= 0 ? (
                                      <>
                                        <strong>
                                          {selectedCommodity.myListedQuantity > 0
                                            ? 'Only you are selling this right now.'
                                            : 'Nobody is selling this right now.'}
                                        </strong>{' '}
                                        Post a buy order: you set Coins aside, and when
                                        someone sells to you, the{' '}
                                        {selectedCommodity.name} goes to your
                                        bag.
                                      </>
                                    ) : (
                                      'Choose your price and set Coins aside. Anyone can sell to you at that price for the next 7 days.'
                                    )}
                                  </p>

                                  {askOverMedian && hasMaterialMedian && (
                                    <div
                                      className={overAskNoteCls}
                                      role="note"
                                      data-testid="ah-over-ask-hint"
                                    >
                                      <Icon icon="info-circle" />
                                      <span>
                                        Lowest ask is above typical sales (~
                                        {addCommasToNumber(materialMedianPrice)}
                                        ) — naming your own price lets sellers
                                        meet you.
                                      </span>
                                    </div>
                                  )}

                                  <div className={twoColFieldsCls}>
                                    <div className={fieldGroupCls}>
                                      <label htmlFor="ah-bid-price">
                                        Coins for each one
                                      </label>
                                      <div className={priceInputWrapCls}>
                                        <input
                                          id="ah-bid-price"
                                          type="text"
                                          inputMode="numeric"
                                          pattern="[0-9]*"
                                          autoComplete="off"
                                          maxLength={8}
                                          className={inputCls}
                                          value={bidUnitPrice}
                                          disabled={bidding || buying}
                                          placeholder="e.g. 50"
                                          onChange={(e) => {
                                            bidTouchedRef.current = true;
                                            setBidUnitPrice(
                                              sanitizeDigits(e.target.value, 8)
                                            );
                                            clearBidQuote();
                                          }}
                                        />
                                        <span
                                          className="unit"
                                          aria-hidden="true"
                                        >
                                          Coins
                                        </span>
                                      </div>
                                    </div>
                                    <div className={fieldGroupCls}>
                                      <label htmlFor="ah-bid-qty">
                                        How many?
                                      </label>
                                      <QuantityStepper
                                        id="ah-bid-qty"
                                        value={bidQty}
                                        max={AH_MAX_BID_QTY}
                                        disabled={bidding || buying}
                                        onChange={(next) => {
                                          bidTouchedRef.current = true;
                                          setBidQty(next);
                                          clearBidQuote();
                                        }}
                                        decreaseLabel="Decrease buy order quantity"
                                        increaseLabel="Increase buy order quantity"
                                      />
                                    </div>
                                  </div>

                                  {(rivalBidPrice != null ||
                                    hasMaterialMedian) && (
                                    <div className={quickQtyRowCls}>
                                      {[
                                        ...(rivalBidPrice != null
                                          ? [
                                              {
                                                price: rivalBidPrice,
                                                label: `Match top offer (${addCommasToNumber(
                                                  rivalBidPrice
                                                )})`
                                              },
                                              {
                                                price: rivalBidPrice + 1,
                                                label: `Outbid (${addCommasToNumber(
                                                  rivalBidPrice + 1
                                                )})`
                                              }
                                            ]
                                          : []),
                                        ...(hasMaterialMedian
                                          ? [
                                              {
                                                price: materialMedianPrice,
                                                label: `Use ~${addCommasToNumber(
                                                  materialMedianPrice
                                                )}`
                                              }
                                            ]
                                          : [])
                                      ].map((chip) => {
                                        const active =
                                          parsedBidUnitPrice === chip.price;
                                        return (
                                          <Button
                                            key={chip.label}
                                            variant={
                                              active ? 'soft' : 'outline'
                                            }
                                            shape="pill"
                                            size="sm"
                                            color={
                                              active
                                                ? accentButtonColorKey
                                                : 'darkerGray'
                                            }
                                            tone="flat"
                                            uppercase={false}
                                            className={cx(
                                              compactChipBtnCls,
                                              active && filterChipActiveCls
                                            )}
                                            disabled={bidding || buying}
                                            onClick={() => {
                                              clearBidQuote();
                                              bidTouchedRef.current = true;
                                              setBidUnitPrice(
                                                String(chip.price)
                                              );
                                            }}
                                          >
                                            {chip.label}
                                          </Button>
                                        );
                                      })}
                                    </div>
                                  )}

                                  <div className={actionSummaryCls}>
                                    <div className="sum-row total">
                                      <span>Coins set aside</span>
                                      <strong>
                                        {addCommasToNumber(
                                          bidEscrow.totalCoins
                                        )}{' '}
                                        Coins
                                      </strong>
                                    </div>
                                    <div className="sum-row muted">
                                      <span>Your balance</span>
                                      <span>
                                        {addCommasToNumber(twinkleCoins)} Coins
                                      </span>
                                    </div>
                                    <p className="sum-caption">
                                      No fee. Unused Coins come back if you cancel.
                                      If time runs out, you get them back when
                                      you next visit Materials or My Trades.
                                    </p>
                                  </div>

                                  {/* Not for our own suggested prices: only
                                      when it beats what's needed to lead. */}
                                  {isOverAskPrice(
                                    parsedBidUnitPrice,
                                    materialMedianPrice
                                  ) &&
                                    parsedBidUnitPrice >
                                      (rivalBidPrice ?? 0) + 1 &&
                                    twinkleCoins >= bidEscrow.totalCoins &&
                                    materialMedianPrice && (
                                      <div
                                        className={warnInlineCls}
                                        data-testid="ah-high-bid-warning"
                                      >
                                        That’s about{' '}
                                        {addCommasToNumber(
                                          Math.round(
                                            parsedBidUnitPrice /
                                              materialMedianPrice
                                          )
                                        )}
                                        × the usual price (~
                                        {addCommasToNumber(materialMedianPrice)}{' '}
                                        Coins each).
                                      </div>
                                    )}

                                  {bidEscrow.totalCoins > 0 &&
                                    twinkleCoins < bidEscrow.totalCoins && (
                                      <div className={warnInlineCls}>
                                        You need{' '}
                                        {addCommasToNumber(
                                          bidEscrow.totalCoins - twinkleCoins
                                        )}{' '}
                                        more Coins for this buy order.
                                      </div>
                                    )}

                                  <button
                                    type="submit"
                                    data-agent-own-tap=""
                                    className={fullPrimaryBtnCls}
                                    disabled={
                                      bidBlocked ||
                                      !!bidEscrow.problem ||
                                      twinkleCoins < bidEscrow.totalCoins
                                    }
                                  >
                                    <Icon
                                      icon={bidding ? 'spinner' : 'handshake'}
                                      spin={bidding}
                                    />
                                    <span>
                                      {bidding
                                        ? 'Posting buy order...'
                                        : bidEscrow.unitPrice >= 1
                                          ? `Post buy order · ${addCommasToNumber(
                                              bidEscrow.quantity
                                            )}× at ${addCommasToNumber(
                                              bidEscrow.unitPrice
                                            )}`
                                          : 'Post buy order'}
                                    </span>
                                  </button>
                                </form>
                              )}

                              {effectiveBuyMode === 'now' &&
                                maxBuyableFromBook > 0 && (
                                  <div className={actionFormStackCls}>
                                    {askOverMedian && hasMaterialMedian && (
                                      <div
                                        className={overAskNoteCls}
                                        role="note"
                                        data-testid="ah-over-ask-hint"
                                      >
                                        <Icon icon="info-circle" />
                                        <span>
                                          Listed above typical sales (~
                                          {addCommasToNumber(
                                            materialMedianPrice
                                          )}
                                          ) —{' '}
                                          <button
                                            type="button"
                                            className="inline-link"
                                            onClick={() => setBuyMode('bid')}
                                          >
                                            post a buy order
                                          </button>
                                        </span>
                                      </div>
                                    )}

                                    <div className={fieldGroupCls}>
                                      <div className={fieldLabelRowCls}>
                                        <label htmlFor="ah-buy-qty">
                                          How many?
                                        </label>
                                        <span className="label-hint">
                                          up to{' '}
                                          {addCommasToNumber(
                                            maxBuyableFromBook
                                          )}{' '}
                                          available
                                        </span>
                                      </div>
                                      <div className={qtyControlsRowCls}>
                                        <QuantityStepper
                                          id="ah-buy-qty"
                                          value={buyQty}
                                          max={maxBuyableFromBook}
                                          disabled={buying}
                                          onChange={setBuyQty}
                                          decreaseLabel="Decrease buy quantity"
                                          increaseLabel="Increase buy quantity"
                                        />
                                        {maxBuyableFromBook > 1 && (
                                          <div className={quickQtyRowCls}>
                                            {[1, 5, 10, Math.max(1, maxBuyQty)]
                                              .filter(
                                                (n, idx, arr) =>
                                                  n <= maxBuyableFromBook &&
                                                  arr.indexOf(n) === idx
                                              )
                                              .map((n) => {
                                                const isSelected = buyQty === n;
                                                const isMax =
                                                  n === maxBuyQty && n > 1;
                                                return (
                                                  <Button
                                                    key={n}
                                                    variant={
                                                      isSelected
                                                        ? 'soft'
                                                        : 'outline'
                                                    }
                                                    shape="pill"
                                                    size="sm"
                                                    color={
                                                      isSelected
                                                        ? accentButtonColorKey
                                                        : 'darkerGray'
                                                    }
                                                    tone="flat"
                                                    uppercase={false}
                                                    className={cx(
                                                      compactChipBtnCls,
                                                      isSelected &&
                                                        filterChipActiveCls
                                                    )}
                                                    disabled={buying}
                                                    onClick={() => setBuyQty(n)}
                                                  >
                                                    {isMax && n > 10
                                                      ? `Max (${n})`
                                                      : isMax &&
                                                          n !== 5 &&
                                                          n !== 10
                                                        ? 'Max'
                                                        : `×${n}`}
                                                  </Button>
                                                );
                                              })}
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    {buyQuote.shortfall > 0 && (
                                      <div className={warnInlineCls}>
                                        Only{' '}
                                        {addCommasToNumber(
                                          buyQuote.filledQuantity
                                        )}{' '}
                                        available in quoted tiers. Lower your
                                        quantity to continue.
                                      </div>
                                    )}

                                    <div className={actionSummaryCls}>
                                      {buyQuote.tierBreakdown.length > 1 &&
                                        buyQuote.tierBreakdown.map((tier) => (
                                          <div
                                            key={tier.unitPriceCoins}
                                            className="sum-row muted"
                                          >
                                            <span>
                                              {tier.quantity}× @{' '}
                                              {addCommasToNumber(
                                                tier.unitPriceCoins
                                              )}{' '}
                                              Coins
                                            </span>
                                            <span>
                                              {addCommasToNumber(
                                                tier.subtotalCoins
                                              )}{' '}
                                              Coins
                                            </span>
                                          </div>
                                        ))}
                                      <div className="sum-row total">
                                        <span>Total for {buyQty}</span>
                                        <strong>
                                          {addCommasToNumber(
                                            buyQuote.totalCoins
                                          )}{' '}
                                          Coins
                                        </strong>
                                      </div>
                                      <div className="sum-row muted">
                                        <span>Your balance</span>
                                        <span>
                                          {addCommasToNumber(twinkleCoins)}{' '}
                                          Coins
                                        </span>
                                      </div>
                                      <p className="sum-caption">
                                        You’ll never pay more than{' '}
                                        {addCommasToNumber(buyQuote.totalCoins)}{' '}
                                        Coins.
                                      </p>
                                    </div>

                                    {insufficientCoins && (
                                      <div className={warnInlineCls}>
                                        You need{' '}
                                        {addCommasToNumber(
                                          buyQuote.totalCoins - twinkleCoins
                                        )}{' '}
                                        more Coins to buy {buyQty}×.
                                      </div>
                                    )}

                                    <button
                                      type="button"
                                      className={fullPrimaryBtnCls}
                                      data-agent-own-tap=""
                                      data-testid="ah-primary-buy-cta"
                                      disabled={
                                        tradeBlocked ||
                                        insufficientCoins ||
                                        buyQuote.filledQuantity !== buyQty ||
                                        buyQuote.totalCoins <= 0
                                      }
                                      onClick={() => void handleBuy()}
                                    >
                                      <Icon
                                        icon={buying ? 'spinner' : 'coins'}
                                        spin={buying}
                                      />
                                      <span>
                                        {buying
                                          ? 'Completing purchase...'
                                          : `Buy ${buyQty}× for ${addCommasToNumber(
                                              buyQuote.totalCoins
                                            )} Coins`}
                                      </span>
                                    </button>
                                  </div>
                                )}
                            </>
                          )}

                          {actionError && (
                            <div
                              ref={actionErrorRef}
                              className={cx(errorBannerCls, actionErrorCls)}
                              role="alert"
                            >
                              <span>{actionError}</span>
                            </div>
                          )}
                          {staleBookBanner && (
                            <div className="ah-item-bar">{staleBookBanner}</div>
                          )}

                          {ordersFailed && (
                            <p className={quietMarketNoteCls} role="status">
                              Your open orders didn’t load. Tap Refresh to try
                              again.
                            </p>
                          )}
                          <MyItemOrders
                            buyOrders={myBuyOrders}
                            listings={myListings}
                            cancellingKey={cancellingKey}
                            disabled={tradeBusy}
                            onCancelBuyOrder={handleCancelBuyOrder}
                            onCancelListing={handleCancelListing}
                          />

                          {recipeProgress.length > 0 && (
                            <TradeFold
                              title="What it makes"
                              summary={
                                completesRecipe
                                  ? 'Completes a recipe!'
                                  : `${recipeProgress.length} recipe${
                                      recipeProgress.length === 1 ? '' : 's'
                                    }`
                              }
                              highlight={completesRecipe}
                              open={!!openFolds.recipes}
                              onToggle={() => toggleFold('recipes')}
                            >
                              {isSell ? (
                                <MaterialRecipeInspector
                                  focusSlug={selectedCommodity.itemSlug}
                                  focusName={selectedCommodity.name}
                                  recipes={recipes}
                                  ownedBySlug={ownedBySlug}
                                  deltaQty={
                                    effectiveSellMode === 'now'
                                      ? -instantQty
                                      : -sellQty
                                  }
                                  mode="sell"
                                  headingNote="so you know what you’re selling"
                                />
                              ) : (
                                <MaterialRecipeInspector
                                  focusSlug={selectedCommodity.itemSlug}
                                  focusName={selectedCommodity.name}
                                  recipes={recipes}
                                  ownedBySlug={ownedBySlug}
                                  deltaQty={maxBuyableFromBook > 0 ? buyQty : 0}
                                  mode="buy"
                                  headingNote={
                                    maxBuyableFromBook > 0
                                      ? `vs. your bag + ${buyQty} bought`
                                      : 'vs. your bag'
                                  }
                                  maxBuyable={maxBuyableFromBook}
                                  buyBusy={tradeBlocked}
                                  quoteCoinsForQty={quoteCoinsForQty}
                                  onBuyToComplete={(qty) => void handleBuy(qty)}
                                />
                              )}
                            </TradeFold>
                          )}
                        </section>

                        {/* Section 3: Market Data Card (Price History + Live Orders) */}
                        <section
                          id="ah-market-data"
                          className={marketDataCardCls}
                          data-testid="ah-market-data-section"
                          aria-label={`Market data for ${selectedCommodity.name}`}
                        >
                          <TradeFold
                            title="Price history"
                            summary={
                              hasMaterialMedian
                                ? `Usually ~${addCommasToNumber(
                                    materialMedianPrice
                                  )} Coins`
                                : 'No sales yet'
                            }
                            open={!!openFolds.history}
                            onToggle={() => toggleFold('history')}
                          >
                          <div
                            className={marketDataBlockCls}
                            data-testid="ah-material-price-history"
                          >
                            <div className={marketDataHeaderCls}>
                              <div
                                className={historyWindowPillsCls}
                                role="group"
                                aria-label="Price history range"
                              >
                                {(['7d', '30d', '90d'] as MarketHistoryWindow[]).map(
                                  (opt) => (
                                    <button
                                      key={opt}
                                      type="button"
                                      aria-pressed={materialChartWindow === opt}
                                      className={cx(
                                        historyWindowPillCls,
                                        materialChartWindow === opt &&
                                          historyWindowPillActiveCls
                                      )}
                                      onClick={() =>
                                        setMaterialChartWindow(opt)
                                      }
                                    >
                                      {opt}
                                    </button>
                                  )
                                )}
                              </div>
                            </div>

                            {materialPriceHistory.loading && !historyData ? (
                              <p className={quietMarketNoteCls}>
                                Checking recent completed sales...
                              </p>
                            ) : hasMaterialMedian && historyData ? (
                              <>
                                <div className={historyStatsRowCls}>
                                  <div className="hs-copy">
                                    <span>
                                      {historyData.lowSample
                                        ? 'Limited sales:'
                                        : 'Typical:'}{' '}
                                      <strong>
                                        ~{addCommasToNumber(materialMedianPrice)}{' '}
                                        Coins
                                      </strong>
                                    </span>
                                    {materialRangeText && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>often sells for {materialRangeText}</span>
                                      </>
                                    )}
                                    {lastSoldPrice != null && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>
                                          last sold for{' '}
                                          {addCommasToNumber(lastSoldPrice)}
                                        </span>
                                      </>
                                    )}
                                    <span aria-hidden="true">·</span>
                                    <span>
                                      {addCommasToNumber(historyData.saleCount)}{' '}
                                      {historyData.saleCount === 1
                                        ? 'sale'
                                        : 'sales'}
                                    </span>
                                    {historyData.totalVolumeCoins > 0 && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>
                                          {formatCompactCoins(
                                            historyData.totalVolumeCoins
                                          )}{' '}
                                          Coins traded
                                        </span>
                                      </>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    className={historyUseMedianBtnCls}
                                    data-testid="ah-history-use-median"
                                    onClick={() => {
                                      setReceipt(null);
                                      actionCardRef.current?.scrollIntoView({
                                        behavior: 'smooth',
                                        block: 'start'
                                      });
                                      if (isSell) {
                                        setSellMode('list');
                                        setSellUnitPrice(
                                          String(materialMedianPrice)
                                        );
                                      } else {
                                        setBuyMode('bid');
                                        clearBidQuote();
                                        bidTouchedRef.current = true;
                                        setBidUnitPrice(
                                          String(materialMedianPrice)
                                        );
                                      }
                                    }}
                                  >
                                    Use ~
                                    {addCommasToNumber(materialMedianPrice)}
                                  </button>
                                </div>

                                {hasMaterialChart ? (
                                  <MarketPriceChart
                                    series={materialSeries}
                                    window={materialChartWindow}
                                    onWindowChange={setMaterialChartWindow}
                                    title={`${selectedCommodity.name} price history`}
                                    compact
                                    embedded
                                    hideHeader
                                  />
                                ) : (
                                  <p className={quietMarketNoteCls}>
                                    Only 1 day of completed sales in this window
                                    — more trades needed for a trend line.
                                  </p>
                                )}
                              </>
                            ) : (
                              <p
                                className={quietMarketNoteCls}
                                data-testid="ah-market-history-empty"
                              >
                                No completed {selectedCommodity.name} sales in
                                the last{' '}
                                {historyData?.effectiveWindow ||
                                  materialChartWindow}{' '}
                                yet — prices are set directly by members.
                              </p>
                            )}
                          </div>

                          </TradeFold>
                          <TradeFold
                            title="Buyers and sellers"
                            summary={
                              [
                                selectedCommodity.totalBuyOrderQty
                                  ? `${addCommasToNumber(
                                      selectedCommodity.totalBuyOrderQty
                                    )} wanted`
                                  : '',
                                selectedCommodity.totalAvailable
                                  ? `${addCommasToNumber(
                                      selectedCommodity.totalAvailable
                                    )} for sale`
                                  : ''
                              ]
                                .filter(Boolean)
                                .join(' · ') || 'None yet'
                            }
                            open={!!openFolds.orders}
                            onToggle={() => toggleFold('orders')}
                          >

                          <div
                            className={bookGridCls}
                            data-testid="ah-live-orders"
                          >
                            <div className={depthSectionCls}>
                              <div className="depth-head">
                                <span>For sale</span>
                                {selectedCommodity.priceLevels.length > 3 ? (
                                  <button
                                    type="button"
                                    className="depth-toggle-btn"
                                    onClick={() => setShowAllDepth((v) => !v)}
                                  >
                                    {showAllDepth
                                      ? 'Show fewer'
                                      : `+${
                                          selectedCommodity.priceLevels.length -
                                          3
                                        } more tier${
                                          selectedCommodity.priceLevels.length -
                                            3 ===
                                          1
                                            ? ''
                                            : 's'
                                        }`}
                                  </button>
                                ) : (
                                  <span className="depth-sub">
                                    Cheapest sells first
                                  </span>
                                )}
                              </div>
                              {depthLevels.length > 0 ? (
                                <div className="depth-list">
                                  {depthLevels.map((lvl) => (
                                    <div
                                      key={lvl.unitPriceCoins}
                                      className="depth-row"
                                    >
                                      <span className="depth-price">
                                        {addCommasToNumber(lvl.unitPriceCoins)}{' '}
                                        Coins each
                                      </span>
                                      <span className="depth-qty">
                                        {addCommasToNumber(lvl.quantity)}{' '}
                                        available
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className={quietOrderEmptyCls}>
                                  {selectedCommodity.myListedQuantity > 0 ? (
                                    <>
                                      <span>
                                        Only your own listings (
                                        {selectedCommodity.myListedQuantity}×)
                                        are active.
                                      </span>
                                      <button
                                        type="button"
                                        className="manage-link"
                                        onClick={() => onOpenMyTrades()}
                                      >
                                        Manage in My Trades &amp; Bids
                                      </button>
                                    </>
                                  ) : (
                                    <span>No sellers listed yet.</span>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className={depthSectionCls}>
                              <div className="depth-head">
                                <span>Buy orders</span>
                                <span className="depth-sub">
                                  Highest price goes first
                                </span>
                              </div>
                              {(selectedCommodity.buyOrderLevels || []).length >
                              0 ? (
                                <div className="depth-list">
                                  {(selectedCommodity.buyOrderLevels || []).map(
                                    (lvl) => (
                                      <div
                                        key={lvl.unitPrice}
                                        className="depth-row bid-row"
                                      >
                                        <span className="depth-price">
                                          {addCommasToNumber(lvl.unitPrice)}{' '}
                                          Coins each
                                          {lvl.hasMine && (
                                            <span className="mine-tag">
                                              Yours
                                            </span>
                                          )}
                                        </span>
                                        <span className="depth-qty">
                                          {addCommasToNumber(lvl.quantity)}{' '}
                                          wanted
                                        </span>
                                      </div>
                                    )
                                  )}
                                </div>
                              ) : (
                                <div className={quietOrderEmptyCls}>
                                  <span>No buy orders yet.</span>
                                </div>
                              )}
                            </div>
                          </div>
                          </TradeFold>
                        </section>

                        {/* Section 4: Merged Item Info Footer (Zero Duplication) */}
                        {showFooter && (
                          <TradeFold
                            title={
                              dropSources.length > 0
                                ? 'Where to find it'
                                : 'About this item'
                            }
                            open={!!openFolds.info}
                            onToggle={() => toggleFold('info')}
                          >
                          <footer
                            className={itemInfoFooterCls}
                            data-testid="ah-item-info-footer"
                          >
                            {dropSources.length > 0 ? (
                              <div className="info-item">
                                <span className="info-label">Found in:</span>
                                <span className="info-val">
                                  {dropSources.map((src, idx) => (
                                    <React.Fragment
                                      key={`${src.key}:${src.detail}`}
                                    >
                                      {idx > 0 ? ' · ' : ''}
                                      <strong>{src.label}</strong> ·{' '}
                                      {src.detail}
                                    </React.Fragment>
                                  ))}
                                </span>
                              </div>
                            ) : selectedCommodity.sourceHint ? (
                              <div className="info-item">
                                <span className="info-label">How to earn:</span>
                                <span className="info-val">
                                  {selectedCommodity.sourceHint}
                                </span>
                              </div>
                            ) : null}
                            <div className="info-item">
                              <span className="info-label">Disenchant:</span>
                              <span className="info-val">
                                {hasDisenchant
                                  ? `${selectedCommodity.disenchantQty} ${
                                      selectedCommodity.disenchantIntoName ||
                                      'Ink Dust'
                                    } each`
                                  : 'Can’t be disenchanted'}
                              </span>
                            </div>
                          </footer>
                          </TradeFold>
                        )}
                      </div>
                    );
                  })()
                ) : (
                  <div className={emptyBoxCls}>
                    Select a material to see live prices and buy.
                  </div>
                )}
              </div>
            </div>
          </>
        )
      ) : (
        /* AI Cards Category — wraps canonical AI Card Marketplace endpoints & AICardModal */
        <div className={cardsWrapCls}>
          <div className={cardsTopRowCls}>
            {username && (
              <Button
                variant="solid"
                color={accentButtonColorKey}
                tone="flat"
                uppercase={false}
                className={themeSolidBtnCls}
                onClick={() =>
                  onNavigateExternal(
                    `/ai-cards?search[owner]=${encodeURIComponent(username)}`
                  )
                }
              >
                <Icon icon="tag" />
                <span>Sell my cards</span>
              </Button>
            )}
            <Button
              variant="outline"
              color="darkerGray"
              tone="flat"
              uppercase={false}
              className={themeOutlineBtnCls}
              onClick={() =>
                onNavigateExternal('/ai-cards/?search[isBuyNow]=true')
              }
            >
              <Icon icon="magnifying-glass" />
              <span>Card explorer</span>
            </Button>
          </div>

          <div className={cardFindRowCls} ref={cardFindRowRef}>
            <input
              type="search"
              className={cardSearchInputCls}
              value={cardSearch}
              onChange={(e) => setCardSearch(e.target.value)}
              placeholder="Search word, #id, or seller..."
              aria-label="Search listed AI Cards by word, card ID, or seller"
            />
            <Button
              variant="outline"
              color="darkerGray"
              tone="flat"
              uppercase={false}
              aria-expanded={cardFiltersOpen}
              aria-controls="ah-card-filters"
              className={themeOutlineBtnCls}
              onClick={() => setCardFiltersOpen((open) => !open)}
            >
              <span>Filters</span>
              <Icon icon={cardFiltersOpen ? 'chevron-up' : 'chevron-down'} />
            </Button>
          </div>

          {shownCardFilters.length > 0 && (
            <div className={activeFiltersCls} role="status">
              <span>
                Showing {shownCardFilters.join(' · ')}
              </span>
              <Button
                variant="ghost"
                color="darkerGray"
                tone="flat"
                uppercase={false}
                className={clearFilterBtnCls}
                onClick={handleClearCardFilters}
              >
                Clear
              </Button>
            </div>
          )}

          <div
            id="ah-card-filters"
            className={cardFilterPanelCls}
            hidden={!cardFiltersOpen}
          >
            <div className={cardFilterRowCls}>
              <span className={cardFilterLabelCls} id="ah-card-color-label">
                Color
              </span>
              <div
                className={cardFilterChipsCls}
                role="group"
                aria-labelledby="ah-card-color-label"
              >
                {CARD_COLOR_FILTERS.map((c) => {
                  const isActive = cardColor === c.key;
                  return (
                    <Button
                      key={c.key}
                      variant={isActive ? 'soft' : 'outline'}
                      shape="pill"
                      size="sm"
                      color={isActive ? accentButtonColorKey : 'darkerGray'}
                      tone="flat"
                      uppercase={false}
                      aria-pressed={isActive}
                      className={cx(
                        filterChipBtnCls,
                        isActive && filterChipActiveCls
                      )}
                      onClick={() => setCardColor(c.key)}
                    >
                      {c.swatch && (
                        <span
                          className={colorDotCls}
                          aria-hidden="true"
                          style={{
                            backgroundColor: c.swatch,
                            borderColor:
                              c.swatchBorder || 'rgba(15, 23, 42, 0.18)'
                          }}
                        />
                      )}
                      <span>{c.label}</span>
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className={cardFilterBottomRowCls}>
              <div className={cardFilterRowCls} style={{ flex: '1 1 420px' }}>
                <span
                  className={cardFilterLabelCls}
                  id="ah-card-quality-label"
                >
                  Quality
                </span>
                <div
                  className={cardFilterChipsCls}
                  role="group"
                  aria-labelledby="ah-card-quality-label"
                >
                  {CARD_QUALITY_FILTERS.map((f) => {
                    const isActive = cardQuality === f.key;
                    return (
                      <Button
                        key={f.key}
                        variant={isActive ? 'soft' : 'outline'}
                        shape="pill"
                        size="sm"
                        color={isActive ? accentButtonColorKey : 'darkerGray'}
                        tone="flat"
                        uppercase={false}
                        aria-pressed={isActive}
                        className={cx(
                          filterChipBtnCls,
                          isActive && filterChipActiveCls
                        )}
                        onClick={() => setCardQuality(f.key)}
                      >
                        {f.label}
                      </Button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <TradeFold
            title="Price history"
            summary={
              aiCardMedian
                ? `Usually ~${addCommasToNumber(aiCardMedian)} Coins`
                : undefined
            }
            open={cardHistoryOpen}
            onToggle={() => setCardHistoryOpen((open) => !open)}
          >
            <div
              className={marketHistoryStackCls}
              data-testid="ah-ai-cards-price-history"
            >
              {aiCardPriceHistory.error && !aiCardPriceHistory.data && (
                <p>Could not load price history. Please try again later.</p>
              )}
              <MarketPriceGuide
                data={aiCardPriceHistory.data}
                loading={aiCardPriceHistory.loading}
                window={!aiCardHasChart ? cardChartWindow : undefined}
                onWindowChange={
                  !aiCardHasChart ? setCardChartWindow : undefined
                }
                compact
              />
              {aiCardHasChart && (
                <MarketPriceChart
                  series={aiCardPriceHistory.data?.series || []}
                  window={cardChartWindow}
                  onWindowChange={setCardChartWindow}
                  loading={
                    aiCardPriceHistory.loading && !aiCardPriceHistory.data
                  }
                  title={`${
                    aiCardPriceHistory.data?.subject?.label || 'AI Cards'
                  } price history`}
                  subtitle={
                    aiCardPriceHistory.data?.scope === 'quality_fallback'
                      ? 'Showing all colors in this quality'
                      : aiCardPriceHistory.data?.expandedWindow
                        ? `Expanded to ${aiCardPriceHistory.data.effectiveWindow}`
                        : undefined
                  }
                  compact
                />
              )}
            </div>
          </TradeFold>

          {cardsLoading ? (
            <div className={loadingWrapCls}>
              <Loading text="Loading listed AI Cards..." />
            </div>
          ) : cardsError && listedCards.length === 0 ? (
            <div className={errorBannerCls} role="alert">
              <span>{cardsError}</span>
              <Button
                variant="outline"
                color="darkerGray"
                tone="flat"
                uppercase={false}
                size="sm"
                className={themeOutlineBtnCls}
                onClick={() =>
                  void fetchListedCards({
                    color: cardColor,
                    quality: cardQuality,
                    search: debouncedCardSearch
                  })
                }
              >
                Retry
              </Button>
            </div>
          ) : visibleListedCards.length === 0 ? (
            <div className={emptyCardCls}>
              <p className="empty-copy">
                {hasActiveCardFilters
                  ? 'No listed AI Cards match your active filters right now.'
                  : 'No AI Cards are listed for sale right now.'}
              </p>
              <div className={emptyActionsCls}>
                {hasActiveCardFilters && (
                  <Button
                    variant="soft"
                    color={accentButtonColorKey}
                    tone="flat"
                    uppercase={false}
                    size="sm"
                    className={themeSoftBtnCls}
                    onClick={handleClearCardFilters}
                  >
                    Clear filters
                  </Button>
                )}
                <Button
                  variant="outline"
                  color="darkerGray"
                  tone="flat"
                  uppercase={false}
                  size="sm"
                  className={themeOutlineBtnCls}
                  onClick={() =>
                    onNavigateExternal('/ai-cards/?search[isBuyNow]=true')
                  }
                >
                  Browse all AI cards
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className={cardGridCls}>
                {visibleListedCards.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    className={aiCardTileCls}
                    onClick={() => onInspectCard(Number(card.id))}
                  >
                    <div className="tile-card-frame">
                      <AICard card={card} compact />
                    </div>
                    <div className="tile-meta">
                      <span className="tile-word">
                        {card.word === '•••'
                          ? `Mystery Card #${card.id}`
                          : card.word || `Card #${card.id}`}
                      </span>
                      {card.askPrice ? (
                        <span className="tile-price">
                          {addCommasToNumber(card.askPrice)} Coins
                        </span>
                      ) : (
                        <span className="tile-price muted">Make offer</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
              {cardsError && (
                <div className={errorBannerCls} role="alert">
                  <span>{cardsError}</span>
                  <Button
                    variant="outline"
                    color="darkerGray"
                    tone="flat"
                    uppercase={false}
                    size="sm"
                    className={themeOutlineBtnCls}
                    disabled={cardsLoadingMore}
                    onClick={() =>
                      void (cardsLoadMoreShown
                        ? handleLoadMoreCards()
                        : fetchListedCards({
                            color: cardColor,
                            quality: cardQuality,
                            search: debouncedCardSearch
                          }))
                    }
                  >
                    Retry
                  </Button>
                </div>
              )}
              {cardsLoadMoreShown && (
                <div className={loadMoreRowCls}>
                  <LoadMoreButton
                    label="Load more cards"
                    color={accentButtonColorKey}
                    className={themeLoadMoreBtnCls}
                    loading={cardsLoadingMore}
                    onClick={() => void handleLoadMoreCards()}
                  />
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

const rootCls = css`
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  min-width: 0;
  @media (min-width: ${PHONE_LAYOUT_MAX_WIDTH + 1}px) {
    .ah-item-bar {
      display: none;
    }
  }
  /* Phones show the list or one material, never both stacked. */
  @media (max-width: ${PHONE_LAYOUT_MAX_WIDTH}px) {
    &[data-phone-view='item'] .ah-list-part,
    &[data-phone-view='list'] .ah-item-part,
    &[data-phone-view='list'] .ah-item-bar {
      display: none;
    }
  }
`;

const itemBarCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const refreshBtnCls = css`
  && {
    gap: 6px;
    flex-shrink: 0;
    min-width: 124px;
  }
`;

const searchRowCls = css`
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 1 auto;
  min-width: 0;
  input {
    min-width: 0;
  }
  @media (max-width: 767px) {
    width: 100%;
  }
`;

const actionErrorCls = css`
  scroll-margin: 76px 0 96px;
`;

const subNavRowCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  flex-wrap: wrap;
`;

export const categoryFilterBarCls = css`
  && {
    border: 1px solid rgba(15, 23, 42, 0.08);
    border-radius: 11px;
    background: #f1f5f9;
    padding: 4px;
    min-height: 44px;
  }

  && > .nav-section {
    gap: 4px;
    overflow-x: auto;
    overflow-y: visible;
    flex-wrap: nowrap;
    scrollbar-width: none;
    &::-webkit-scrollbar {
      display: none;
    }
  }

  && > .nav-section > nav {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    white-space: nowrap;
    min-height: 36px;
    padding: 6px 14px;
    border-radius: 7px;
    border-bottom: none;
    font-size: 14px;
    font-weight: 700;
    color: #475569;
    background: transparent;
    transition:
      background-color 140ms ease,
      color 140ms ease,
      box-shadow 140ms ease;
    .cat-label-short {
      display: none;
    }
  }

  @media (hover: hover) and (pointer: fine) {
    && > .nav-section > nav:not(.active):hover {
      background: rgba(255, 255, 255, 0.55);
      color: var(--tw-ink, #0f172a);
      border-bottom-color: transparent;
    }
  }

  && > .nav-section > nav.active {
    background: var(--tw-surface, #ffffff);
    color: var(--tw-accent-ink, var(--ah-accent-ink, #2563eb));
    border-bottom: none;
    box-shadow:
      0 1px 3px rgba(15, 23, 42, 0.1),
      0 1px 2px rgba(15, 23, 42, 0.06);
  }

  && > .nav-section > nav.active::after {
    display: none;
  }

  @media (max-width: 1024px) {
    && > .nav-section {
      padding-inline: 10px;
      scroll-padding-inline: 14px;
      -webkit-mask-image: linear-gradient(
        90deg,
        transparent 0,
        #000 14px,
        #000 calc(100% - 14px),
        transparent
      );
      mask-image: linear-gradient(
        90deg,
        transparent 0,
        #000 14px,
        #000 calc(100% - 14px),
        transparent
      );
    }
    && > .nav-section > nav {
      min-height: 44px;
      padding: 8px 10px;
      font-size: 13px;
    }
  }
`;

export const marketCategoryBarMobileCls = css`
  @media (max-width: 600px) {
    && {
      padding: 4px;
    }
    && > .nav-section {
      display: flex;
      width: 100%;
      justify-content: space-between;
      gap: 4px;
      padding: 0;
      padding-inline: 0;
      overflow-x: visible;
      -webkit-mask-image: none;
      mask-image: none;
    }
    && > .nav-section > nav {
      flex: 1 1 auto;
      min-height: 40px;
      padding: 6px 6px;
      font-size: 12.5px;
      gap: 5px;
      min-width: 0;
      .cat-tab-icon {
        font-size: 11.5px;
      }
      .cat-label-long {
        display: none;
      }
      .cat-label-short {
        display: inline;
      }
    }
  }
`;

const themeSolidBtnCls = css`
  && {
    min-height: 44px;
    padding: 0 16px;
    font-size: 14px;
    font-weight: 700;
    white-space: nowrap;
    border-radius: 10px;
    background: var(--tw-accent, var(--ah-accent, #418ceb));
    border: 1px solid var(--tw-accent-lip, var(--ah-accent-hover, #2563b8));
    border-bottom: 3px solid var(--tw-accent-lip, var(--ah-accent-hover, #2563b8));
    color: var(--tw-accent-fg, var(--ah-accent-fg, #ffffff));
    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.14);
    transition:
      background-color 140ms ease,
      border-color 140ms ease,
      transform 100ms ease,
      box-shadow 140ms ease;
  }

  @media (hover: hover) and (pointer: fine) {
    &&:hover:not(:disabled) {
      background: var(--tw-accent-hover, var(--ah-accent-hover, #327ad9));
      border-color: var(--tw-accent-lip, var(--ah-accent-hover, #2563b8));
      border-bottom-color: var(--tw-accent-lip, var(--ah-accent-hover, #2563b8));
      color: var(--tw-accent-fg, var(--ah-accent-fg, #ffffff));
      box-shadow: 0 3px 10px rgba(15, 23, 42, 0.18);
    }
  }

  &&:active:not(:disabled) {
    transform: translateY(1px);
    border-bottom-width: 1px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.12);
  }
`;

const themeOutlineBtnCls = css`
  && {
    min-height: 44px;
    padding: 0 12px;
    font-size: 14px;
    background: var(--tw-surface, #ffffff);
    border-color: var(--tw-line-strong, #cbd5e1);
    color: var(--tw-ink-2, #1e293b);
  }

  @media (hover: hover) and (pointer: fine) {
    &&:hover:not(:disabled) {
      background: var(--tw-well, #f8fafc);
      border-color: var(--tw-faint, #94a3b8);
      color: var(--tw-ink, #0f172a);
    }
  }
`;

const themeSoftBtnCls = css`
  && {
    min-height: 44px;
    padding: 0 14px;
    font-size: 14px;
    background: var(--tw-accent-tint, var(--ah-accent-tint, #eaf3fe));
    border-color: var(--tw-accent-border, var(--ah-accent-border, #bfdbfe));
    color: var(--tw-accent-ink, var(--ah-accent-ink, #2563eb));
  }

  @media (hover: hover) and (pointer: fine) {
    &&:hover:not(:disabled) {
      background: var(
        --tw-accent-tint-hover,
        var(--ah-accent-tint-hover, #dbeafe)
      );
      border-color: var(--tw-accent, var(--ah-accent, #418ceb));
      color: var(--tw-accent-ink, var(--ah-accent-ink, #2563eb));
    }
  }
`;

const fullPrimaryBtnCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  min-height: 44px;
  padding: 0 14px;
  border-radius: var(--tw-radius-sm, 10px);
  border: 1px solid var(--tw-accent, var(--ah-accent, #418ceb));
  background: var(--tw-accent, var(--ah-accent, #418ceb));
  color: var(--tw-accent-fg, var(--ah-accent-fg, #ffffff));
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: var(--tw-accent-hover, var(--ah-accent-hover, #327ad9));
      border-color: var(--tw-accent-hover, var(--ah-accent-hover, #327ad9));
    }
  }
  &:disabled {
    background: var(--tw-line, #e2e8f0);
    border-color: var(--tw-line-strong, #cbd5e1);
    color: var(--tw-muted, #475569);
    cursor: not-allowed;
  }
  &:focus-visible {
    outline: 2px solid var(--tw-accent, var(--ah-accent, #418ceb));
    outline-offset: 2px;
  }
`;


const toolbarCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  flex-wrap: wrap;
`;

const rarityRowCls = css`
  outline: none;
  .rarity-more {
    display: none;
  }
  @media (max-width: ${PHONE_LAYOUT_MAX_WIDTH}px) {
    &[data-rarities='hidden'] .rarity-chip {
      display: none;
    }
    &[data-rarities='hidden'] .rarity-more {
      display: inline-flex;
    }
  }
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
`;

const filterChipBtnCls = css`
  && {
    min-height: 36px;
    min-width: 44px;
    padding: 0 12px;
    font-size: 13px;
    font-weight: 700;
    gap: 6px;
    flex-shrink: 0;
    white-space: nowrap;
    background: var(--tw-surface, #ffffff);
    border-color: var(--tw-line-strong, #cbd5e1);
    color: var(--tw-body, #334155);
  }

  @media (max-width: 1024px) {
    && {
      min-height: 44px;
      min-width: 44px;
      padding: 0 12px;
      font-size: 13px;
    }
  }

  @media (hover: hover) and (pointer: fine) {
    &&:hover:not(:disabled) {
      background: var(--tw-well, #f8fafc);
      border-color: var(--tw-faint, #94a3b8);
      color: var(--tw-ink, #0f172a);
    }
  }
`;

const filterChipActiveCls = css`
  && {
    background: var(--tw-accent-tint, var(--ah-accent-tint, #eaf3fe));
    border-color: var(--tw-accent, var(--ah-accent, #418ceb));
    color: var(--tw-accent-ink, var(--ah-accent-ink, #2563eb));
  }

  @media (hover: hover) and (pointer: fine) {
    &&:hover:not(:disabled) {
      background: var(
        --tw-accent-tint-hover,
        var(--ah-accent-tint-hover, #dbeafe)
      );
      border-color: var(--tw-accent, var(--ah-accent, #418ceb));
      color: var(--tw-accent-ink, var(--ah-accent-ink, #2563eb));
    }
  }
`;

const cardFilterPanelCls = css`
  &[hidden] {
    display: none;
  }
  background: var(--tw-surface, #ffffff);
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: var(--tw-radius-md, 12px);
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  @media (max-width: 767px) {
    padding: 10px 12px;
    gap: 8px;
  }
`;

const cardFilterRowCls = css`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
  @media (max-width: 767px) {
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
  }
`;

const cardFilterBottomRowCls = css`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  min-width: 0;
`;

const cardFilterLabelCls = css`
  font-size: 12px;
  font-weight: 700;
  color: var(--tw-muted, #64748b);
  min-width: 48px;
  padding-top: 9px;
  flex-shrink: 0;
  @media (max-width: 1024px) {
    padding-top: 13px;
  }
  @media (max-width: 767px) {
    min-width: 0;
    padding-top: 0;
  }
`;

const cardFilterChipsCls = css`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
  @media (max-width: 767px) {
    gap: 6px;
  }
`;

const colorDotCls = css`
  width: 10px;
  height: 10px;
  border-radius: 9999px;
  border: 1px solid rgba(15, 23, 42, 0.18);
  flex-shrink: 0;
  display: inline-block;
`;

const cardFindRowCls = css`
  display: flex;
  gap: 8px;
  min-width: 0;
  button {
    flex-shrink: 0;
    min-height: 44px;
  }
`;

const activeFiltersCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #475569;
  > span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  button {
    flex-shrink: 0;
    min-height: 44px;
  }
`;

const cardSearchInputCls = css`
  min-height: 40px;
  padding: 0 12px;
  border-radius: var(--tw-radius-sm, 10px);
  border: 1px solid var(--tw-line-strong, #cbd5e1);
  background: var(--tw-surface, #ffffff);
  color: var(--tw-ink, #0f172a);
  font-size: 14px;
  line-height: 1.3;
  flex: 1 1 auto;
  min-width: 0;
  width: 100%;
  &::placeholder {
    color: var(--tw-muted, #64748b);
  }
  &:focus-visible {
    outline: 2px solid var(--tw-accent, var(--ah-accent, #418ceb));
    outline-offset: 1px;
    border-color: var(--tw-accent, var(--ah-accent, #418ceb));
  }
  @media (max-width: 1024px) {
    min-height: 44px;
  }
  @media (max-width: 767px) {
    font-size: 16px;
  }
`;

const clearFilterBtnCls = css`
  && {
    min-height: 40px;
    padding: 0 10px;
    font-size: 13px;
    flex-shrink: 0;
    color: var(--tw-accent-ink, var(--ah-accent-ink, #2563eb));
  }
  @media (max-width: 1024px) {
    && {
      min-height: 44px;
      min-width: 44px;
    }
  }
`;

const searchInputCls = css`
  min-height: 44px;
  padding: 0.55rem 0.95rem;
  border-radius: var(--tw-radius-sm, 10px);
  border: 1px solid var(--tw-line-strong, #cbd5e1);
  background: var(--tw-surface, #ffffff);
  color: var(--tw-ink, #0f172a);
  font-size: 14px;
  line-height: 1.3;
  flex: 1 1 200px;
  max-width: 280px;
  &::placeholder {
    color: var(--tw-muted, #64748b);
  }
  &:focus-visible {
    outline: 2px solid var(--tw-accent, var(--ah-accent, #418ceb));
    outline-offset: 1px;
    border-color: var(--tw-accent, var(--ah-accent, #418ceb));
  }
  @media (max-width: 767px) {
    font-size: 16px;
    max-width: 100%;
    width: 100%;
  }
`;

const splitLayoutCls = css`
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
  @media (max-width: 860px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const bookColCls = css`
  min-width: 0;
`;

const bookListCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
`;

const commodityRowCls = css`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 0.9rem 1rem;
  min-height: 68px;
  text-align: left;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  transition: border-color 140ms ease, box-shadow 140ms ease;

  &:hover {
    border-color: #94a3b8;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }

  .row-icon-box {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    border: 1px solid;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .row-icon {
    width: 30px;
    height: 30px;
    image-rendering: pixelated;
  }
  .row-main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .row-title-line {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .row-name {
    font-size: 14px;
    font-weight: 700;
    color: #0f172a;
  }
  .rarity-badge {
    font-size: 12px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
  }
  .row-sub-line {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    font-size: 13px;
    color: #475569;
  }
  .row-owned {
    color: #0f172a;
    font-weight: 600;
  }
  .row-price-col {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    flex-shrink: 0;
    text-align: right;
  }
  .row-price {
    font-size: 15px;
    font-weight: 800;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
  }
  .row-price-unit {
    font-size: 12px;
    color: #64748b;
  }
  .row-price-empty {
    font-size: 14px;
    color: #94a3b8;
    font-weight: 700;
  }
  .row-bid {
    margin-top: 1px;
    font-size: 12px;
    font-weight: 700;
    color: #15803d;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .row-last {
    color: #64748b;
    font-variant-numeric: tabular-nums;
  }
  /* Both are on the material's own page; the list stays easy to scan. */
  @media (max-width: ${PHONE_LAYOUT_MAX_WIDTH}px) {
    .row-last,
    .row-crafts {
      display: none;
    }
  }
`;

const liveDotCls = css`
  display: inline-block;
  width: 7px;
  height: 7px;
  flex-shrink: 0;
  border-radius: 999px;
  background: #16a34a;
  box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.16);
`;

const detailHeaderBlockCls = css`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--tw-line, #e2e8f0);
`;

const marketSnapshotStripCls = css`
  .snap-metrics {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }
  .snap-item {
    display: flex;
    flex-direction: column;
    gap: 1px;
    font-size: 12.5px;
    line-height: 1.35;
    color: #64748b;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  strong {
    font-size: 16px;
    color: #0f172a;
  }
  strong.snap-bid {
    color: #15803d;
  }
`;

const actionCardCls = css`
  outline: none;
  scroll-margin-top: 76px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
`;

const actionFormStackCls = css`
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
`;

const quietHelperCls = css`
  margin: 0;
  font-size: 12.5px;
  line-height: 1.4;
  color: #64748b;
  font-variant-numeric: tabular-nums;
  strong {
    color: #334155;
    font-weight: 700;
  }
`;

const fieldLabelRowCls = css`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  .label-hint {
    font-size: 12px;
    font-weight: 500;
    color: #64748b;
    font-variant-numeric: tabular-nums;
  }
`;

const qtyControlsRowCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  input {
    width: 60px;
    min-width: 52px;
    max-width: 72px;
    min-height: 40px;
    padding: 0.35rem 0.5rem;
  }
`;

const compactChipBtnCls = css`
  && {
    min-height: 32px;
    min-width: 36px;
    padding: 0 10px;
    font-size: 12.5px;
    font-weight: 700;
    gap: 4px;
    flex-shrink: 0;
    white-space: nowrap;
    background: var(--tw-surface, #ffffff);
    border-color: var(--tw-line-strong, #cbd5e1);
    color: var(--tw-body, #334155);
  }
  @media (max-width: 1024px) {
    && {
      min-height: 38px;
      min-width: 40px;
      padding: 0 11px;
    }
  }
  @media (hover: hover) and (pointer: fine) {
    &&:hover:not(:disabled) {
      background: var(--tw-well, #f8fafc);
      border-color: var(--tw-faint, #94a3b8);
      color: var(--tw-ink, #0f172a);
    }
  }
`;

const actionSummaryCls = css`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 8px;
  border-top: 1px solid var(--tw-line, #e2e8f0);
  font-variant-numeric: tabular-nums;
  .sum-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 13px;
    color: #0f172a;
  }
  .sum-row.total {
    font-size: 14.5px;
    font-weight: 800;
  }
  .sum-row.muted {
    font-size: 12.5px;
    color: #64748b;
  }
  .sum-caption {
    margin: 2px 0 0;
    font-size: 11.5px;
    color: #64748b;
    line-height: 1.35;
  }
`;

const overAskNoteCls = css`
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 6px 9px;
  border-radius: 8px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.35;
  svg {
    color: #d97706;
    margin-top: 2px;
    flex-shrink: 0;
  }
  .inline-link {
    border: 0;
    background: transparent;
    padding: 0;
    color: inherit;
    font: inherit;
    font-weight: 800;
    text-decoration: underline;
    cursor: pointer;
  }
`;

const marketDataCardCls = css`
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
`;

const marketDataBlockCls = css`
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
`;

const marketDataHeaderCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
`;

const historyWindowPillsCls = css`
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 8px;
  background: #eef2f6;
  border: 1px solid var(--tw-line, #e2e8f0);
`;

const historyWindowPillCls = css`
  border: 0;
  background: transparent;
  color: #475569;
  font-size: 11.5px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
  cursor: pointer;
  line-height: 1.2;
  transition: background-color 0.12s ease, color 0.12s ease;
  &:hover {
    color: #0f172a;
  }
  @media (max-width: ${PHONE_LAYOUT_MAX_WIDTH}px) {
    min-height: 44px;
    min-width: 48px;
  }
`;

const historyWindowPillActiveCls = css`
  background: var(--tw-surface, #ffffff);
  color: var(--tw-accent-ink, var(--ah-accent-ink, #2563eb));
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
`;

const historyStatsRowCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  .hs-copy {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 6px;
    font-size: 12px;
    color: #64748b;
    font-variant-numeric: tabular-nums;
    strong {
      color: #0f172a;
      font-weight: 800;
    }
  }
`;

const historyUseMedianBtnCls = css`
  border: 1px solid var(--tw-accent-border, var(--ah-accent-border, #bfdbfe));
  background: var(--tw-accent-tint, var(--ah-accent-tint, #eaf3fe));
  color: var(--tw-accent-ink, var(--ah-accent-ink, #2563eb));
  border-radius: 999px;
  padding: 3px 10px;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
  &:hover {
    background: var(--tw-accent, var(--ah-accent, #418ceb));
    border-color: var(--tw-accent, var(--ah-accent, #418ceb));
    color: var(--tw-accent-fg, var(--ah-accent-fg, #ffffff));
  }
  @media (max-width: ${PHONE_LAYOUT_MAX_WIDTH}px) {
    min-height: 44px;
    padding: 0 14px;
  }
`;

const quietMarketNoteCls = css`
  margin: 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: #64748b;
`;

const quietOrderEmptyCls = css`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 6px 2px;
  font-size: 12.5px;
  color: #64748b;
  line-height: 1.4;
  .manage-link {
    border: 0;
    background: transparent;
    padding: 0;
    color: var(--tw-accent-ink, var(--ah-accent-ink, #2563eb));
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    text-decoration: underline;
  }
`;

const itemInfoFooterCls = css`
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  line-height: 1.45;
  color: #64748b;
  .info-item {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 4px 6px;
  }
  .info-label {
    font-weight: 700;
    color: #475569;
    flex-shrink: 0;
  }
  .info-val {
    color: #475569;
    strong {
      color: #0f172a;
      font-weight: 700;
    }
  }
`;

const bookGridCls = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
  @media (max-width: 520px) {
    grid-template-columns: minmax(0, 1fr);
  }
  .bid-row .depth-price {
    color: #15803d;
  }
  .mine-tag {
    margin-left: 6px;
    padding: 0 6px;
    border-radius: 999px;
    border: 1px solid var(--ah-accent-border, #bfdbfe);
    background: var(--ah-accent-tint, #eaf3fe);
    color: var(--ah-accent-ink, #2563eb);
    font-size: 11px;
    font-weight: 700;
  }
`;

const buyModeToggleCls = css`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding: 3px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f1f5f9;
  button {
    min-height: 36px;
    border: 1px solid transparent;
    border-radius: 8px;
    background: transparent;
    color: #475569;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition:
      background 0.15s ease,
      color 0.15s ease;
  }
  button.active {
    background: #ffffff;
    border-color: #e2e8f0;
    color: #0f172a;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
  }
  button:focus-visible {
    outline: 2px solid var(--ah-accent, #418ceb);
    outline-offset: 1px;
  }
  @media (prefers-reduced-motion: reduce) {
    button {
      transition: none;
    }
  }
  @media (max-width: ${PHONE_LAYOUT_MAX_WIDTH}px) {
    && button {
      min-height: 44px;
    }
  }
`;

const askOfferCls = css`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--ah-accent-border, #bfdbfe);
  background: var(--ah-accent-tint, #eaf3fe);
  .ao-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 13px;
    line-height: 1.4;
    color: #334155;
    font-variant-numeric: tabular-nums;
  }
  .ao-copy strong {
    font-size: 14px;
    color: var(--ah-accent-ink, #2563eb);
  }
  .ao-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
`;

const instantSellBtnCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  min-height: 44px;
  padding: 0 14px;
  border-radius: var(--tw-radius-sm, 10px);
  border: 1px solid #15803d;
  background: #16a34a;
  color: #ffffff;
  font-size: 14px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition:
    background 0.15s ease,
    transform 0.15s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: #15803d;
      transform: translateY(-1px);
    }
  }
  &:active:not(:disabled) {
    transform: translateY(0);
  }
  &:disabled {
    background: #e2e8f0;
    border-color: #cbd5e1;
    color: #475569;
    cursor: not-allowed;
  }
  &:focus-visible {
    outline: 2px solid #16a34a;
    outline-offset: 2px;
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
    &:hover:not(:disabled) {
      transform: none;
    }
  }
`;

const commodityRowSelectedCls = css`
  border-color: var(--tw-accent, var(--ah-accent, #418ceb));
  box-shadow: 0 0 0 2px var(--tw-accent-tint, var(--ah-accent-tint, rgba(37, 99, 235, 0.14)));
`;

const inspectorCardCls = css`
  background: var(--tw-surface, #ffffff);
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 10px;
  padding: 14px 16px;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  min-width: 0;
  position: sticky;
  top: 0;
  @media (max-width: 860px) {
    position: static;
    padding: 14px;
  }
`;

const panelStackCls = css`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;


const selectedHeadCls = css`
  display: flex;
  align-items: center;
  gap: 10px;
  .sel-icon-box {
    width: 42px;
    height: 42px;
    border-radius: 10px;
    border: 1px solid;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .sel-icon {
    width: 28px;
    height: 28px;
    image-rendering: pixelated;
  }
  .sel-meta {
    min-width: 0;
    h3 {
      margin: 0 0 3px;
      font-size: 16px;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.2;
    }
  }
  .sel-badges {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .rarity-badge {
    font-size: 12px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
  }
  .owned-pill {
    font-size: 12px;
    font-weight: 700;
    color: #334155;
    background: #f1f5f9;
    padding: 2px 8px;
    border-radius: 999px;
  }
`;

const depthSectionCls = css`
  display: flex;
  flex-direction: column;
  gap: 5px;
  .depth-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    font-size: 12px;
    font-weight: 700;
    color: #334155;
  }
  .depth-sub {
    font-size: 11px;
    font-weight: 500;
    color: #64748b;
  }
  .depth-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .depth-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 5px 9px;
    border-radius: 7px;
    background: var(--tw-surface, #ffffff);
    border: 1px solid var(--tw-line, #e2e8f0);
    font-size: 12.5px;
    line-height: 1.3;
    font-variant-numeric: tabular-nums;
  }
  .depth-toggle-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 28px;
    margin: -4px 0;
    border: none;
    background: transparent;
    color: var(--tw-accent-ink, var(--ah-accent-ink, #2563eb));
    font-size: 12px;
    font-weight: 700;
    padding: 0 6px;
    border-radius: 6px;
    cursor: pointer;
    &:hover {
      background: var(--tw-accent-tint, var(--ah-accent-tint, #eff6ff));
    }
    &:focus-visible {
      outline: 2px solid var(--tw-accent, var(--ah-accent, #2563eb));
      outline-offset: 2px;
    }
  }
  .depth-price {
    font-weight: 700;
    color: #0f172a;
  }
  .depth-qty {
    color: #64748b;
    font-weight: 600;
  }
`;

const fieldGroupCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  label {
    font-size: 13px;
    font-weight: 700;
    color: #334155;
  }
`;

const twoColFieldsCls = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 0.85rem;
  @media (max-width: 520px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const inputCls = css`
  width: 100%;
  min-height: 44px;
  padding: 0.5rem 0.8rem;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 14px;
  line-height: 1.3;
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 1px;
    border-color: #2563eb;
  }
  @media (max-width: 767px) {
    font-size: 16px;
  }
`;

const stepperRowCls = css`
  display: flex;
  align-items: center;
  gap: 0.45rem;
`;

const stepBtnCls = css`
  min-width: 44px;
  min-height: 44px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
  &:hover:not(:disabled) {
    background: #f8fafc;
    border-color: #94a3b8;
  }
  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

const stepperInputCls = css`
  ${inputCls};
  text-align: center;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
`;

const quickQtyRowCls = css`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  @media (max-width: ${PHONE_LAYOUT_MAX_WIDTH}px) {
    && button {
      min-height: 44px;
    }
  }
`;

const warnInlineCls = css`
  padding: 8px 12px;
  border-radius: 10px;
  background: #fffbeb;
  border: 1px solid #fcd34d;
  color: #92400e;
  font-size: 13px;
  font-weight: 700;
`;

const awayFeedbackCls = css`
  display: flex;
  flex-direction: column;
  gap: 8px;
  scroll-margin: 76px 0 96px;
`;

const dismissBtnCls = css`
  margin-left: auto;
  min-width: 44px;
  min-height: 44px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
`;

const srOnlyCls = css`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

const successBannerCls = css`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f0fdf4;
  border: 1px solid #86efac;
  color: #166534;
  font-size: 14px;
  font-weight: 700;
`;

const errorBannerCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fef2f2;
  border: 1px solid #fca5a5;
  color: #991b1b;
  font-size: 14px;
  font-weight: 700;
  scroll-margin: 76px 0 96px;
  button {
    min-height: 44px;
    flex-shrink: 0;
  }
`;

const loadingWrapCls = css`
  padding: 36px 0;
`;

const emptyCardCls = css`
  background: var(--tw-surface, #ffffff);
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: var(--tw-radius-md, 12px);
  padding: 24px 16px;
  text-align: center;
  color: var(--tw-muted, #475569);
  font-size: 14px;
  .empty-copy {
    margin: 0 0 12px;
  }
`;

const emptyActionsCls = css`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const emptyBoxCls = css`
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px;
  color: #475569;
  font-size: 13px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  p {
    margin: 0;
    line-height: 1.45;
  }
  .muted-note {
    font-size: 13px;
    color: #64748b;
  }
`;

const cardsWrapCls = css`
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
`;

const cardsTopRowCls = css`
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  button {
    min-height: 44px;
  }
`;

const cardGridCls = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
  gap: 12px;
  @media (max-width: 520px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
`;

const aiCardTileCls = css`
  background: var(--tw-surface, #ffffff);
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: var(--tw-radius-md, 12px);
  padding: 12px 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  text-align: center;
  overflow: visible;
  box-shadow: var(--tw-shadow-card, 0 1px 2px rgba(15, 23, 42, 0.04));
  transition: border-color 140ms ease, transform 120ms ease;

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      border-color: var(--tw-accent, var(--ah-accent, #418ceb));
      transform: translateY(-2px);
    }
  }
  &:focus-visible {
    outline: 2px solid var(--tw-accent, var(--ah-accent, #418ceb));
    outline-offset: 2px;
  }
  .tile-card-frame {
    pointer-events: none;
    display: flex;
    justify-content: center;
    align-items: center;
    width: 100%;
    padding: 8px 6px;
    overflow: visible;
  }
  .tile-meta {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .tile-word {
    font-size: 14px;
    font-weight: 700;
    color: var(--tw-ink, #0f172a);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tile-price {
    font-size: 13px;
    font-weight: 800;
    color: var(--tw-accent-ink, var(--ah-accent-ink, #2563eb));
    font-variant-numeric: tabular-nums;
  }
  .tile-price.muted {
    color: var(--tw-muted, #64748b);
    font-weight: 600;
  }
`;

const loadMoreRowCls = css`
  display: flex;
  justify-content: center;
  padding-top: 0.4rem;
`;

const themeLoadMoreBtnCls = css`
  && {
    min-height: 44px;
    padding: 0 20px;
    font-size: 14px;
    background: var(--tw-accent-tint, var(--ah-accent-tint, #eaf3fe));
    border-color: var(--tw-accent-border, var(--ah-accent-border, #bfdbfe));
    color: var(--tw-accent-ink, var(--ah-accent-ink, #2563eb));
  }

  @media (hover: hover) and (pointer: fine) {
    &&:hover:not(:disabled) {
      background: var(
        --tw-accent-tint-hover,
        var(--ah-accent-tint-hover, #dbeafe)
      );
      border-color: var(--tw-accent, var(--ah-accent, #418ceb));
      color: var(--tw-accent-ink, var(--ah-accent-ink, #2563eb));
    }
  }
`;

const popoverIconTriggerCls = css`
  && {
    padding: 0;
    cursor: help;
    transition: box-shadow 140ms ease;
  }
  &&:hover,
  &&:focus-visible,
  &&[aria-expanded='true'] {
    outline: none;
    box-shadow: 0 0 0 2px var(--ah-accent-border, #bfdbfe);
  }
`;

const craftsChipCls = css`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 8px;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: help;
  transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
  svg {
    font-size: 10px;
  }
  &:hover,
  &:focus-visible,
  &[aria-expanded='true'] {
    outline: none;
    background: var(--ah-accent-tint, #eaf3fe);
    border-color: var(--ah-accent-border, #bfdbfe);
    color: var(--ah-accent-ink, #2563eb);
  }
`;

const modeSwitchCls = css`
  && > .nav-section > nav {
    flex: 1 1 0;
    justify-content: center;
    gap: 6px;
  }
  && > .nav-section > nav .mode-sub {
    font-weight: 600;
    opacity: 0.8;
  }
  /* Too narrow for both: "You own" is already beside the name. */
  @media (max-width: 359px) {
    && > .nav-section > nav .mode-sub {
      display: none;
    }
  }
  && > .nav-section > nav.mode-disabled {
    color: #94a3b8;
    cursor: not-allowed;
  }
  @media (hover: hover) and (pointer: fine) {
    && > .nav-section > nav.mode-disabled:hover {
      background: transparent;
      color: #94a3b8;
    }
  }
`;

const priceInputWrapCls = css`
  position: relative;
  input {
    padding-right: 54px;
    font-variant-numeric: tabular-nums;
  }
  .unit {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    font-size: 13px;
    font-weight: 600;
    color: #64748b;
    pointer-events: none;
  }
`;

const stepMaxBtnCls = css`
  && {
    width: auto;
    padding: 0 12px;
    font-size: 13px;
    font-weight: 700;
  }
`;

const marketHistoryStackCls = css`
  @media (max-width: 860px) {
    [role='group'] button {
      min-width: 44px;
      min-height: 44px;
    }
  }
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  min-width: 0;
`;
