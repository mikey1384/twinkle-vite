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
import {
  DISTILLED_ESSENCE_GUIDES,
  isDistilledEssenceSlug
} from '~/helpers/aiCardDistillation';
import { getSatchelIconUri, getSatchelRarityMeta } from './itemArt';
import ForgeBench from './ForgeBench';
import type { ForgeStatePayload, SatchelItem } from './types';

type SatchelTab = 'satchel' | 'forge';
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

export default function SatchelModal({
  isOpen,
  initialTab = 'satchel',
  initialRecipeSlug,
  modalLevel,
  onClose,
  onInspectCard
}: {
  isOpen: boolean;
  initialTab?: SatchelTab;
  initialRecipeSlug?: string | null;
  modalLevel?: number;
  onClose: () => void;
  onInspectCard?: (cardId: number) => void;
}) {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const username = useKeyContext((v) => v.myState.username);
  const myCardsPath = username
    ? `/ai-cards?search[owner]=${encodeURIComponent(username)}`
    : '/ai-cards';
  const loadForgeState = useAppContext((v) => v.requestHelpers.loadForgeState);
  const disenchantMaterial = useAppContext(
    (v) => v.requestHelpers.disenchantMaterial
  );

  const shellRef = useRef<HTMLDivElement>(null);
  const inspectorRef = useRef<HTMLDivElement>(null);
  const satchelTabRef = useRef<HTMLButtonElement>(null);
  const forgeTabRef = useRef<HTMLButtonElement>(null);
  const pendingInspectorScrollRef = useRef(false);
  const [tab, setTab] = useState<SatchelTab>(initialTab);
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

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setForgeRecipeSlug(initialRecipeSlug ?? null);
      setStatusNotice('');
      setActionError('');
    }
  }, [isOpen, initialTab, initialRecipeSlug]);

  const refresh = useCallback(async () => {
    try {
      setLoadError('');
      const payload: ForgeStatePayload = await loadForgeState();
      setData(payload);
    } catch (err: any) {
      setLoadError(
        err?.response?.data?.error ||
          'Could not load your Satchel. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [loadForgeState]);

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

  const items = useMemo(() => data?.satchel?.items || [], [data]);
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
    if (!selectedItem || disenchanting) return;
    if (
      !selectedItem.disenchantIntoSlug ||
      selectedItem.disenchantQty <= 0 ||
      selectedItem.availableQuantity < disenchantQty
    ) {
      return;
    }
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
        err?.response?.data?.error ||
          'Could not disenchant right now. Please try again.'
      );
    } finally {
      setDisenchanting(false);
    }
  }

  useEffect(() => {
    if (!pendingInspectorScrollRef.current || tab !== 'satchel') return;
    pendingInspectorScrollRef.current = false;
    const isNarrow =
      typeof window !== 'undefined' && window.innerWidth <= 767;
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
  }, [tab, selectedSlug, items.length]);

  function resetBodyScroll() {
    if (shellRef.current?.parentElement) {
      shellRef.current.parentElement.scrollTop = 0;
    }
  }

  function switchTab(next: SatchelTab, { resetScroll = true } = {}) {
    setTab(next);
    setStatusNotice('');
    setActionError('');
    if (resetScroll) {
      setForgeRecipeSlug(null);
      pendingInspectorScrollRef.current = false;
      resetBodyScroll();
    }
  }

  function handleTabKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next: SatchelTab = tab === 'satchel' ? 'forge' : 'satchel';
      switchTab(next);
      (next === 'satchel' ? satchelTabRef : forgeTabRef).current?.focus();
    }
  }

  function jumpToRecipe(recipeSlug: string) {
    setForgeRecipeSlug(recipeSlug);
    const isNarrow =
      typeof window !== 'undefined' && window.innerWidth <= 767;
    switchTab('forge', { resetScroll: false });
    if (!isNarrow) {
      resetBodyScroll();
    }
  }

  function jumpToMaterial(itemSlug: string) {
    setSelectedSlug(itemSlug);
    setCategory('all');
    setSearch('');
    pendingInspectorScrollRef.current = true;
    switchTab('satchel', { resetScroll: false });
  }

  function handleInspectCard(cardId: number) {
    if (onInspectCard) {
      onInspectCard(cardId);
      return;
    }
    setInspectedCardId(cardId);
  }

  return (
    <>
      <Modal
        modalKey="TwinkleSatchel"
        isOpen={isOpen}
        size="xl"
        modalLevel={modalLevel}
        bodyPadding={0}
        bodyClassName={modalBodyCls}
        title="Twinkle Satchel & Forge"
        onClose={inspectedCardId ? () => {} : onClose}
        footer={
          <div className={footerRowCls}>
            <span className="footer-dust">
              <span className="footer-icon-socket">
                <img
                  src={getSatchelIconUri('ink_dust')}
                  alt=""
                  className="footer-icon"
                />
              </span>
              <strong>
                {(data?.satchel?.inkDustBalance ?? 0).toLocaleString('en-US')}
              </strong>{' '}
              Ink Dust available
            </span>
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        }
      >
        <div ref={shellRef} className={modalShellCls}>
          <div
            className={tabBarCls}
            role="tablist"
            aria-label="Satchel views"
            onKeyDown={handleTabKeyDown}
          >
            <button
              ref={satchelTabRef}
              id="satchel-tab-bag"
              type="button"
              role="tab"
              tabIndex={tab === 'satchel' ? 0 : -1}
              aria-selected={tab === 'satchel'}
              aria-controls="satchel-panel-bag"
              className={cx(tabBtnCls, tab === 'satchel' && tabBtnActiveCls)}
              onClick={() => switchTab('satchel')}
            >
              <Icon icon="briefcase" />
              <span>Satchel</span>
              <span className="tab-count">
                {data?.satchel?.totalStacks ?? 0}
              </span>
            </button>
            <button
              ref={forgeTabRef}
              id="satchel-tab-forge"
              type="button"
              role="tab"
              tabIndex={tab === 'forge' ? 0 : -1}
              aria-selected={tab === 'forge'}
              aria-controls="satchel-panel-forge"
              className={cx(tabBtnCls, tab === 'forge' && tabBtnActiveCls)}
              onClick={() => switchTab('forge')}
            >
              <Icon icon="hammer" />
              <span>Forge Bench</span>
              {readyRecipeCount > 0 && (
                <span className="tab-count ready">
                  {readyRecipeCount} ready
                </span>
              )}
            </button>
            {(data?.satchel?.totalEscrowed ?? 0) > 0 && (
              <span className={escrowSummaryCls}>
                <Icon icon="lock" /> {data?.satchel?.totalEscrowed} escrowed in
                open trades
              </span>
            )}
          </div>

          {loading ? (
            <div style={{ padding: '4rem 0' }}>
              <Loading text="Opening your Satchel..." />
            </div>
          ) : loadError ? (
            <div className={errorBannerCls} role="alert">
              <span>{loadError}</span>
              <Button
                variant="outline"
                color="whitePurple"
                size="sm"
                style={{ flexShrink: 0 }}
                onClick={() => void refresh()}
              >
                Retry
              </Button>
            </div>
          ) : tab === 'forge' && data ? (
            <div
              id="satchel-panel-forge"
              role="tabpanel"
              aria-labelledby="satchel-tab-forge"
            >
              <ForgeBench
                forgeState={data}
                initialRecipeSlug={forgeRecipeSlug}
                onForged={refresh}
                onInspectCard={handleInspectCard}
                onSelectMaterial={jumpToMaterial}
                onOpenMyCards={() => {
                  onClose();
                  navigate(myCardsPath);
                }}
              />
            </div>
          ) : (
            <div
              id="satchel-panel-bag"
              role="tabpanel"
              aria-labelledby="satchel-tab-bag"
              className={satchelViewCls}
            >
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
                    Win Word Battles, defeat Arena Bosses, or distill eligible
                    AI Cards to collect Ink Dust, Shards, Boss Cores, and Relics—then
                    forge Word Battle Black AI Cards or trade materials with friends!
                  </p>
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
                          const meta = getSatchelRarityMeta(item.rarity);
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
                                  window.innerWidth <= 767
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
                                borderColor: active ? meta.color : meta.border,
                                background: meta.bg,
                                ['--slot-glow' as any]: meta.glow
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
                                    <Icon icon="lock" /> {item.lockedQuantity}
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
                              <img
                                src={getSatchelIconUri(item.iconKey)}
                                alt=""
                                className="slot-art"
                              />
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
                        const meta = getSatchelRarityMeta(selectedItem.rarity);
                        const canDisenchant =
                          Boolean(selectedItem.disenchantIntoSlug) &&
                          selectedItem.disenchantQty > 0 &&
                          selectedItem.availableQuantity > 0;
                        const maxDisenchant = selectedItem.availableQuantity;
                        return (
                          <>
                            <div className="insp-head">
                              <div
                                className="insp-icon-frame"
                                style={{
                                  borderColor: meta.color,
                                  background: meta.bg,
                                  boxShadow: `0 0 14px ${meta.glow}`
                                }}
                              >
                                <img
                                  src={getSatchelIconUri(selectedItem.iconKey)}
                                  alt=""
                                  className="insp-icon"
                                />
                              </div>
                              <div className="insp-titles">
                                <h4 style={{ color: meta.color }}>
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

                            {isDistilledEssenceSlug(selectedItem.itemSlug) && (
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
                                  onClick={() => {
                                    onClose();
                                    navigate(myCardsPath);
                                  }}
                                >
                                  Open My AI Cards →
                                </button>
                              </div>
                            )}

                            {typeof selectedItem.visualMeta?.craftedByRecipe ===
                              'string' &&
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
                                        selectedItem.visualMeta?.craftedByRecipe
                                      )
                                    )
                                  }
                                >
                                  <Icon icon="hammer" />
                                  <span>
                                    Craft more {selectedItem.name} in Forge →
                                  </span>
                                </button>
                              )}

                            <div className="insp-recipes">
                              <div className="insp-sec-title">
                                {selectedItem.usedInRecipes.length > 0
                                  ? `Used in ${selectedItem.usedInRecipes.length} known recipe${
                                      selectedItem.usedInRecipes.length === 1
                                        ? ''
                                        : 's'
                                    }`
                                  : 'Crafting & Collection'}
                              </div>
                              {selectedItem.usedInRecipes.length > 0 ? (
                                <div className="insp-recipe-list">
                                  {selectedItem.usedInRecipes.map((rec) => (
                                    <button
                                      key={rec.recipeSlug}
                                      type="button"
                                      className="insp-recipe-btn"
                                      onClick={() =>
                                        jumpToRecipe(rec.recipeSlug)
                                      }
                                    >
                                      <span>{rec.recipeName}</span>
                                      <span className="insp-rec-qty">
                                        needs {rec.requiredQty} →
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              ) : null}
                              <p className="insp-open-hint">
                                {selectedItem.tradable
                                  ? 'Craft with this now, trade it with friends, or save it for future recipes.'
                                  : 'Kept safely in your Twinkle Satchel.'}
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
                                      disabled={disenchanting || !canDisenchant}
                                      onFocus={(e) => e.currentTarget.select()}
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
                                      disabled={!canDisenchant || disenchanting}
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
                                    disabled={!canDisenchant || disenchanting}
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
            </div>
          )}
        </div>
      </Modal>

      {inspectedCardId && (
        <AICardModal
          modalOverModal
          cardId={inspectedCardId}
          onHide={() => setInspectedCardId(null)}
        />
      )}
    </>
  );
}

