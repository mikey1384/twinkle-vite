import {
  scrollAnchorRestoreIsActive,
  scrollAnchorRestoresAreSuppressed,
  scrollAnchorSavesAreSuppressed
} from './scrollAnchorRestorationCoordinator';

export interface CardResize {
  element: HTMLElement;
  root: HTMLElement | null;
  previousHeight: number;
  height: number;
}

type ScrollRoot = HTMLElement | null;
const ports = new Map<ScrollRoot, ReturnType<typeof createPort>>();

function compensationBlocked() {
  return (
    globalThis.CSS?.supports?.('overflow-anchor', 'auto') ||
    scrollAnchorRestoreIsActive() ||
    scrollAnchorRestoresAreSuppressed() ||
    scrollAnchorSavesAreSuppressed()
  );
}

function getScroller(root: ScrollRoot) {
  return root || document.scrollingElement || document.documentElement;
}

function createPort(root: ScrollRoot) {
  const win = window;
  const target = root ?? win;
  const pending = new Map<HTMLElement, number>();
  const idleListeners = new Set<() => void>();
  let subscribers = 0;
  let touching = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const idle = () => !touching && timer === undefined;

  function disposeIfUnused() {
    if (subscribers || pending.size || ports.get(root)?.pending !== pending) return;
    clearTimeout(timer);
    target.removeEventListener('scroll', onScroll);
    target.removeEventListener('scrollend', onScrollEnd);
    win.removeEventListener('touchstart', onTouch, options);
    win.removeEventListener('touchend', onTouch, options);
    win.removeEventListener('touchcancel', onTouch, options);
    ports.delete(root);
  }

  function flush() {
    if (!idle()) return;
    if (pending.size) {
      const scroller = getScroller(root);
      const scrollTop = scroller.scrollTop;
      if (scrollTop > 0 && !compensationBlocked()) {
        const top = root?.getBoundingClientRect().top ?? 0;
        let total = 0;
        for (const [element, delta] of pending) {
          if (
            element.isConnected &&
            element.getBoundingClientRect().bottom <= top + 1
          ) {
            total += delta;
          }
        }
        if (Math.abs(total) >= 1) {
          scroller.scrollTop = Math.max(0, scrollTop + total);
        }
      }
      pending.clear();
    }
    for (const listener of idleListeners) listener();
    disposeIfUnused();
  }

  function onTouch(event: TouchEvent) {
    touching = event.type === 'touchstart' || event.touches?.length > 0;
    if (!touching) flush();
  }

  function onScroll() {
    clearTimeout(timer);
    timer = setTimeout(onScrollEnd, 150);
    if (pending.size && getScroller(root).scrollTop <= 0) {
      pending.clear();
      disposeIfUnused();
    }
  }

  function onScrollEnd() {
    clearTimeout(timer);
    timer = undefined;
    flush();
  }

  target.addEventListener('scroll', onScroll, { passive: true });
  target.addEventListener('scrollend', onScrollEnd);
  const options = { capture: true, passive: true };
  win.addEventListener('touchstart', onTouch, options);
  win.addEventListener('touchend', onTouch, options);
  win.addEventListener('touchcancel', onTouch, options);

  return {
    idle,
    pending,
    subscribe(onIdle?: () => void) {
      subscribers++;
      if (onIdle) idleListeners.add(onIdle);
      return () => {
        subscribers--;
        if (onIdle) idleListeners.delete(onIdle);
        // A ref can be detached and reattached during the same React commit.
        if (!subscribers) queueMicrotask(disposeIfUnused);
      };
    }
  };
}

// Subscribe for the whole row lifetime so a resize can see a gesture that
// began before the panel mounted or before ResizeObserver delivered it.
export function trackCardScroll(root: ScrollRoot, onIdle?: () => void) {
  if (typeof window === 'undefined') return;
  let port = ports.get(root);
  if (!port) {
    port = createPort(root);
    ports.set(root, port);
  }
  return { idle: port.idle, stop: port.subscribe(onIdle) };
}

export function compensateCardResizes(changes: CardResize[]) {
  if (!changes.length || compensationBlocked()) return;

  const groups = new Map<HTMLElement | null, CardResize[]>();
  for (const change of changes) {
    if (change.height === change.previousHeight) continue;
    const group = groups.get(change.root);
    if (group) group.push(change);
    else groups.set(change.root, [change]);
  }
  for (const [root, cards] of groups) {
    const scroller = getScroller(root);
    const port = ports.get(root);
    const pending = port && !port.idle() ? port.pending : undefined;
    const scrollTop = scroller.scrollTop;
    if (scrollTop <= 0) {
      pending?.clear();
      continue;
    }
    const viewportTop = root?.getBoundingClientRect().top ?? 0;
    const rows = cards
      .map(({ element, previousHeight, height }) => ({
        element,
        top: element.getBoundingClientRect().top,
        previousHeight,
        height
      }))
      .sort((a, b) => a.top - b.top);
    let delta = 0;
    for (const row of rows) {
      // Later rows already include the displacement of earlier siblings.
      if (row.top - delta + row.previousHeight > viewportTop + 1) break;
      const change = row.height - row.previousHeight;
      delta += change;
      if (pending) {
        pending.set(row.element, (pending.get(row.element) ?? 0) + change);
      }
    }
    if (!pending && Math.abs(delta) >= 1) {
      scroller.scrollTop = Math.max(0, scrollTop + delta);
    }
  }
}
