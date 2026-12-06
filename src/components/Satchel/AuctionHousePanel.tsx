import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import AICard from '~/components/AICard';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import {
  computeCommodityBuyQuote,
  computeSellerProceeds
} from './auctionHouseMath';
import { getSatchelIconUri, getSatchelRarityLightMeta } from './itemArt';
import type {
  AuctionHouseCommoditiesPayload,
  AuctionHouseCommodity,
  SatchelItem
} from './types';

export type AuctionCategory = 'materials' | 'ai_cards';
type RarityFilter = 'all' | 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
type CardQualityFilter =
  | 'all'
  | 'common'
  | 'superior'
  | 'rare'
  | 'elite'
  | 'legendary';

const RARITY_FILTERS: Array<{ key: RarityFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'common', label: 'Common' },
  { key: 'uncommon', label: 'Uncommon' },
  { key: 'rare', label: 'Rare' },
  { key: 'epic', label: 'Epic' },
  { key: 'legendary', label: 'Legendary' }
];

const CARD_QUALITY_FILTERS: Array<{ key: CardQualityFilter; label: string }> = [
  { key: 'all', label: 'All Qualities' },
  { key: 'common', label: 'Common' },
  { key: 'superior', label: 'Superior' },
  { key: 'rare', label: 'Rare' },
  { key: 'elite', label: 'Elite' },
  { key: 'legendary', label: 'Legendary' }
];

