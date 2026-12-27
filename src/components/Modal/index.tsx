import React, {
  forwardRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useMemo,
  PropsWithChildren,
  createContext,
  isValidElement,
  useContext
} from 'react';
import { createPortal } from 'react-dom';
import { css, cx } from '@emotion/css';
import { keyframes } from '@emotion/react';
import { Color } from '~/constants/css';
import { APP_SHELL_KEYBOARD_INSET_STYLE } from '~/constants/appShell';
import { isMobile, isTablet } from '~/helpers';
import Icon from '~/components/Icon';
import ErrorBoundary from '~/components/ErrorBoundary';
import ModalFooter, { ModalFooterContext } from './Footer';
import { lockBodyScroll } from '~/helpers/bodyScrollLock';
import { useHoldLazyContent } from '~/helpers/lazyPlaceholder';
import {
  modalStack,
  shouldUseModalBodyBottomBorder,
  type ModalLayerTier
} from '~/helpers/modalStack';

function safeRender(node: React.ReactNode): React.ReactNode {
  if (isValidElement(node)) return node;
  if ((node as any)?.$$typeof === Symbol.for('react.portal')) {
    return node;
  }
  if (
    typeof node === 'string' ||
    typeof node === 'number' ||
    typeof node === 'boolean'
  )
    return node;
  if (!node) return null;
  if (Array.isArray(node)) {
    return node.map((n, i) => (
      <React.Fragment key={i}>{safeRender(n)}</React.Fragment>
    ));
  }
  return null;
}

const fadeIn = keyframes`
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
`;

const slideIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(-20px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
`;

const fadeOut = keyframes`
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
`;

const slideOut = keyframes`
  from {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
  to {
    opacity: 0;
    transform: translateY(-20px) scale(0.95);
  }
`;

type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'fullscreen';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  size?: ModalSize;
  showCloseButton?: boolean;
  hasHeader?: boolean;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  className?: string;
  style?: React.CSSProperties;
  /** @deprecated Stacking is automatic (LIFO open order via modalStack). */
  priority?: boolean;
  /** A file opened from the floating companion window must appear above it. */
  aboveAssistant?: boolean;
  /** @deprecated Stacking is automatic (LIFO open order via modalStack). */
  modalLevel?: number;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  loading?: boolean;
  preventBodyScroll?: boolean;
  animationDuration?: number;
  portalTarget?: HTMLElement;
  allowOverflow?: boolean;
  bodyPadding?: string | number;
  bodyClassName?: string;
  bodyRef?: React.Ref<HTMLDivElement>;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  /** Used for error boundary reporting - identifies which modal threw an error */
  modalKey?: string;
  /** An XP or coin activity: Zero and Ciel may show it but never act in it. */
  xpActivity?: boolean;
}

const sizeMap: Record<ModalSize, { width: string; maxWidth: string }> = {
  sm: { width: '90vw', maxWidth: 'calc(400 * var(--px))' },
  md: { width: '90vw', maxWidth: 'calc(600 * var(--px))' },
  lg: { width: '90vw', maxWidth: 'calc(800 * var(--px))' },
  xl: { width: '90vw', maxWidth: 'calc(1200 * var(--px))' },
  fullscreen: { width: '100vw', maxWidth: '100vw' }
};

const deviceIsMobile = isMobile(navigator);
const deviceIsTablet = isTablet(navigator);

function stopModalEventPropagation(event: React.SyntheticEvent) {
  event.stopPropagation();
}

// Keeps Tab inside a dialog (also used by full-screen surfaces such as the
// app-address checkout).
export function trapModalFocus(event: KeyboardEvent, modal: HTMLDivElement) {
  if (event.defaultPrevented) return;

  const focusableElements = Array.from(
    modal.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter(
    (element) =>
      element.getAttribute('aria-hidden') !== 'true' &&
      (element.offsetWidth > 0 || element.offsetHeight > 0)
  );

  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];
  const activeElement = modal.ownerDocument.activeElement;

  if (!firstElement || !lastElement) {
    event.preventDefault();
    modal.focus();
    return;
  }

  if (event.shiftKey) {
    if (
      activeElement === modal ||
      activeElement === firstElement ||
      !modal.contains(activeElement)
    ) {
      event.preventDefault();
      lastElement.focus();
    }
    return;
  }

  if (
    activeElement === modal ||
    activeElement === lastElement ||
    !modal.contains(activeElement)
  ) {
    event.preventDefault();
    firstElement.focus();
  }
}

const Modal = forwardRef<HTMLDivElement, PropsWithChildren<ModalProps>>(
  (
    {
      isOpen,
      onClose,
      title,
      size = 'md',
      showCloseButton = true,
      hasHeader = true,
      closeOnBackdropClick = true,
      closeOnEscape = true,
      className = '',
      style = {},
      priority: _priority = false,
      aboveAssistant = false,
      modalLevel: _modalLevel,
      header,
      footer,
      loading = false,
      preventBodyScroll = true,
      animationDuration = 200,
      portalTarget,
      allowOverflow = false,
      bodyPadding,
      bodyClassName = '',
      bodyRef,
      'aria-label': ariaLabel,
      'aria-labelledby': ariaLabelledby,
      'aria-describedby': ariaDescribedby,
      modalKey,
      xpActivity = false,
      children
    },
    ref
  ) => {
    // A window opened from inside an XP activity (a game's success or
    // challenge window) is part of it: it renders beside the activity in the
    // DOM, so the mark travels through React instead.
    const insideXpActivity = useContext(XpActivityContext);
    const marksXpActivity = xpActivity || insideXpActivity;
    const inheritedTier = useContext(ModalTierContext);
    const resolvedTier: ModalLayerTier =
      aboveAssistant || inheritedTier === 'aboveAssistant'
        ? 'aboveAssistant'
        : 'normal';
    // An open window keeps the lazy list item it was opened from mounted
    // (lazyPlaceholder.ts): an item swapped for its stand-in would close it.
    useHoldLazyContent(isOpen);
    const [isAnimating, setIsAnimating] = useState(false);
    const [shouldRender, setShouldRender] = useState(isOpen);
    const modalRef = useRef<HTMLDivElement>(null);
    const backdropRef = useRef<HTMLDivElement>(null);
    const previousActiveElement = useRef<HTMLElement | null>(null);
    const [modalId] = useState(() => modalStack.allocateId());
    const wasOpenRef = useRef(false);
    const openOrderRef = useRef(0);
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      openOrderRef.current = modalStack.allocateOpenOrder();
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
    }

    const setDialogRef = useCallback(
      (node: HTMLDivElement | null) => {
        modalRef.current = node;
        if (typeof ref === 'function') {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref]
    );

    // Create a unique container for this modal instance to prevent portal conflicts
    const [container] = useState(() => {
      const el = document.createElement('div');
      el.setAttribute('data-modal-container', String(modalId));
      el.setAttribute('translate', 'no');
      el.className = 'notranslate';
      return el;
    });
    const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);
    const [footerContainer, setFooterContainer] = useState<HTMLDivElement | null>(null);
    const footerHost = useMemo(
      () => ({ container: footerContainer, fullscreen: size === 'fullscreen' }),
      [footerContainer, size]
    );

    const resolvedBodyPadding =
      bodyPadding !== undefined
        ? typeof bodyPadding === 'number'
          ? `${bodyPadding}px`
          : bodyPadding
        : deviceIsMobile
          ? '0.75rem'
          : '1.25rem';
    // A flex container that scrolls drops its bottom padding from the
    // scrollable overflow region, so the last row of a scrolled body ends up
    // flush against the modal edge. Rendering that space as a transparent
    // bottom border keeps it outside the scrollport, where it always shows.
    // Only a single length can become a border width; a shorthand keeps the
    // plain padding it asked for.
    const bodyBottomSpacingIsBorder =
      shouldUseModalBodyBottomBorder(resolvedBodyPadding);

    const isContainerActive = isOpen || shouldRender;

    useLayoutEffect(() => {
      if (!isContainerActive) return;
      const target = portalTarget || document.getElementById('modal');
      if (target && container) {
        target.appendChild(container);
        setPortalRoot(target);
        return () => {
          setPortalRoot(null);
          if (container.parentNode === target) {
            target.removeChild(container);
          }
        };
      }
    }, [isContainerActive, portalTarget, container]);

    const [zIndex, setZIndex] = useState<number>(() =>
      modalStack.previewZIndex(resolvedTier)
    );

    useLayoutEffect(() => {
      if (!isOpen) return;
      const assigned = modalStack.register(modalId, {
        openOrder: openOrderRef.current,
        tier: resolvedTier
      });
      setZIndex(assigned);
      const unsubscribe = modalStack.subscribe(() => {
        const current = modalStack.getZIndex(modalId);
        if (current !== undefined) {
          setZIndex((prev) => (prev === current ? prev : current));
        }
      });

      return () => {
        unsubscribe();
        modalStack.unregister(modalId);
      };
    }, [isOpen, modalId, resolvedTier]);

    // For width behavior only: treat tablet-landscape like desktop
    const isLandscape =
      typeof window !== 'undefined' && window.innerWidth > window.innerHeight;

    const { width, maxWidth, height } = useMemo(() => {
      const baseSize = sizeMap[size];

      if (size === 'fullscreen') {
        return {
          width: '100%',
          maxWidth: '100vw',
          height: '100%'
        };
      }

      if (deviceIsTablet) {
        if (isLandscape) {
          return {
            ...baseSize,
            height: 'auto'
          };
        }
        return {
          width: '85vw',
          maxWidth: baseSize.maxWidth,
          height: 'auto'
        };
      }

      if (deviceIsMobile) {
        return {
          width: 'calc(100vw - 16px)',
          maxWidth: size === 'sm' ? '350px' : 'calc(100vw - 16px)',
          height: 'auto'
        };
      }

      return {
        ...baseSize,
        height: 'auto'
      };
    }, [size, isLandscape]);

    useEffect(() => {
      if (!preventBodyScroll || !isOpen) return;

      const targetDocument = portalTarget?.ownerDocument ?? document;
      const bodyElement = targetDocument?.body;
      if (!bodyElement) return;

      return lockBodyScroll(bodyElement);
    }, [isOpen, preventBodyScroll, portalTarget]);

    useEffect(() => {
      if (!isOpen) return;

      const targetDocument = portalTarget?.ownerDocument ?? document;
      function handleDocumentKeyDown(event: KeyboardEvent) {
        if (event.defaultPrevented || event.isComposing || event.keyCode === 229) {
          return;
        }
        if (!modalStack.isTopModal(modalId)) return;
        if (event.key === 'Escape' && closeOnEscape) {
          event.preventDefault();
          event.stopPropagation();
          onClose();
          return;
        }
        // Zero and Ciel's floating window sits above modals and keeps its
        // own keyboard focus.
        const fromAgentWindow = (event.target as Element | null)?.closest?.(
          '[data-website-agent-ui]'
        );
        if (event.key === 'Tab' && modalRef.current && !fromAgentWindow) {
          trapModalFocus(event, modalRef.current);
        }
      }

      // Let a search field, editor or nested popup consume Escape first.
      targetDocument.addEventListener('keydown', handleDocumentKeyDown);
      return () =>
        targetDocument.removeEventListener(
          'keydown',
          handleDocumentKeyDown
        );
    }, [closeOnEscape, isOpen, onClose, modalId, portalTarget]);

    useEffect(() => {
      if (!isOpen) return;

      const targetDocument = portalTarget?.ownerDocument ?? document;
      const targetWindow = targetDocument.defaultView ?? window;
      const previouslyFocusedElement = targetDocument.activeElement as HTMLElement | null;
      previousActiveElement.current = previouslyFocusedElement;
      const focusTimer = targetWindow.setTimeout(() => {
        const modal = modalRef.current;
        if (modal && !modal.contains(targetDocument.activeElement)) {
          modal.focus();
        }
        if (allowOverflow && backdropRef.current) {
          backdropRef.current.scrollTop = 0;
        }
      }, 50);

      return () => {
        targetWindow.clearTimeout(focusTimer);
        if (previousActiveElement.current !== previouslyFocusedElement) return;
        if (previouslyFocusedElement?.isConnected) {
          previouslyFocusedElement.focus();
        }
        previousActiveElement.current = null;
      };
    }, [isOpen, allowOverflow, portalTarget]);

    useEffect(() => {
      if (isOpen) {
        setShouldRender(true);
        setIsAnimating(false);
      } else if (shouldRender) {
        setIsAnimating(true);

        const endTimer = setTimeout(() => {
          setShouldRender(false);
          setIsAnimating(false);
        }, animationDuration);

        return () => clearTimeout(endTimer);
      }
    }, [isOpen, shouldRender, animationDuration]);

    const handleBackdropClick = useCallback(
      (event: React.MouseEvent) => {
        event.stopPropagation();
        if (closeOnBackdropClick && event.target === backdropRef.current) {
          onClose();
        }
      },
      [closeOnBackdropClick, onClose]
    );

    if (!shouldRender) return null;

    const modalContent = (
      <ErrorBoundary componentPath={modalKey || 'Modal/index'}>
        <div
          ref={backdropRef}
          translate="no"
          className={`${css`
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            /* Fixed positioning is relative to the LAYOUT viewport, which the
               on-screen keyboard does not shrink; without this the backdrop —
               and the inputs it centers — extend behind the keyboard. */
            bottom: ${APP_SHELL_KEYBOARD_INSET_STYLE};
            z-index: ${zIndex};
            display: flex;
            width: 100%;
            align-items: ${allowOverflow ? 'flex-start' : 'center'};
            justify-content: center;
            background-color: rgba(15, 23, 42, 0.45);
            animation: ${!isAnimating ? fadeIn : fadeOut} ${animationDuration}ms
              ease-out;
            padding: ${size === 'fullscreen'
              ? '0'
              : deviceIsMobile
                ? '8px'
                : deviceIsTablet
                  ? '1rem'
                  : '2rem'};
            ${allowOverflow && size !== 'fullscreen'
              ? `padding-top: ${
                  deviceIsMobile
                    ? '0.75rem'
                    : deviceIsTablet
                      ? '1.25rem'
                      : '2rem'
                };`
              : ''}
            overflow-y: auto;
            overscroll-behavior: contain;
            touch-action: manipulation;
          `} notranslate`}
          onClick={handleBackdropClick}
          onMouseDown={stopModalEventPropagation}
          onMouseUp={stopModalEventPropagation}
          onPointerCancel={stopModalEventPropagation}
          onPointerDown={stopModalEventPropagation}
          onPointerMove={stopModalEventPropagation}
          onPointerUp={stopModalEventPropagation}
          onTouchEnd={stopModalEventPropagation}
          onTouchStart={stopModalEventPropagation}
        >
          <div
            ref={setDialogRef}
            className={css`
              position: relative;
              width: ${width};
              max-width: ${maxWidth};
              ${height !== 'auto' ? `height: ${height};` : ''}
              ${size === 'fullscreen'
                ? 'max-height: 100%;'
                : allowOverflow
                  ? ''
                  : 'max-height: 95%;'}
              background-color: var(--tw-surface, #ffffff);
              border: ${size === 'fullscreen'
                ? 'none'
                : '1px solid var(--tw-line, #e2e8f0)'};
              border-radius: ${size === 'fullscreen'
                ? '0'
                : deviceIsMobile
                  ? '14px'
                  : 'var(--tw-radius-lg, 16px)'};
              box-shadow: var(
                --tw-shadow-modal,
                0 2px 4px rgba(15, 23, 42, 0.05),
                0 22px 48px rgba(15, 23, 42, 0.14)
              );
              animation: ${!isAnimating ? slideIn : slideOut}
                ${animationDuration}ms ease-out;
              display: flex;
              flex-direction: column;
              overflow: hidden;
              ${className}

              &:focus {
                outline: none;
              }
            `}
            style={style}
            onClick={(e) => e.stopPropagation()}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledby}
            aria-describedby={ariaDescribedby}
            {...(marksXpActivity ? { 'data-agent-no-play': '' } : {})}
          >
            {hasHeader && (header || title || showCloseButton) && (
              <div
                className={css`
                  display: flex;
                  align-items: center;
                  justify-content: space-between;
                  gap: calc(10 * var(--px));
                  padding: ${deviceIsMobile
                    ? 'calc(10 * var(--px)) calc(10 * var(--px)) calc(10 * var(--px)) calc(16 * var(--px))'
                    : 'calc(12 * var(--px)) calc(12 * var(--px)) calc(12 * var(--px)) calc(22 * var(--px))'};
                  border-bottom: ${header || title
                    ? '1px solid var(--tw-line, #e2e8f0)'
                    : 'none'};
                  background-color: var(--tw-surface, #ffffff);
                  ${size === 'fullscreen'
                    ? ''
                    : 'border-radius: var(--tw-radius-lg, 16px) var(--tw-radius-lg, 16px) 0 0;'}
                  flex-shrink: 0;
                `}
              >
                <div
                  className={css`
                    flex: 1;
                    min-width: 0;
                    overflow-wrap: anywhere;
                    font-family: var(--tw-font-ui);
                    font-size: ${deviceIsMobile || deviceIsTablet
                      ? 'calc(16 * var(--px))'
                      : 'calc(17 * var(--px))'};
                    font-weight: 700;
                    letter-spacing: -0.01em;
                    color: var(--tw-ink, #0f172a);
                  `}
                  id={ariaLabelledby}
                >
                  {safeRender(header || title)}
                </div>

                {showCloseButton && (
                  <button
                    className={css`
                      display: inline-flex;
                      align-items: center;
                      justify-content: center;
                      width: calc(36 * var(--px));
                      height: calc(36 * var(--px));
                      background: transparent;
                      border: 1px solid transparent;
                      border-radius: var(--tw-radius-sm, calc(10 * var(--px)));
                      color: var(--tw-muted, #64748b);
                      font-size: calc(16 * var(--px));
                      cursor: pointer;
                      transition:
                        background-color 0.15s var(--tw-ease),
                        color 0.15s var(--tw-ease);
                      flex-shrink: 0;
                      -webkit-tap-highlight-color: transparent;

                      @media (hover: hover) and (pointer: fine) {
                        &:hover {
                          background-color: var(--tw-well-hover, #f1f5f9);
                          color: var(--tw-ink, #0f172a);
                        }
                      }

                      &:active {
                        background-color: var(--tw-line, #e2e8f0);
                      }

                      &:focus-visible {
                        outline: none;
                        box-shadow: 0 0 0 3px var(--tw-accent-ring);
                      }
                    `}
                    onClick={onClose}
                    aria-label="Close modal"
                    type="button"
                  >
                    <Icon icon="times" />
                  </button>
                )}
              </div>
            )}

            {!hasHeader && showCloseButton && (
              <button
                className={css`
                  position: absolute;
                  top: ${deviceIsMobile ? 'calc(8 * var(--px))' : 'calc(12 * var(--px))'};
                  right: ${deviceIsMobile ? 'calc(8 * var(--px))' : 'calc(12 * var(--px))'};
                  display: inline-flex;
                  align-items: center;
                  justify-content: center;
                  width: calc(36 * var(--px));
                  height: calc(36 * var(--px));
                  background: transparent;
                  border: 1px solid transparent;
                  border-radius: var(--tw-radius-sm, calc(10 * var(--px)));
                  color: var(--tw-muted, #64748b);
                  font-size: calc(16 * var(--px));
                  cursor: pointer;
                  transition:
                    background-color 0.15s var(--tw-ease),
                    color 0.15s var(--tw-ease);
                  z-index: 1;
                  -webkit-tap-highlight-color: transparent;

                  @media (hover: hover) and (pointer: fine) {
                    &:hover {
                      background-color: var(--tw-well-hover, #f1f5f9);
                      color: var(--tw-ink, #0f172a);
                    }
                  }

                  &:active {
                    background-color: var(--tw-line, #e2e8f0);
                  }

                  &:focus-visible {
                    outline: none;
                    box-shadow: 0 0 0 3px var(--tw-accent-ring);
                  }
                `}
                onClick={onClose}
                aria-label="Close modal"
                type="button"
              >
                <Icon icon="times" />
              </button>
            )}

            <div
              ref={bodyRef}
              className={cx(
                css`
                  flex: 1;
                  min-height: 0;
                  overflow-y: ${allowOverflow ? 'visible' : 'auto'};
                  overscroll-behavior: contain;
                  width: 100%;
                  display: flex;
                  justify-content: center;
                  /* Keep align-items at flex-start (not default stretch) on a
                     height-constrained scrolling row flex container: stretch
                     clamps tall height:auto children to the scrollport height,
                     causing their background, bottom padding, and sticky bounds
                     to cut off mid-scroll. */
                  align-items: flex-start;
                  padding: ${resolvedBodyPadding};
                  ${bodyBottomSpacingIsBorder
                    ? `padding-bottom: 0; border-bottom: ${resolvedBodyPadding} solid transparent;`
                    : ''}
                  position: relative;
                  font-size: 1.5rem;
                `,
                bodyClassName
              )}
            >
              {loading ? (
                <div
                  className={css`
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    min-height: 200px;
                    margin: auto;
                    color: ${Color.gray()};
                  `}
                >
                  <Icon icon="spinner" pulse />
                  <span style={{ marginLeft: '0.5rem' }}>Loading...</span>
                </div>
              ) : (
                <ErrorBoundary
                  componentPath={
                    modalKey ? `${modalKey}/children` : 'Modal/children'
                  }
                >
                  <ModalFooterContext.Provider value={footerHost}>
                    <ModalTierContext.Provider value={resolvedTier}>
                      <XpActivityContext.Provider value={marksXpActivity}>
                        {children}
                      </XpActivityContext.Provider>
                    </ModalTierContext.Provider>
                  </ModalFooterContext.Provider>
                </ErrorBoundary>
              )}
            </div>

            <div
              ref={setFooterContainer}
              className={css`
                width: 100%;
                flex-shrink: 0;
                &:empty { display: none; }
              `}
            >
              {footer && (
                <ModalFooterContext.Provider value={null}>
                  <ModalFooter fullscreen={size === 'fullscreen'}>
                    {safeRender(footer)}
                  </ModalFooter>
                </ModalFooterContext.Provider>
              )}
            </div>
          </div>
        </div>
      </ErrorBoundary>
    );

    if (portalRoot) return createPortal(modalContent, container);
    // Wait for the layout effect to attach an available portal container before
    // mounting children. An inline-to-portal move remounts them and repeats
    // effects (such as chat instruction generation); a detached portal would
    // instead give their first layout effects incorrect measurements.
    return portalTarget || document.getElementById('modal') ? null : modalContent;
  }
);

Modal.displayName = 'Modal';

// Set inside an XP activity's modal (xpActivity), for the windows it opens.
const XpActivityContext = createContext(false);
// Propagates the modal tier (e.g. aboveAssistant) so child dialogs opened from
// inside an above-assistant modal stay above their parent instead of dropping
// into the normal tier underneath.
const ModalTierContext = createContext<ModalLayerTier>('normal');

export default Modal;
