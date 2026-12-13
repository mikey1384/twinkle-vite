import { useCallback, useRef, useState } from 'react';
import {
  compensateCardResizes,
  trackCardScroll,
  type CardResize
} from '~/helpers/webkitScrollAnchor';
import { observe } from 'react-intersection-observer';
import {
  createCardWindowMeasurementController,
  getClearedCardMeasurementState,
  getNextCardMeasurementState,
  resolveCardWindowMeasuredWidth,
  resolveCardWindowOuterResize,
  shouldInvalidateCardWindowMeasurement,
  holdCardHeight,
  type CardWindowMeasurement,
  type CardWindowSize
} from './cardWindowState';

export {
  createCardWindowMeasurementController,
  getClearedCardMeasurementState,
  getNextCardMeasurementState,
  resolveCardWindowMeasuredWidth,
  resolveCardWindowOuterResize,
  shouldInvalidateCardWindowMeasurement
};

const sizes = new Map<string, CardWindowSize>();
const CACHE_LIMIT = 600;
const LEAVE_DELAY_MS = 1000;
const RENDER_MARGIN = '800px 0px 400px 0px';
type SizeListener = (entry: ResizeObserverEntry, changes: CardResize[]) => void;
// Hydration can change the sizing key and reattach both refs while the
// same DOM row stays in the list. Its geometry belongs to the row.
const heldPanels = new WeakSet<HTMLElement>();
const rowSizes = new WeakMap<Element, CardWindowSize>();
const sizeListeners = new Map<Element, SizeListener>();
let sizeObserver: ResizeObserver | null = null;

