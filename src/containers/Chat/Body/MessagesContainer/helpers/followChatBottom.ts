import { resolveChatStickToBottom } from '~/helpers/chatStickToBottom';

// The chat list is column-reverse: scrollTop is 0 at the newest line and
// negative above it. While it follows, scroll anchoring is off, so whatever
// arrives or grows pushes older rows up and the newest line stays in view
// without scrolling. Once the reader leaves, anchoring holds the rows they are
// reading. When to follow is the same rule the Studio chat uses.

// Scroll events keep coming this close together while a flick is slowing down,
// and a layout change reports its own scroll shift within it too.
const GESTURE_GAP_MS = 150;
// A finger that moves less than this is tapping, not scrolling.
const DRAG_PX = 10;
// Fractional row heights can leave the bottom a pixel off.
const BOTTOM_PX = 2;

interface ChatFollower {
  isFollowing: () => boolean;
  follow: () => void;
  // The list was swapped for another one, so its last position says nothing.
  reset: () => void;
  // Off while newer messages are not loaded: this bottom is not the latest.
  setLive: (live: boolean) => void;
  disconnect: () => void;
}

const followers = new WeakMap<HTMLElement, ChatFollower>();

export function isFollowingChatBottom(list: HTMLElement | null) {
  return !list || followers.get(list)?.isFollowing() !== false;
}

/** Follow from now on. The caller scrolls. */
export function followChatBottom(list: HTMLElement) {
  followers.get(list)?.follow();
}

function topOf(element: Element) {
  return element.getBoundingClientRect().top;
}

