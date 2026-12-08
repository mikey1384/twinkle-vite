import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import Icon from '~/components/Icon';
import Button from '~/components/Button';
import Modal from '~/components/Modal';
import SwitchButton from '~/components/Buttons/SwitchButton';
import { useAppContext, useKeyContext } from '~/contexts';
import { capitalize } from '~/helpers/stringHelpers';

const QUALITY_OPTIONS = [
  { key: '', label: 'Any quality', color: '#475569' },
  { key: 'common', label: 'Common', color: '#64748b' },
  { key: 'superior', label: 'Superior', color: Color.green() },
  { key: 'rare', label: 'Rare', color: Color.purple() },
  { key: 'elite', label: 'Elite', color: Color.redOrange() },
  { key: 'legendary', label: 'Legendary', color: '#b45309' }
] as const;

const COLOR_OPTIONS = [
  { key: '', label: 'Any color', dot: '#cbd5e1' },
  { key: 'blue', label: 'Blue', dot: Color.logoBlue() },
  { key: 'pink', label: 'Pink', dot: Color.pink() },
  { key: 'orange', label: 'Orange', dot: Color.orange() },
  { key: 'magenta', label: 'Magenta', dot: Color.magenta() },
  { key: 'gold', label: 'Gold', dot: Color.gold() },
  { key: 'black', label: 'Black', dot: '#1e293b' }
] as const;

const ENGINE_OPTIONS = [
  'any',
  'Nano Banana',
  'image-2.6',
  'image-2.5',
  'image-2',
  'image-1.5',
  'image-1',
  'DALL-E 3',
  'DALL-E 2'
] as const;

const stripWrapClass = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 20px;
  @media (max-width: ${mobileMaxWidth}) {
    margin-top: 14px;
    gap: 10px;
  }
