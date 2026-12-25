import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import { useAppContext } from '~/contexts';
import {
  getSatchelIconUri,
  getSatchelRarityMeta
} from '~/components/Satchel/itemArt';
import MaterialRecipePopover from '~/components/Satchel/MaterialRecipePopover';
import { buildOwnedBySlug } from '~/components/Satchel/recipeProgress';
import {
  describeHeld,
  type CatalogRecipe,
  type MaterialDropSource
} from '~/components/Satchel/types';
import type { TradeMaterial } from '../../Trade/types';

interface PickerMaterialItem {
  itemSlug: string;
  name: string;
  category: string;
  rarity: string;
  iconKey: string;
  flavorText: string;
  quantity: number;
  lockedQuantity: number;
  worn?: boolean;
  availableQuantity: number;
  usedInRecipes?: Array<{ recipeSlug: string; recipeName: string }>;
  dropSources?: MaterialDropSource[];
  disenchantIntoName?: string | null;
  disenchantQty?: number;
}

const CATEGORIES = [
  { key: 'all', label: 'All' },
  { key: 'reagent', label: 'Reagents' },
  { key: 'shard_core', label: 'Shards & Cores' },
  { key: 'curio', label: 'Curios' },
  { key: 'cosmetic', label: 'Avatar' }
];

