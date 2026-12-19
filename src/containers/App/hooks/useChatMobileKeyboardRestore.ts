import { useEffect } from 'react';
import {
  createChatMobileKeyboardRestoreController,
  isChatMobileKeyboardEnvironment,
  isEditableChatElement,
  type EditableElementLike
} from '../helpers/chatMobileKeyboardRestore';

/**
 * Recovers stuck iOS Safari viewport pan (`visualViewport.offsetTop` /
 * `offsetLeft`) and horizontal caret-reveal drift on `#App` when the on-screen
 * keyboard closes on `/chat`.
 *
 * Chat deliberately disables `useMobileKeyboardInset` so mobile Safari retains
 * native keyboard ownership while typing. However, WebKit can leave the visual
 * viewport offset stuck after keyboard dismissal (even when `window.scrollY ===
 * 0`) and can horizontally scroll `#App`'s `170vw` workspace to reveal the
 * caret, leaving the composer shifted into `RightMenu`.
 */
export default function useChatMobileKeyboardRestore({
  enabled = false
}: {
  enabled?: boolean;
} = {}) {
  useEffect(() => {
    if (!enabled) return;
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const mobileOrTouch = isChatMobileKeyboardEnvironment({
      innerWidth: window.innerWidth,
      maxTouchPoints:
        typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0,
      hasTouchStart: 'ontouchstart' in window,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : ''
    });
    if (!mobileOrTouch) return;

    const getAppElement = () => document.getElementById('App');

    const controller = createChatMobileKeyboardRestoreController({
      readSnapshot: () => {
        const vv = window.visualViewport;
        const root = document.documentElement;
        const body = document.body;
        const appElement = getAppElement();
        return {
          layoutHeight: root?.clientHeight || window.innerHeight || 0,
          visualViewportHeight: vv ? vv.height : null,
          visualViewportOffsetTop: vv ? vv.offsetTop : 0,
          visualViewportOffsetLeft: vv ? vv.offsetLeft : 0,
          visualViewportScale: vv ? vv.scale || 1 : 1,
          windowScrollX: window.scrollX || 0,
          windowScrollY: window.scrollY || 0,
          documentElementScrollTop: root?.scrollTop || 0,
          documentElementScrollLeft: root?.scrollLeft || 0,
          bodyScrollTop: body?.scrollTop || 0,
          bodyScrollLeft: body?.scrollLeft || 0,
          appScrollTop: appElement ? appElement.scrollTop : null,
          appScrollLeft: appElement ? appElement.scrollLeft : null,
          hasFocusedEditable: isEditableChatElement(
            document.activeElement as EditableElementLike | null
          )
        };
      },
      isEditableElement: (target) =>
        isEditableChatElement(target as EditableElementLike | null),
      scrollWindowToOrigin: () => {
        window.scrollTo(0, 0);
      },
      resetDocumentElementScrollTop: () => {
        if (document.documentElement) {
          document.documentElement.scrollTop = 0;
        }
      },
      resetDocumentElementScrollLeft: () => {
        if (document.documentElement) {
          document.documentElement.scrollLeft = 0;
        }
      },
      resetBodyScrollTop: () => {
        if (document.body) {
          document.body.scrollTop = 0;
        }
      },
      resetBodyScrollLeft: () => {
        if (document.body) {
          document.body.scrollLeft = 0;
        }
      },
      resetAppScrollTop: () => {
        const appElement = getAppElement();
        if (appElement && appElement.scrollTop !== 0) {
          appElement.scrollTop = 0;
        }
      },
      setAppScrollLeft: (left) => {
        const appElement = getAppElement();
        if (appElement) {
          appElement.scrollLeft = left;
        }
      },
      setTimeout: (callback, delayMs) => window.setTimeout(callback, delayMs),
      clearTimeout: (timerId) => window.clearTimeout(timerId),
      requestAnimationFrame: (callback) =>
        window.requestAnimationFrame(callback),
      cancelAnimationFrame: (frameId) => window.cancelAnimationFrame(frameId)
    });

    const visualViewport = window.visualViewport;
    const appElement = getAppElement();

    const handleFocusIn = (event: FocusEvent) => {
      controller.handleFocusIn(event.target);
    };
    const handleFocusOut = (event: FocusEvent) => {
      controller.handleFocusOut(event.relatedTarget);
    };
    const handleVisualViewportResize = () => {
      controller.handleVisualViewportResize();
    };
    const handleVisualViewportScroll = () => {
      controller.handleVisualViewportScroll();
    };
    const handleOrientationChange = () => {
      controller.handleOrientationChange();
    };
    const handlePageShow = () => {
      controller.handleResume();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        controller.handleResume();
      }
    };
    const handleTouchStart = (event: TouchEvent) => {
      controller.handleTouchStart(event.touches);
    };
    const handleTouchMove = (event: TouchEvent) => {
      controller.handleTouchMove(event.touches);
    };
    const handleTouchEnd = () => {
      controller.handleTouchEnd();
    };

    // Cover an input that already took focus synchronously before mount
    // (e.g., an autoFocus search field).
    if (
      isEditableChatElement(
        document.activeElement as EditableElementLike | null
      )
    ) {
      controller.handleFocusIn(document.activeElement);
    }

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('orientationchange', handleOrientationChange);
    window.addEventListener('pageshow', handlePageShow);
    visualViewport?.addEventListener('resize', handleVisualViewportResize);
    visualViewport?.addEventListener('scroll', handleVisualViewportScroll);
    appElement?.addEventListener('touchstart', handleTouchStart, {
      capture: true,
      passive: true
    });
    appElement?.addEventListener('touchmove', handleTouchMove, {
      capture: true,
      passive: true
    });
    appElement?.addEventListener('touchend', handleTouchEnd, {
      capture: true,
      passive: true
    });
    appElement?.addEventListener('touchcancel', handleTouchEnd, {
      capture: true,
      passive: true
    });

    return () => {
      controller.destroy();
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('orientationchange', handleOrientationChange);
      window.removeEventListener('pageshow', handlePageShow);
      visualViewport?.removeEventListener('resize', handleVisualViewportResize);
      visualViewport?.removeEventListener('scroll', handleVisualViewportScroll);
      appElement?.removeEventListener('touchstart', handleTouchStart, true);
      appElement?.removeEventListener('touchmove', handleTouchMove, true);
      appElement?.removeEventListener('touchend', handleTouchEnd, true);
      appElement?.removeEventListener('touchcancel', handleTouchEnd, true);
    };
  }, [enabled]);
}