// Stories, digests and list content panels share a bounded window.
// One visibility state controls mounting; leaving the window does not itself
// rerender the card. Resize observation follows DOM refs, not visibility state.
export function useCardWindow({
  cacheKey,
  alwaysShow = false,
  measureBeforeHide: needsMeasurement = false
}: {
  cacheKey: string;
  alwaysShow?: boolean;
  // Natural-height panels need a measured size before they can be hidden.
  measureBeforeHide?: boolean;
}) {
  const measureBeforeHide = needsMeasurement && !sizes.has(cacheKey);
  const [mounted, setMounted] = useState(measureBeforeHide);
  const mountedRef = useRef(measureBeforeHide);
  const [measurement, setMeasurement] = useState<CardWindowMeasurement>(
    () => ({ key: cacheKey, size: sizes.get(cacheKey) })
  );
  const size =
    measurement.key === cacheKey ? measurement.size : sizes.get(cacheKey);
  // A width change invalidates the floor, but the hidden row still needs
  // an estimate until it enters the render window at the new width.
  const lastHeight = useRef<{ key: string; height?: number }>({
    key: cacheKey,
    height: size?.height
  });
  if (size?.height !== undefined) {
    lastHeight.current = { key: cacheKey, height: size.height };
  } else if (lastHeight.current.key !== cacheKey) {
    lastHeight.current = { key: cacheKey, height: undefined };
  }
  const placeholderHeight = size?.height ?? lastHeight.current.height ?? 0;
  const nearViewportRef = useRef(false);
  const panelElementRef = useRef<HTMLDivElement | null>(null);
  const holdRef = useRef<ReturnType<typeof holdCardHeight>>(undefined);
  const controllerRef = useRef<ReturnType<
    typeof createCardWindowMeasurementController
  > | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = createCardWindowMeasurementController({
      cacheLimit: CACHE_LIMIT,
      sizes,
      onUpdate: (key, next) => {
        lastHeight.current = { key, height: next.height };
        setMeasurement((prev) => getNextCardMeasurementState(prev, key, next));
      },
      onClear: (key) => {
        setMeasurement((prev) => getClearedCardMeasurementState(prev, key));
      }
    });
  }
  const controller = controllerRef.current;
  controller.syncLatestSize(size);
  const contentShown =
    alwaysShow ||
    mounted ||
    (needsMeasurement && !placeholderHeight) ||
    typeof ResizeObserver !== 'function';

  const visibilityRef = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const element = node;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let observedWidth = -1;
    let visibilityRoot = getVisibilityRoot(element);

    function clearLeaveTimer() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    }

    function hideAfterGrace() {
      clearLeaveTimer();
      if (nearViewportRef.current || !mountedRef.current) return;
      timer = setTimeout(() => {
        timer = null;
        // Keyboard focus and an active embedded control must not be removed
        // from under the member just because the card scrolled off-screen.
        if (
          !disposed &&
          !nearViewportRef.current &&
          !element.contains(document.activeElement)
        ) {
          if (mountedRef.current) {
            mountedRef.current = false;
            setMounted(false);
          }
        }
      }, LEAVE_DELAY_MS);
    }

    function handleVisibility(near: boolean) {
      if (disposed) return;
      nearViewportRef.current = near;
      if (near) {
        clearLeaveTimer();
        if (!mountedRef.current) {
          mountedRef.current = true;
          setMounted(true);
        }
      } else {
        hideAfterGrace();
      }
    }

    function observeVisibility() {
      if (alwaysShow) return;
      return observe(
        element,
        handleVisibility,
        { root: visibilityRoot, rootMargin: RENDER_MARGIN },
        true
      );
    }

    let activity = trackCardScroll(visibilityRoot);
    let stopVisibility = observeVisibility();
    const stopWidth = observeSize(element, (entry, changes) => {
      if (disposed) return;
      const width = entry.contentRect.width;
      const height =
        entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
      const previous = rowSizes.get(element);
      // The outer row survives swaps, including a first mount from a CSS
      // estimate. Never infer displacement from the inner measurement cache.
      if (
        previous &&
        previous.height > 0 &&
        height > 0 &&
        width === previous.width &&
        height !== previous.height
      ) {
        changes.push({
          element,
          root: visibilityRoot,
          previousHeight: previous.height,
          height
        });
      }
      rowSizes.set(element, { width, height });
      holdRef.current?.checkWidth(width);
      if (width > 0 && width !== observedWidth) {
        observedWidth = width;
        // iOS switches between document and #App scrolling at the mobile
        // breakpoint. Keep the pre-render margin on the actual scrollport.
        const nextRoot = getVisibilityRoot(element);
        if (nextRoot !== visibilityRoot) {
          stopVisibility?.();
          activity?.stop();
          visibilityRoot = nextRoot;
          activity = trackCardScroll(visibilityRoot);
          stopVisibility = observeVisibility();
        }
      }
      if (alwaysShow) return;
      controller.observeOuterResize(
        cacheKey,
        width,
        Boolean(panelElementRef.current)
      );
    });
    if (!alwaysShow) element.addEventListener('focusout', hideAfterGrace);

    return () => {
      disposed = true;
      controller.resetOuterWidth();
      nearViewportRef.current = false;
      clearLeaveTimer();
      stopVisibility?.();
      activity?.stop();
      stopWidth();
      element.removeEventListener('focusout', hideAfterGrace);
    };
  }, [alwaysShow, cacheKey, controller]);

  const panelRef = useCallback((node: HTMLDivElement | null) => {
    panelElementRef.current = node;
    if (!node) return;
    // Consumers key panels separately from placeholders. Hydration only
    // replaces the ref, so it must not restart or drop the floor on a live node.
    if (!heldPanels.has(node)) {
      heldPanels.add(node);
      if (!alwaysShow) {
        holdRef.current = holdCardHeight(
          node,
          controller.currentSize(),
          getVisibilityRoot(node)
        );
      }
    }
    if (alwaysShow) {
      holdRef.current?.release();
      holdRef.current = undefined;
      return () => {
        if (panelElementRef.current === node) panelElementRef.current = null;
      };
    }
    const stop = observeSize(node, (entry) => {
      controller.observePanelResize(
        cacheKey,
        entry.borderBoxSize?.[0]?.blockSize ?? node.offsetHeight,
        entry.contentRect.width
      );
    });
    return () => {
      stop();
      if (panelElementRef.current === node) panelElementRef.current = null;
      const activeHold = holdRef.current;
      if (activeHold) {
        queueMicrotask(() => {
          if (
            panelElementRef.current !== node &&
            holdRef.current === activeHold
          ) {
            activeHold.release();
            holdRef.current = undefined;
          }
        });
      }
    };
  }, [alwaysShow, cacheKey, controller]);

  return {
    contentShown,
    nearViewportRef,
    panelElementRef,
    panelRef,
    placeholderHeight,
    visibilityRef
  };
}

function getVisibilityRoot(node: HTMLElement) {
  const app = document.getElementById('App');
  if (!app?.contains(node)) return null;
  const overflow = window.getComputedStyle(app).overflowY;
  return ['auto', 'scroll', 'overlay'].includes(overflow) ? app : null;
}

function observeSize(node: Element, listener: SizeListener) {
  if (typeof ResizeObserver !== 'function') return () => {};
  if (!sizeObserver) {
    const observer = new ResizeObserver((entries) => {
      if (sizeObserver !== observer) return;
      const changes: CardResize[] = [];
      for (const entry of entries) {
        sizeListeners.get(entry.target)?.(entry, changes);
      }
      compensateCardResizes(changes);
    });
    sizeObserver = observer;
  }
  sizeListeners.set(node, listener);
  sizeObserver.observe(node);
  return () => {
    sizeListeners.delete(node);
    sizeObserver?.unobserve(node);
    if (!sizeListeners.size) {
      sizeObserver?.disconnect();
      sizeObserver = null;
    }
  };
}