export default function SelectMaterialsModal({
  type,
  partnerId,
  partnerName,
  selected,
  excludedSlugs = [],
  onHide,
  onDone
}: {
  type: 'offer' | 'want';
  partnerId: number;
  partnerName: string;
  selected: TradeMaterial[];
  excludedSlugs?: string[];
  onHide: () => void;
  onDone: (materials: TradeMaterial[]) => void;
}) {
  const loadTradeMaterials = useAppContext(
    (v) => v.requestHelpers.loadTradeMaterials
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [clampedNotice, setClampedNotice] = useState('');
  const [items, setItems] = useState<PickerMaterialItem[]>([]);
  const [recipeViews, setRecipeViews] = useState<CatalogRecipe[]>([]);
  // "You give" lists your own Satchel, so recipe progress is yours; "You
  // receive" lists the partner's items, so recipes show without progress.
  const ownedBySlug = useMemo(
    () => (type === 'offer' ? buildOwnedBySlug(items) : undefined),
    [items, type]
  );
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [chosen, setChosen] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const m of selected) {
      if (m.itemSlug && m.quantity > 0) init[m.itemSlug] = m.quantity;
    }
    return init;
  });
  const chosenRef = useRef(chosen);
  chosenRef.current = chosen;

  const excludedSet = useMemo(() => new Set(excludedSlugs), [excludedSlugs]);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    setError('');
    setClampedNotice('');
    try {
      const res: any = await loadTradeMaterials({ partnerId, type });
      const fetched: PickerMaterialItem[] = Array.isArray(res?.items)
        ? res.items
        : [];
      setItems(fetched);
      setRecipeViews(Array.isArray(res?.recipeViews) ? res.recipeViews : []);
      // Clamp any previously selected quantities synchronously against fresh
      // canonical availability before setting state so clampedNotice always renders.
      const availBySlug = new Map(
        fetched.map((it) => [it.itemSlug, Math.max(0, it.availableQuantity)])
      );
      const prev = chosenRef.current;
      const next: Record<string, number> = {};
      let adjusted = false;
      for (const [slug, qty] of Object.entries(prev)) {
        const maxAvail = availBySlug.get(slug) ?? 0;
        const clamped = Math.min(qty, maxAvail);
        if (clamped !== qty) adjusted = true;
        if (clamped > 0) next[slug] = clamped;
      }
      setChosen(next);
      if (adjusted) {
        setClampedNotice(
          'Adjusted selection to match the latest available Satchel quantities.'
        );
      }
    } catch {
      setError('Could not load tradable materials. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [loadTradeMaterials, partnerId, type]);

  useEffect(() => {
    void fetchItems();
  }, [fetchItems]);

  const filtered = useMemo(() => {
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
      if (category === 'cosmetic' && item.category !== 'cosmetic') return false;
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

  const selectedCount = useMemo(
    () => Object.values(chosen).filter((qty) => qty > 0).length,
    [chosen]
  );

  function setQty(item: PickerMaterialItem, next: number) {
    const maxAllowed = Math.min(99_999, Math.max(0, item.availableQuantity));
    const clamped = Math.max(0, Math.min(maxAllowed, Math.floor(next || 0)));
    setChosen((prev) => {
      const copy = { ...prev };
      if (clamped <= 0) delete copy[item.itemSlug];
      else copy[item.itemSlug] = clamped;
      return copy;
    });
  }

  function handleSave() {
    const itemBySlug = new Map(items.map((item) => [item.itemSlug, item]));
    const selectedBySlug = new Map(selected.map((m) => [m.itemSlug, m]));
    const out: TradeMaterial[] = [];
    for (const [itemSlug, quantity] of Object.entries(chosen)) {
      if (!(quantity > 0)) continue;
      const meta = itemBySlug.get(itemSlug) || selectedBySlug.get(itemSlug);
      out.push({
        itemSlug,
        quantity,
        name: meta?.name || itemSlug.replace(/_/g, ' '),
        rarity: meta?.rarity,
        category: meta?.category,
        iconKey: meta?.iconKey,
        flavorText: meta?.flavorText
      });
    }
    out.sort((a, b) => a.itemSlug.localeCompare(b.itemSlug));
    onDone(out);
  }

  return (
    <Modal
      modalKey="SelectTradeMaterials"
      isOpen
      size="lg"
      modalLevel={2}
      title={
        type === 'offer'
          ? 'Select Materials to Give'
          : `Select Materials from ${partnerName}`
      }
      onClose={onHide}
      footer={
        <div className={footerCls}>
          <span className="summary">
            {selectedCount === 0
              ? 'No materials selected'
              : `${selectedCount} material stack${selectedCount === 1 ? '' : 's'} selected`}
          </span>
          <div className="actions">
            <Button variant="ghost" onClick={onHide}>
              Cancel
            </Button>
            <Button color="logoBlue" onClick={handleSave}>
              Done
            </Button>
          </div>
        </div>
      }
    >
      <div className={pickerRootCls}>
        <div className={toolbarCls}>
          <div className="cats">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                aria-pressed={category === c.key}
                className={cx('cat-btn', category === c.key && 'active')}
                onClick={() => setCategory(c.key)}
              >
                {c.label}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search materials..."
            aria-label="Search tradable materials"
            className="search"
          />
        </div>

        {clampedNotice && (
          <div className={noticeCls} role="status">
            {clampedNotice}
          </div>
        )}

        {loading ? (
          <div style={{ padding: '3rem 0' }}>
            <Loading text="Loading tradable materials..." />
          </div>
        ) : error ? (
          <div className={emptyCls} role="alert">
            <p style={{ margin: '0 0 0.9rem' }}>{error}</p>
            <Button variant="ghost" onClick={() => void fetchItems()}>
              Retry
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className={emptyCls}>
            {items.length === 0
              ? type === 'offer'
                ? 'You have no tradable materials in your Satchel yet. Win Word Battles to earn Ink Dust, Shards, and Relics!'
                : `${partnerName} has no available tradable materials right now.`
              : 'No materials match your search.'}
          </div>
        ) : (
          <div className={listCls}>
            {filtered.map((item) => {
              const meta = getSatchelRarityMeta(item.rarity);
              const qty = chosen[item.itemSlug] || 0;
              const disabledOtherSide = excludedSet.has(item.itemSlug);
              const canPick =
                !disabledOtherSide && item.availableQuantity > 0;
              const selectedBorder =
                meta.color === '#f4f5fa' ? '#2b5b9e' : meta.border;
              const recipeCount = item.usedInRecipes?.length || 0;
              return (
                <div
                  key={item.itemSlug}
                  className={cx(
                    rowCls,
                    qty > 0 && rowSelectedCls,
                    !canPick && rowDisabledCls
                  )}
                  style={{
                    borderColor: qty > 0 ? selectedBorder : '#dce3ee'
                  }}
                >
                  <div
                    className="icon-box"
                    style={{ borderColor: meta.border }}
                  >
                    <img
                      src={getSatchelIconUri(item.iconKey)}
                      alt=""
                      className="icon-img"
                    />
                  </div>
                  <div className="info">
                    <div className="title-line">
                      <strong style={{ color: '#1b273a' }}>{item.name}</strong>
                      <span
                        className="rarity-pill"
                        style={{
                          color:
                            meta.color === '#f4f5fa' ? '#3d4a61' : meta.color,
                          background:
                            meta.color === '#f4f5fa' ? '#eef2f7' : '#18122b'
                        }}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <div className="meta-line">
                      <span>
                        Available: <strong>{item.availableQuantity}</strong>
                      </span>
                      {recipeCount > 0 &&
                        (recipeViews.length > 0 ? (
                          <MaterialRecipePopover
                            item={item}
                            recipes={recipeViews}
                            ownedBySlug={ownedBySlug}
                            className={cx('recipe-count', recipeChipCls)}
                            ariaLabel={`${item.name} crafts ${recipeCount} recipe${
                              recipeCount === 1 ? '' : 's'
                            }`}
                          >
                            <Icon icon="hammer" /> Crafts {recipeCount}
                          </MaterialRecipePopover>
                        ) : (
                          <span className="recipe-count">
                            Used in {recipeCount} known recipe
                            {recipeCount === 1 ? '' : 's'}
                          </span>
                        ))}
                      {item.lockedQuantity > 0 && (
                        <span className="escrow-pill">
                          <Icon icon="lock" /> {describeHeld(item, type === 'offer')}
                        </span>
                      )}
                      {disabledOtherSide && (
                        <span className="other-side-note">
                          Already on the other side of this trade
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="stepper">
                    <button
                      type="button"
                      className="step"
                      disabled={!canPick || qty <= 0}
                      onClick={() => setQty(item, qty - 1)}
                      aria-label={`Decrease ${item.name}`}
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={item.availableQuantity}
                      value={qty}
                      disabled={!canPick}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => setQty(item, Number(e.target.value))}
                      aria-label={`Quantity of ${item.name}`}
                    />
                    <button
                      type="button"
                      className="step"
                      disabled={!canPick || qty >= item.availableQuantity}
                      onClick={() => setQty(item, qty + 1)}
                      aria-label={`Increase ${item.name}`}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      className="max"
                      disabled={!canPick || qty >= item.availableQuantity}
                      onClick={() => setQty(item, item.availableQuantity)}
                      aria-label={`Set maximum ${item.name} (${item.availableQuantity})`}
                    >
                      Max
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}

const pickerRootCls = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 1rem;
`;

const toolbarCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.7rem;
  flex-wrap: wrap;
  .cats {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }
  .cat-btn {
    border: 1px solid #d4deeb;
    background: #fff;
    color: #3a4f6b;
    border-radius: 999px;
    min-height: 36px;
    padding: 0.45rem 0.9rem;
    font-size: 1.2rem;
    font-weight: 700;
    cursor: pointer;
    &:focus-visible {
      outline: 2px solid #2b5b9e;
      outline-offset: 2px;
    }
    &.active {
      background: #2b5b9e;
      border-color: #2b5b9e;
      color: #fff;
    }
  }
  .search {
    border: 1px solid #d4deeb;
    border-radius: 0.75rem;
    padding: 0.55rem 0.9rem;
    font-size: 1.25rem;
    flex: 1 1 180px;
    max-width: 260px;
    @media (max-width: 600px) {
      max-width: 100%;
      width: 100%;
    }
    &:focus-visible {
      outline: 2px solid #2b5b9e;
      outline-offset: 1px;
    }
  }
`;

const noticeCls = css`
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e40af;
  border-radius: 0.75rem;
  padding: 0.65rem 0.9rem;
  font-size: 1.2rem;
  font-weight: 600;
`;

const listCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  @media (min-width: 768px) {
    max-height: 55vh;
    overflow-y: auto;
    padding-right: 0.2rem;
  }
`;

const rowCls = css`
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 0.85rem 1rem;
  border: 1.5px solid #dce3ee;
  border-radius: 0.9rem;
  background: #fff;
  flex-wrap: wrap;

  .icon-box {
    width: 44px;
    height: 44px;
    border-radius: 0.75rem;
    border: 1.5px solid;
    background: #18122b;
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }
  .icon-img {
    width: 28px;
    height: 28px;
    image-rendering: pixelated;
  }
  .info {
    flex: 1;
    min-width: 170px;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .title-line {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    font-size: 1.35rem;
  }
  .rarity-pill {
    font-size: 1rem;
    font-weight: 800;
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
  }
  .meta-line {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.65rem;
    font-size: 1.15rem;
    color: #5a6a80;
  }
  .recipe-count {
    color: #365785;
    font-weight: 600;
  }
  .escrow-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    color: #7c3aed;
    font-weight: 700;
  }
  .other-side-note {
    color: #b45309;
    font-weight: 600;
  }
  .stepper {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    input {
      width: 62px;
      min-height: 38px;
      text-align: center;
      border: 1px solid #cbd6e4;
      border-radius: 0.6rem;
      padding: 0.45rem 0.3rem;
      font-size: 1.3rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      &:focus-visible {
        outline: 2px solid #2b5b9e;
        outline-offset: 1px;
      }
    }
    .step,
    .max {
      border: 1px solid #cbd6e4;
      background: #f5f8fc;
      color: #243b5c;
      border-radius: 0.6rem;
      min-width: 38px;
      min-height: 38px;
      padding: 0.45rem 0.75rem;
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
        outline: 2px solid #2b5b9e;
        outline-offset: 2px;
      }
    }
  }
`;

const rowSelectedCls = css`
  background: #f4f9ff;
  box-shadow: 0 2px 8px rgba(43, 91, 158, 0.14);
`;

const rowDisabledCls = css`
  opacity: 0.62;
`;

const emptyCls = css`
  padding: 2.4rem 1.2rem;
  text-align: center;
  font-size: 1.3rem;
  color: #5c6c82;
  background: #f7f9fc;
  border: 1px dashed #d4deeb;
  border-radius: 0.9rem;
`;

const footerCls = css`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  .summary {
    font-size: 1.25rem;
    font-weight: 700;
    color: #3a4f6b;
  }
  .actions {
    display: flex;
    gap: 0.7rem;
  }
`;

const recipeChipCls = css`
  border: 1px solid #dce3ee;
  border-radius: 999px;
  background: #f8fafc;
  padding: 1px 8px;
  font: inherit;
  cursor: help;
  &:hover,
  &:focus-visible,
  &[aria-expanded='true'] {
    outline: none;
    border-color: #93c5fd;
    background: #eff6ff;
  }
`;
