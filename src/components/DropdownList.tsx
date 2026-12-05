import React, {
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import { Color } from '~/constants/css';
import { Z_INDEX } from '~/constants/zIndex';
import { modalStack } from '~/helpers/modalStack';
import { css } from '@emotion/css';
import { createPortal } from 'react-dom';
import { useOutsideClick } from '~/helpers/hooks';
import { isMobile } from '~/helpers';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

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
  // Extra attributes for the list (role, id, aria-label, key handling).
  listProps?: React.HTMLAttributes<HTMLUListElement>;
}) {
  const MenuRef = useRef(null);
  const [portalContainer] = useState<HTMLElement | null>(() => {
    if (typeof document === 'undefined') return null;
    const element = document.createElement('div');
    element.setAttribute('data-dropdown-portal', 'true');
    element.setAttribute('translate', 'no');
    element.className = 'notranslate';
    return element;
  });
  const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);
  const { x, y, width, height } = dropdownContext;
  const outsideClickRefs = useMemo(
    () => [MenuRef, triggerRef],
    [triggerRef]
  );
  useOutsideClick(outsideClickRefs, onHideMenu, {
    capture: true,
    closeOnScroll: deviceIsMobile,
    // a tap on a feed card that only closes this menu (an app card's Share
    // menu in the Home feed) must not also open the card
    suppressFeedCardNavigation: true
  });
  const displaysToTheRight = useMemo(() => {
    return window.innerWidth / 2 - x > 0;
  }, [x]);
  const isReversed = useMemo(() => {
    return window.innerHeight / 2 - y < 0;
  }, [y]);
  const viewportFitStyle = useMemo<React.CSSProperties | null>(() => {
    if (!fitToViewport) return null;
    const edge = 8;
    const gap = 5;
    const roomX = displaysToTheRight
      ? window.innerWidth - x - edge
      : x + xAdjustment + width - edge;
    const roomY = isReversed
      ? y - gap - edge
      : window.innerHeight - (y + height + gap) - edge;
    return {
      maxWidth: Math.max(160, roomX),
      maxHeight: Math.max(120, roomY),
      overflowY: 'auto',
      overscrollBehavior: 'contain'
    };
  }, [
    displaysToTheRight,
    fitToViewport,
    height,
    isReversed,
    width,
    x,
    xAdjustment,
    y
  ]);
  const { getColor: getFilterColor } = useRoleColor('filter', {
    fallback: 'logoBlue'
  });
  const highlightBg = useMemo(
    () => getFilterColor(0.14) || Color.highlightGray(),
    [getFilterColor]
  );
  const highlightBorder = useMemo(
    () => getFilterColor(0.32) || Color.borderGray(),
    [getFilterColor]
  );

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

  const resolvedZIndex =
    zIndex ?? modalStack.getOverlayZIndexAboveModals(Z_INDEX.dropdown);

  const dropdownContent = (
    <ErrorBoundary
      componentPath="DropdownList"
      style={{
        zIndex: resolvedZIndex,
        top: 0,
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
          style={viewportFitStyle ? { ...style, ...viewportFitStyle } : style}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
          className={`${css`
            position: absolute;
            left: ${`${
              displaysToTheRight
                ? `${x}px`
                : `CALC(${x + xAdjustment}px + ${width}px)`
            }`};
            top: ${isReversed
              ? `CALC(${y}px - 0.5rem)`
              : `CALC(${y}px + ${height}px + 0.5rem)`};
            z-index: 10;
            padding: 0.6rem;
            margin: 0;
            transform: translate(
              ${displaysToTheRight ? 0 : '-100%'},
              ${isReversed ? '-100%' : 0}
            );
            list-style: none;
            background: #fff;
            border: 1px solid var(--ui-border);
            border-radius: 12px;
            box-shadow: 0 22px 45px -24px rgba(15, 23, 42, 0.32);
            font-weight: 600;
            display: flex;
            flex-direction: column;
            gap: 0.35rem;
            min-width: ${Math.max(180, width)}px;
            li {
              width: 100%;
              border-radius: 9px;
              padding: 0.9rem 1.1rem;
              text-align: center;
              font-size: 1.45rem;
              color: ${Color.darkGray()};
              cursor: pointer;
              transition: background 0.15s ease, color 0.15s ease,
                box-shadow 0.15s ease;
              display: flex;
              align-items: center;
              justify-content: center;
              gap: 0.75rem;
              @media (hover: hover) and (pointer: fine) {
                &:hover {
                  background: ${highlightBg};
                  color: ${Color.black()};
                  box-shadow: inset 0 0 0 1px ${highlightBorder};
                }
              }
              a {
                text-decoration: none;
                color: inherit;
              }
            }
          `} ${className || ''} notranslate`}
        >
          {children}
        </ul>
      </div>
    </ErrorBoundary>
  );

  return portalRoot && portalContainer
    ? createPortal(dropdownContent, portalContainer)
    : dropdownContent;
}
