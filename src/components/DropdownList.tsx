import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import { Z_INDEX } from '~/constants/zIndex';
import { modalStack } from '~/helpers/modalStack';
import { css } from '@emotion/css';
import { createPortal } from 'react-dom';
import { useOutsideClick } from '~/helpers/hooks';
import { isMobile } from '~/helpers';
import {
  getVisibleArea,
  placeAboveTrigger
} from '~/helpers/dropdownPlacement';

const deviceIsMobile = isMobile(navigator);

function getDropdownPortalTarget() {
  if (typeof document === 'undefined') return null;
  return (
    document.getElementById('outer-layer') ||
    document.getElementById('modal') ||
    document.body
  );
}

function detachPortalContainer(container: HTMLElement) {
  const parent = container.parentNode;
  if (parent && parent.contains(container)) {
    parent.removeChild(container);
  }
}

function attachPortalContainer(container: HTMLElement, target: HTMLElement) {
  if (container.parentNode === target) return;
  detachPortalContainer(container);
  target.appendChild(container);
}

export default function DropdownList({
  xAdjustment = 0,
  children,
  className,
  dropdownContext,
  innerRef,
  style = {},
  triggerRef,
  onHideMenu = () => null,
  onMouseEnter = () => null,
  onMouseLeave = () => null,
  zIndex,
  fitToViewport = false,
  aboveTrigger = false,
  closeOnScroll = deviceIsMobile,
  listProps
}: {
  xAdjustment?: number;
  children: React.ReactNode;
  className?: string;
  dropdownContext: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  innerRef?: React.RefObject<any>;
  style?: React.CSSProperties;
  triggerRef?: React.RefObject<HTMLElement | null>;
  onHideMenu?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  zIndex?: number;
  // Keep the whole list on screen: its width and height stop at the
  // viewport edge on the side it opens toward, and a tall list scrolls.
  fitToViewport?: boolean;
  // Always open upward, inside the area the on-screen keyboard leaves visible,
  // and follow the trigger when that area changes. For triggers that sit in a
  // message bar.
  aboveTrigger?: boolean;
  // By default any scroll outside the menu closes it on phones and tablets.
  closeOnScroll?: boolean;
  // Extra attributes for the list (role, id, aria-label, key handling).
  listProps?: React.HTMLAttributes<HTMLUListElement>;
}) {
  const MenuRef = useRef<HTMLDivElement>(null);
  const [portalContainer] = useState<HTMLElement | null>(() => {
    if (typeof document === 'undefined') return null;
    const element = document.createElement('div');
    element.setAttribute('data-dropdown-portal', 'true');
    element.setAttribute('translate', 'no');
    element.className = 'notranslate';
    return element;
  });
  const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);
  const [movedRect, setMovedRect] = useState<DOMRect | null>(null);
  const { x, y, width, height } = movedRect || dropdownContext;
  const outsideClickRefs = useMemo(
    () => [MenuRef, triggerRef],
    [triggerRef]
  );
  useOutsideClick(outsideClickRefs, onHideMenu, {
    capture: true,
    closeOnScroll,
    // a tap on a feed card that only closes this menu (an app card's Share
    // menu in the Home feed) must not also open the card
    suppressFeedCardNavigation: true
  });
  const displaysToTheRight = useMemo(() => {
    return window.innerWidth / 2 - x > 0;
  }, [x]);
  const isReversed = useMemo(() => {
    return aboveTrigger || window.innerHeight / 2 - y < 0;
  }, [aboveTrigger, y]);
  const edge = 8;
  const horizontalAnchor = Math.max(edge, Math.min(window.innerWidth - edge,
    displaysToTheRight ? x : x + xAdjustment + width));
  const above = aboveTrigger ? placeAboveTrigger(y, getVisibleArea()) : null;
  const verticalAnchor = above ? above.bottom : Math.max(edge, Math.min(window.innerHeight - edge,
    isReversed ? y - 5 : y + height + 5));
  const roomX = fitToViewport
    ? (displaysToTheRight ? window.innerWidth - horizontalAnchor : horizontalAnchor) - edge
    : window.innerWidth - 2 * edge;
  const roomY = above ? above.maxHeight : (isReversed ? verticalAnchor : window.innerHeight - verticalAnchor) - edge;
  const maxWidth = `min(${cssLength(style.maxWidth ?? (fitToViewport ? roomX : Math.max(360, width)))}, ${roomX}px)`;
  const viewportStyle: React.CSSProperties = {
    ...style,
    minWidth: `min(${cssLength(style.minWidth ?? Math.max(180, width))}, ${maxWidth})`,
    maxWidth,
    maxHeight: `min(${cssLength(style.maxHeight ?? roomY)}, ${roomY}px)`,
    overflowY: 'auto',
    overscrollBehavior: 'contain'
  };
  // Menus with their own interactive children handle their own focus.
  const plainItems = !listProps && React.Children.toArray(children).every(
    child => React.isValidElement(child) && (child.type === 'li' || child.type === 'hr')
  );

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!aboveTrigger) return;
    function follow() {
      const rect = triggerRef?.current?.getBoundingClientRect();
      if (rect) setMovedRect(rect);
    }
    // Some phones and tablets report the keyboard or a split view only here.
    window.addEventListener('resize', follow);
    viewport?.addEventListener('resize', follow);
    viewport?.addEventListener('scroll', follow);
    return () => {
      window.removeEventListener('resize', follow);
      viewport?.removeEventListener('resize', follow);
      viewport?.removeEventListener('scroll', follow);
    };
  }, [aboveTrigger, triggerRef]);

  useLayoutEffect(() => {
    if (!portalContainer || typeof document === 'undefined') return;

    const target = getDropdownPortalTarget();
    if (!target) return;

    attachPortalContainer(portalContainer, target);
    setPortalRoot(target);

    const observer = new MutationObserver(() => {
      const currentTarget = getDropdownPortalTarget();
      if (!currentTarget) return;
      if (portalContainer.parentNode !== currentTarget) {
        attachPortalContainer(portalContainer, currentTarget);
        setPortalRoot(currentTarget);
      }
    });

    observer.observe(document.body, { childList: true });

    return () => {
      observer.disconnect();
      setPortalRoot(null);
      detachPortalContainer(portalContainer);
    };
  }, [portalContainer]);

  useLayoutEffect(() => {
    if (plainItems && portalRoot) {
      MenuRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')?.focus({ preventScroll: true });
    }
  }, [plainItems, portalRoot]);

  const resolvedZIndex =
    zIndex ?? modalStack.getOverlayZIndexAboveModals(Z_INDEX.dropdown);

  const dropdownContent = (
    <ErrorBoundary
      componentPath="DropdownList"
      style={{
        zIndex: resolvedZIndex,
        top: 0,
        left: 0,
        position: 'fixed',
        pointerEvents: 'none'
      }}
    >
      <div
        ref={MenuRef}
        className="notranslate"
        translate="no"
        style={{ pointerEvents: 'auto' }}
      >
        <ul
          {...listProps}
          ref={innerRef}
          translate="no"
          style={viewportStyle}
          role={listProps?.role ?? (plainItems ? 'menu' : undefined)}
          onKeyDown={plainItems ? handleMenuKey : listProps?.onKeyDown}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
          className={`${css`
            position: absolute;
            left: ${horizontalAnchor}px;
            top: ${verticalAnchor}px;
            z-index: 10;
            margin: 0;
            transform: translate(
              clamp(calc(8px - ${horizontalAnchor}px), ${displaysToTheRight ? '0px' : '-100%'}, calc(100vw - 8px - ${horizontalAnchor}px - 100%)),
              ${isReversed ? '-100%' : 0}
            );
            list-style: none;
            /* One crisp menu surface site-wide, matching Chat's ActionMenu. */
            padding: 6px;
            background: var(--tw-surface, #ffffff);
            border: 1px solid var(--tw-line, #e2e8f0);
            border-radius: var(--tw-radius-md, 12px);
            box-shadow: var(
              --tw-shadow-pop,
              0 12px 32px -12px rgba(15, 23, 42, 0.28),
              0 2px 6px rgba(15, 23, 42, 0.06)
            );
            font-family: var(--tw-font-ui);
            font-weight: 600;
            display: flex;
            flex-direction: column;
            gap: 4px;
            /* Size to the longest label (no mid-label wraps near a screen
               edge), never wider than the viewport. */
            width: max-content;
            min-width: ${Math.max(180, width)}px;
            max-width: min(360px, calc(100vw - 16px));
            box-sizing: border-box;
            li {
              width: 100%;
              flex-shrink: 0;
              border-radius: 8px;
              padding: 9px 12px;
              text-align: left;
              font-family: var(--tw-font-ui);
              font-size: calc(14 * var(--px));
              font-weight: 600;
              line-height: 1.4;
              color: var(--tw-ink-2, #1e293b);
              cursor: pointer;
              transition: background-color 0.15s ease, color 0.15s ease;
              display: flex;
              align-items: center;
              justify-content: flex-start;
              gap: 10px;
              svg {
                width: 18px;
                flex-shrink: 0;
                font-size: calc(15 * var(--px));
              }
              @media (hover: hover) and (pointer: fine) {
                &:hover {
                  background: var(--tw-well-hover, #f1f5f9);
                  color: var(--tw-ink, #0f172a);
                }
              }
              &:focus-visible {
                outline: none;
                background: var(--tw-well-hover, #f1f5f9);
                box-shadow: inset 0 0 0 2px var(--tw-accent-ring, #cbd5e1);
              }
              &[data-tone='danger'] {
                color: var(--tw-danger-ink, #b91c1c);
              }
              &[data-separated],
              &.dropdown-separated {
                position: relative;
                margin-top: 5px;
                &::before {
                  content: '';
                  position: absolute;
                  top: -5px;
                  left: 4px;
                  right: 4px;
                  border-top: 1px solid var(--tw-line, #e2e8f0);
                }
              }
              a {
                text-decoration: none;
                color: inherit;
              }
            }
            hr,
            [role='separator'] {
              flex-shrink: 0;
              align-self: stretch;
              width: auto;
              height: 0;
              margin: 2px 4px;
              border: 0;
              border-top: 1px solid var(--tw-line, #e2e8f0);
            }
          `} ${className || ''} notranslate`}
        >
          {plainItems ? React.Children.map(children, child => {
            if (!React.isValidElement<React.LiHTMLAttributes<HTMLLIElement>>(child) || child.type !== 'li') return child;
            return React.cloneElement(child, {
              role: 'menuitem', tabIndex: -1
            });
          }) : children}
        </ul>
      </div>
    </ErrorBoundary>
  );

  return portalRoot && portalContainer
    ? createPortal(dropdownContent, portalContainer)
    : dropdownContent;
  function handleMenuKey(event: React.KeyboardEvent<HTMLUListElement>) {
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])'));
    const target = event.target as HTMLElement;
    const index = items.indexOf(target.closest<HTMLElement>('[role="menuitem"]')!);
    if (event.key === 'Escape' || event.key === 'Tab') {
      const trigger = triggerRef?.current;
      const button = trigger?.matches('button, [tabindex]') ? trigger : trigger?.querySelector<HTMLElement>('button, [tabindex]');
      onHideMenu();
      button?.focus({ preventScroll: true });
      if (event.key === 'Tab') return;
    } else if (index < 0) return;
    else if (event.key === 'Enter' || event.key === ' ') {
      (items[index].querySelector<HTMLElement>('a[href],button') || items[index]).click();
    }
    else if (event.key === 'ArrowDown') items[(index + 1) % items.length].focus();
    else if (event.key === 'ArrowUp') items[(index + items.length - 1) % items.length].focus();
    else if (event.key === 'Home') items[0].focus();
    else if (event.key === 'End') items[items.length - 1].focus();
    else return;
    event.preventDefault();
    event.stopPropagation();
  }
}

function cssLength(value: string | number) {
  return typeof value === 'number' ? `${value}px` : value;
}