const modalBodyCls = css`
  background: #0f0b1a;
  color-scheme: dark;
  border-top: 1px solid #2b2248;
  border-bottom: 1px solid #2b2248;
`;

const modalShellCls = css`
  width: 100%;
  min-height: 100%;
  background: #0f0b1a;
  color: #f4f1ff;
  color-scheme: dark;
  padding: 1.4rem 1.4rem 2.2rem;
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  min-width: 0;
  @media (max-width: 600px) {
    padding: 1.1rem 1rem 2.2rem;
  }
`;

const tabBarCls = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.7rem;
  border-bottom: 1px solid #2b2248;
  padding-bottom: 0.9rem;
`;

const tabBtnCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 40px;
  padding: 0.65rem 1.15rem;
  border-radius: 9px;
  border: 1.5px solid #352a57;
  background: #171228;
  color: #c8c0e4;
  font-size: 1.35rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 140ms ease;

  &:hover {
    background: #21193d;
    color: #fff;
  }
  &:focus-visible {
    outline: 2px solid #ffd34d;
    outline-offset: 2px;
  }
  .tab-count {
    font-size: 1.1rem;
    font-weight: 800;
    padding: 0.1rem 0.55rem;
    border-radius: 999px;
    background: #2a204d;
    color: #ffe285;
  }
  .tab-count.ready {
    background: rgba(75, 227, 109, 0.2);
    color: #84f59f;
  }
`;

