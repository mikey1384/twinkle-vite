const RETURN_STORAGE_KEY = 'twinkle-world:return-to';
const MAG_PATH_PATTERN = /^\/magazine(?:\/|$)/i;
const CONTROL_OR_WHITESPACE_PATTERN = /[\s\u0000-\u001f\u007f]/;

export interface MagazineReturnLocationState {
  magazineReturnTo?: unknown;
  [key: string]: unknown;
}

export interface MagazineReturnDestination {
  to: string;
  useHistoryBack: boolean;
}

export interface ResolveMagazineReturnInput {
  stateReturnTo?: unknown;
  spaReturnTo?: string | null;
  referrer?: string | null;
  sessionReturnTo?: string | null;
  documentNavigationType?: string | null;
  currentOrigin?: string;
  canUseHistoryBack?: boolean;
}

export function isMagazinePath(pathname: string): boolean {
  return MAG_PATH_PATTERN.test(pathname);
}

function normalizeSafeParsedUrl(parsed: URL): string | null {
  if (!parsed.pathname.startsWith('/') || /^\/[/\\]/.test(parsed.pathname)) {
    return null;
  }
  if (isMagazinePath(parsed.pathname)) return null;
  return parsed.pathname + parsed.search + parsed.hash;
}

/**
 * Accepts only same-origin, non-magazine internal paths (pathname + search + hash).
 * Rejects cross-origin URLs, protocol-relative URLs, backslash tricks, schemes,
 * control/whitespace characters, normalized double-slash paths, and magazine routes
 * so clicking the logo always leaves the magazine cleanly and safely.
 */
export function sanitizeMagazineReturnPath(
  candidate: unknown,
  currentOrigin?: string
): string | null {
  if (typeof candidate !== 'string' || !candidate) return null;
  if (CONTROL_OR_WHITESPACE_PATTERN.test(candidate)) return null;

  if (candidate.startsWith('/')) {
    if (/^\/[/\\]/.test(candidate)) return null;
    try {
      const parsed = new URL(candidate, 'https://twinkle.invalid');
      if (parsed.origin !== 'https://twinkle.invalid') return null;
      return normalizeSafeParsedUrl(parsed);
    } catch {
      return null;
    }
  }

  if (!currentOrigin) return null;
  try {
    const originUrl = new URL(currentOrigin);
    if (originUrl.protocol !== 'http:' && originUrl.protocol !== 'https:') {
      return null;
    }
    const parsed = new URL(candidate);
    if (parsed.origin !== originUrl.origin) return null;
    return normalizeSafeParsedUrl(parsed);
  } catch {
    return null;
  }
}

export function resolveMagazineReturnTarget({
  stateReturnTo,
  spaReturnTo,
  referrer,
  sessionReturnTo,
  documentNavigationType,
  currentOrigin,
  canUseHistoryBack = false
}: ResolveMagazineReturnInput): MagazineReturnDestination {
  const fromState = sanitizeMagazineReturnPath(stateReturnTo, currentOrigin);
  const fromSpa = sanitizeMagazineReturnPath(spaReturnTo, currentOrigin);
  const fromReferrer = sanitizeMagazineReturnPath(referrer, currentOrigin);
  const allowSessionFallback =
    documentNavigationType === 'reload' ||
    documentNavigationType === 'back_forward';
  const fromSession = allowSessionFallback
    ? sanitizeMagazineReturnPath(sessionReturnTo, currentOrigin)
    : null;

  const to = fromState || fromSpa || fromReferrer || fromSession || '/';
  const useHistoryBack = Boolean(
    canUseHistoryBack && fromSpa && to === fromSpa
  );

  return { to, useHistoryBack };
}

export function getLocationPath(location: {
  pathname: string;
  search?: string;
  hash?: string;
}): string {
  return location.pathname + (location.search || '') + (location.hash || '');
}

