import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { css, cx } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import AICardModal from '~/components/Modals/AICardModal';
import { useAppContext, useKeyContext } from '~/contexts';
import { socket } from '~/constants/sockets/api';
import useUserPlace from '~/helpers/hooks/useUserPlace';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import {
  DISTILLED_ESSENCE_GUIDES,
  isDistilledEssenceSlug
} from '~/helpers/aiCardDistillation';
import {
  subscribeSatchelReload,
  subscribeSatchelSnapshot
} from '~/helpers/satchelSnapshot';
import { createSatchelReadSequence } from './satchelReadSequence';
import { getSatchelIconUri, getSatchelRarityLightMeta } from './itemArt';
import AuctionHousePanel, {
  OPEN_SELL_INTENT,
  type AuctionCategory
} from './AuctionHousePanel';
import ForgeBench from './ForgeBench';
import MaterialRecipeInspector, { MaterialFacts } from './MaterialRecipeInspector';
import { buildOwnedBySlug, catalogRecipesFromForge } from './recipeProgress';
import MyTradesPanel from './MyTradesPanel';
import {
  computeInstantSellQuote,
  instantSellLevelsFor
} from './auctionHouseMarket';
import type {
  AuctionHouseCommoditiesPayload,
  ForgeStatePayload,
  SatchelItem
} from './types';

export type SatchelModalInitialTab = 'auction' | 'satchel' | 'forge' | 'my_trades';
type TradeSection = 'auction' | 'satchel' | 'my_trades';
type SatchelSubMode = 'bag' | 'forge';

type CategoryFilter =
  | 'all'
  | 'reagent'
  | 'shard_core'
  | 'curio'
  | 'consumable'
  | 'trophy';

const CATEGORY_TABS: Array<{ key: CategoryFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'reagent', label: 'Reagents' },
  { key: 'shard_core', label: 'Shards & Relics' },
  { key: 'curio', label: 'Curios' },
  { key: 'consumable', label: 'Battle Crafts' },
  { key: 'trophy', label: 'Trophies' }
];

function makeDisenchantRequestId(itemSlug: string) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `dis-${itemSlug.slice(0, 20)}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `dis-${itemSlug.slice(0, 20)}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function mapInitialTabToSection(initialTab: SatchelModalInitialTab): TradeSection {
  if (initialTab === 'auction') return 'auction';
  if (initialTab === 'my_trades') return 'my_trades';
  return 'satchel';
}

function mapInitialTabToSatchelSub(
  initialTab: SatchelModalInitialTab
): SatchelSubMode {
  return initialTab === 'forge' ? 'forge' : 'bag';
}