function makeAhRequestId(prefix: string, slug: string) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${slug.slice(0, 18)}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${slug.slice(0, 18)}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export default function AuctionHousePanel({
  category,
  onChangeCategory,
  satchelItems,
  initialFocusSlug,
  initialFocusQty,
  initialSellSlug,
  onClearInitialIntent,
  onMutated,
  onOpenMyTrades,
  onInspectCard,
  onNavigateExternal
}: {
  category: AuctionCategory;
  onChangeCategory: (next: AuctionCategory) => void;
  satchelItems: SatchelItem[];
  initialFocusSlug?: string | null;
  initialFocusQty?: number | null;
  initialSellSlug?: string | null;
  onClearInitialIntent?: () => void;
  onMutated: () => Promise<void>;
  onOpenMyTrades: () => void;
  onInspectCard: (cardId: number) => void;
  onNavigateExternal: (path: string) => void;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const username = useKeyContext((v) => v.myState.username);
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins) ?? 0;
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
  const cardObj = useChatContext((v) => v.state.cardObj);

  const detailRef = useRef<HTMLDivElement>(null);
  const bookSeqRef = useRef(0);
  const buyingRef = useRef(false);
  const listingRef = useRef(false);

  // Materials Order Book state
  const [bookData, setBookData] =
    useState<AuctionHouseCommoditiesPayload | null>(null);
  const [bookLoading, setBookLoading] = useState(true);
  const [bookError, setBookError] = useState('');
  const [search, setSearch] = useState('');
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('all');
  const [selectedSlug, setSelectedSlug] = useState<string | null>(
    initialFocusSlug || null
  );
  const [panelMode, setPanelMode] = useState<'buy' | 'sell'>(
    initialSellSlug ? 'sell' : 'buy'
  );
  const [buyQty, setBuyQty] = useState<number>(initialFocusQty || 1);
  const [buying, setBuying] = useState(false);

  // Sell form state
  const [sellSlug, setSellSlug] = useState<string>(initialSellSlug || '');
  const [sellQty, setSellQty] = useState<number>(1);
  const [sellUnitPrice, setSellUnitPrice] = useState<string>('');
  const [listing, setListing] = useState(false);

  // Feedback banners
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  // AI Cards Marketplace state (backed by canonical /chat/aiCard/listed)
  const [listedCards, setListedCards] = useState<any[]>([]);
  const [cardsLoaded, setCardsLoaded] = useState(false);
  const [cardsLoading, setCardsLoading] = useState(false);
  const [cardsLoadingMore, setCardsLoadingMore] = useState(false);
  const [cardsLoadMoreShown, setCardsLoadMoreShown] = useState(false);
  const [cardsError, setCardsError] = useState('');
  const [cardSearch, setCardSearch] = useState('');
  const [cardQuality, setCardQuality] = useState<CardQualityFilter>('all');

  const refreshCommodities = useCallback(async () => {
    const seq = ++bookSeqRef.current;
    try {
      setBookError('');
      const payload: AuctionHouseCommoditiesPayload =
        await loadAuctionHouseCommodities();
      if (seq !== bookSeqRef.current) return;
      setBookData(payload);
    } catch (err: any) {
      if (seq !== bookSeqRef.current) return;
      setBookError(
        err?.message ||
          err?.response?.data?.error ||
          'Could not load the Auction House right now. Please try again.'
      );
    } finally {
      if (seq === bookSeqRef.current) {
        setBookLoading(false);
      }
    }
  }, [loadAuctionHouseCommodities]);

  useEffect(() => {
    if (category === 'materials') {
      void refreshCommodities();
    }
  }, [category, refreshCommodities]);

  const loadCardsInitial = useCallback(async () => {
    setCardsLoading(true);
    setCardsError('');
    try {
      const res = await loadListedAICards({});
      setListedCards(Array.isArray(res?.cards) ? res.cards : []);
      setCardsLoadMoreShown(Boolean(res?.loadMoreShown));
      setCardsLoaded(true);
    } catch (err: any) {
      setCardsError(
        err?.message ||
          err?.response?.data?.error ||
          'Could not load listed AI Cards. Please try again.'
      );
    } finally {
      setCardsLoading(false);
    }
  }, [loadListedAICards]);

  useEffect(() => {
    if (
      category === 'ai_cards' &&
      !cardsLoaded &&
      !cardsLoading &&
      !cardsError
    ) {
      void loadCardsInitial();
    }
  }, [category, cardsLoaded, cardsLoading, cardsError, loadCardsInitial]);

  // React to deep-link intents from Satchel / Forge ("Sell on AH", "Buy on AH")
  useEffect(() => {
    if (initialSellSlug) {
      setPanelMode('sell');
      setSellSlug(initialSellSlug);
      setSellQty(1);
      setActionError('');
      setNotice('');
      onClearInitialIntent?.();
      if (typeof window !== 'undefined' && window.innerWidth <= 860) {
        requestAnimationFrame(() =>
          detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        );
      }
      return;
    }
    if (initialFocusSlug) {
      setPanelMode('buy');
      setSelectedSlug(initialFocusSlug);
      setSearch('');
      setRarityFilter('all');
      setBuyQty(Math.max(1, initialFocusQty || 1));
      setActionError('');
      setNotice('');
      onClearInitialIntent?.();
      if (typeof window !== 'undefined' && window.innerWidth <= 860) {
        requestAnimationFrame(() =>
          detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        );
      }
    }
  }, [initialFocusSlug, initialFocusQty, initialSellSlug, onClearInitialIntent]);

  const commodities = useMemo(
    () => bookData?.commodities || [],
    [bookData]
  );

  const tradableOwnedItems = useMemo(
    () =>
      satchelItems.filter((item) => item.tradable && item.availableQuantity > 0),
    [satchelItems]
  );

  const filteredCommodities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return commodities.filter((c) => {
      if (rarityFilter !== 'all' && c.rarity !== rarityFilter) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.flavorText.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [commodities, rarityFilter, search]);

  const selectedCommodity: AuctionHouseCommodity | null = useMemo(() => {
    if (!commodities.length) return null;
    if (selectedSlug) {
      const match = commodities.find((c) => c.itemSlug === selectedSlug);
      if (match) return match;
    }
    return filteredCommodities[0] || commodities[0] || null;
  }, [commodities, filteredCommodities, selectedSlug]);

  const [showAllDepth, setShowAllDepth] = useState(false);

  const maxBuyableFromBook = useMemo(() => {
    if (!selectedCommodity) return 0;
    const sumLevels = selectedCommodity.priceLevels.reduce(
      (sum, lvl) => sum + Math.max(0, Number(lvl.quantity) || 0),
      0
    );
    return Math.min(9999, sumLevels);
  }, [selectedCommodity]);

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

  // Ensure sellSlug points to a valid owned tradable item when entering sell mode
  const selectedSellItem: SatchelItem | null = useMemo(() => {
    if (!tradableOwnedItems.length) return null;
    if (sellSlug) {
      const match = tradableOwnedItems.find((i) => i.itemSlug === sellSlug);
      if (match) return match;
    }
    return tradableOwnedItems[0] || null;
  }, [tradableOwnedItems, sellSlug]);

  const maxSellableQty = useMemo(
    () => Math.min(9999, selectedSellItem?.availableQuantity ?? 0),
    [selectedSellItem]
  );

  const sellMarketRef = useMemo(() => {
    if (!selectedSellItem) return null;
    return (
      commodities.find((c) => c.itemSlug === selectedSellItem.itemSlug) || null
    );
  }, [commodities, selectedSellItem]);

  useEffect(() => {
    if (selectedSellItem && maxSellableQty > 0) {
      setSellQty((prev) => Math.max(1, Math.min(prev, maxSellableQty)));
    }
  }, [selectedSellItem, maxSellableQty]);

  const buyQuote = useMemo(() => {
    if (!selectedCommodity) {
      return computeCommodityBuyQuote([], 0);
    }
    return computeCommodityBuyQuote(selectedCommodity.priceLevels, buyQty);
  }, [selectedCommodity, buyQty]);

  const parsedSellUnitPrice = Math.floor(Number(sellUnitPrice) || 0);
  const feeRatePercent = bookData?.feeRatePercent ?? 5;
  const sellProceeds = useMemo(
    () => computeSellerProceeds(sellQty, parsedSellUnitPrice, feeRatePercent),
    [sellQty, parsedSellUnitPrice, feeRatePercent]
  );

  const visibleListedCards = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    return listedCards
      .map((c) => (cardObj?.[c.id] ? { ...c, ...cardObj[c.id] } : c))
      .filter((c) => {
        if (c.isBurned || c.isListed === 0) return false;
        if (
          cardQuality !== 'all' &&
          String(c.quality || '').toLowerCase() !== cardQuality
        ) {
          return false;
        }
        if (
          q &&
          !String(c.word || '')
            .toLowerCase()
            .includes(q) &&
          !String(c.owner?.username || '')
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [listedCards, cardObj, cardQuality, cardSearch]);

  function openSellSheet(slug?: string) {
    setPanelMode('sell');
    setActionError('');
    setNotice('');
    if (slug) {
      setSellSlug(slug);
      const ref = commodities.find((c) => c.itemSlug === slug);
      if (ref?.marketLowestUnitPrice) {
        setSellUnitPrice(String(ref.marketLowestUnitPrice));
      } else {
        setSellUnitPrice('');
      }
    } else if (selectedSellItem) {
      const ref = commodities.find(
        (c) => c.itemSlug === selectedSellItem.itemSlug
      );
      if (!sellUnitPrice && ref?.marketLowestUnitPrice) {
        setSellUnitPrice(String(ref.marketLowestUnitPrice));
      }
    }
    setSellQty(1);
    if (typeof window !== 'undefined' && window.innerWidth <= 860) {
      requestAnimationFrame(() =>
        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      );
    }
  }

  async function handleBuy() {
    if (!selectedCommodity || buyingRef.current || buying) return;
    if (buyQuote.filledQuantity !== buyQty || buyQuote.totalCoins <= 0) return;
    buyingRef.current = true;
    setBuying(true);
    setActionError('');
    setNotice('');
    try {
      const result = await buyAuctionHouseCommodity({
        itemSlug: selectedCommodity.itemSlug,
        quantity: buyQty,
        maxTotalCoins: buyQuote.totalCoins,
        clientRequestId: makeAhRequestId('ahbuy', selectedCommodity.itemSlug)
      });
      if (typeof result?.coins === 'number' && userId) {
        onSetUserState({
          userId,
          newState: { twinkleCoins: result.coins }
        });
      }
      setNotice(
        `Bought ${result.quantityBought}× ${result.itemName} for ${addCommasToNumber(
          result.totalCoinsPaid
        )} Coins!`
      );
      await Promise.all([refreshCommodities(), onMutated()]);
    } catch (err: any) {
      setActionError(
        err?.message ||
          err?.response?.data?.error ||
          'Purchase could not complete. Refreshing prices now.'
      );
      await refreshCommodities().catch(() => {});
    } finally {
      buyingRef.current = false;
      setBuying(false);
    }
  }

  async function handleCreateListing(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSellItem || listingRef.current || listing) return;
    if (sellQty < 1 || sellQty > maxSellableQty || parsedSellUnitPrice < 1) {
      setActionError('Enter a valid quantity and price per item.');
      return;
    }
    listingRef.current = true;
    setListing(true);
    setActionError('');
    setNotice('');
    try {
      const result = await listAuctionHouseItem({
        itemSlug: selectedSellItem.itemSlug,
        quantity: sellQty,
        unitPriceCoins: parsedSellUnitPrice,
        clientRequestId: makeAhRequestId('ahlist', selectedSellItem.itemSlug)
      });
      setNotice(
        `Listed ${result.listing.quantityTotal}× ${result.listing.itemName} at ${addCommasToNumber(
          result.listing.unitPriceCoins
        )} Coins each for 48h.`
      );
      setSelectedSlug(selectedSellItem.itemSlug);
      setSellQty(1);
      setPanelMode('buy');
      await Promise.all([refreshCommodities(), onMutated()]);
    } catch (err: any) {
      setActionError(
        err?.message ||
          err?.response?.data?.error ||
          'Could not list that material right now. Please try again.'
      );
    } finally {
      listingRef.current = false;
      setListing(false);
    }
  }

  async function handleLoadMoreCards() {
    if (cardsLoadingMore || !listedCards.length) return;
    const last = listedCards[listedCards.length - 1];
    setCardsLoadingMore(true);
    setCardsError('');
    try {
      const res = await loadListedAICards({
        lastPrice: last.askPrice,
        lastId: last.id
      });
      const nextCards = Array.isArray(res?.cards) ? res.cards : [];
      setListedCards((prev) => {
        const seen = new Set(prev.map((c) => c.id));
        return [...prev, ...nextCards.filter((c: any) => !seen.has(c.id))];
      });
      setCardsLoadMoreShown(Boolean(res?.loadMoreShown));
    } catch (err: any) {
      setCardsError(
        err?.message ||
          err?.response?.data?.error ||
          'Could not load more AI Cards. Please try again.'
      );
    } finally {
      setCardsLoadingMore(false);
    }
  }

  const insufficientCoins =
    buyQuote.totalCoins > 0 && twinkleCoins < buyQuote.totalCoins;

  return (
    <div className={rootCls}>
      <div className={subNavRowCls}>
        <div
          className={categoryGroupCls}
          role="tablist"
          aria-label="Auction House categories"
        >
          <button
            type="button"
            role="tab"
            aria-selected={category === 'materials'}
            className={cx(
              catPillCls,
              category === 'materials' && catPillActiveCls
            )}
            onClick={() => onChangeCategory('materials')}
          >
            <Icon icon="cubes" />
            <span>Materials &amp; Catalysts</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={category === 'ai_cards'}
            className={cx(
              catPillCls,
              category === 'ai_cards' && catPillActiveCls
            )}
            onClick={() => onChangeCategory('ai_cards')}
          >
            <Icon icon="cards-blank" />
            <span>AI Cards</span>
          </button>
        </div>

        {category === 'materials' && (
          <div className={actionGroupCls}>
            <button
              type="button"
              className={secondaryBtnCls}
              onClick={() => void refreshCommodities()}
              aria-label="Refresh prices"
            >
              <Icon icon="sync" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              className={primaryBtnCls}
              onClick={() =>
                panelMode === 'sell'
                  ? setPanelMode('buy')
                  : openSellSheet(
                      selectedCommodity &&
                        selectedCommodity.myAvailableQuantity > 0
                        ? selectedCommodity.itemSlug
                        : undefined
                    )
              }
            >
              <Icon icon={panelMode === 'sell' ? 'chevron-left' : 'tag'} />
              <span>{panelMode === 'sell' ? 'Back to Buy' : 'Sell Material'}</span>
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div className={successBannerCls} role="status">
          <Icon icon="circle-check" />
          <span>{notice}</span>
        </div>
      )}
      {actionError && (
        <div className={errorBannerCls} role="alert">
          <Icon icon="exclamation-circle" />
          <span>{actionError}</span>
        </div>
      )}

      {category === 'materials' ? (
        bookLoading ? (
          <div className={loadingWrapCls}>
            <Loading text="Loading Auction House prices..." />
          </div>
        ) : bookError ? (
          <div className={errorBannerCls} role="alert">
            <span>{bookError}</span>
            <button
              type="button"
              className={secondaryBtnCls}
              onClick={() => void refreshCommodities()}
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            <div className={toolbarCls}>
              <div className={rarityRowCls}>
                {RARITY_FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    aria-pressed={rarityFilter === f.key}
                    className={cx(
                      chipBtnCls,
                      rarityFilter === f.key && chipBtnActiveCls
                    )}
                    onClick={() => setRarityFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                className={searchInputCls}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search materials..."
                aria-label="Search Auction House materials"
              />
            </div>

            <div className={splitLayoutCls}>
              <div className={bookColCls}>
                {filteredCommodities.length === 0 ? (
                  <div className={emptyCardCls}>
                    No tradable materials match your filter.
                  </div>
                ) : (
                  <div className={bookListCls}>
                    {filteredCommodities.map((item) => {
                      const meta = getSatchelRarityLightMeta(item.rarity);
                      const isSelected =
                        panelMode === 'buy' &&
                        selectedCommodity?.itemSlug === item.itemSlug;
                      return (
                        <button
                          key={item.itemSlug}
                          type="button"
                          aria-pressed={isSelected}
                          className={cx(
                            commodityRowCls,
                            isSelected && commodityRowSelectedCls
                          )}
                          onClick={() => {
                            setSelectedSlug(item.itemSlug);
                            setPanelMode('buy');
                            setBuyQty(1);
                            setActionError('');
                            setNotice('');
                            if (
                              typeof window !== 'undefined' &&
                              window.innerWidth <= 860
                            ) {
                              requestAnimationFrame(() =>
                                detailRef.current?.scrollIntoView({
                                  behavior: 'smooth',
                                  block: 'start'
                                })
                              );
                            }
                          }}
                        >
                          <div
                            className="row-icon-box"
                            style={{
                              background: meta.bg,
                              borderColor: meta.border
                            }}
                          >
                            <img
                              src={getSatchelIconUri(item.iconKey)}
                              alt=""
                              className="row-icon"
                            />
                          </div>
                          <div className="row-main">
                            <div className="row-title-line">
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
                                    : 'No active listings'}
                              </span>
                              {item.myAvailableQuantity > 0 && (
                                <span className="row-owned">
                                  In bag: {addCommasToNumber(item.myAvailableQuantity)}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="row-price-col">
                            {item.lowestUnitPrice != null ? (
                              <>
                                <span className="row-price">
                                  {addCommasToNumber(item.lowestUnitPrice)}
                                </span>
                                <span className="row-price-unit">Coins / ea</span>
                              </>
                            ) : (
                              <span className="row-price-empty">—</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div ref={detailRef} className={inspectorCardCls}>
                {panelMode === 'sell' ? (
                  <form onSubmit={handleCreateListing} className={panelStackCls}>
                    <div className={panelHeadCls}>
                      <div>
                        <h3 className="panel-title">List Material for Sale</h3>
                        <p className="panel-sub">
                          48-hour listing · {feeRatePercent}% AH fee on sales · 0
                          fee to cancel
                        </p>
                      </div>
                    </div>

                    {tradableOwnedItems.length === 0 ? (
                      <div className={emptyBoxCls}>
                        <p>
                          You have no tradable materials available in your Satchel
                          right now.
                        </p>
                        <p className="muted-note">
                          Note: Rare Sparks, Elite Prisms, and Solar Relics are
                          Soulbound and cannot be listed.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className={fieldGroupCls}>
                          <label htmlFor="ah-sell-item">Material</label>
                          <select
                            id="ah-sell-item"
                            className={inputCls}
                            value={selectedSellItem?.itemSlug || ''}
                            onChange={(e) => {
                              const nextSlug = e.target.value;
                              setSellSlug(nextSlug);
                              setSellQty(1);
                              const ref = commodities.find(
                                (c) => c.itemSlug === nextSlug
                              );
                              setSellUnitPrice(
                                ref?.marketLowestUnitPrice
                                  ? String(ref.marketLowestUnitPrice)
                                  : ''
                              );
                            }}
                          >
                            {tradableOwnedItems.map((item) => (
                              <option key={item.itemSlug} value={item.itemSlug}>
                                {item.name} ({item.availableQuantity} available)
                              </option>
                            ))}
                          </select>
                        </div>

                        {selectedSellItem && (
                          <div className={marketRefRowCls}>
                            <span>
                              Market lowest:{' '}
                              <strong>
                                {sellMarketRef?.marketLowestUnitPrice != null
                                  ? `${addCommasToNumber(
                                      sellMarketRef.marketLowestUnitPrice
                                    )} Coins / ea`
                                  : 'No listings yet'}
                              </strong>
                            </span>
                            {sellMarketRef?.marketLowestUnitPrice != null && (
                              <button
                                type="button"
                                className={inlineLinkBtnCls}
                                onClick={() =>
                                  setSellUnitPrice(
                                    String(sellMarketRef.marketLowestUnitPrice)
                                  )
                                }
                              >
                                Match lowest
                              </button>
                            )}
                          </div>
                        )}

                        <div className={twoColFieldsCls}>
                          <div className={fieldGroupCls}>
                            <label htmlFor="ah-sell-qty">
                              Quantity (max {addCommasToNumber(maxSellableQty)})
                            </label>
                            <div className={stepperRowCls}>
                              <button
                                type="button"
                                className={stepBtnCls}
                                disabled={sellQty <= 1 || listing}
                                onClick={() =>
                                  setSellQty((q) => Math.max(1, q - 1))
                                }
                                aria-label="Decrease sell quantity"
                              >
                                −
                              </button>
                              <input
                                id="ah-sell-qty"
                                type="number"
                                min={1}
                                max={Math.max(1, maxSellableQty)}
                                className={stepperInputCls}
                                value={sellQty}
                                disabled={listing}
                                onChange={(e) => {
                                  const v = Math.floor(Number(e.target.value) || 1);
                                  const cap = Math.max(1, maxSellableQty);
                                  setSellQty(Math.max(1, Math.min(cap, v)));
                                }}
                              />
                              <button
                                type="button"
                                className={stepBtnCls}
                                disabled={
                                  !selectedSellItem ||
                                  sellQty >= maxSellableQty ||
                                  listing
                                }
                                onClick={() =>
                                  setSellQty((q) =>
                                    Math.min(Math.max(1, maxSellableQty), q + 1)
                                  )
                                }
                                aria-label="Increase sell quantity"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          <div className={fieldGroupCls}>
                            <label htmlFor="ah-sell-price">
                              Price per item (Coins)
                            </label>
                            <input
                              id="ah-sell-price"
                              type="number"
                              min={1}
                              max={10000000}
                              className={inputCls}
                              value={sellUnitPrice}
                              disabled={listing}
                              placeholder="e.g. 50"
                              onChange={(e) => setSellUnitPrice(e.target.value)}
                            />
                          </div>
                        </div>

                        <div className={summaryBoxCls}>
                          <div className="sum-row">
                            <span>Gross sale total</span>
                            <strong>
                              {addCommasToNumber(sellProceeds.grossCoins)} Coins
                            </strong>
                          </div>
                          <div className="sum-row muted">
                            <span>Auction House fee ({feeRatePercent}%)</span>
                            <span>
                              −{addCommasToNumber(sellProceeds.feeCoins)} Coins
                            </span>
                          </div>
                          <div className="sum-divider" />
                          <div className="sum-row total">
                            <span>You receive if all sell</span>
                            <strong>
                              {addCommasToNumber(sellProceeds.netCoins)} Coins
                            </strong>
                          </div>
                        </div>

                        <button
                          type="submit"
                          className={fullPrimaryBtnCls}
                          disabled={
                            listing ||
                            !selectedSellItem ||
                            sellQty < 1 ||
                            parsedSellUnitPrice < 1
                          }
                        >
                          <Icon icon={listing ? 'spinner' : 'tag'} spin={listing} />
                          <span>
                            {listing
                              ? 'Listing...'
                              : `List ${sellQty}× for ${addCommasToNumber(
                                  parsedSellUnitPrice
                                )} Coins each`}
                          </span>
                        </button>
                      </>
                    )}
                  </form>
                ) : selectedCommodity ? (
                  (() => {
                    const meta = getSatchelRarityLightMeta(
                      selectedCommodity.rarity
                    );
                    return (
                      <div className={panelStackCls}>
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
                                You own{' '}
                                {addCommasToNumber(
                                  selectedCommodity.myAvailableQuantity
                                )}
                              </span>
                            </div>
                          </div>
                          {selectedCommodity.myAvailableQuantity > 0 && (
                            <button
                              type="button"
                              className={inlineSellBtnCls}
                              onClick={() =>
                                openSellSheet(selectedCommodity.itemSlug)
                              }
                            >
                              <Icon icon="tag" />
                              <span>Sell</span>
                            </button>
                          )}
                        </div>

                        <div className={depthSectionCls}>
                          <div className="depth-head">
                            <span>Order Book Depth</span>
                            {selectedCommodity.priceLevels.length > 3 ? (
                              <button
                                type="button"
                                className="depth-toggle-btn"
                                onClick={() => setShowAllDepth((v) => !v)}
                              >
                                {showAllDepth
                                  ? 'Show fewer'
                                  : `+${selectedCommodity.priceLevels.length - 3} more tier${
                                      selectedCommodity.priceLevels.length - 3 === 1
                                        ? ''
                                        : 's'
                                    }`}
                              </button>
                            ) : (
                              <span>Cheapest fills first</span>
                            )}
                          </div>
                          {selectedCommodity.priceLevels.length > 0 ? (
                            <div className="depth-list">
                              {(showAllDepth
                                ? selectedCommodity.priceLevels
                                : selectedCommodity.priceLevels.slice(0, 3)
                              ).map((lvl) => (
                                <div key={lvl.unitPriceCoins} className="depth-row">
                                  <span className="depth-price">
                                    {addCommasToNumber(lvl.unitPriceCoins)} Coins / ea
                                  </span>
                                  <span className="depth-qty">
                                    {addCommasToNumber(lvl.quantity)} available
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className={emptyBoxCls}>
                              {selectedCommodity.myListedQuantity > 0 ? (
                                <>
                                  <p>
                                    Only your own listings (
                                    {selectedCommodity.myListedQuantity}×) are
                                    active right now.
                                  </p>
                                  <button
                                    type="button"
                                    className={secondaryBtnCls}
                                    onClick={onOpenMyTrades}
                                  >
                                    Manage in My Trades &amp; Bids
                                  </button>
                                </>
                              ) : (
                                <p>
                                  No sellers have listed {selectedCommodity.name}{' '}
                                  yet.
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        {maxBuyableFromBook > 0 && (
                          <>
                            <div className={fieldGroupCls}>
                              <label htmlFor="ah-buy-qty">
                                Quantity to buy (up to{' '}
                                {addCommasToNumber(maxBuyableFromBook)})
                              </label>
                              <div className={stepperRowCls}>
                                <button
                                  type="button"
                                  className={stepBtnCls}
                                  disabled={buyQty <= 1 || buying}
                                  onClick={() =>
                                    setBuyQty((q) => Math.max(1, q - 1))
                                  }
                                  aria-label="Decrease buy quantity"
                                >
                                  −
                                </button>
                                <input
                                  id="ah-buy-qty"
                                  type="number"
                                  min={1}
                                  max={maxBuyableFromBook}
                                  className={stepperInputCls}
                                  value={buyQty}
                                  disabled={buying}
                                  onChange={(e) => {
                                    const v = Math.floor(
                                      Number(e.target.value) || 1
                                    );
                                    setBuyQty(
                                      Math.max(
                                        1,
                                        Math.min(maxBuyableFromBook, v)
                                      )
                                    );
                                  }}
                                />
                                <button
                                  type="button"
                                  className={stepBtnCls}
                                  disabled={
                                    buyQty >= maxBuyableFromBook || buying
                                  }
                                  onClick={() =>
                                    setBuyQty((q) =>
                                      Math.min(maxBuyableFromBook, q + 1)
                                    )
                                  }
                                  aria-label="Increase buy quantity"
                                >
                                  +
                                </button>
                              </div>
                              <div className={quickQtyRowCls}>
                                {[1, 5, 10, maxBuyableFromBook]
                                  .filter(
                                    (n, idx, arr) =>
                                      n <= maxBuyableFromBook &&
                                      arr.indexOf(n) === idx
                                  )
                                  .map((n) => (
                                    <button
                                      key={n}
                                      type="button"
                                      className={cx(
                                        chipBtnCls,
                                        buyQty === n && chipBtnActiveCls
                                      )}
                                      disabled={buying}
                                      onClick={() => setBuyQty(n)}
                                    >
                                      {n === maxBuyableFromBook && n > 10
                                        ? `Max (${n})`
                                        : `×${n}`}
                                    </button>
                                  ))}
                              </div>
                            </div>

                            {buyQuote.shortfall > 0 && (
                              <div className={warnInlineCls}>
                                Only {addCommasToNumber(buyQuote.filledQuantity)}{' '}
                                available in quoted tiers. Lower your quantity to
                                continue.
                              </div>
                            )}

                            <div className={summaryBoxCls}>
                              {buyQuote.tierBreakdown.map((tier) => (
                                <div
                                  key={tier.unitPriceCoins}
                                  className="sum-row muted"
                                >
                                  <span>
                                    {tier.quantity}× @{' '}
                                    {addCommasToNumber(tier.unitPriceCoins)} Coins
                                  </span>
                                  <span>
                                    {addCommasToNumber(tier.subtotalCoins)} Coins
                                  </span>
                                </div>
                              ))}
                              <div className="sum-divider" />
                              <div className="sum-row total">
                                <span>Exact Total</span>
                                <strong>
                                  {addCommasToNumber(buyQuote.totalCoins)} Coins
                                </strong>
                              </div>
                              <div className="sum-row muted">
                                <span>Your balance</span>
                                <span>
                                  {addCommasToNumber(twinkleCoins)} Coins
                                </span>
                              </div>
                              <p className="slippage-note">
                                Price-protected: cancels if total exceeds{' '}
                                {addCommasToNumber(buyQuote.totalCoins)} Coins.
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
                              disabled={
                                buying ||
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
                          </>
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
          <div className={cardsHeaderCardCls}>
            <div className="cards-head-copy">
              <h3>AI Cards Auction &amp; Buyout</h3>
              <p>
                Tap any listed AI Card to buy instantly or place an offer with
                Twinkle Coins.
              </p>
            </div>
            <div className="cards-head-actions">
              <button
                type="button"
                className={secondaryBtnCls}
                onClick={() =>
                  onNavigateExternal('/ai-cards/?search[isBuyNow]=true')
                }
              >
                <Icon icon="magnifying-glass" />
                <span>Full Card Explorer</span>
              </button>
              {username && (
                <button
                  type="button"
                  className={primaryBtnCls}
                  onClick={() =>
                    onNavigateExternal(
                      `/ai-cards?search[owner]=${encodeURIComponent(username)}`
                    )
                  }
                >
                  <Icon icon="tag" />
                  <span>Sell My Cards</span>
                </button>
              )}
            </div>
          </div>

          <div className={toolbarCls}>
            <div className={rarityRowCls}>
              {CARD_QUALITY_FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={cardQuality === f.key}
                  className={cx(
                    chipBtnCls,
                    cardQuality === f.key && chipBtnActiveCls
                  )}
                  onClick={() => setCardQuality(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <input
              type="search"
              className={searchInputCls}
              value={cardSearch}
              onChange={(e) => setCardSearch(e.target.value)}
              placeholder="Filter by word or seller..."
              aria-label="Filter listed AI Cards"
            />
          </div>

          {cardsLoading ? (
            <div className={loadingWrapCls}>
              <Loading text="Loading listed AI Cards..." />
            </div>
          ) : cardsError && listedCards.length === 0 ? (
            <div className={errorBannerCls} role="alert">
              <span>{cardsError}</span>
              <button
                type="button"
                className={secondaryBtnCls}
                onClick={() => void loadCardsInitial()}
              >
                Retry
              </button>
            </div>
          ) : visibleListedCards.length === 0 ? (
            <div className={emptyCardCls}>
              <p style={{ margin: '0 0 0.8rem' }}>
                No listed AI Cards match that filter right now.
              </p>
              <button
                type="button"
                className={secondaryBtnCls}
                onClick={() =>
                  onNavigateExternal('/ai-cards/?search[isBuyNow]=true')
                }
              >
                Browse All AI Cards
              </button>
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
                        {card.word || `Card #${card.id}`}
                      </span>
                      {card.askPrice ? (
                        <span className="tile-price">
                          {addCommasToNumber(card.askPrice)} Coins
                        </span>
                      ) : (
                        <span className="tile-price muted">Make Offer</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
              {cardsError && (
                <div className={errorBannerCls} role="alert">
                  <span>{cardsError}</span>
                  <button
                    type="button"
                    className={secondaryBtnCls}
                    disabled={cardsLoadingMore}
                    onClick={() =>
                      void (cardsLoadMoreShown
                        ? handleLoadMoreCards()
                        : loadCardsInitial())
                    }
                  >
                    Retry
                  </button>
                </div>
              )}
              {cardsLoadMoreShown && (
                <div className={loadMoreRowCls}>
                  <button
                    type="button"
                    className={secondaryBtnCls}
                    disabled={cardsLoadingMore}
                    onClick={() => void handleLoadMoreCards()}
                  >
                    {cardsLoadingMore ? 'Loading more...' : 'Load More Cards'}
                  </button>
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
`;

const subNavRowCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  flex-wrap: wrap;
`;

const categoryGroupCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
`;

const catPillCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 140ms ease, background-color 140ms ease, color 140ms ease;

  &:hover {
    border-color: #94a3b8;
    color: #0f172a;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
`;

const catPillActiveCls = css`
  background: #0f172a;
  border-color: #0f172a;
  color: #ffffff;
  &:hover {
    background: #1e293b;
    border-color: #1e293b;
    color: #ffffff;
  }
`;

const actionGroupCls = css`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const primaryBtnCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid #2563eb;
  background: #2563eb;
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  &:hover:not(:disabled) {
    background: #1d4ed8;
    border-color: #1d4ed8;
  }
  &:disabled {
    background: #e2e8f0;
    border-color: #cbd5e1;
    color: #475569;
    cursor: not-allowed;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
`;

const secondaryBtnCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #1e293b;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  &:hover:not(:disabled) {
    background: #f8fafc;
    border-color: #94a3b8;
  }
  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
`;

const fullPrimaryBtnCls = css`
  ${primaryBtnCls};
  width: 100%;
`;

const inlineSellBtnCls = css`
  ${secondaryBtnCls};
  margin-left: auto;
  padding: 0 0.9rem;
  flex-shrink: 0;
`;

const toolbarCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  flex-wrap: wrap;
`;

const rarityRowCls = css`
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
`;

const chipBtnCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 38px;
  min-width: 44px;
  padding: 0.35rem 0.85rem;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #475569;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
  white-space: nowrap;
  @media (max-width: 1024px) {
    min-height: 44px;
    min-width: 44px;
    padding: 0.35rem 0.75rem;
  }
  &:hover:not(:disabled) {
    border-color: #94a3b8;
    color: #0f172a;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
`;

const chipBtnActiveCls = css`
  background: #eff6ff;
  border-color: #2563eb;
  color: #1d4ed8;
`;

const searchInputCls = css`
  min-height: 44px;
  padding: 0.55rem 0.95rem;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 14px;
  line-height: 1.3;
  flex: 1 1 200px;
  max-width: 280px;
  &::placeholder {
    color: #64748b;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 1px;
    border-color: #2563eb;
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
`;

const commodityRowSelectedCls = css`
  border-color: #2563eb;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.14);
`;

const inspectorCardCls = css`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 12px 14px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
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
  gap: 9px;
`;

const panelHeadCls = css`
  .panel-title {
    margin: 0;
    font-size: 16px;
    font-weight: 800;
    color: #0f172a;
  }
  .panel-sub {
    margin: 3px 0 0;
    font-size: 13px;
    color: #64748b;
  }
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
  gap: 4px;
  .depth-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12px;
    font-weight: 700;
    color: #475569;
  }
  .depth-list {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .depth-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 3px 10px;
    border-radius: 7px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    font-size: 13px;
    line-height: 1.3;
    font-variant-numeric: tabular-nums;
  }
  .depth-toggle-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    margin: -10px 0;
    border: none;
    background: transparent;
    color: #2563eb;
    font-size: 13px;
    font-weight: 700;
    padding: 0 10px;
    border-radius: 8px;
    cursor: pointer;
    &:hover {
      background: #eff6ff;
    }
    &:focus-visible {
      outline: 2px solid #2563eb;
      outline-offset: 2px;
    }
  }
  .depth-price {
    font-weight: 700;
    color: #0f172a;
  }
  .depth-qty {
    color: #475569;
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
`;

const marketRefRowCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-size: 14px;
  color: #334155;
  flex-wrap: wrap;
`;

const inlineLinkBtnCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #bfdbfe;
  border-radius: 8px;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  padding: 0 12px;
  min-height: 44px;
  flex-shrink: 0;
  &:hover {
    background: #dbeafe;
    border-color: #93c5fd;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
`;

const summaryBoxCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.7rem 0.85rem;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-variant-numeric: tabular-nums;
  .sum-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    color: #0f172a;
  }
  .sum-row.muted {
    color: #475569;
  }
  .sum-row.total {
    font-size: 15px;
    font-weight: 800;
  }
  .sum-divider {
    height: 1px;
    background: #e2e8f0;
    margin: 0.15rem 0;
  }
  .slippage-note {
    margin: 0.15rem 0 0;
    font-size: 12px;
    color: #64748b;
    line-height: 1.35;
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
`;

const loadingWrapCls = css`
  padding: 36px 0;
`;

const emptyCardCls = css`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 24px 16px;
  text-align: center;
  color: #475569;
  font-size: 14px;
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

const cardsHeaderCardCls = css`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  .cards-head-copy {
    h3 {
      margin: 0 0 4px;
      font-size: 16px;
      font-weight: 800;
      color: #0f172a;
    }
    p {
      margin: 0;
      font-size: 13px;
      color: #475569;
    }
  }
  .cards-head-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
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
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 12px 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  text-align: center;
  overflow: visible;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  transition: border-color 140ms ease, transform 120ms ease;

  &:hover {
    border-color: #2563eb;
    transform: translateY(-2px);
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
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
    color: #0f172a;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tile-price {
    font-size: 13px;
    font-weight: 800;
    color: #1d4ed8;
    font-variant-numeric: tabular-nums;
  }
  .tile-price.muted {
    color: #64748b;
    font-weight: 600;
  }
`;

const loadMoreRowCls = css`
  display: flex;
  justify-content: center;
  padding-top: 0.4rem;
`;