export function readStateReturnTo(state: unknown): string | null {
  if (!state || typeof state !== 'object') return null;
  const raw = (state as MagazineReturnLocationState).magazineReturnTo;
  return sanitizeMagazineReturnPath(raw);
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface TrackerLocation {
  pathname: string;
  search?: string;
  hash?: string;
  key?: string;
  state?: unknown;
}

export function createMagazineReturnTracker(options?: {
  storage?: StorageLike | null;
  getCurrentOrigin?: () => string | undefined;
  getReferrer?: () => string | null;
  getHistoryIdx?: () => number | null;
  getDocumentNavigationType?: () => string | null;
}) {
  let lastNonMagazinePath: string | null = null;
  let lastNonMagazineIdx: number | null = null;
  let inMagazine = false;
  let spaReturnTo: string | null = null;
  let entryLocationKey: string | null = null;
  let entryHistoryIdx: number | null = null;
  let magazineDepth = 0;

  function readStorage(): string | null {
    try {
      return options?.storage?.getItem(RETURN_STORAGE_KEY) ?? null;
    } catch {
      return null;
    }
  }

  function writeStorage(value: string | null) {
    try {
      if (value) options?.storage?.setItem(RETURN_STORAGE_KEY, value);
      else options?.storage?.removeItem(RETURN_STORAGE_KEY);
    } catch {
      // Storage may be unavailable in private browsing modes.
    }
  }

  function isAdjacentBackStep(historyIdx: number | null): boolean {
    return (
      lastNonMagazineIdx !== null &&
      historyIdx !== null &&
      historyIdx > 0 &&
      historyIdx === lastNonMagazineIdx + 1
    );
  }

  function observe(
    location: TrackerLocation,
    navAction: 'PUSH' | 'POP' | 'REPLACE' = 'POP'
  ) {
    const origin = options?.getCurrentOrigin?.();
    const historyIdx = options?.getHistoryIdx?.() ?? null;

    if (!isMagazinePath(location.pathname)) {
      const safePath = sanitizeMagazineReturnPath(
        getLocationPath(location),
        origin
      );
      lastNonMagazinePath = safePath;
      lastNonMagazineIdx = historyIdx;
      inMagazine = false;
      spaReturnTo = null;
      entryLocationKey = null;
      entryHistoryIdx = null;
      magazineDepth = 0;
      return;
    }

    const stateReturn = sanitizeMagazineReturnPath(
      readStateReturnTo(location.state),
      origin
    );

    if (!inMagazine) {
      inMagazine = true;
      entryLocationKey = location.key || null;
      entryHistoryIdx = historyIdx;

      const isBackwardPopFromNonMagazine =
        navAction === 'POP' &&
        historyIdx !== null &&
        lastNonMagazineIdx !== null &&
        historyIdx < lastNonMagazineIdx;

      if (isBackwardPopFromNonMagazine) {
        // User pressed Back from a forward page (e.g. a game launched from the
        // magazine). Never treat that forward page as the return destination.
        spaReturnTo =
          stateReturn || sanitizeMagazineReturnPath(readStorage(), origin);
        magazineDepth = 0;
        writeStorage(spaReturnTo);
      } else if (lastNonMagazinePath) {
        spaReturnTo = stateReturn || lastNonMagazinePath;
        magazineDepth = isAdjacentBackStep(historyIdx) ? 1 : 0;
        writeStorage(spaReturnTo);
      } else {
        const referrerReturn = sanitizeMagazineReturnPath(
          options?.getReferrer?.(),
          origin
        );
        const navType = options?.getDocumentNavigationType?.();
        const isReloadOrBf =
          navType === 'reload' || navType === 'back_forward';
        const resolvedDirect =
          stateReturn ||
          referrerReturn ||
          (isReloadOrBf
            ? sanitizeMagazineReturnPath(readStorage(), origin)
            : null);
        spaReturnTo = resolvedDirect;
        magazineDepth = 0;
        writeStorage(resolvedDirect);
      }
      return;
    }

    // Already inside Magazine: update depth across PUSH / POP / REPLACE
    if (stateReturn && !spaReturnTo) {
      spaReturnTo = stateReturn;
      writeStorage(stateReturn);
    }

    if (navAction === 'PUSH') {
      if (magazineDepth > 0) magazineDepth += 1;
    } else if (navAction === 'POP') {
      if (
        (entryHistoryIdx !== null && historyIdx === entryHistoryIdx) ||
        (entryLocationKey && location.key === entryLocationKey)
      ) {
        magazineDepth =
          lastNonMagazinePath && isAdjacentBackStep(historyIdx) ? 1 : 0;
      } else if (magazineDepth > 1) {
        magazineDepth -= 1;
      } else {
        magazineDepth = 0;
      }
    }
    // REPLACE (page turns, edition switches) preserves magazineDepth and spaReturnTo.
  }

  function getDestination(locationState?: unknown): MagazineReturnDestination {
    const origin = options?.getCurrentOrigin?.();
    const historyIdx = options?.getHistoryIdx?.() ?? null;
    const isPendingBackwardPop =
      !inMagazine &&
      historyIdx !== null &&
      lastNonMagazineIdx !== null &&
      historyIdx < lastNonMagazineIdx;
    const effectiveSpaReturn = inMagazine
      ? spaReturnTo
      : isPendingBackwardPop
        ? sanitizeMagazineReturnPath(readStorage(), origin)
        : lastNonMagazinePath;
    const adjacentBack = isAdjacentBackStep(historyIdx);
    const canBackFromPendingEntry =
      !inMagazine && Boolean(lastNonMagazinePath) && adjacentBack;
    const canBackFromTrackedEntry =
      inMagazine &&
      magazineDepth === 1 &&
      Boolean(lastNonMagazinePath) &&
      adjacentBack;

    const resolved = resolveMagazineReturnTarget({
      stateReturnTo: readStateReturnTo(locationState),
      spaReturnTo: effectiveSpaReturn,
      referrer: options?.getReferrer?.(),
      sessionReturnTo: readStorage(),
      documentNavigationType: options?.getDocumentNavigationType?.(),
      currentOrigin: origin,
      canUseHistoryBack: canBackFromTrackedEntry || canBackFromPendingEntry
    });

    return {
      to: resolved.to,
      useHistoryBack:
        resolved.useHistoryBack && resolved.to === lastNonMagazinePath
    };
  }

  return { observe, getDestination };
}

function getBrowserNavigationType(): string | null {
  if (typeof performance === 'undefined' || !performance.getEntriesByType) {
    return null;
  }
  const entry = performance.getEntriesByType('navigation')[0] as
    | PerformanceNavigationTiming
    | undefined;
  return entry?.type || null;
}

function getBrowserHistoryIdx(): number | null {
  if (typeof window === 'undefined') return null;
  const idx = window.history.state?.idx;
  return typeof idx === 'number' && Number.isInteger(idx) ? idx : null;
}

function getBrowserSessionStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

const defaultTracker = createMagazineReturnTracker({
  storage: getBrowserSessionStorage(),
  getCurrentOrigin: () =>
    typeof window !== 'undefined' ? window.location.origin : undefined,
  getReferrer: () =>
    typeof document !== 'undefined' ? document.referrer : null,
  getHistoryIdx: getBrowserHistoryIdx,
  getDocumentNavigationType: getBrowserNavigationType
});

export function observeMagazineReturnHistory(
  location: TrackerLocation,
  navAction: 'PUSH' | 'POP' | 'REPLACE' = 'POP'
) {
  defaultTracker.observe(location, navAction);
}

export function getMagazineReturnDestination(
  locationState?: unknown
): MagazineReturnDestination {
  return defaultTracker.getDestination(locationState);
}