export default function SatchelModal({
  isOpen,
  initialTab = 'satchel',
  initialAuctionCategory = 'materials',
  initialRecipeSlug,
  modalLevel,
  onClose,
  onInspectCard
}: {
  isOpen: boolean;
  initialTab?: SatchelModalInitialTab;
  initialAuctionCategory?: AuctionCategory;
  initialRecipeSlug?: string | null;
  modalLevel?: number;
  onClose: () => void;
  onInspectCard?: (cardId: number) => void;
}) {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const username = useKeyContext((v) => v.myState.username);
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins) ?? 0;
  const myCardsPath = username
    ? `/ai-cards?search[owner]=${encodeURIComponent(username)}`
    : '/ai-cards';
  const loadForgeState = useAppContext((v) => v.requestHelpers.loadForgeState);
  const disenchantMaterial = useAppContext(
    (v) => v.requestHelpers.disenchantMaterial
  );
  const loadAuctionHouseCommodities = useAppContext(
    (v) => v.requestHelpers.loadAuctionHouseCommodities
  );

  const shellRef = useRef<HTMLDivElement>(null);
  const inspectorRef = useRef<HTMLDivElement>(null);
  const auctionTabRef = useRef<HTMLButtonElement>(null);
  const satchelTabRef = useRef<HTMLButtonElement>(null);
  const myTradesTabRef = useRef<HTMLButtonElement>(null);
  const pendingInspectorScrollRef = useRef(false);
  const disenchantingRef = useRef(false);
  const [myTradesRefreshVersion, setMyTradesRefreshVersion] = useState(0);

  const [section, setSection] = useState<TradeSection>(() =>
    mapInitialTabToSection(initialTab)
  );
  const [satchelSub, setSatchelSub] = useState<SatchelSubMode>(() =>
    mapInitialTabToSatchelSub(initialTab)
  );
  useUserPlace(
    section === 'auction' || section === 'my_trades'
      ? { kind: 'market', state: 'active' }
      : { kind: 'forge', state: 'active' },
    { active: isOpen, priority: 10 }
  );
  const [auctionCategory, setAuctionCategory] = useState<AuctionCategory>(
    initialAuctionCategory
  );
  const [ahFocusSlug, setAhFocusSlug] = useState<string | null>(null);
  const [ahFocusQty, setAhFocusQty] = useState<number | null>(null);
  const [ahSellSlug, setAhSellSlug] = useState<string | null>(null);

  const [forgeRecipeSlug, setForgeRecipeSlug] = useState<string | null>(
    initialRecipeSlug || null
  );
  const [data, setData] = useState<ForgeStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [disenchantQty, setDisenchantQty] = useState(1);
  const [disenchanting, setDisenchanting] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [inspectedCardId, setInspectedCardId] = useState<number | null>(null);

  // Opening, or a deep-link switching tabs while open (`?panel=` on
  // /ai-cards during a Zero/Ciel tour): land on that tab uncovered, with any
  // card opened over the modal closed first.
  useEffect(() => {
    if (isOpen) {
      setSection(mapInitialTabToSection(initialTab));
      setSatchelSub(mapInitialTabToSatchelSub(initialTab));
      setInspectedCardId(null);
      setAuctionCategory(initialAuctionCategory);
      setForgeRecipeSlug(initialRecipeSlug ?? null);
      setAhFocusSlug(null);
      setAhFocusQty(null);
      setAhSellSlug(null);
      setStatusNotice('');
      setActionError('');
    }
  }, [isOpen, initialTab, initialAuctionCategory, initialRecipeSlug]);

  // Reads and settlement snapshots share one sequence (satchelReadSequence).
  const [readSequence] = useState(createSatchelReadSequence);
  const hasDataRef = useRef(false);
  useEffect(() => {
    hasDataRef.current = !!data;
  }, [data]);
  const refresh = useCallback(async () => {
    const read = readSequence.beginRead();
    try {
      setLoadError('');
      const payload: ForgeStatePayload = await loadForgeState();
      if (!read.isCurrent()) return;
      setData(payload);
    } catch (err: any) {
      if (!read.isCurrent()) return;
      setLoadError(
        err?.message ||
          err?.response?.data?.error ||
          'Could not load your Satchel. Please try again.'
      );
    } finally {
      read.end();
      if (read.isCurrent()) {
        setLoading(false);
      }
    }
  }, [loadForgeState, readSequence]);

  // A settled grant's canonical Satchel (Distill, Forge, market actions).
  const applySatchelSnapshot = useCallback(
    (satchel: unknown) => {
      if (
        !satchel ||
        typeof satchel !== 'object' ||
        !Array.isArray((satchel as { items?: unknown }).items)
      ) {
        return;
      }
      // drop any read that started before this grant settled
      const { readWasInFlight } = readSequence.noteSnapshot();
      const hasData = hasDataRef.current;
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          satchel: {
            ...prev.satchel,
            ...(satchel as Partial<ForgeStatePayload['satchel']>)
          }
        };
      });
      // The dropped read must be replaced; with nothing loaded yet (the
      // first GET still pending) the snapshot alone can't build the bench,
      // so read again, after the grant.
      if (readWasInFlight || !hasData) void refresh();
    },
    [readSequence, refresh]
  );

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    void refresh();
  }, [isOpen, refresh]);

  useEffect(() => {
    if (!isOpen || !userId) return;
    function handleSatchelUpdated(payload: { userId?: number }) {
      if (Number(payload?.userId) === Number(userId)) {
        void refresh();
      }
    }
    socket.on('satchel_inventory_updated', handleSatchelUpdated);
    return () => {
      socket.off('satchel_inventory_updated', handleSatchelUpdated);
    };
  }, [isOpen, userId, refresh]);

  // A Distill or Forge grant's returned snapshot lands before the re-read.
  useEffect(() => {
    if (!isOpen) return;
    return subscribeSatchelSnapshot(applySatchelSnapshot);
  }, [isOpen, applySatchelSnapshot]);

  // A settlement with no snapshot (a lost Bonus Chance receipt) asks for a
  // canonical re-read.
  useEffect(() => {
    if (!isOpen) return;
    return subscribeSatchelReload(() => {
      void refresh();
    });
  }, [isOpen, refresh]);

  // Best buy offer from someone else per material, so the bag can offer a
  // 1-tap Instant Sell. Read-only market data; never shown as a balance.
  const [topBidBySlug, setTopBidBySlug] = useState<Record<string, number>>({});
  const bidsSeqRef = useRef(0);
  const refreshTopBids = useCallback(async () => {
    const seq = ++bidsSeqRef.current;
    try {
      const payload: AuctionHouseCommoditiesPayload =
        await loadAuctionHouseCommodities();
      if (seq !== bidsSeqRef.current) return;
      const next: Record<string, number> = {};
      for (const c of payload?.commodities || []) {
        const top = computeInstantSellQuote(instantSellLevelsFor(c), 0)
          .topUnitPrice;
        if (top != null) next[c.itemSlug] = top;
      }
      setTopBidBySlug(next);
    } catch {
      // Market hints are optional; the plain "Sell on Market" still works.
    }
  }, [loadAuctionHouseCommodities]);
  useEffect(() => {
    if (isOpen && section === 'satchel') void refreshTopBids();
  }, [isOpen, section, refreshTopBids]);

  const handleSatchelSnapshot = applySatchelSnapshot;

  const items = useMemo(() => data?.satchel?.items || [], [data]);
  const ownedBySlug = useMemo(() => buildOwnedBySlug(items), [items]);
  const catalogRecipes = useMemo(
    () =>
      data?.satchel?.recipeViews ?? catalogRecipesFromForge(data?.recipes || []),
    [data]
  );
  const readyRecipeCount = useMemo(
    () => (data?.recipes || []).filter((r) => r.craftable).length,
    [data]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category === 'reagent' && item.category !== 'reagent') return false;
      if (
        category === 'shard_core' &&
        !['shard', 'core', 'catalyst'].includes(item.category)
      ) {
        return false;
      }
      if (category === 'curio' && item.category !== 'curio') return false;
      if (category === 'consumable' && item.category !== 'consumable') {
        return false;
      }
      if (category === 'trophy' && item.category !== 'trophy') return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.flavorText.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, category, search]);

  const selectedItem: SatchelItem | null = useMemo(() => {
    if (!items.length) return null;
    if (selectedSlug) {
      const found = items.find((i) => i.itemSlug === selectedSlug);
      if (found) return found;
    }
    return filteredItems[0] || items[0] || null;
  }, [items, filteredItems, selectedSlug]);

  useEffect(() => {
    if (selectedItem) {
      setDisenchantQty((prev) =>
        Math.max(1, Math.min(prev, Math.max(1, selectedItem.availableQuantity)))
      );
    }
  }, [selectedItem]);

  async function handleDisenchant() {
    if (!selectedItem || disenchantingRef.current || disenchanting) return;
    if (
      !selectedItem.disenchantIntoSlug ||
      selectedItem.disenchantQty <= 0 ||
      selectedItem.availableQuantity < disenchantQty
    ) {
      return;
    }
    disenchantingRef.current = true;
    setDisenchanting(true);
    setActionError('');
    setStatusNotice('');
    try {
      const result = await disenchantMaterial({
        itemSlug: selectedItem.itemSlug,
        quantity: disenchantQty,
        clientRequestId: makeDisenchantRequestId(selectedItem.itemSlug)
      });
      const yieldLabel =
        result.yieldedItemName ||
        selectedItem.disenchantIntoName ||
        'Ink Dust';
      setStatusNotice(
        `Disenchanted ${result.burnedQuantity}× ${selectedItem.name} into +${result.yieldedQuantity} ${yieldLabel}.`
      );
      await refresh();
    } catch (err: any) {
      setActionError(
        err?.message ||
          err?.response?.data?.error ||
          'Could not disenchant right now. Please try again.'
      );
    } finally {
      disenchantingRef.current = false;
      setDisenchanting(false);
    }
  }

  useEffect(() => {
    if (
      !pendingInspectorScrollRef.current ||
      section !== 'satchel' ||
      satchelSub !== 'bag'
    ) {
      return;
    }
    pendingInspectorScrollRef.current = false;
    const isNarrow =
      typeof window !== 'undefined' && window.innerWidth <= 860;
    if (isNarrow && inspectorRef.current) {
      requestAnimationFrame(() =>
        inspectorRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        })
      );
    } else if (shellRef.current?.parentElement) {
      shellRef.current.parentElement.scrollTop = 0;
    }
  }, [section, satchelSub, selectedSlug, items.length]);

  function resetBodyScroll() {
    if (shellRef.current?.parentElement) {
      shellRef.current.parentElement.scrollTop = 0;
    }
  }

  function switchSection(next: TradeSection, { resetScroll = true } = {}) {
    setSection(next);
    setStatusNotice('');
    setActionError('');
    if (resetScroll) {
      setForgeRecipeSlug(null);
      pendingInspectorScrollRef.current = false;
      resetBodyScroll();
    }
  }

  function handleTabKeyDown(e: React.KeyboardEvent) {
    const order: TradeSection[] = ['auction', 'satchel', 'my_trades'];
    const refs = {
      auction: auctionTabRef,
      satchel: satchelTabRef,
      my_trades: myTradesTabRef
    };
    const idx = order.indexOf(section);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = order[(idx + 1) % order.length];
      switchSection(next);
      refs[next].current?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = order[(idx - 1 + order.length) % order.length];
      switchSection(next);
      refs[next].current?.focus();
    }
  }

  function jumpToRecipe(recipeSlug: string) {
    setForgeRecipeSlug(recipeSlug);
    setSection('satchel');
    setSatchelSub('forge');
    const isNarrow =
      typeof window !== 'undefined' && window.innerWidth <= 860;
    if (!isNarrow) {
      resetBodyScroll();
    }
  }

  function jumpToMaterial(itemSlug: string) {
    setSelectedSlug(itemSlug);
    setCategory('all');
    setSearch('');
    pendingInspectorScrollRef.current = true;
    setSection('satchel');
    setSatchelSub('bag');
  }

  function jumpToBuyOnAH(itemSlug: string, qty = 1) {
    setAuctionCategory('materials');
    setAhSellSlug(null);
    setAhFocusSlug(itemSlug);
    setAhFocusQty(Math.max(1, qty));
    switchSection('auction', { resetScroll: true });
  }

  function jumpToSellOnAH(itemSlug?: string) {
    setAuctionCategory('materials');
    setAhFocusSlug(null);
    setAhFocusQty(null);
    setAhSellSlug(itemSlug || OPEN_SELL_INTENT);
    switchSection('auction', { resetScroll: true });
  }

  function handleInspectCard(cardId: number) {
    if (onInspectCard) {
      onInspectCard(cardId);
      return;
    }
    setInspectedCardId(cardId);
  }

  function handleNavigateExternal(path: string) {
    onClose();
    navigate(path);
  }

  const clearAhIntent = useCallback(() => {
    setAhFocusSlug(null);
    setAhFocusQty(null);
    setAhSellSlug(null);
  }, []);

  return (
    <>
      <Modal
        modalKey="TwinkleSatchel"
        isOpen={isOpen}
        size="xl"
        modalLevel={modalLevel}
        bodyPadding={0}
        bodyClassName={modalBodyCls}
        title="Twinkle Trade"
        onClose={inspectedCardId ? () => {} : onClose}
        footer={
          <div className={footerRowCls}>
            <div className={footerBalancesCls}>
              <span className="footer-stat">
                <Icon icon="coins" style={{ color: '#d97706' }} />
                <strong>{addCommasToNumber(twinkleCoins)}</strong> Coins
              </span>
              <span className="footer-sep" aria-hidden="true">
                ·
              </span>
              <span className="footer-stat">
                <img
                  src={getSatchelIconUri('ink_dust')}
                  alt=""
                  className="footer-icon"
                />
                <strong>
                  {addCommasToNumber(data?.satchel?.inkDustBalance ?? 0)}
                </strong>{' '}
                Ink Dust
              </span>
            </div>
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        }
      >
        <div ref={shellRef} className={modalShellCls}>
          <div
            className={primaryTabBarCls}
            role="tablist"
            aria-label="Trade sections"
            data-twinkle-guide="satchel-entry"
            onKeyDown={handleTabKeyDown}
          >
            <button
              ref={auctionTabRef}
              id="trade-tab-auction"
              type="button"
              role="tab"
              tabIndex={section === 'auction' ? 0 : -1}
              aria-selected={section === 'auction'}
              aria-controls="trade-panel-auction"
              data-twinkle-guide="auction-house-tab"
              className={cx(
                primaryTabBtnCls,
                section === 'auction' && primaryTabActiveCls
              )}
              onClick={() => switchSection('auction')}
            >
              <Icon icon="shopping-bag" />
              <span className="tab-label-long">Auction House</span>
              <span className="tab-label-short">Auction</span>
            </button>

            <button
              ref={satchelTabRef}
              id="trade-tab-satchel"
              type="button"
              role="tab"
              tabIndex={section === 'satchel' ? 0 : -1}
              aria-selected={section === 'satchel'}
              aria-controls="trade-panel-satchel"
              className={cx(
                primaryTabBtnCls,
                section === 'satchel' && primaryTabActiveCls
              )}
              onClick={() => switchSection('satchel')}
            >
              <Icon icon="briefcase" />
              <span>Satchel</span>
              <span className="tab-badge">
                {data?.satchel?.totalStacks ?? 0}
              </span>
            </button>

            <button
              ref={myTradesTabRef}
              id="trade-tab-mine"
              type="button"
              role="tab"
              tabIndex={section === 'my_trades' ? 0 : -1}
              aria-selected={section === 'my_trades'}
              aria-controls="trade-panel-mine"
              className={cx(
                primaryTabBtnCls,
                section === 'my_trades' && primaryTabActiveCls
              )}
              onClick={() => switchSection('my_trades')}
            >
              <Icon icon="exchange-alt" />
              <span className="tab-label-long">My Trades &amp; Bids</span>
              <span className="tab-label-short">My Trades</span>
            </button>
          </div>

          {section === 'auction' ? (
            <div
              id="trade-panel-auction"
              role="tabpanel"
              aria-labelledby="trade-tab-auction"
            >
              <AuctionHousePanel
                category={auctionCategory}
                onChangeCategory={setAuctionCategory}
                satchelItems={items}
                initialFocusSlug={ahFocusSlug}
                initialFocusQty={ahFocusQty}
                initialSellSlug={
                  ahSellSlug === OPEN_SELL_INTENT
                    ? items.find((i) => i.tradable && i.availableQuantity > 0)
                        ?.itemSlug || OPEN_SELL_INTENT
                    : ahSellSlug
                }
                onClearInitialIntent={clearAhIntent}
                onMutated={refresh}
                onOpenMyTrades={() => switchSection('my_trades')}
                onInspectCard={handleInspectCard}
                onNavigateExternal={handleNavigateExternal}
                onSatchelUpdated={handleSatchelSnapshot}
              />
            </div>
          ) : section === 'my_trades' ? (
            <div
              id="trade-panel-mine"
              role="tabpanel"
              aria-labelledby="trade-tab-mine"
            >
              <MyTradesPanel
                refreshVersion={myTradesRefreshVersion}
                onMutated={refresh}
                onGoSellMaterial={() => jumpToSellOnAH()}
                onInspectCard={handleInspectCard}
                onBrowseMarket={(itemSlug) => jumpToBuyOnAH(itemSlug, 1)}
              />
            </div>
          ) : (
            <div
              id="trade-panel-satchel"
              role="tabpanel"
              aria-labelledby="trade-tab-satchel"
              className={satchelViewCls}
            >
              <div className={satchelSubRowCls}>
                <div
                  className={satchelSubToggleCls}
                  role="tablist"
                  aria-label="Satchel views"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={satchelSub === 'bag'}
                    data-twinkle-guide={
                      satchelSub === 'bag' ? 'satchel-materials' : undefined
                    }
                    className={cx(
                      subPillCls,
                      satchelSub === 'bag' && subPillActiveCls
                    )}
                    onClick={() => setSatchelSub('bag')}
                  >
                    <Icon icon="briefcase" />
                    <span>My Bag</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={satchelSub === 'forge'}
                    data-twinkle-guide={
                      satchelSub === 'forge' ? 'forge-recipes' : undefined
                    }
                    className={cx(
                      subPillCls,
                      satchelSub === 'forge' && subPillActiveCls
                    )}
                    onClick={() => setSatchelSub('forge')}
                  >
                    <Icon icon="hammer" />
                    <span>Forge Bench</span>
                    {readyRecipeCount > 0 && (
                      <span className="ready-pill">
                        {readyRecipeCount} ready
                      </span>
                    )}
                  </button>
                </div>
                {(data?.satchel?.totalEscrowed ?? 0) > 0 && (
                  <span className={escrowSummaryCls}>
                    <Icon icon="lock" /> {data?.satchel?.totalEscrowed} escrowed
                    in trades
                  </span>
                )}
              </div>

              {loading ? (
                <div style={{ padding: '3.5rem 0' }}>
                  <Loading text="Opening your Satchel..." />
                </div>
              ) : loadError ? (
                <div className={errorBannerCls} role="alert">
                  <span>{loadError}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    style={{ flexShrink: 0 }}
                    onClick={() => void refresh()}
                  >
                    Retry
                  </Button>
                </div>
              ) : satchelSub === 'forge' && data ? (
                <ForgeBench
                  forgeState={data}
                  initialRecipeSlug={forgeRecipeSlug}
                  onForged={refresh}
                  onInspectCard={handleInspectCard}
                  onSelectMaterial={jumpToMaterial}
                  onBuyMaterialOnAH={jumpToBuyOnAH}
                  onOpenMyCards={() => handleNavigateExternal(myCardsPath)}
                />
              ) : (
                <>
                  <div className={filterRowCls}>
                    <div className={filterPillsCls}>
                      {CATEGORY_TABS.map((t) => (
                        <button
                          key={t.key}
                          type="button"
                          aria-pressed={category === t.key}
                          className={cx(
                            filterPillCls,
                            category === t.key && filterPillActiveCls
                          )}
                          onClick={() => setCategory(t.key)}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                    <input
                      type="search"
                      className={searchInputCls}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Filter materials..."
                      aria-label="Filter satchel materials"
                    />
                  </div>

                  {statusNotice && (
                    <div className={successNoticeCls} role="status">
                      {statusNotice}
                    </div>
                  )}
                  {actionError && (
                    <div className={errorBannerCls} role="alert">
                      {actionError}
                    </div>
                  )}

                  {items.length === 0 ? (
                    <div className={emptySatchelCls}>
                      <img
                        src={getSatchelIconUri('chest')}
                        alt=""
                        className="empty-chest"
                      />
                      <h4>Your Satchel is ready for adventure</h4>
                      <p>
                        Win Word Battles, defeat Arena Bosses, distill AI Cards,
                        or buy materials on the Auction House to craft Word
                        Battle Black AI Cards!
                      </p>
                      <button
                        type="button"
                        className={ahActionPrimaryCls}
                        style={{ width: 'auto', marginTop: '0.6rem' }}
                        onClick={() => switchSection('auction')}
                      >
                        <Icon icon="shopping-bag" />
                        <span>Browse Auction House</span>
                      </button>
                    </div>
                  ) : (
                    <div className={satchelGridLayoutCls}>
                      <div className={gridPanelCls}>
                        {filteredItems.length === 0 ? (
                          <div className={emptyFilterCls}>
                            No materials match that filter.
                          </div>
                        ) : (
                          <div className={itemGridCls}>
                            {filteredItems.map((item) => {
                              const meta = getSatchelRarityLightMeta(
                                item.rarity
                              );
                              const active =
                                selectedItem?.itemSlug === item.itemSlug;
                              return (
                                <button
                                  key={item.itemSlug}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => {
                                    setSelectedSlug(item.itemSlug);
                                    setDisenchantQty(1);
                                    setActionError('');
                                    setStatusNotice('');
                                    if (
                                      typeof window !== 'undefined' &&
                                      window.innerWidth <= 860
                                    ) {
                                      requestAnimationFrame(() =>
                                        inspectorRef.current?.scrollIntoView({
                                          behavior: 'smooth',
                                          block: 'start'
                                        })
                                      );
                                    }
                                  }}
                                  className={cx(
                                    gridSlotCls,
                                    active && gridSlotActiveCls
                                  )}
                                  style={{
                                    borderColor: active ? '#2563eb' : meta.border
                                  }}
                                  aria-label={`${item.name}, quantity ${item.quantity}${
                                    item.lockedQuantity > 0
                                      ? `, ${item.lockedQuantity} escrowed`
                                      : ''
                                  }`}
                                >
                                  <div className="slot-top-bar">
                                    {item.lockedQuantity > 0 ? (
                                      <span
                                        className="slot-escrow"
                                        title={`${item.lockedQuantity} escrowed in open trade`}
                                      >
                                        <Icon icon="lock" />{' '}
                                        {item.lockedQuantity}
                                      </span>
                                    ) : (
                                      <span />
                                    )}
                                    <span
                                      className="slot-qty"
                                      style={{ color: meta.color }}
                                    >
                                      ×{item.quantity}
                                    </span>
                                  </div>
                                  <div
                                    className="slot-art-box"
                                    style={{ background: meta.bg }}
                                  >
                                    <img
                                      src={getSatchelIconUri(item.iconKey)}
                                      alt=""
                                      className="slot-art"
                                    />
                                  </div>
                                  <span className="slot-label">{item.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {selectedItem && (
                        <div ref={inspectorRef} className={inspectorCls}>
                          {(() => {
                            const meta = getSatchelRarityLightMeta(
                              selectedItem.rarity
                            );
                            const canDisenchant =
                              Boolean(selectedItem.disenchantIntoSlug) &&
                              selectedItem.disenchantQty > 0 &&
                              selectedItem.availableQuantity > 0;
                            const maxDisenchant =
                              selectedItem.availableQuantity;
                            return (
                              <>
                                <div className="insp-head">
                                  <div
                                    className="insp-icon-frame"
                                    style={{
                                      borderColor: meta.border,
                                      background: meta.bg
                                    }}
                                  >
                                    <img
                                      src={getSatchelIconUri(
                                        selectedItem.iconKey
                                      )}
                                      alt=""
                                      className="insp-icon"
                                    />
                                  </div>
                                  <div className="insp-titles">
                                    <h4 style={{ color: '#0f172a' }}>
                                      {selectedItem.name}
                                    </h4>
                                    <div className="insp-badges">
                                      <span
                                        className="insp-badge"
                                        style={{
                                          color: meta.color,
                                          background: meta.badgeBg
                                        }}
                                      >
                                        {meta.label}
                                      </span>
                                      <span
                                        className={cx(
                                          'insp-badge',
                                          selectedItem.tradable
                                            ? 'tradable'
                                            : 'soulbound'
                                        )}
                                      >
                                        {selectedItem.tradable
                                          ? 'Tradable'
                                          : 'Soulbound'}
                                      </span>
                                      {selectedItem.lockedQuantity > 0 && (
                                        <span className="insp-badge escrow">
                                          {selectedItem.lockedQuantity} Escrowed
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="insp-counts">
                                  <span>
                                    Held:{' '}
                                    <strong>
                                      {selectedItem.quantity}
                                      {selectedItem.stackCap != null
                                        ? ` / ${selectedItem.stackCap}`
                                        : ''}
                                    </strong>
                                  </span>
                                  <span>
                                    Available:{' '}
                                    <strong>
                                      {selectedItem.availableQuantity}
                                    </strong>
                                  </span>
                                </div>

                                <p className="insp-flavor">
                                  {selectedItem.flavorText}
                                </p>

                                {selectedItem.tradable && (
                                  <div className={ahQuickActionsCls}>
                                    {selectedItem.availableQuantity > 0 &&
                                      (topBidBySlug[selectedItem.itemSlug] ? (
                                        <button
                                          type="button"
                                          className={ahActionInstantCls}
                                          onClick={() =>
                                            jumpToSellOnAH(selectedItem.itemSlug)
                                          }
                                        >
                                          <Icon icon="bolt" />
                                          <span>
                                            Instant Sell ·{' '}
                                            {addCommasToNumber(
                                              topBidBySlug[selectedItem.itemSlug]
                                            )}{' '}
                                            ea
                                          </span>
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          className={ahActionPrimaryCls}
                                          onClick={() =>
                                            jumpToSellOnAH(selectedItem.itemSlug)
                                          }
                                        >
                                          <Icon icon="tag" />
                                          <span>Sell on Market</span>
                                        </button>
                                      ))}
                                    <button
                                      type="button"
                                      className={ahActionSecondaryCls}
                                      onClick={() =>
                                        jumpToBuyOnAH(selectedItem.itemSlug, 1)
                                      }
                                    >
                                      <Icon icon="shopping-bag" />
                                      <span>Buy in Trade</span>
                                    </button>
                                  </div>
                                )}

                                {isDistilledEssenceSlug(
                                  selectedItem.itemSlug
                                ) && (
                                  <div className="insp-source-card">
                                    <div className="insp-source-title">
                                      <Icon icon="wand-magic-sparkles" />
                                      <span>How to Distill</span>
                                    </div>
                                    <p className="insp-source-text">
                                      {
                                        DISTILLED_ESSENCE_GUIDES[
                                          selectedItem.itemSlug
                                        ].detailRule
                                      }
                                    </p>
                                    <button
                                      type="button"
                                      className="insp-source-btn"
                                      onClick={() =>
                                        handleNavigateExternal(myCardsPath)
                                      }
                                    >
                                      Open My AI Cards →
                                    </button>
                                  </div>
                                )}

                                {typeof selectedItem.visualMeta
                                  ?.craftedByRecipe === 'string' &&
                                  data?.recipes?.some(
                                    (r) =>
                                      r.slug ===
                                      selectedItem.visualMeta?.craftedByRecipe
                                  ) && (
                                    <button
                                      type="button"
                                      className="insp-craft-jump"
                                      onClick={() =>
                                        jumpToRecipe(
                                          String(
                                            selectedItem.visualMeta
                                              ?.craftedByRecipe
                                          )
                                        )
                                      }
                                    >
                                      <Icon icon="hammer" />
                                      <span>
                                        Craft more {selectedItem.name} in Forge
                                        →
                                      </span>
                                    </button>
                                  )}

                                <div className="insp-recipes">
                                  {selectedItem.usedInRecipes.length > 0 ? (
                                    <MaterialRecipeInspector
                                      focusSlug={selectedItem.itemSlug}
                                      focusName={selectedItem.name}
                                      recipes={catalogRecipes}
                                      ownedBySlug={ownedBySlug}
                                      mode="view"
                                      headingNote="vs. your Satchel"
                                      onSelectRecipe={jumpToRecipe}
                                    />
                                  ) : (
                                    <div className="insp-sec-title">
                                      Crafting &amp; Collection
                                    </div>
                                  )}
                                  {(selectedItem.dropSources?.length ?? 0) > 0 && (
                                    <MaterialFacts
                                      dropSources={selectedItem.dropSources}
                                      hideDisenchant
                                    />
                                  )}
                                  <p className="insp-open-hint">
                                    {selectedItem.tradable
                                      ? 'Craft with this in the Forge, sell it on the Auction House, or trade with friends.'
                                      : 'Soulbound — kept safely in your Twinkle Satchel.'}
                                  </p>
                                </div>

                                {selectedItem.disenchantIntoSlug &&
                                  selectedItem.disenchantQty > 0 && (
                                    <div className="disenchant-box">
                                      <div className="dis-top">
                                        <span>
                                          Disenchant into{' '}
                                          {selectedItem.disenchantIntoName ||
                                            'Ink Dust'}
                                        </span>
                                        <span className="dis-yield">
                                          +
                                          {disenchantQty *
                                            selectedItem.disenchantQty}{' '}
                                          {selectedItem.disenchantIntoName ||
                                            'Ink Dust'}
                                        </span>
                                      </div>
                                      <div className="dis-controls">
                                        <button
                                          type="button"
                                          className="step-btn"
                                          disabled={
                                            disenchantQty <= 1 || disenchanting
                                          }
                                          onClick={() =>
                                            setDisenchantQty((q) =>
                                              Math.max(1, q - 1)
                                            )
                                          }
                                          aria-label="Decrease quantity"
                                        >
                                          −
                                        </button>
                                        <input
                                          type="number"
                                          min={1}
                                          max={Math.max(1, maxDisenchant)}
                                          value={disenchantQty}
                                          disabled={
                                            disenchanting || !canDisenchant
                                          }
                                          onFocus={(e) =>
                                            e.currentTarget.select()
                                          }
                                          onChange={(e) => {
                                            const val = Math.floor(
                                              Number(e.target.value) || 1
                                            );
                                            setDisenchantQty(
                                              Math.max(
                                                1,
                                                Math.min(
                                                  Math.max(1, maxDisenchant),
                                                  val
                                                )
                                              )
                                            );
                                          }}
                                          aria-label="Quantity to disenchant"
                                        />
                                        <button
                                          type="button"
                                          className="step-btn"
                                          disabled={
                                            disenchantQty >= maxDisenchant ||
                                            disenchanting
                                          }
                                          onClick={() =>
                                            setDisenchantQty((q) =>
                                              Math.min(maxDisenchant, q + 1)
                                            )
                                          }
                                          aria-label="Increase quantity"
                                        >
                                          +
                                        </button>
                                        <button
                                          type="button"
                                          className="max-btn"
                                          disabled={
                                            !canDisenchant || disenchanting
                                          }
                                          onClick={() =>
                                            setDisenchantQty(maxDisenchant)
                                          }
                                        >
                                          Max
                                        </button>
                                      </div>
                                      <Button
                                        color="purple"
                                        variant="solid"
                                        loading={disenchanting}
                                        disabled={
                                          !canDisenchant || disenchanting
                                        }
                                        onClick={handleDisenchant}
                                        style={{
                                          width: '100%',
                                          justifyContent: 'center'
                                        }}
                                      >
                                        <Icon icon="wand-magic-sparkles" />
                                        <span style={{ marginLeft: '0.6rem' }}>
                                          Disenchant {disenchantQty}×
                                        </span>
                                      </Button>
                                    </div>
                                  )}
                              </>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </Modal>

      {inspectedCardId && (
        <AICardModal
          modalOverModal
          cardId={inspectedCardId}
          onHide={() => {
            setInspectedCardId(null);
            if (section === 'my_trades') {
              setMyTradesRefreshVersion((v) => v + 1);
            }
          }}
        />
      )}
    </>
  );
}

const modalBodyCls = css`
  background: #f5f7fa;
  border-top: 1px solid #e2e8f0;
  border-bottom: 1px solid #e2e8f0;
`;

const modalShellCls = css`
  width: 100%;
  min-height: 100%;
  background: #f5f7fa;
  color: #0f172a;
  padding: 1.4rem 1.4rem 2.2rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  min-width: 0;
  @media (max-width: 600px) {
    padding: 1rem 0.9rem 2rem;
  }
`;

const primaryTabBarCls = css`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  border-bottom: 1px solid #e2e8f0;
  padding-bottom: 1rem;
  @media (max-width: 600px) {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.45rem;
  }
`;

const primaryTabBtnCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;

  .tab-label-short {
    display: none;
  }
  @media (max-width: 600px) {
    font-size: 13px;
    padding: 0 6px;
    gap: 4px;
    .tab-label-long {
      display: none;
    }
    .tab-label-short {
      display: inline;
    }
  }

  &:hover {
    border-color: #94a3b8;
    color: #0f172a;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
  .tab-badge {
    font-size: 12px;
    font-weight: 800;
    padding: 1px 7px;
    border-radius: 999px;
    background: #f1f5f9;
    color: #334155;
  }
`;

const primaryTabActiveCls = css`
  background: var(--tw-accent, #2563eb);
  border-color: var(--tw-accent, #2563eb);
  color: var(--tw-accent-fg, #ffffff);
  &:hover {
    background: var(--tw-accent-hover, #1d4ed8);
    border-color: var(--tw-accent-hover, #1d4ed8);
    color: var(--tw-accent-fg, #ffffff);
  }
  .tab-badge {
    background: rgba(255, 255, 255, 0.92);
    color: var(--tw-accent-ink, #1d4ed8);
  }
`;

const satchelSubRowCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
`;

const satchelSubToggleCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
`;

const subPillCls = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  &:hover {
    border-color: #94a3b8;
    color: #0f172a;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
  .ready-pill {
    font-size: 12px;
    font-weight: 800;
    padding: 2px 7px;
    border-radius: 999px;
    background: #dcfce7;
    color: #15803d;
  }
`;

const subPillActiveCls = css`
  background: #0f172a;
  border-color: #0f172a;
  color: #ffffff;
  &:hover {
    background: #1e293b;
    border-color: #1e293b;
    color: #ffffff;
  }
  .ready-pill {
    background: #22c55e;
    color: #ffffff;
  }
`;

const escrowSummaryCls = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
  color: #7e22ce;
  background: #faf5ff;
  border: 1px solid #d8b4fe;
  border-radius: 999px;
  padding: 4px 10px;
`;

const satchelViewCls = css`
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
`;

const filterRowCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  flex-wrap: wrap;
`;

const filterPillsCls = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  min-width: 0;
  max-width: 100%;
`;

const filterPillCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #475569;
  border-radius: 999px;
  min-height: 38px;
  min-width: 44px;
  padding: 0.35rem 0.85rem;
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
  &:hover {
    border-color: #94a3b8;
    color: #0f172a;
  }
`;

const filterPillActiveCls = css`
  background: #eff6ff;
  border-color: #2563eb;
  color: #1d4ed8;
`;

const searchInputCls = css`
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  color: #0f172a;
  min-height: 44px;
  padding: 0.55rem 0.9rem;
  font-size: 14px;
  line-height: 1.3;
  flex: 1 1 180px;
  max-width: 260px;
  &::placeholder {
    color: #64748b;
  }
  @media (max-width: 767px) {
    font-size: 16px;
    max-width: 100%;
    width: 100%;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 1px;
    border-color: #2563eb;
  }
`;

const satchelGridLayoutCls = css`
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
  @media (max-width: 860px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const gridPanelCls = css`
  min-width: 0;
`;

const itemGridCls = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(122px, 1fr));
  gap: 0.75rem;
`;

const gridSlotCls = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 0.5rem;
  padding: 0.65rem 0.65rem 0.8rem;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #0f172a;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  transition: transform 120ms ease, border-color 140ms ease;

  &:hover {
    transform: translateY(-2px);
    border-color: #94a3b8;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
  .slot-top-bar {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  .slot-escrow {
    color: #7e22ce;
    font-size: 12px;
  }
  .slot-art-box {
    width: 50px;
    height: 50px;
    border-radius: 10px;
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }
  .slot-art {
    width: 34px;
    height: 34px;
    image-rendering: pixelated;
  }
  .slot-label {
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
    text-align: center;
    line-height: 1.25;
    min-height: 2.5em;
    display: flex;
    align-items: center;
    justify-content: center;
  }
`;

const gridSlotActiveCls = css`
  box-shadow: 0 0 0 2px #2563eb;
`;

const inspectorCls = css`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  min-width: 0;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
  scroll-margin: 1.2rem 0;

  .insp-head {
    display: flex;
    align-items: center;
    gap: 0.9rem;
  }
  .insp-icon-frame {
    width: 56px;
    height: 56px;
    border-radius: 12px;
    border: 1px solid;
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }
  .insp-icon {
    width: 38px;
    height: 38px;
    image-rendering: pixelated;
  }
  .insp-titles {
    min-width: 0;
    h4 {
      margin: 0 0 5px;
      font-size: 17px;
      font-weight: 800;
      line-height: 1.2;
    }
  }
  .insp-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  .insp-badge {
    font-size: 12px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
  }
  .insp-badge.tradable {
    background: #dcfce7;
    color: #15803d;
  }
  .insp-badge.soulbound {
    background: #f1f5f9;
    color: #475569;
  }
  .insp-badge.escrow {
    background: #f3e8ff;
    color: #7e22ce;
  }
  .insp-counts {
    display: flex;
    align-items: center;
    gap: 14px;
    font-size: 14px;
    color: #475569;
    padding: 8px 10px;
    border-radius: 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    strong {
      color: #0f172a;
    }
  }
  .insp-flavor {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
    color: #475569;
  }
  .insp-source-card {
    background: #faf5ff;
    border: 1px solid #d8b4fe;
    border-radius: 10px;
    padding: 0.85rem 0.95rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .insp-source-title {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 800;
    color: #7e22ce;
  }
  .insp-source-text {
    margin: 0;
    font-size: 13px;
    color: #581c87;
    line-height: 1.45;
  }
  .insp-source-btn {
    align-self: flex-start;
    min-height: 44px;
    padding: 0 12px;
    border-radius: 8px;
    border: 1px solid #a855f7;
    background: #ffffff;
    color: #7e22ce;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    &:hover {
      background: #f3e8ff;
    }
  }
  .insp-craft-jump {
    width: 100%;
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 0 12px;
    border-radius: 10px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #0f172a;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    &:hover {
      border-color: #2563eb;
      color: #1d4ed8;
    }
  }
  .insp-recipes {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .insp-sec-title {
    font-size: 12px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #64748b;
  }
  .insp-open-hint {
    margin: 2px 0 0;
    font-size: 13px;
    color: #64748b;
  }
  .disenchant-box {
    border-top: 1px solid #e2e8f0;
    padding-top: 0.9rem;
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
  }
  .dis-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    color: #334155;
    font-weight: 700;
  }
  .dis-yield {
    color: #7e22ce;
    font-weight: 800;
  }
  .dis-controls {
    display: flex;
    align-items: center;
    gap: 6px;
    input {
      flex: 1;
      min-width: 0;
      min-height: 44px;
      text-align: center;
      border-radius: 9px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      font-size: 14px;
      font-weight: 700;
      @media (max-width: 767px) {
        font-size: 16px;
      }
    }
  }
  .step-btn,
  .max-btn {
    min-width: 44px;
    min-height: 44px;
    padding: 0 10px;
    border-radius: 9px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #0f172a;
    font-size: 14px;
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
  }
`;

const ahQuickActionsCls = css`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 0.6rem;
`;

const ahActionPrimaryCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid #2563eb;
  background: #2563eb;
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  &:hover {
    background: #1d4ed8;
    border-color: #1d4ed8;
  }
`;

const ahActionInstantCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid #15803d;
  background: #16a34a;
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  &:hover {
    background: #15803d;
  }
  &:focus-visible {
    outline: 2px solid #16a34a;
    outline-offset: 2px;
  }
`;

const ahActionSecondaryCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #1e293b;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  &:hover {
    background: #f8fafc;
    border-color: #94a3b8;
  }
`;

const emptySatchelCls = css`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 2.5rem 1.5rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.7rem;
  .empty-chest {
    width: 56px;
    height: 56px;
    image-rendering: pixelated;
  }
  h4 {
    margin: 0;
    font-size: 17px;
    font-weight: 800;
    color: #0f172a;
  }
  p {
    margin: 0;
    max-width: 440px;
    font-size: 14px;
    line-height: 1.5;
    color: #475569;
  }
`;

const emptyFilterCls = css`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 20px;
  text-align: center;
  color: #64748b;
  font-size: 14px;
`;

const successNoticeCls = css`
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

const footerRowCls = css`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
`;

const footerBalancesCls = css`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 14px;
  color: #334155;
  font-variant-numeric: tabular-nums;
  .footer-stat {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    strong {
      color: #0f172a;
    }
  }
  .footer-sep {
    color: #cbd5e1;
  }
  .footer-icon {
    width: 18px;
    height: 18px;
    image-rendering: pixelated;
  }
`;