const tabBtnActiveCls = css`
  background: linear-gradient(180deg, #352669 0%, #231847 100%);
  border-color: #ffd34d;
  color: #ffffff;
  box-shadow: 0 0 14px rgba(255, 211, 77, 0.22);
`;

const escrowSummaryCls = css`
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 1.15rem;
  font-weight: 700;
  color: #dfbcff;
  background: rgba(194, 123, 255, 0.16);
  border: 1px solid rgba(194, 123, 255, 0.4);
  border-radius: 999px;
  padding: 0.35rem 0.8rem;
`;

const satchelViewCls = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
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
`;

const filterPillCls = css`
  border: 1px solid #352a57;
  background: #171228;
  color: #c2b9e0;
  border-radius: 999px;
  min-height: 34px;
  padding: 0.4rem 0.85rem;
  font-size: 1.15rem;
  font-weight: 700;
  cursor: pointer;
  @media (max-width: 767px) {
    min-height: 36px;
  }
  &:hover {
    border-color: #6b58a6;
    color: #fff;
  }
  &:focus-visible {
    outline: 2px solid #ffd34d;
    outline-offset: 2px;
  }
`;

const filterPillActiveCls = css`
  background: #2f235c;
  border-color: #ffd34d;
  color: #ffe799;
`;

const searchInputCls = css`
  background: #171228;
  border: 1px solid #382d5e;
  border-radius: 8px;
  color: #f4f1ff;
  min-height: 40px;
  padding: 0.55rem 0.85rem;
  font-size: 1.25rem;
  flex: 1 1 180px;
  max-width: 260px;
  &::placeholder {
    color: #9c92be;
    opacity: 1;
  }
  @media (max-width: 767px) {
    font-size: 16px;
  }
  @media (max-width: 600px) {
    max-width: 100%;
    width: 100%;
  }
  &:focus-visible {
    outline: 2px solid #ffd34d;
    outline-offset: 1px;
    border-color: #ffd34d;
  }
