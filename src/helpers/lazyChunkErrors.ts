// Pure helpers for lazy-chunk recovery (lazyImportHelpers.ts, ErrorBoundary),
// kept dependency-free so they can be tested directly.

// set by the automatic recovery reload
export const LAZY_IMPORT_RELOAD_PARAM = '_twinkleLazyImportReload';
// set by the member's own Reload button
export const LAZY_IMPORT_MANUAL_RECOVERY_PARAM = '_twinkleLazyImportRecovery';
// Keep in sync with twinkle-api helpers/errorReporting.ts: a report carrying
// it passes the server's lazy-chunk suppression.
export const LAZY_CHUNK_UNRECOVERABLE_MARKER = '[lazy-chunk-unrecoverable]';
const RECENT_RELOAD_MS = 60 * 1000;
// how long after its recovery reload a still-broken chunk counts as
// unrecoverable (an old bookmarked param must not trigger that report)
const RECOVERY_RELOAD_WINDOW_MS = 10 * 60 * 1000;
const MAX_ASSET_PATHNAME_CHARS = 120;
const MAX_CAUSE_NAME_CHARS = 60;
const MAX_CAUSE_MESSAGE_CHARS = 200;

// Anything can be thrown or set as a cause: an object with a throwing getter,
// or one that cannot become a string (Object.create(null)). Reading it for a
// trace or report must never throw a second error.
export function readErrorField(source: unknown, field: string): unknown {
  try {
    return (source as Record<string, unknown> | null | undefined)?.[field];
  } catch {
    return undefined;
  }
}

function readErrorMessage(error: unknown) {
  try {
    return String(readErrorField(error, 'message') || error || '');
  } catch {
    return '';
  }
}

// A lazy chunk that arrived cut off (a dropped connection mid-download, seen
// from a Naver in-app browser on iPhone, 10-20) fails to parse instead of
// failing to fetch. Safari: "Unexpected end of script"; Chrome: "Unexpected
// end of input"; Firefox: "expected expression, got end of script". The
// browser keeps the failed module for the page's life, so retrying cannot fix
// it; a reload can, without any new deploy.
export function isTruncatedScriptError(error: unknown) {
  const name = readErrorField(error, 'name');
  if (typeof name === 'string' && name && name !== 'SyntaxError') return false;
  const message = readErrorMessage(error);
  return (
    message.includes('Unexpected end of script') ||
    message.includes('Unexpected end of input') ||
    message.includes('got end of script')
  );
}

// A future timestamp (another device's clock, a clock set back) never counts.
function hasRecentTimestampParam({
  href,
  param,
  now,
  windowMs
}: {
  href: string;
  param: string;
  now: number;
  windowMs: number;
}) {
  try {
    const at = Number(new URL(href).searchParams.get(param));
    if (!Number.isFinite(at) || at <= 0) return false;
    const age = now - at;
    return age >= 0 && age < windowMs;
  } catch {
    return false;
  }
}

// The page was itself opened by a lazy-chunk reload in the last minute. The
// reload param stays in the URL, so this holds even in a webview whose
// sessionStorage does not survive the reload: no reload loop either way. Only
// the automatic reload counts: the member's own Reload never uses up the
// automatic one.
export function hasRecentLazyImportReload(href: string, now = Date.now()) {
  return hasRecentTimestampParam({
    href,
    param: LAZY_IMPORT_RELOAD_PARAM,
    now,
    windowMs: RECENT_RELOAD_MS
  });
}

// The page was opened by a lazy-chunk recovery reload, automatic or the
// member's own, a few minutes ago at most, so a chunk still failing now did
// not recover. Each param is judged alone: a stale one never hides a fresh one.
export function wasOpenedByLazyImportReload(href: string, now = Date.now()) {
  return [LAZY_IMPORT_RELOAD_PARAM, LAZY_IMPORT_MANUAL_RECOVERY_PARAM].some(
    (param) =>
      hasRecentTimestampParam({
        href,
        param,
        now,
        windowMs: RECOVERY_RELOAD_WINDOW_MS
      })
  );
}

// The `/assets/<file>` path of a built JS or CSS file, for traces and reports:
// no origin, query or hash. Null for anything else.
export function extractLazyAssetPathname(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  // checked before parsing, because URL parsing resolves `..` away
  if (!trimmed || trimmed.split(/[?#]/)[0].includes('..')) return null;
  try {
    // chunks name each other relative to /assets/, where they all sit
    const base = /^\.\/[\w.-]+\.(?:js|css)(?:[?#]|$)/i.test(trimmed)
      ? 'https://page.invalid/assets/'
      : 'https://page.invalid/';
    const { pathname } = new URL(trimmed, base);
    if (!/^\/assets\/.+\.(?:js|css)$/i.test(pathname)) return null;
    if (pathname.includes('..')) return null;
    return pathname.length <= MAX_ASSET_PATHNAME_CHARS ? pathname : null;
  } catch {
    return null;
  }
}

// The short name and message of an error's cause, for traces and reports.
export function describeErrorCause(cause: unknown) {
  if (cause === undefined || cause === null) {
    return { causeName: '', causeMsg: '' };
  }
  const name = readErrorField(cause, 'name');
  return {
    causeName:
      typeof name === 'string' ? name.trim().slice(0, MAX_CAUSE_NAME_CHARS) : '',
    causeMsg: readErrorMessage(cause).trim().slice(0, MAX_CAUSE_MESSAGE_CHARS)
  };
}

// Every <script src="....js"> in an HTML document, as written.
export function extractScriptSrcs(html: string) {
  return Array.from(
    html.matchAll(/<script\b[^>]*?\bsrc=["']([^"']+\.js)["'][^>]*>/gi),
    (match) => match[1]
  );
}

// The entry <script src> paths under /assets/ in an HTML document. Hashed
// entry names change with every deploy (Vite's content hashing cascades up to
// the entries). Only <script> tags count: at runtime Vite adds
// <link rel="modulepreload"> tags for lazy chunks, which made the running page
// always look different from the deployed index.html, so every URL-less
// (Safari) chunk failure read as a new deploy and reloaded (11-09). Paths, not
// origins: each deployment serves its assets from its own *.vercel.app origin.
export function extractEntryScriptPaths(html: string) {
  const paths = extractScriptSrcs(html)
    .map((src) => {
      try {
        return new URL(src, 'https://page.invalid/').pathname;
      } catch {
        return '';
      }
    })
    .filter((path) => path.startsWith('/assets/'));
  return Array.from(new Set(paths)).sort();
}
