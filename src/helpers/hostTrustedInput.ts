// Lightweight top-document trusted input & sibling-iframe activation tracker
// installed at app bootstrap (src/main.tsx) so lazy-loaded Build PreviewPanel
// chunks never start blind to the Home-card / navigation click that opened
// /app/:id, and a sibling iframe receiving focus or pointer interaction within
// the browser's ~5s transient user-activation window can never transfer
// activation to another PreviewPanel—even if the cursor later hovers the target
// iframe or the sibling iframe unmounts.
//
// Fail-closed: initializes to Date.now() in browser contexts so an app loaded
// immediately after page boot cannot piggyback on top-window transient user
// activation before the first host click is observed.
let lastHostTrustedInputAt = typeof window !== 'undefined' ? Date.now() : 0;

interface IframeInteractionRecord {
  frameRef: WeakRef<HTMLIFrameElement> | null;
  at: number;
}

const MAX_IFRAME_INTERACTION_RECORDS = 12;
const recentIframeInteractions: IframeInteractionRecord[] = [];
let hostTrustedInputWatcherInstalled = false;

function recordInteractedIframe(frame: HTMLIFrameElement, now = Date.now()) {
  // Update existing record for this exact iframe or append a new record; never
  // overwrite records belonging to OTHER iframes so hovering iframe A cannot
  // erase a recent click inside sibling iframe B.
  for (let i = recentIframeInteractions.length - 1; i >= 0; i -= 1) {
    const rec = recentIframeInteractions[i];
    if (rec.frameRef && rec.frameRef.deref() === frame) {
      rec.at = now;
      return;
    }
  }
  recentIframeInteractions.push({
    frameRef: typeof WeakRef === 'function' ? new WeakRef(frame) : null,
    at: now
  });
  if (recentIframeInteractions.length > MAX_IFRAME_INTERACTION_RECORDS) {
    recentIframeInteractions.splice(
      0,
      recentIframeInteractions.length - MAX_IFRAME_INTERACTION_RECORDS
    );
  }
}

export function installHostTrustedInputWatcher() {
  if (
    hostTrustedInputWatcherInstalled ||
    typeof window === 'undefined' ||
    typeof window.addEventListener !== 'function'
  ) {
    return;
  }
  hostTrustedInputWatcherInstalled = true;
  const recordHostInput = (event: Event) => {
    if (event && event.isTrusted) {
      lastHostTrustedInputAt = Date.now();
    }
  };
  const activeEvents = [
    'pointerdown',
    'pointerup',
    'mousedown',
    'mouseup',
    'click',
    'keydown',
    'keyup'
  ] as const;
  for (const eventName of activeEvents) {
    window.addEventListener(eventName, recordHostInput, true);
  }
  window.addEventListener('touchstart', recordHostInput, {
    capture: true,
    passive: true
  });
  window.addEventListener('touchend', recordHostInput, {
    capture: true,
    passive: true
  });
  // Track every iframe that receives focus or pointer entry (including direct
  // iframe A -> iframe B transitions where window.blur does not re-fire).
  window.addEventListener('blur', () => {
    if (
      typeof document === 'undefined' ||
      typeof HTMLIFrameElement === 'undefined'
    ) {
      return;
    }
    const activeEl = document.activeElement;
    if (activeEl instanceof HTMLIFrameElement) {
      recordInteractedIframe(activeEl);
    }
  });
  const recordIframeTarget = (event: Event) => {
    if (typeof HTMLIFrameElement === 'undefined') return;
    if (event.target instanceof HTMLIFrameElement) {
      recordInteractedIframe(event.target);
    }
  };
  window.addEventListener('focusin', recordIframeTarget, true);
  window.addEventListener('pointerover', recordIframeTarget, {
    capture: true,
    passive: true
  });
}

export function getLastHostTrustedInputAt() {
  return lastHostTrustedInputAt;
}

export function wasDifferentIframeRecentlyActivated(
  sourceIframe: HTMLIFrameElement | null | undefined,
  windowMs: number,
  now = Date.now()
): boolean {
  let otherRecentlyActivated = false;
  for (let i = recentIframeInteractions.length - 1; i >= 0; i -= 1) {
    const rec = recentIframeInteractions[i];
    if (now - rec.at >= windowMs) {
      recentIframeInteractions.splice(i, 1);
      continue;
    }
    // Fail-closed: if a recently interacted iframe was unmounted/GC'd within
    // windowMs (deref() === undefined or !isConnected), it is NOT sourceIframe
    // and still counts as a recent other-iframe activation until windowMs ends.
    const frame = rec.frameRef ? rec.frameRef.deref() : null;
    if (!frame || frame !== sourceIframe) {
      otherRecentlyActivated = true;
    }
  }
  return otherRecentlyActivated;
}
