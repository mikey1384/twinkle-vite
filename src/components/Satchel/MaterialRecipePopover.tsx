import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { createPortal } from 'react-dom';
import { css, cx } from '@emotion/css';
import { Z_INDEX } from '~/constants/zIndex';
import { modalStack } from '~/helpers/modalStack';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { getSatchelIconUri, getSatchelRarityLightMeta } from './itemArt';
import { MaterialFacts } from './MaterialRecipeInspector';
import { computeRecipeProgress, recipeOutputIconKey } from './recipeProgress';
import type { CatalogRecipe, MaterialDropSource } from './types';

export interface RecipePopoverItem {
  itemSlug: string;
  name: string;
  rarity: string;
  iconKey: string;
  flavorText?: string;
  dropSources?: MaterialDropSource[];
  disenchantQty?: number;
  disenchantIntoName?: string | null;
}

const HOVER_OPEN_MS = 140;
const HOVER_CLOSE_MS = 180;

// A trigger (the "⚒ Crafts N" chip or an item icon) that opens a recipe card
// on hover (mouse) or tap (touch/keyboard). The card is portaled above modals,
// stays inside the viewport, and closes on outside click, Escape or scroll.
export default function MaterialRecipePopover({
  item,
  recipes,
  ownedBySlug,
  className,
  style,
  ariaLabel,
  children
}: {
  item: RecipePopoverItem;
  recipes: CatalogRecipe[];
  // Omit when the viewer's own Satchel isn't known (e.g. browsing a trade
  // partner's items); the card then lists recipes without progress.
  ownedBySlug?: Record<string, number>;
  className?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(
    null
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelId = useId();

  const clearTimers = useCallback(() => {
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    openTimerRef.current = null;
    closeTimerRef.current = null;
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const observer = new ResizeObserver(updatePosition);
    if (panelRef.current) observer.observe(panelRef.current);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', handleScroll, true);
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', handleScroll, true);
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown, true);
    };

    function updatePosition() {
      const trigger = triggerRef.current?.getBoundingClientRect();
      const panel = panelRef.current?.getBoundingClientRect();
      if (!trigger || !panel) return;
      const margin = 8;
      const left = Math.max(
        margin,
        Math.min(trigger.left, window.innerWidth - panel.width - margin)
      );
      const below = trigger.bottom + 6;
      const above = trigger.top - panel.height - 6;
      const top =
        below + panel.height <= window.innerHeight - margin
          ? below
          : above >= margin
            ? above
            : Math.max(margin, window.innerHeight - panel.height - margin);
      setPosition((prev) =>
        prev?.top === top && prev.left === left ? prev : { top, left }
      );
    }

    function handleOutside(event: Event) {
      const target = event.target;
      if (
        target instanceof Node &&
        !triggerRef.current?.contains(target) &&
        !panelRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }

    function handleScroll(event: Event) {
      if (
        !(event.target instanceof Node) ||
        !panelRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    }
  }, [open]);

  const showProgress = !!ownedBySlug;
  const progress = useMemo(
    () =>
      open
        ? computeRecipeProgress({
            recipes,
            ownedBySlug: ownedBySlug || {},
            focusSlug: item.itemSlug
          })
        : [],
    [open, recipes, ownedBySlug, item.itemSlug]
  );
  const meta = getSatchelRarityLightMeta(item.rarity);
  const ownedCount = ownedBySlug?.[item.itemSlug] || 0;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={className}
        style={style}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-haspopup="dialog"
        onClick={(event) => {
          event.stopPropagation();
          clearTimers();
          setPosition(null);
          setOpen((value) => !value);
        }}
        onKeyDown={(event) => event.stopPropagation()}
        onPointerEnter={(event) => {
          if (event.pointerType !== 'mouse') return;
          clearTimers();
          openTimerRef.current = setTimeout(() => {
            setPosition(null);
            setOpen(true);
          }, HOVER_OPEN_MS);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== 'mouse') return;
          scheduleClose();
        }}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label={`${item.name} recipes`}
            className={panelCls}
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') clearTimers();
            }}
            onPointerLeave={(event) => {
              if (event.pointerType === 'mouse') scheduleClose();
            }}
            onClick={(event) => event.stopPropagation()}
            style={{
              top: position?.top ?? 0,
              left: position?.left ?? 0,
              visibility: position ? 'visible' : 'hidden',
              zIndex: modalStack.getOverlayZIndexAboveModals(
                Z_INDEX.popoverElevated
              )
            }}
          >
            <div className="pop-head">
              <div
                className="pop-icon"
                style={{ background: meta.bg, borderColor: meta.border }}
              >
                <img src={getSatchelIconUri(item.iconKey)} alt="" />
              </div>
              <div className="pop-title">
                <span className="pop-name">{item.name}</span>
                <span className="pop-badges">
                  <span
                    className="pop-rarity"
                    style={{ color: meta.color, background: meta.badgeBg }}
                  >
                    {meta.label}
                  </span>
                  {showProgress && (
                    <span className="pop-owned">
                      You own {addCommasToNumber(ownedCount)}
                    </span>
                  )}
                </span>
              </div>
            </div>
            {item.flavorText && <p className="pop-desc">{item.flavorText}</p>}
            {progress.length > 0 && (
              <>
                <div className="pop-label">Used to craft</div>
                <div className="pop-recipes">
                  {progress.map((entry) => {
                    const focus = entry.ingredients.find((i) => i.isFocus);
                    const othersShort = entry.ingredients.filter(
                      (i) => !i.isFocus && !i.satisfiedBefore
                    ).length;
                    const rMeta = getSatchelRarityLightMeta(entry.recipe.rarity);
                    return (
                      <div
                        key={entry.recipe.slug}
                        className={cx(
                          'pop-recipe',
                          showProgress && entry.readyBefore && 'ready'
                        )}
                      >
                        <div
                          className="pop-recipe-icon"
                          style={{
                            background: rMeta.bg,
                            borderColor: rMeta.border
                          }}
                        >
                          <img
                            src={getSatchelIconUri(
                              recipeOutputIconKey(entry.recipe)
                            )}
                            alt=""
                          />
                        </div>
                        <div className="pop-recipe-main">
                          <span className="pop-recipe-name">
                            {entry.recipe.name}
                          </span>
                          <span className="pop-recipe-sub">
                            {!showProgress
                              ? `needs ${entry.focusRequired} ${item.name}`
                              : entry.readyBefore
                              ? 'Ready to forge'
                              : `needs ${entry.focusRequired} ${item.name}${
                                  othersShort > 0
                                    ? ` + ${othersShort} other ingredient${
                                        othersShort === 1 ? '' : 's'
                                      } short`
                                    : ''
                                }`}
                          </span>
                        </div>
                        {showProgress && (
                          <span
                            className={cx(
                              'pop-recipe-count',
                              focus?.satisfiedBefore && 'ok'
                            )}
                          >
                            {addCommasToNumber(focus?.owned || 0)} /{' '}
                            {addCommasToNumber(entry.focusRequired)}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            <MaterialFacts
              compact
              dropSources={item.dropSources}
              disenchantQty={item.disenchantQty}
              disenchantIntoName={item.disenchantIntoName}
            />
          </div>,
          document.getElementById('outer-layer') || document.body
        )}
    </>
  );

  function scheduleClose() {
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    openTimerRef.current = null;
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => setOpen(false), HOVER_CLOSE_MS);
  }
}

const panelCls = css`
  position: fixed;
  width: min(34rem, calc(100vw - 16px));
  max-height: calc(100vh - 16px);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding: 1.3rem 1.4rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.16);
  color: #0f172a;
  font-size: 1.3rem;
  outline: none;
  .pop-head {
    display: flex;
    gap: 0.9rem;
    align-items: center;
  }
  .pop-icon {
    flex: 0 0 auto;
    width: 3.6rem;
    height: 3.6rem;
    border-radius: 9px;
    border: 1px solid;
    display: flex;
    align-items: center;
    justify-content: center;
    img {
      width: 2.2rem;
      height: 2.2rem;
      image-rendering: pixelated;
    }
  }
  .pop-title {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 0;
  }
  .pop-name {
    font-weight: 800;
    font-size: 1.45rem;
  }
  .pop-badges {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .pop-rarity,
  .pop-owned {
    font-weight: 700;
    font-size: 1.15rem;
    padding: 0.1rem 0.7rem;
    border-radius: 999px;
  }
  .pop-owned {
    background: #f1f5f9;
    color: #334155;
  }
  .pop-desc {
    margin: 0;
    color: #475569;
    line-height: 1.45;
  }
  .pop-label {
    font-size: 1.1rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #64748b;
  }
  .pop-recipes {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }
  .pop-recipe {
    display: flex;
    gap: 0.8rem;
    align-items: center;
    padding: 0.8rem 0.9rem;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    background: #f8fafc;
    &.ready {
      background: #f0fdf4;
      border-color: #bbf7d0;
    }
  }
  .pop-recipe-icon {
    flex: 0 0 auto;
    width: 2.8rem;
    height: 2.8rem;
    border-radius: 7px;
    border: 1px solid;
    display: flex;
    align-items: center;
    justify-content: center;
    img {
      width: 1.7rem;
      height: 1.7rem;
      image-rendering: pixelated;
    }
  }
  .pop-recipe-main {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    flex: 1 1 auto;
    min-width: 0;
  }
  .pop-recipe-name {
    font-weight: 700;
  }
  .pop-recipe-sub {
    font-size: 1.15rem;
    color: #64748b;
  }
  .pop-recipe-count {
    flex: 0 0 auto;
    font-weight: 800;
    color: #475569;
    font-variant-numeric: tabular-nums;
    &.ok {
      color: #15803d;
    }
  }
`;