`;

const searchRowClass = css`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
`;

const searchInputBoxClass = css`
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
`;

const unifiedInputClass = css`
  width: 100%;
  height: 42px;
  box-sizing: border-box;
  padding: 0 38px 0 38px;
  border-radius: 12px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 14.5px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
  &::placeholder {
    color: #94a3b8;
  }
  &:focus {
    outline: none;
    border-color: var(--tw-accent, #2563eb);
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
  }
`;

const searchIconLeftClass = css`
  position: absolute;
  left: 13px;
  color: #94a3b8;
  font-size: 14px;
  pointer-events: none;
`;

const clearInputBtnClass = css`
  position: absolute;
  right: 10px;
  border: none;
  background: transparent;
  color: #94a3b8;
  width: 24px;
  height: 24px;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  &:hover {
    background: #f1f5f9;
    color: #334155;
  }
`;

const sortSelectBtnClass = css`
  height: 42px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 13.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: border-color 0.15s ease, background-color 0.15s ease;
  &:hover {
    border-color: #94a3b8;
    background: #f8fafc;
  }
`;

const shareIconBtnClass = css`
  width: 42px;
  height: 42px;
  border-radius: 12px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: border-color 0.15s ease, background-color 0.15s ease;
  &:hover {
    border-color: #94a3b8;
    background: #f8fafc;
    color: #0f172a;
  }
`;

const chipRowWrapClass = css`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  @media (max-width: ${mobileMaxWidth}) {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    padding-bottom: 2px;
    &::-webkit-scrollbar {
      display: none;
    }
  }
`;

const chipAnchorClass = css`
  position: relative;
  flex-shrink: 0;
`;

const chipBaseClass = css`
  height: var(--tw-btn-h-sm, 34px);
  padding: 0 12px;
  border-radius: 9999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 13px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  &:hover {
    background: #f8fafc;
    border-color: #94a3b8;
  }
`;

const chipActiveClass = css`
  border-color: var(--tw-accent, #2563eb);
  background: rgba(37, 99, 235, 0.09);
  color: var(--tw-accent, #1d4ed8);
  &:hover {
    background: rgba(37, 99, 235, 0.14);
    border-color: var(--tw-accent, #2563eb);
  }
`;

const inlinePriceWrapClass = css`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: var(--tw-btn-h-sm, 34px);
  padding: 0 10px;
  border-radius: 9999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  flex-shrink: 0;
`;

const inlinePriceInputClass = css`
  width: 58px;
  border: none;
  background: transparent;
  font-size: 12.5px;
  color: #0f172a;
  text-align: center;
  &:focus {
    outline: none;
  }
  &::placeholder {
    color: #94a3b8;
  }
`;

const popoverClass = css`
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 40;
  min-width: 200px;
  padding: 6px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.12);
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const popoverOptionClass = css`
  width: 100%;
  border: none;
  background: transparent;
  padding: 8px 10px;
  border-radius: 8px;
  text-align: left;
  font-size: 13.5px;
  font-weight: 600;
  color: #1e293b;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  &:hover {
    background: #f1f5f9;
  }
`;

const activePillsRowClass = css`
  width: 100%;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
`;

const activePillClass = css`
  height: 28px;
  padding: 0 10px;
  border-radius: 9999px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #334155;
  font-size: 12.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  &:hover {
    background: #f1f5f9;
    border-color: #94a3b8;
  }
`;

const clearAllBtnClass = css`
  border: none;
  background: transparent;
  color: var(--tw-accent, #2563eb);
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  padding: 4px 6px;
  &:hover {
    text-decoration: underline;
  }
`;

const sheetFieldClass = css`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const sheetLabelClass = css`
  font-size: 13px;
  font-weight: 700;
  color: #334155;
`;

const sheetInputClass = css`
  width: 100%;
  height: 38px;
  box-sizing: border-box;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  font-size: 14px;
  color: #0f172a;
  background: #ffffff;
  &:focus {
    outline: none;
    border-color: var(--tw-accent, #2563eb);
  }
`;

function getQualityChipStyle(quality: string): React.CSSProperties | undefined {
  if (!quality) return undefined;
  const map: Record<string, { bg: string; border: string; color: string }> = {
    common: { bg: '#f1f5f9', border: '#94a3b8', color: '#334155' },
    superior: { bg: '#ecfdf5', border: '#6ee7b7', color: '#047857' },
    rare: { bg: '#f5f3ff', border: '#c4b5fd', color: '#6d28d9' },
    elite: { bg: '#fff7ed', border: '#fdba74', color: '#c2410c' },
    legendary: { bg: '#fffbeb', border: '#fcd34d', color: '#92400e' }
  };
  const palette = map[quality];
  if (!palette) return undefined;
  return {
    background: palette.bg,
    borderColor: palette.border,
    color: palette.color
  };
}

export default function CardSearchPanel({
  filters,
  priceRange,
  onPriceRangeChange,
  onBuyNowSwitchClick,
  onMysterySwitchClick,
  onTotalMysterySwitchClick,
  onCardNumberSearch
}: {
  filters: any;
  priceRange: { min: string; max: string };
  onPriceRangeChange: (next: { min: string; max: string }) => void;
  onBuyNowSwitchClick: () => any;
  onMysterySwitchClick: () => any;
  onTotalMysterySwitchClick: () => any;
  onCardNumberSearch: (cardNumber: string | number) => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const userId = useKeyContext((v) => v.myState.userId);
  const username = useKeyContext((v) => v.myState.username);
  const searchAICardStyles = useAppContext(
    (v) => v.requestHelpers.searchAICardStyles
  );

  const [queryText, setQueryText] = useState(filters.word || '');
  const [openPopover, setOpenPopover] = useState<
    null | 'sort' | 'quality' | 'color' | 'style'
  >(null);
  const [filtersSheetOpen, setFiltersSheetOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  // Style popover search state
  const [styleQuery, setStyleQuery] = useState('');
  const [styleSuggestions, setStyleSuggestions] = useState<string[]>([]);

  // Secondary filters sheet state
  const [sheetOwner, setSheetOwner] = useState(filters.owner || '');
  const [sheetEngine, setSheetEngine] = useState(filters.engine || 'any');
  const [sheetMinPrice, setSheetMinPrice] = useState(priceRange.min || '');
  const [sheetMaxPrice, setSheetMaxPrice] = useState(priceRange.max || '');

  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setQueryText(filters.word || '');
  }, [filters.word]);

  useEffect(() => {
    if (!openPopover) return;
    function handleOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [openPopover]);

  useEffect(() => {
    if (openPopover !== 'style') return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!styleQuery.trim()) {
        setStyleSuggestions([]);
        return;
      }
      try {
        const results = await searchAICardStyles(styleQuery.trim());
        if (!cancelled && Array.isArray(results)) {
          setStyleSuggestions(results);
        }
      } catch {
        if (!cancelled) setStyleSuggestions([]);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [styleQuery, openPopover]);

  function updateSearchParams(mutator: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(location.search);
    mutator(params);
    const qs = decodeURIComponent(params.toString());
    navigate(qs ? `/ai-cards/?${qs}` : '/ai-cards');
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const raw = queryText.trim();
    if (!raw) {
      updateSearchParams((p) => {
        p.delete('search[word]');
      });
      return;
    }
    const cardNumMatch = raw.match(/^#?(\d+)$/);
    if (cardNumMatch) {
      onCardNumberSearch(Number(cardNumMatch[1]));
      return;
    }
    updateSearchParams((p) => {
      p.set('search[word]', raw);
      p.delete('search[isTotalMystery]');
    });
  }

  function handleMyCardsClick() {
    updateSearchParams((p) => {
      if (filters.owner === username) {
        p.delete('search[owner]');
      } else if (username) {
        p.set('search[owner]', username);
      }
    });
  }

  function handleSelectQuality(quality: string) {
    setOpenPopover(null);
    updateSearchParams((p) => {
      if (!quality) {
        p.delete('search[quality]');
      } else {
        p.set('search[quality]', quality);
        p.delete('search[isTotalMystery]');
      }
    });
  }

  function handleSelectColor(color: string) {
    setOpenPopover(null);
    updateSearchParams((p) => {
      if (!color) {
        p.delete('search[color]');
      } else {
        p.set('search[color]', color);
      }
    });
  }

  function handleSelectStyle(styleVal: string) {
    setOpenPopover(null);
    setStyleQuery('');
    updateSearchParams((p) => {
      if (!styleVal) {
        p.delete('search[style]');
      } else {
        p.set('search[style]', styleVal);
        p.delete('search[isMystery]');
        p.delete('search[isTotalMystery]');
      }
    });
  }

  function handleOpenFiltersSheet() {
    setSheetOwner(filters.owner || '');
    setSheetEngine(filters.engine || 'any');
    setSheetMinPrice(priceRange.min || '');
    setSheetMaxPrice(priceRange.max || '');
    setFiltersSheetOpen(true);
  }

  function handleApplyFiltersSheet() {
    updateSearchParams((p) => {
      const cleanOwner = sheetOwner.trim();
      if (cleanOwner) p.set('search[owner]', cleanOwner);
      else p.delete('search[owner]');

      if (sheetEngine && sheetEngine !== 'any') {
        p.set('search[engine]', sheetEngine);
        p.delete('search[isMystery]');
        p.delete('search[isTotalMystery]');
      } else {
        p.delete('search[engine]');
      }

      if (sheetMinPrice.trim() || sheetMaxPrice.trim()) {
        p.set('search[isBuyNow]', 'true');
        if (sheetMinPrice.trim()) p.set('search[minPrice]', sheetMinPrice.trim());
        else p.delete('search[minPrice]');
        if (sheetMaxPrice.trim()) p.set('search[maxPrice]', sheetMaxPrice.trim());
        else p.delete('search[maxPrice]');
      } else {
        p.delete('search[minPrice]');
        p.delete('search[maxPrice]');
      }
    });
    setFiltersSheetOpen(false);
  }

  async function handleCopyShareLink() {
    const shareUrl = `${window.location.origin}${location.pathname}${location.search}`;
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  const secondaryFilterCount = useMemo(() => {
    let count = 0;
    if (filters.owner && filters.owner !== username) count += 1;
    if (filters.engine) count += 1;
    if (filters.isMystery) count += 1;
    if (filters.isTotalMystery) count += 1;
    if (filters.minPrice || filters.maxPrice) count += 1;
    return count;
  }, [filters, username]);

  const activePills = useMemo(() => {
    const pills: Array<{ key: string; label: string; onRemove: () => void }> =
      [];
    if (filters.word) {
      pills.push({
        key: 'word',
        label: `Word: ${filters.word}`,
        onRemove: () => updateSearchParams((p) => p.delete('search[word]'))
      });
    }
    if (filters.owner) {
      pills.push({
        key: 'owner',
        label:
          filters.owner === username ? 'My cards' : `Owner: ${filters.owner}`,
        onRemove: () => updateSearchParams((p) => p.delete('search[owner]'))
      });
    }
    if (filters.isBuyNow) {
      pills.push({
        key: 'isBuyNow',
        label: 'For sale',
        onRemove: onBuyNowSwitchClick
      });
    }
    if (filters.minPrice || filters.maxPrice) {
      pills.push({
        key: 'price',
        label: `Price: ${filters.minPrice || '0'}–${filters.maxPrice || '∞'}`,
        onRemove: () =>
          updateSearchParams((p) => {
            p.delete('search[minPrice]');
            p.delete('search[maxPrice]');
          })
      });
    }
    if (filters.quality) {
      pills.push({
        key: 'quality',
        label: capitalize(filters.quality),
        onRemove: () => updateSearchParams((p) => p.delete('search[quality]'))
      });
    }
    if (filters.color) {
      pills.push({
        key: 'color',
        label: `Color: ${capitalize(filters.color)}`,
        onRemove: () => updateSearchParams((p) => p.delete('search[color]'))
      });
    }
    if (filters.style) {
      pills.push({
        key: 'style',
        label: `Style: ${filters.style}`,
        onRemove: () => updateSearchParams((p) => p.delete('search[style]'))
      });
    }
    if (filters.engine) {
      pills.push({
        key: 'engine',
        label: `Model: ${filters.engine}`,
        onRemove: () => updateSearchParams((p) => p.delete('search[engine]'))
      });
    }
    if (filters.isTotalMystery) {
      pills.push({
        key: 'isTotalMystery',
        label: 'Complete mystery',
        onRemove: onTotalMysterySwitchClick
      });
    } else if (filters.isMystery) {
      pills.push({
        key: 'isMystery',
        label: 'Mystery',
        onRemove: onMysterySwitchClick
      });
    }
    return pills;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, username, location.search]);

  const sortLabel = filters.isBuyNow ? 'Price: Low' : 'Newest';

  return (
    <div
      ref={panelRef}
      className={stripWrapClass}
      data-testid="ai-cards-filter-strip"
    >
      {/* Row 1: Unified search input + Sort + Share */}
      <form className={searchRowClass} onSubmit={handleSearchSubmit}>
        <div className={searchInputBoxClass}>
          <Icon icon="magnifying-glass" className={searchIconLeftClass} />
          <input
            type="text"
            className={unifiedInputClass}
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search by word or #card number"
            aria-label="Search AI Cards by word or card number"
          />
          {queryText ? (
            <button
              type="button"
              className={clearInputBtnClass}
              aria-label="Clear search"
              onClick={() => {
                setQueryText('');
                if (filters.word) {
                  updateSearchParams((p) => p.delete('search[word]'));
                }
              }}
            >
              <Icon icon="times" />
            </button>
          ) : null}
        </div>

        <div className={chipAnchorClass}>
          <button
            type="button"
            className={sortSelectBtnClass}
            onClick={() =>
              setOpenPopover((v) => (v === 'sort' ? null : 'sort'))
            }
          >
            <span>{sortLabel}</span>
            <Icon icon="chevron-down" style={{ fontSize: '11px' }} />
          </button>
          {openPopover === 'sort' ? (
            <div className={popoverClass} style={{ left: 'auto', right: 0 }}>
              <button
                type="button"
                className={popoverOptionClass}
                onClick={() => {
                  setOpenPopover(null);
                  if (filters.isBuyNow) onBuyNowSwitchClick();
                }}
              >
                <span>Newest</span>
                {!filters.isBuyNow ? <Icon icon="check" /> : null}
              </button>
              <button
                type="button"
                className={popoverOptionClass}
                onClick={() => {
                  setOpenPopover(null);
                  if (!filters.isBuyNow) onBuyNowSwitchClick();
                }}
              >
                <span>Price: Low to High</span>
                {filters.isBuyNow ? <Icon icon="check" /> : null}
              </button>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          className={shareIconBtnClass}
          title={copiedShare ? 'Link copied!' : 'Copy shareable link'}
          aria-label="Share AI Cards view"
          onClick={handleCopyShareLink}
        >
          <Icon icon={copiedShare ? 'check' : 'share'} />
        </button>
      </form>

      {/* Row 2: Compact 34px filter chips */}
      <div className={chipRowWrapClass}>
        {userId ? (
          <button
            type="button"
            className={`${chipBaseClass} ${
              filters.owner === username ? chipActiveClass : ''
            }`}
            onClick={handleMyCardsClick}
          >
            My cards
          </button>
        ) : null}

        <button
          type="button"
          className={`${chipBaseClass} ${
            filters.isBuyNow ? chipActiveClass : ''
          }`}
          onClick={onBuyNowSwitchClick}
        >
          For sale
        </button>

        {filters.isBuyNow ? (
          <div className={inlinePriceWrapClass}>
            <Icon
              icon="coins"
              style={{ color: '#d97706', fontSize: '12px' }}
            />
            <input
              type="number"
              className={inlinePriceInputClass}
              placeholder="Min"
              value={priceRange.min}
              onChange={(e) =>
                onPriceRangeChange({ ...priceRange, min: e.target.value })
              }
            />
            <span style={{ color: '#94a3b8', fontSize: '12px' }}>–</span>
            <input
              type="number"
              className={inlinePriceInputClass}
              placeholder="Max"
              value={priceRange.max}
              onChange={(e) =>
                onPriceRangeChange({ ...priceRange, max: e.target.value })
              }
            />
          </div>
        ) : null}

        {/* Quality chip + popover */}
        <div className={chipAnchorClass}>
          <button
            type="button"
            className={chipBaseClass}
            style={getQualityChipStyle(filters.quality || '')}
            onClick={() =>
              setOpenPopover((v) => (v === 'quality' ? null : 'quality'))
            }
          >
            <span>
              {filters.quality ? capitalize(filters.quality) : 'Quality'}
            </span>
            <Icon icon="chevron-down" style={{ fontSize: '10px' }} />
          </button>
          {openPopover === 'quality' ? (
            <div className={popoverClass}>
              {QUALITY_OPTIONS.map((opt) => (
                <button
                  key={opt.key || 'any'}
                  type="button"
                  className={popoverOptionClass}
                  style={{ color: opt.color }}
                  onClick={() => handleSelectQuality(opt.key)}
                >
                  <span>{opt.label}</span>
                  {(filters.quality || '') === opt.key ? (
                    <Icon icon="check" />
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Color chip + popover */}
        <div className={chipAnchorClass}>
          <button
            type="button"
            className={`${chipBaseClass} ${
              filters.color ? chipActiveClass : ''
            }`}
            onClick={() =>
              setOpenPopover((v) => (v === 'color' ? null : 'color'))
            }
          >
            <span>{filters.color ? capitalize(filters.color) : 'Color'}</span>
            <Icon icon="chevron-down" style={{ fontSize: '10px' }} />
          </button>
          {openPopover === 'color' ? (
            <div className={popoverClass}>
              {COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.key || 'any'}
                  type="button"
                  className={popoverOptionClass}
                  onClick={() => handleSelectColor(opt.key)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '9999px',
                        background: opt.dot,
                        display: 'inline-block'
                      }}
                    />
                    <span>{opt.label}</span>
                  </span>
                  {(filters.color || '') === opt.key ? (
                    <Icon icon="check" />
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Style chip + popover */}
        <div className={chipAnchorClass}>
          <button
            type="button"
            className={`${chipBaseClass} ${
              filters.style ? chipActiveClass : ''
            }`}
            onClick={() =>
              setOpenPopover((v) => (v === 'style' ? null : 'style'))
            }
          >
            <span>{filters.style || 'Style'}</span>
            <Icon icon="chevron-down" style={{ fontSize: '10px' }} />
          </button>
          {openPopover === 'style' ? (
            <div className={popoverClass} style={{ minWidth: '230px', padding: '10px' }}>
              <input
                type="text"
                className={sheetInputClass}
                placeholder="Search art style..."
                value={styleQuery}
                onChange={(e) => setStyleQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && styleQuery.trim()) {
                    e.preventDefault();
                    handleSelectStyle(styleQuery.trim());
                  }
                }}
                autoFocus
              />
              {filters.style ? (
                <button
                  type="button"
                  className={popoverOptionClass}
                  style={{ color: '#64748b', marginTop: '4px' }}
                  onClick={() => handleSelectStyle('')}
                >
                  Clear style ({filters.style})
                </button>
              ) : null}
              {styleSuggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={popoverOptionClass}
                  onClick={() => handleSelectStyle(s)}
                >
                  <span>{s}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Secondary Filters Sheet Trigger */}
        <button
          type="button"
          className={`${chipBaseClass} ${
            secondaryFilterCount > 0 ? chipActiveClass : ''
          }`}
          onClick={handleOpenFiltersSheet}
        >
          <Icon icon="sliders-h" style={{ fontSize: '12px' }} />
          <span>
            Filters{secondaryFilterCount > 0 ? ` · ${secondaryFilterCount}` : ''}
          </span>
        </button>
      </div>

      {/* Row 3 (conditional): Active filter pills + Clear all */}
      {activePills.length > 0 ? (
        <div className={activePillsRowClass}>
          {activePills.map((pill) => (
            <button
              key={pill.key}
              type="button"
              className={activePillClass}
              onClick={pill.onRemove}
            >
              <Icon icon="times" style={{ fontSize: '11px' }} />
              <span>{pill.label}</span>
            </button>
          ))}
          <button
            type="button"
            className={clearAllBtnClass}
            onClick={() => navigate('/ai-cards')}
          >
            Clear all
          </button>
        </div>
      ) : null}

      {/* Secondary Filters Modal (Owner, Model, Mystery, Price) */}
      {filtersSheetOpen ? (
        <Modal
          modalKey="AICardsSecondaryFilters"
          isOpen
          onClose={() => setFiltersSheetOpen(false)}
          title="More Filters"
          size="sm"
        >
          <div
            style={{
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px'
            }}
          >
            <div className={sheetFieldClass}>
              <label className={sheetLabelClass}>Owner username</label>
              <input
                type="text"
                className={sheetInputClass}
                placeholder="Enter username..."
                value={sheetOwner}
                onChange={(e) => setSheetOwner(e.target.value)}
              />
            </div>

            <div className={sheetFieldClass}>
              <label className={sheetLabelClass}>AI Model</label>
              <select
                className={sheetInputClass}
                value={sheetEngine}
                onChange={(e) => setSheetEngine(e.target.value)}
              >
                {ENGINE_OPTIONS.map((eng) => (
                  <option key={eng} value={eng}>
                    {eng === 'any' ? 'Any model' : eng}
                  </option>
                ))}
              </select>
            </div>

            <div className={sheetFieldClass}>
              <label className={sheetLabelClass}>Price range (Coins)</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="number"
                  className={sheetInputClass}
                  placeholder="Min"
                  value={sheetMinPrice}
                  onChange={(e) => setSheetMinPrice(e.target.value)}
                />
                <span style={{ color: '#64748b' }}>–</span>
                <input
                  type="number"
                  className={sheetInputClass}
                  placeholder="Max"
                  value={sheetMaxPrice}
                  onChange={(e) => setSheetMaxPrice(e.target.value)}
                />
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                paddingTop: '4px'
              }}
            >
              <SwitchButton
                checked={!!filters.isMystery}
                label="Mystery cards only"
                onChange={onMysterySwitchClick}
              />
              {!!filters.isMystery ? (
                <SwitchButton
                  checked={!!filters.isTotalMystery}
                  label="Complete mystery only"
                  onChange={onTotalMysterySwitchClick}
                />
              ) : null}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '8px',
                marginTop: '8px'
              }}
            >
              <Button
                variant="outline"
                color="neutral"
                shape="rounded"
                size="sm"
                onClick={() => setFiltersSheetOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="solid"
                color="theme"
                shape="rounded"
                size="sm"
                onClick={handleApplyFiltersSheet}
              >
                Apply Filters
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
