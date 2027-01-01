import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState
} from 'react';
import { createPortal } from 'react-dom';
import { css, keyframes } from '@emotion/css';
import { Z_INDEX } from '~/constants/zIndex';
import { modalStack } from '~/helpers/modalStack';
import MaterialCard, { type MaterialCardItem } from './MaterialCard';
import type { CatalogRecipe, SatchelItem } from './types';

export type RecipePopoverItem = MaterialCardItem;

const HOVER_OPEN_MS = 140;
const HOVER_CLOSE_MS = 180;
// A pointer only crossing the trigger asks for nothing.
const HOVER_LOAD_MS = 120;
const GAP = 6;
// About the tallest the card gets.
const ROOM_WANTED = 440;

// Opens a material's card on hover (mouse) or tap (touch/keyboard). The card is
// portaled above modals, stays inside the viewport, and closes on outside
// click, Escape or scroll. `as`:
//  - 'button' (default): a chip or an item icon.
//  - 'text': the material's name inside a sentence; it wraps like text.
//  - 'hover': the child already does something when pressed. Its press stays,
//    and the card opens on hover only.
export default function MaterialRecipePopover({
  item,
  recipes,
  ownedBySlug,
  ownedItem,
  as = 'button',
  hoverDelayMs = HOVER_OPEN_MS,
  tabbable = true,
  onWanted,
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
  ownedItem?: SatchelItem;
  as?: 'button' | 'text' | 'hover';
  hoverDelayMs?: number;
  // False for a second trigger to the same card beside a tabbable one.
  tabbable?: boolean;
  // The card is about to open: time to load what it shows.
  onWanted?: () => void;
  className?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Above the trigger the card is held by its bottom edge, so it grows away
  // from the pointer as its price and facts arrive.
  const [position, setPosition] = useState<{
    left: number;
    top?: number;
    bottom?: number;
  } | null>(null);
  const triggerRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelId = useId();

  const clearTimers = useCallback(() => {
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    if (loadTimerRef.current) clearTimeout(loadTimerRef.current);
    openTimerRef.current = null;
    closeTimerRef.current = null;
    loadTimerRef.current = null;
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  useLayoutEffect(() => {
    if (!open) return;
    let side: 'below' | 'above' | undefined;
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
      const roomBelow = window.innerHeight - margin - (trigger.bottom + GAP);
      const roomAbove = trigger.top - GAP - margin;
      // The side is picked once, for the full card: a small one that is still
      // loading must not jump across later.
      side ??=
        roomBelow >= ROOM_WANTED || roomBelow >= roomAbove ? 'below' : 'above';
      const fits = panel.height <= (side === 'below' ? roomBelow : roomAbove);
      const next = !fits
        ? { left, top: Math.max(margin, window.innerHeight - panel.height - margin) }
        : side === 'below'
          ? { left, top: trigger.bottom + GAP }
          : { left, bottom: window.innerHeight - trigger.top + GAP };
      setPosition((prev) =>
        prev?.top === next.top &&
        prev?.bottom === next.bottom &&
        prev?.left === next.left
          ? prev
          : next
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

  const hoverProps = {
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      clearTimers();
      if (open) return;
      if (onWanted) loadTimerRef.current = setTimeout(onWanted, HOVER_LOAD_MS);
      openTimerRef.current = setTimeout(show, hoverDelayMs);
    },
    onPointerLeave: (event: React.PointerEvent) => {
      if (event.pointerType === 'mouse') scheduleClose();
    }
  };
  const pressProps = {
    'aria-label': ariaLabel,
    'aria-expanded': open,
    'aria-controls': open ? panelId : undefined,
    'aria-haspopup': 'dialog' as const,
    tabIndex: tabbable ? 0 : -1,
    onClick: (event: React.MouseEvent) => {
      event.stopPropagation();
      toggle();
    }
  };

  return (
    <>
      {as === 'hover' ? (
        <span
          ref={triggerRef as React.RefObject<HTMLSpanElement>}
          className={className}
          style={style}
          onClickCapture={hide}
          {...hoverProps}
        >
          {children}
        </span>
      ) : as === 'text' ? (
        <span
          ref={triggerRef as React.RefObject<HTMLSpanElement>}
          role="button"
          className={className}
          style={style}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            if (!event.repeat) toggle();
          }}
          {...pressProps}
          {...hoverProps}
        >
          {children}
        </span>
      ) : (
        <button
          ref={triggerRef as React.RefObject<HTMLButtonElement>}
          type="button"
          className={className}
          style={style}
          onKeyDown={(event) => event.stopPropagation()}
          {...pressProps}
          {...hoverProps}
        >
          {children}
        </button>
      )}
      {open &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label={`About ${item.name}`}
            className={panelCls}
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') clearTimers();
            }}
            onPointerLeave={(event) => {
              if (event.pointerType === 'mouse') scheduleClose();
            }}
            onClick={(event) => event.stopPropagation()}
            style={{
              ...(position || { top: 0, left: 0 }),
              visibility: position ? 'visible' : 'hidden',
              zIndex: modalStack.getOverlayZIndexAboveModals(
                Z_INDEX.popoverElevated
              )
            }}
          >
            <MaterialCard
              item={item}
              recipes={recipes}
              ownedBySlug={ownedBySlug}
              ownedItem={ownedItem}
            />
          </div>,
          document.getElementById('outer-layer') || document.body
        )}
    </>
  );

  function show() {
    setPosition(null);
    setOpen(true);
  }

  function hide() {
    clearTimers();
    setOpen(false);
  }

  function toggle() {
    clearTimers();
    if (open) return setOpen(false);
    onWanted?.();
    show();
  }

  function scheduleClose() {
    clearTimers();
    closeTimerRef.current = setTimeout(() => setOpen(false), HOVER_CLOSE_MS);
  }
}

const appear = keyframes`
  from { opacity: 0; transform: translateY(4px); }
`;

const panelCls = css`
  position: fixed;
  width: min(320px, calc(100vw - 16px));
  max-height: calc(100vh - 16px);
  overflow-y: auto;
  background: #ffffff;
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 14px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.16);
  text-align: left;
  animation: ${appear} 0.14s ease-out;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;