export function createChatFollower(
  list: HTMLElement,
  onFollow: () => void
): ChatFollower {
  let following = true;
  let live = true;
  let last = measure();
  // Where the reader was at the list's last known height.
  let held = place();
  let shrankAt = -Infinity;
  let gestureAt = -Infinity;
  // The reader's own scrolling towards the newest line.
  let pulledDownAt = -Infinity;
  let touching = false;
  let touchFrom = { x: 0, y: 0 };
  let settlePending = false;
  let settleTimer: ReturnType<typeof setTimeout> | null = null;

  const resizeObserver = new ResizeObserver(handleResize);
  const rowObserver = new MutationObserver((changes) => {
    for (const { addedNodes, removedNodes } of changes) {
      removedNodes.forEach((node) => {
        if (node instanceof Element) resizeObserver.unobserve(node);
      });
      addedNodes.forEach(observeRow);
    }
    if (list.clientHeight === held.height) held = place();
  });
  resizeObserver.observe(list);
  Array.from(list.children).forEach(observeRow);
  rowObserver.observe(list, { childList: true });

  const listeners = new AbortController();
  const passive = { passive: true, signal: listeners.signal };
  const anywhere = { capture: true, ...passive };
  list.addEventListener('scroll', handleScroll, passive);
  list.addEventListener('wheel', handleWheel, passive);
  list.addEventListener('keydown', handleKeyDown, passive);
  list.addEventListener('touchstart', handleTouchStart, passive);
  list.addEventListener('touchmove', handleTouchMove, passive);
  window.addEventListener('touchend', handleTouchEnd, anywhere);
  window.addEventListener('touchcancel', handleTouchEnd, anywhere);
  window.addEventListener('blur', releaseTouch, passive);
  document.addEventListener(
    'visibilitychange',
    () => document.hidden && releaseTouch(),
    passive
  );

  const follower: ChatFollower = {
    isFollowing: () => following,
    follow() {
      last = { ...measure(), top: 0 };
      setFollowing(true);
    },
    reset() {
      last = measure();
      held = place();
      setFollowing(last.top > -BOTTOM_PX);
    },
    setLive(nextLive) {
      live = nextLive;
      applyAnchoring();
    },
    disconnect() {
      if (settleTimer) clearTimeout(settleTimer);
      resizeObserver.disconnect();
      rowObserver.disconnect();
      listeners.abort();
      followers.delete(list);
    }
  };
  followers.set(list, follower);
  applyAnchoring();
  return follower;

  function measure() {
    return {
      top: list.scrollTop,
      scrollHeight: list.scrollHeight,
      clientHeight: list.clientHeight
    };
  }

  function observeRow(node: Node) {
    if (node instanceof Element) resizeObserver.observe(node);
  }

  // The shared rule counts from the top of the content.
  function resolve(previousTop: number) {
    const { top, scrollHeight, clientHeight } = last;
    const bottom = scrollHeight - clientHeight;
    return resolveChatStickToBottom({
      scrollTop: bottom + top,
      previousScrollTop: bottom + previousTop,
      scrollHeight,
      clientHeight
    });
  }

  function setFollowing(next: boolean) {
    if (following === next) return;
    following = next;
    applyAnchoring();
    if (following) onFollow();
  }

  function applyAnchoring() {
    const next = following && live ? 'none' : 'auto';
    if (list.style.overflowAnchor !== next) list.style.overflowAnchor = next;
  }

  function isRecent(time: number) {
    return performance.now() - time < GESTURE_GAP_MS;
  }

  function track() {
    const previous = last;
    last = measure();
    if (!last.clientHeight) return;
    if (
      last.scrollHeight < previous.scrollHeight ||
      last.clientHeight !== previous.clientHeight
    ) {
      shrankAt = performance.now();
    }
    if (last.top === previous.top) return;
    const next = resolve(previous.top);
    if (next && !following && !readerCameBack()) return;
    setFollowing(next);
  }

  // Jumping to a message moves the list down as well, and so does a drawer
  // closing or a message being deleted below the reader. By hand, near the
  // bottom is enough; otherwise only the very bottom is. Right after the
  // content shrank it takes both.
  function readerCameBack() {
    const byHand = isRecent(pulledDownAt);
    const atBottom = last.top > -BOTTOM_PX;
    return isRecent(shrankAt) ? byHand && atBottom : byHand || atBottom;
  }

  function handleScroll() {
    const now = performance.now();
    if (isRecent(gestureAt)) gestureAt = now;
    if (isRecent(pulledDownAt)) pulledDownAt = now;
    // A new height is for handleResize, which comes after this.
    if (list.clientHeight === held.height) held = place();
    track();
  }

  function handlePull(down: boolean) {
    pulledDownAt = down ? performance.now() : -Infinity;
    // A layout shift can leave a reader on the very bottom without following.
    // Scrolling on from there moves nothing, so no scroll event says so.
    if (down && list.scrollTop > -BOTTOM_PX) setFollowing(true);
  }

  function handleWheel({ deltaX, deltaY }: WheelEvent) {
    gestureAt = performance.now();
    handlePull(deltaY > Math.abs(deltaX));
  }

  function handleKeyDown({ key, shiftKey }: KeyboardEvent) {
    gestureAt = performance.now();
    handlePull(
      ['ArrowDown', 'PageDown', 'End'].includes(key) ||
        (key === ' ' && !shiftKey)
    );
  }

  function handleTouchStart({ target, touches }: TouchEvent) {
    gestureAt = performance.now();
    touching = true;
    touchFrom = { x: touches[0].clientX, y: touches[0].clientY };
    // If the touched row is removed, the end of the touch reaches only that
    // row, never the list or the window.
    for (const type of ['touchend', 'touchcancel'] as const) {
      (target as HTMLElement).addEventListener(type, handleTouchEnd, passive);
    }
  }

  function handleTouchMove({ touches }: TouchEvent) {
    gestureAt = performance.now();
    const { clientX: x, clientY: y } = touches[0];
    const across = Math.abs(touchFrom.x - x);
    const up = touchFrom.y - y;
    if (Math.max(across, Math.abs(up)) < DRAG_PX) return;
    touchFrom = { x, y };
    // The finger going up brings newer messages in.
    handlePull(up > across);
  }

  function handleTouchEnd({ touches }: TouchEvent) {
    if (touching && touches.length === 0) releaseTouch();
  }

  function releaseTouch() {
    if (!touching) return;
    touching = false;
    gestureAt = performance.now();
    if (settlePending) settle();
  }

  // The row across the list's top edge, and where it is.
  function place() {
    const edge = topOf(list);
    const row =
      Array.from(list.children).find(
        (child) => child.clientHeight && topOf(child) <= edge
      ) || list.lastElementChild;
    return { row, top: row ? topOf(row) : 0, edge, height: list.clientHeight };
  }

  // When the message bar changes height, Safari's anchoring sometimes leaves a
  // reader's rows to move with it. Put them back. Phones keep what they had.
  function holdRows() {
    const { row, top, edge, height } = held;
    held = place();
    const moved = row?.isConnected ? topOf(row) - top : 0;
    if (following || !height || !held.height) return;
    if (window.innerWidth <= 900 || Math.abs(held.edge - edge) >= 1) return;
    // Further than the bar can move it is a jump to a message.
    const reach = Math.abs(held.height - height) * 1.5;
    if (Math.abs(moved) < 1 || Math.abs(moved) >= reach) return;
    list.scrollTop += moved;
    held = place();
  }

  function handleResize() {
    holdRows();
    track();
    settle();
  }

  // Following can start a little above the bottom. Close that gap when
  // something arrives, but never under a finger or a flick.
  function settle() {
    if (settleTimer) clearTimeout(settleTimer);
    settleTimer = null;
    settlePending = following && live && list.scrollTop < 0;
    // Lifting the finger comes back here.
    if (!settlePending || touching) return;
    if (isRecent(gestureAt)) {
      settleTimer = setTimeout(handleResize, GESTURE_GAP_MS);
      return;
    }
    settlePending = false;
    list.scrollTop = 0;
    last = measure();
  }
}
