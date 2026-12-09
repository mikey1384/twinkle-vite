// Standalone Lumine campaign codes (`?r=<code>` on <slug>.lumine.app or a
// custom domain), matching the API's hosted handoff:
// - candidates: the code the server accepted earlier in this tab
//   (sessionStorage['lumine:share:accepted:<buildId>']) or else the URL's
//   `r`/`ref`, plus the URL code as a fallback the server may pick instead;
// - site-telemetry/start answers {acceptedShareCode}: only that is kept, and
//   an explicit null clears it (a 204 or failure decides nothing);
// - only the accepted code crosses into the twin-kle.com sign-in window.
// The new static bootstrap exposes the same candidates on window and an
// accept function; shells published before it get equivalent behavior here.
// Disabled storage is tolerated (the decision then lives on the window).

export const SHARE_CODE_RE = /^[A-Za-z0-9]{6,12}$/;

export function normalizeShareCode(raw: unknown): string {
  const code = typeof raw === 'string' ? raw.trim() : '';
  return SHARE_CODE_RE.test(code) ? code : '';
}

export function acceptedShareCodeKey(buildId: number) {
  return `lumine:share:accepted:${buildId}`;
}

export interface ShareCodeWindow {
  location?: { search?: string };
  sessionStorage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  __lumineShareCode?: unknown;
  __lumineFallbackShareCode?: unknown;
  __lumineAcceptShareCode?: (accepted: string | null) => void;
  // this page's server decision: a code, or null when it was cleared
  __lumineShareAccepted?: string | null;
}

export interface ShareCodeCandidates {
  shareCode: string;
  fallbackShareCode: string;
}

function defaultWindow(): ShareCodeWindow | undefined {
  return typeof window !== 'undefined'
    ? (window as unknown as ShareCodeWindow)
    : undefined;
}

function readSavedAccepted(win: ShareCodeWindow, buildId: number) {
  try {
    return normalizeShareCode(
      win.sessionStorage?.getItem(acceptedShareCodeKey(buildId))
    );
  } catch {
    return '';
  }
}

function urlCandidate(win: ShareCodeWindow) {
  try {
    const params = new URLSearchParams(win.location?.search || '');
    // same order as the bootstrap: r, else ref, then validated
    return normalizeShareCode(params.get('r') || params.get('ref') || '');
  } catch {
    return '';
  }
}

export function readLiteHostShareCandidates(
  buildId: number,
  win: ShareCodeWindow | undefined = defaultWindow()
): ShareCodeCandidates {
  if (!win || !(Number(buildId) > 0)) {
    return { shareCode: '', fallbackShareCode: '' };
  }
  const fallbackShareCode =
    normalizeShareCode(win.__lumineFallbackShareCode) || urlCandidate(win);
  const shareCode = readSavedAccepted(win, buildId) || fallbackShareCode;
  return { shareCode, fallbackShareCode };
}

// Applies site-telemetry/start's decision. `undefined` (204, failure, or a
// response without the field) changes nothing.
export function applyLiteHostShareDecision(
  buildId: number,
  accepted: unknown,
  candidates: ShareCodeCandidates,
  win: ShareCodeWindow | undefined = defaultWindow()
) {
  if (!win || accepted === undefined) return;
  let decision: string | null = null;
  if (accepted !== null) {
    decision = normalizeShareCode(accepted);
    if (
      !decision ||
      (decision !== candidates.shareCode &&
        decision !== candidates.fallbackShareCode)
    ) {
      return;
    }
  }
  win.__lumineShareAccepted = decision;
  if (typeof win.__lumineAcceptShareCode === 'function') {
    try {
      win.__lumineAcceptShareCode(decision);
      return;
    } catch {
      // fall through to the equivalent behavior
    }
  }
  win.__lumineShareCode = decision || '';
  try {
    if (decision) {
      win.sessionStorage?.setItem(acceptedShareCodeKey(buildId), decision);
    } else {
      win.sessionStorage?.removeItem(acceptedShareCodeKey(buildId));
    }
  } catch {
    // storage disabled: __lumineShareAccepted keeps it for this page
  }
}

export function getAcceptedLiteHostShareCode(
  buildId: number,
  win: ShareCodeWindow | undefined = defaultWindow()
): string {
  if (!win || !(Number(buildId) > 0)) return '';
  const decided = win.__lumineShareAccepted;
  if (decided === null) return '';
  if (typeof decided === 'string') return normalizeShareCode(decided);
  return readSavedAccepted(win, buildId);
}

// Forwards the accepted code into the twin-kle.com sign-in window.
export function appendLiteHostShareCodeParam(
  url: URL,
  buildId: number,
  win: ShareCodeWindow | undefined = defaultWindow()
): URL {
  const code = getAcceptedLiteHostShareCode(buildId, win);
  if (code && !url.searchParams.get('r')) url.searchParams.set('r', code);
  return url;
}