`;

const satchelGridLayoutCls = css`
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  gap: 1.2rem;
  align-items: start;
  @media (max-width: 767px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const gridPanelCls = css`
  min-width: 0;
`;

const itemGridCls = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
  gap: 0.7rem;
`;

const gridSlotCls = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.45rem;
  padding: 0.55rem 0.6rem 0.75rem;
  border-radius: 10px;
  border: 1.5px solid;
  color: #f4f1ff;
  cursor: pointer;
  transition: transform 120ms ease, box-shadow 120ms ease;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 0 14px var(--slot-glow);
  }
  &:focus-visible {
    outline: 2px solid #ffd34d;
    outline-offset: 2px;
  }
  .slot-top-bar {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    min-height: 18px;
  }
  .slot-art {
    width: 36px;
    height: 36px;
    image-rendering: pixelated;
  }
  .slot-qty {
    font-size: 1.15rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .slot-escrow {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-size: 0.95rem;
    font-weight: 800;
    color: #e4c4ff;
    background: rgba(194, 123, 255, 0.25);
    border-radius: 5px;
    padding: 0.1rem 0.35rem;
    white-space: nowrap;
  }
  .slot-label {
    font-size: 1.1rem;
    font-weight: 700;
    text-align: center;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
`;

const gridSlotActiveCls = css`
  box-shadow: 0 0 0 2px #ffd34d, 0 0 18px var(--slot-glow);
`;

const inspectorCls = css`
  background: #161128;
  border: 1.5px solid #352a57;
  border-radius: 12px;
  padding: 1.2rem;
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  min-width: 0;
  scroll-margin: 1.2rem 0;

  .insp-head {
    display: flex;
    align-items: center;
    gap: 0.9rem;
  }
  .insp-icon-frame {
    width: 54px;
    height: 54px;
    border-radius: 10px;
    border: 2px solid;
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }
  .insp-icon {
    width: 36px;
    height: 36px;
    image-rendering: pixelated;
  }
  .insp-titles {
    min-width: 0;
    h4 {
      margin: 0 0 0.35rem;
      font-size: 1.55rem;
      font-weight: 800;
      line-height: 1.2;
    }
  }
  .insp-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .insp-badge {
    font-size: 1.05rem;
    font-weight: 700;
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
  }
  .insp-badge.tradable {
    color: #8df5a6;
    background: rgba(75, 227, 109, 0.16);
  }
  .insp-badge.soulbound {
    color: #b7aed6;
    background: rgba(183, 174, 214, 0.16);
  }
  .insp-badge.escrow {
    color: #e4c4ff;
    background: rgba(194, 123, 255, 0.22);
  }
  .insp-counts {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    font-size: 1.2rem;
    color: #cbc3e6;
    background: #1d1633;
    border-radius: 8px;
    padding: 0.6rem 0.85rem;
  }
  .insp-flavor {
    margin: 0;
    font-size: 1.25rem;
    line-height: 1.5;
    color: #dcd6f2;
  }
  .insp-recipes {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .insp-sec-title {
    font-size: 1.15rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #a89ec9;
  }
  .insp-recipe-list {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  .insp-recipe-btn {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    width: 100%;
    text-align: left;
    background: #1e1738;
    border: 1px solid #3a2e63;
    border-radius: 8px;
    min-height: 38px;
    padding: 0.55rem 0.8rem;
    color: #f4f1ff;
    font-size: 1.2rem;
    font-weight: 700;
    cursor: pointer;
    &:hover {
      background: #281f4a;
      border-color: #ffd34d;
    }
    &:focus-visible {
      outline: 2px solid #ffd34d;
      outline-offset: 2px;
    }
  }
  .insp-rec-qty {
    color: #ffd34d;
    white-space: nowrap;
    font-size: 1.1rem;
  }
  .insp-open-hint {
    margin: 0.2rem 0 0;
    font-size: 1.1rem;
    line-height: 1.45;
    color: #9e94bf;
  }
  .insp-source-card {
    background: rgba(139, 92, 246, 0.14);
    border: 1px solid rgba(194, 123, 255, 0.36);
    border-radius: 10px;
    padding: 0.8rem 0.9rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .insp-source-title {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 1.15rem;
    font-weight: 800;
    color: #e4c6ff;
  }
  .insp-source-text {
    margin: 0;
    font-size: 1.15rem;
    line-height: 1.45;
    color: #e9e2ff;
  }
  .insp-source-btn {
    align-self: flex-start;
    border: 1px solid rgba(194, 123, 255, 0.55);
    background: rgba(194, 123, 255, 0.22);
    color: #ffffff;
    font-size: 1.15rem;
    font-weight: 800;
    border-radius: 7px;
    padding: 0.45rem 0.8rem;
    cursor: pointer;
    &:hover {
      background: rgba(194, 123, 255, 0.35);
    }
    &:focus-visible {
      outline: 2px solid #ffd34d;
      outline-offset: 2px;
    }
  }
  .insp-craft-jump {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
    width: 100%;
    border: 1px solid rgba(75, 227, 109, 0.45);
    background: rgba(75, 227, 109, 0.14);
    color: #b7ffca;
    font-size: 1.2rem;
    font-weight: 800;
    border-radius: 9px;
    padding: 0.65rem 0.9rem;
    cursor: pointer;
    &:hover {
      background: rgba(75, 227, 109, 0.24);
    }
    &:focus-visible {
      outline: 2px solid #ffd34d;
      outline-offset: 2px;
    }
  }
  .disenchant-box {
    background: #1c1533;
    border: 1px solid #443370;
    border-radius: 10px;
    padding: 0.85rem;
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }
  .dis-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    font-size: 1.2rem;
    font-weight: 700;
  }
  .dis-yield {
    color: #ffd34d;
  }
  .dis-controls {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.45rem;
    input {
      width: 68px;
      min-height: 38px;
      text-align: center;
      background: #120d22;
      color: #fff;
      border: 1px solid #3c3061;
      border-radius: 7px;
      padding: 0.45rem;
      font-size: 1.3rem;
      font-weight: 700;
      @media (max-width: 767px) {
        min-height: 42px;
        font-size: 16px;
      }
      &:focus-visible {
        outline: 2px solid #ffd34d;
        outline-offset: 1px;
      }
    }
  }
  .step-btn,
  .max-btn {
    border: 1px solid #43366e;
    background: #251c45;
    color: #fff;
    border-radius: 7px;
    min-width: 38px;
    min-height: 38px;
    padding: 0.45rem 0.8rem;
    font-size: 1.25rem;
    font-weight: 700;
    cursor: pointer;
    @media (max-width: 767px) {
      min-width: 42px;
      min-height: 42px;
    }
    &:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    &:focus-visible {
      outline: 2px solid #ffd34d;
      outline-offset: 2px;
    }
  }
`;

const emptySatchelCls = css`
  text-align: center;
  padding: 3rem 1.5rem;
  background: #161128;
  border: 1.5px dashed #3d3163;
  border-radius: 12px;
  .empty-chest {
    width: 48px;
    height: 48px;
    image-rendering: pixelated;
    margin-bottom: 0.8rem;
  }
  h4 {
    margin: 0 0 0.5rem;
    font-size: 1.6rem;
    color: #ffd34d;
  }
  p {
    margin: 0 auto;
    max-width: 460px;
    font-size: 1.25rem;
    line-height: 1.55;
    color: #c2b9e0;
  }
`;

const emptyFilterCls = css`
  padding: 2rem;
  text-align: center;
  color: #a89ec9;
  font-size: 1.25rem;
`;

const successNoticeCls = css`
  background: rgba(75, 227, 109, 0.14);
  border: 1px solid rgba(75, 227, 109, 0.45);
  color: #a8ffbc;
  border-radius: 8px;
  padding: 0.75rem 1rem;
  font-size: 1.25rem;
  font-weight: 700;
`;

const errorBannerCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  background: rgba(255, 80, 80, 0.14);
  border: 1px solid rgba(255, 110, 110, 0.45);
  color: #ffb0b0;
  border-radius: 8px;
  padding: 0.75rem 1rem;
  font-size: 1.25rem;
`;

const footerRowCls = css`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  .footer-dust {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    min-width: 0;
    font-size: 1.3rem;
    color: #25334a;
  }
  .footer-icon-socket {
    width: 26px;
    height: 26px;
    border-radius: 6px;
    background: #18122b;
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }
  .footer-icon {
    width: 18px;
    height: 18px;
    image-rendering: pixelated;
  }
`;
