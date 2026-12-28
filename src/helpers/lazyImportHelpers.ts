import { lazy, type ComponentType } from 'react';
import { Color } from '~/constants/css';
import { SITE_NAME } from '~/constants/siteBrand';
import {
  hasRecentLazyImportReload,
  isTruncatedScriptError,
  LAZY_IMPORT_MANUAL_RECOVERY_PARAM,
  LAZY_IMPORT_RELOAD_PARAM,
  extractEntryScriptPaths,
  extractLazyAssetPathname,
  extractScriptSrcs
} from '~/helpers/lazyChunkErrors';
import { noteClientReload } from '~/helpers/clientTraceBus';
import { hasActiveTimedGameplay } from '~/helpers/clientUpdate';

export { isTruncatedScriptError };

const lazyImportRetryDelays = [400, 1200, 2500];
const LAZY_IMPORT_OVERLAY_ID = 'twinkle-lazy-import-reload-overlay';
const LAZY_IMPORT_RELOAD_STORAGE_KEY = 'twinkleLazyImportReloadAt';
const LAZY_IMPORT_RELOAD_COOLDOWN_MS = 60 * 1000;
const LAZY_IMPORT_RELOAD_COUNTS_KEY = 'twinkleLazyImportReloadCounts';
// Reloading can only fix a stale bundle. If a page keeps failing for another
// reason (device memory pressure, content blockers), more reloads make it
// worse, so auto-reloads are capped per pathname for the session.
const LAZY_IMPORT_MAX_RELOADS_PER_PATH = 2;
// The staleness probes run while the user is staring at a Suspense fallback
// (or, for request-helper modules, a pending request). On a stalled connection
// an un-timeboxed fetch can hang for minutes, so cap the probes.
const LAZY_IMPORT_PROBE_TIMEOUT_MS = 8000;
// a retry's request for a fresh copy of the failed chunk (a browser can keep a
// failed module for the page's life, keyed by its exact URL)
const LAZY_IMPORT_FRESH_COPY_PARAM = 'twinkleRetry';
const LAZY_IMPORT_OFFLINE_WAIT_MS = 30 * 1000;
const LAZY_IMPORT_OVERLAY_MAX_MS = 15 * 1000;
// How long a recovery reload waits for the failed files to be downloaded
// again. The member is looking at the "Reloading..." overlay meanwhile.
const LAZY_IMPORT_REVALIDATE_TIMEOUT_MS = 2500;
const MAX_TRACKED_FAILED_LAZY_ASSETS = 8;
const MAX_REVALIDATED_ENTRY_SCRIPTS = 4;
const MAX_TRACED_REVALIDATED_CHUNKS = 4;
// A page is one chunk plus every file it shares with other pages (the video
// page: 95). A dropped connection can fail them all, and each has to be healthy
// again before a reload helps, so these get a longer download window.
const MAX_TRACKED_FAILED_PRELOADS = 150;
const LAZY_IMPORT_REVALIDATE_PRELOADS_TIMEOUT_MS = 8000;
const MAX_REPORTED_FAILED_PRELOADS = 5;
// A page component asks again in place this many times (see importWithRecovery)
const LAZY_PAGE_RETRIES = 2;
// How long after opening a page still counts as just opened
const JUST_OPENED_PAGE_MS = 60 * 1000;

// Our own built files that failed to load on this page, oldest first. A
// recovery reload downloads them again past the HTTP cache first: they are
// served as immutable, so a cut-off copy Safari cached would otherwise come
// back on every reload (12-23).
const failedLazyAssetUrls = new Set<string>();
// Files whose <link rel="modulepreload"> or stylesheet failed. Vite adds one
// for every file a page needs, and its error event is the only thing that names
// the failed file in Safari, whose import error names none (12-25). The value
// is whether it has been downloaded again since.
const failedPreloadUrls = new Map<string, boolean>();
// A file arrived cut off and the browser did not say which (Chrome never does).
// It can be any file behind the page, and its preload reports success (12-28).
let hasUnnamedTruncatedFile = false;
// pages that fail together share one connection recovery
let connectionRecoveryPromise: Promise<boolean> | null = null;
watchFailedPreloads();
let manualRecoveryPromise: Promise<void> | null = null;
// how many manual recoveries this page has started
let manualRecoveryCount = 0;
// one automatic recovery at a time: the reload budget is only spent at its end
let autoRecoveryInFlight = false;

export function resetLazyImportRecoveryStateForTests() {
  failedLazyAssetUrls.clear();
  failedPreloadUrls.clear();
  hasUnnamedTruncatedFile = false;
  connectionRecoveryPromise = null;
  manualRecoveryPromise = null;
  manualRecoveryCount = 0;
  autoRecoveryInFlight = false;
}

function fetchWithProbeTimeout(url: string, init: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    LAZY_IMPORT_PROBE_TIMEOUT_MS
  );
  return fetch(url, { ...init, signal: controller.signal }).finally(() =>
    clearTimeout(timer)
  );
}

export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>
) {
  return lazy(() => importWithRecovery(importer, undefined, { isPage: true }));
}

// A retry's fresh copy of one chunk, for loaders whose result can be checked
// (request-helper modules: `{ default: factory }`).
export interface FreshCopyOptions {
  // true when a module loaded straight from the chunk URL is exactly what the
  // importer returns: a bare import() with nothing chained, and the expected
  // exports present. Anything else falls back to the importer itself.
  isUsable: (loaded: unknown) => boolean;
  // the browser's native import; replaceable only by tests
  load?: (url: string) => Promise<unknown>;
}

// The one way the site loads a code chunk on demand: page components
// (lazyWithRetry) and request-helper modules (contexts/requestHelpers).
// - Retries wait until the page is visible and online: a phone pauses a
//   backgrounded page's network (11-09 Blackstar).
// - Chromium and WebKit keep a failed module for the page's life (checked
//   11-09: importing it again sends no request). So a loader that passes
//   `freshCopy` retries with a fresh copy of the chunk under a never-reused
//   URL. Page components never do: their importers can reshape the module and
//   their CSS would not be loaded again (review r1).
// - A stale or truncated chunk reloads as before (capped). A dropped
//   connection never reloads a page in use: typed work stays, and the member gets
//   a LazyLoadConnectionError in plain words (the boundary adds a Reload
//   button). The next call tries again.
// - Page components also ask their importer again in place. Checked 12-25:
//   current Chrome fetches a failed file again, and so does Safari for the
//   page's own chunk. Safari keeps a failed shared file for the page's life,
//   and then only a reload helps, once that file is downloaded again. It
//   happens by itself only on a page nobody has touched yet (nothing to lose);
//   otherwise the member gets the Reload button.
// - Waiting for the device to come online shares one 30 s budget per call,
//   and a loader with no fresh copy to ask for waits once and then decides:
//   retrying its importer only gets the kept failure back (review r2).
export async function importWithRecovery<T>(
  importer: () => Promise<T>,
  freshCopy?: FreshCopyOptions,
  { isPage = false }: { isPage?: boolean } = {}
): Promise<T> {
  const preloadFailuresBefore = new Set(failedPreloadUrls.keys());
  let lastError: unknown;
  let freshCopyUrl: string | null = null;
  let failedChunkUrl: string | null = null;
  let offlineDeadline = 0;
  const waitForUsablePage = () => {
    if (!offlineDeadline) {
      offlineDeadline = Date.now() + LAZY_IMPORT_OFFLINE_WAIT_MS;
    }
    return waitUntilPageCanLoad(offlineDeadline);
  };
  for (let attempt = 0; attempt <= lazyImportRetryDelays.length; attempt += 1) {
    try {
      if (freshCopy && freshCopyUrl) {
        const load =
          freshCopy.load || ((url: string) => import(/* @vite-ignore */ url));
        const loaded = await load(withFreshCopyParam(freshCopyUrl));
        if (freshCopy.isUsable(loaded)) return loaded as T;
        // not the importer's result: never try a fresh copy again here
        freshCopyUrl = null;
        freshCopy = undefined;
        throw lastError;
      }
      return await importer();
    } catch (error) {
      lastError = error;
      if (!isLazyImportLoadError(error)) {
        throw error;
      }
      const failedAssetUrls = collectFailedLazyAssetUrls(error, importer);
      const truncated = isTruncatedScriptError(error);
      const exportMismatch = isChunkExportError(error);
      // Chromium names the failed file; Safari does not, so read the chunk
      // file name the build wrote into the importer itself.
      if (freshCopy && !truncated && !exportMismatch) {
        freshCopyUrl =
          getFreshCopyChunkUrl(error) ||
          freshCopyUrl ||
          getImporterChunkUrl(importer);
      }
      failedChunkUrl = failedAssetUrls[0] || failedChunkUrl || freshCopyUrl;
      const canRetry =
        !exportMismatch &&
        ((attempt < lazyImportRetryDelays.length && freshCopyUrl !== null) ||
          (isPage &&
            attempt < LAZY_PAGE_RETRIES &&
            !truncated &&
            // Vite never asks for a failed stylesheet twice: a retry would
            // show the page without its styles
            !isStylesheetPreloadError(error)));
      // a truncated chunk (failed to parse) goes straight to the capped
      // reload; a stale one (a deploy replaced it) reloads as soon as the
      // probe confirms it, instead of burning the retry delays
      if (
        await recoverFromLazyImportLoadError(error, {
          confirmedStaleOnly: canRetry && !truncated
        })
      ) {
        return await waitForReloadOrGiveUp<T>(error, failedChunkUrl);
      }
      if (!canRetry) {
        // decide once the page is usable, so the stale check can reach the
        // network; then the plain error
        if (!isPageUsable()) {
          await waitForUsablePage();
          if (await recoverFromLazyImportLoadError(error)) {
            return await waitForReloadOrGiveUp<T>(error, failedChunkUrl);
          }
        }
        break;
      }
      await wait(lazyImportRetryDelays[attempt]);
      await waitForUsablePage();
    }
  }
  const getBlamedUrl = () => {
    const isNew = (url: string) => !preloadFailuresBefore.has(url);
    return (
      getUnrepairedPreloads().find(isNew) ||
      failedChunkUrl ||
      Array.from(failedPreloadUrls.keys()).find(isNew) ||
      null
    );
  };
  if (
    isPage &&
    !isTruncatedScriptError(lastError) &&
    !isChunkExportError(lastError) &&
    (await recoverJustOpenedPage(lastError))
  ) {
    return await waitForReloadOrGiveUp<T>(lastError, getBlamedUrl());
  }
  throw new LazyLoadConnectionError(lastError, getBlamedUrl());
}

async function recoverJustOpenedPage(error: unknown) {
  if (!connectionRecoveryPromise) {
    if (!isJustOpenedUntouchedPage()) return false;
    connectionRecoveryPromise = reloadAfterLazyImportFailure(
      'connection',
      error,
      manualRecoveryCount
    ).finally(() => {
      connectionRecoveryPromise = null;
    });
  }
  return connectionRecoveryPromise;
}

// Nobody has tapped, typed or scrolled here yet, so a reload loses nothing. A
// browser that cannot tell counts as touched.
function isJustOpenedUntouchedPage() {
  try {
    if (!isPageUsable()) return false;
    const { userActivation } = navigator as Navigator & {
      userActivation?: { hasBeenActive: boolean };
    };
    return (
      userActivation?.hasBeenActive === false &&
      performance.now() < JUST_OPENED_PAGE_MS &&
      window.scrollY === 0 &&
      // the page's own scroller everywhere but iOS phones (styles.css)
      !document.getElementById('App')?.scrollTop
    );
  } catch {
    return false;
  }
}

function isStylesheetPreloadError(error: unknown) {
  return String((error as Error)?.message || error || '').includes(
    'Unable to preload CSS for'
  );
}

function watchFailedPreloads() {
  if (typeof window === 'undefined') return;
  // a resource's error event does not bubble: only capturing sees it
  window.addEventListener?.('error', (event) => noteFailedPreload(event), true);
}

export function noteFailedPreload(event: { target?: unknown }) {
  const link = event.target as {
    tagName?: unknown;
    rel?: unknown;
    href?: unknown;
  } | null;
  if (link?.tagName !== 'LINK') return;
  if (link.rel !== 'modulepreload' && link.rel !== 'stylesheet') return;
  const url = toOwnLazyAssetUrl(link.href);
  if (!url) return;
  failedPreloadUrls.delete(url);
  failedPreloadUrls.set(url, false);
  if (failedPreloadUrls.size > MAX_TRACKED_FAILED_PRELOADS) {
    const oldest = failedPreloadUrls.keys().next().value;
    if (oldest) failedPreloadUrls.delete(oldest);
  }
}

function getUnrepairedPreloads() {
  return Array.from(failedPreloadUrls)
    .filter(([, repaired]) => !repaired)
    .map(([url]) => url);
}

// Every built file preloaded for this page's parts, newest first: Vite adds a
// link for each file a part needs.
function getPreloadedAssetUrls() {
  try {
    return Array.from(
      document.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"]')
    )
      .map((link) => toOwnLazyAssetUrl(link.href))
      .filter((url): url is string => !!url)
      .reverse()
      .slice(0, MAX_TRACKED_FAILED_PRELOADS);
  } catch {
    return [];
  }
}

// The `/assets/` paths of the files still broken, newest first, for reports.
export function describeFailedPreloads() {
  const paths = getUnrepairedPreloads()
    .reverse()
    .map(extractLazyAssetPathname)
    .filter((path): path is string => !!path);
  const more = paths.length - MAX_REPORTED_FAILED_PRELOADS;
  return (
    paths.slice(0, MAX_REPORTED_FAILED_PRELOADS).join(', ') +
    (more > 0 ? ` and ${more} more` : '')
  );
}

// A reload is under way: the caller waits for the new page. If this page is
// still here when the overlay gives up (a "Leave site?" prompt answered Stay,
// or a stalled load), the load fails in plain words instead of hanging.
function waitForReloadOrGiveUp<T>(error: unknown, chunkUrl: string | null) {
  return new Promise<T>((_, reject) => {
    if (typeof window === 'undefined') return;
    const timer = window.setTimeout(
      () => reject(new LazyLoadConnectionError(error, chunkUrl)),
      LAZY_IMPORT_OVERLAY_MAX_MS
    );
    window.addEventListener('pagehide', () => window.clearTimeout(timer), {
      once: true
    });
  });
}

// Thrown once a chunk still won't load after the retries (and it was neither
// stale nor truncated, or their capped reload was not allowed). Callers often
// show error.message, so it is written for members.
export class LazyLoadConnectionError extends Error {
  cause: unknown;
  // the file that failed, when known (Safari's own error does not name it)
  readonly chunkUrl: string | null;
  constructor(cause: unknown, chunkUrl?: string | null) {
    super(
      `Part of ${SITE_NAME} didn't load because the connection dropped. Please reload the page and try again.`
    );
    this.name = 'LazyLoadConnectionError';
    this.cause = cause;
    this.chunkUrl = chunkUrl ?? null;
  }
}

export function isLazyLoadConnectionError(error: unknown) {
  return (error as Error | null)?.name === 'LazyLoadConnectionError';
}

// A cached dependency can link against the wrong exports even while the
// deployed file still answers HEAD with valid JavaScript.
function isChunkExportError(error: unknown) {
  const failure = error as SyntaxError & { sourceURL?: string; fileName?: string };
  if (failure?.name !== 'SyntaxError' || typeof failure.message !== 'string') {
    return false;
  }
  const named = failure.message.match(
    /^The requested module ['"]([^'"]+)['"] (?:does not|doesn't) provide an export named:? ['"][^'"]+['"]$/
  );
  // WebKit (and older Gecko) reports the importing file separately.
  const missingBinding = /^(?:Importing binding name ['"][^'"]+['"] is not found|import ['"][^'"]+['"] not found)\.?$/i;
  const source = named?.[1] || (missingBinding.test(failure.message) &&
    (failure.sourceURL || failure.fileName));
  if (!source) return false;
  if (/^\.\/[\w.-]+\.js$/.test(source)) return true;
  try {
    const url = new URL(source);
    return isOwnAssetOrigin(url.origin) && /^\/assets\/[\w.-]+\.js$/.test(url.pathname);
  } catch {
    return false;
  }
}

export function isLazyImportLoadError(error: unknown) {
  const message = String((error as Error)?.message || error || '');
  return (
    isLazyLoadConnectionError(error) ||
    isTruncatedScriptError(error) ||
    isChunkExportError(error) ||
    message.includes('Failed to fetch dynamically imported module') ||
    message.includes('error loading dynamically imported module') ||
    message.includes('Importing a module script failed') ||
    // Safari surfaces a failed cross-origin module fetch (assets load from the
    // *.vercel.app deployment origin) with this message instead of the generic
    // import failure above.
    message.includes('Cross-origin script load denied') ||
    message.includes('not a valid JavaScript MIME type') ||
    message.includes('Unable to preload CSS for') ||
    message.includes('ChunkLoadError') ||
    message.includes('Loading chunk')
  );
}

export async function recoverFromLazyImportLoadError(
  error: unknown,
  { confirmedStaleOnly = false }: { confirmedStaleOnly?: boolean } = {}
) {
  if (!isLazyImportLoadError(error)) return false;
  // importWithRecovery already applied the reload policy to this failure
  if (isLazyLoadConnectionError(error)) return false;
  collectFailedLazyAssetUrls(error);
  // the member's own Reload is already on its way
  if (manualRecoveryPromise) return false;
  const manualRecoveriesBefore = manualRecoveryCount;
  const reason = await getLazyImportReloadReason(error, {
    confirmedStaleOnly
  });
  if (!reason) return false;
  return reloadAfterLazyImportFailure(reason, error, manualRecoveriesBefore);
}

// The member's own Reload button. Takes no arguments on purpose: it is passed
// straight to onClick. Repeat taps share the reload already under way.
export function reloadForLazyImportRecovery(): Promise<void> {
  if (!manualRecoveryPromise) {
    manualRecoveryCount += 1;
    manualRecoveryPromise = runManualLazyImportRecovery().finally(() => {
      manualRecoveryPromise = null;
    });
  }
  return manualRecoveryPromise;
}

async function runManualLazyImportRecovery() {
  try {
    showLazyImportReloadOverlay('manual');
    clearLazyImportReloadGuards();
    const revalidation = await revalidateFailedLazyAssets();
    noteClientReload(
      'lazy-chunk-recovery-button',
      describeRevalidation(revalidation)
    );
    replacePageForLazyImportRecovery({
      param: LAZY_IMPORT_MANUAL_RECOVERY_PARAM,
      staleParam: LAZY_IMPORT_RELOAD_PARAM
    });
  } catch {
    // callers never await this: no unhandled rejection
  }
}

function replacePageForLazyImportRecovery({
  param,
  staleParam
}: {
  param: string;
  staleParam: string;
}) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete(staleParam);
    url.searchParams.set(param, String(Date.now()));
    window.location.replace(url.toString());
  } catch {
    window.location.reload();
  }
}

interface LazyAssetRevalidation {
  attempted: number;
  refreshed: number;
  timedOut: boolean;
  chunks: string[];
}

// Downloads the failed files again with `cache: 'reload'`, which overwrites
// the browser's HTTP cache entry. The request matches a module script's own
// (CORS, same-origin credentials) so it lands on the same entry. Bounded by one
// timeout and never rejects: the reload always goes ahead.
async function revalidateFailedLazyAssets(
  extraUrls: string[] = []
): Promise<LazyAssetRevalidation> {
  const result: LazyAssetRevalidation = {
    attempted: 0,
    refreshed: 0,
    timedOut: false,
    chunks: []
  };
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return result;
  }
  // offline, nothing can be refreshed: never make the member wait for it
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return result;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const known = [
      ...extraUrls.map(toOwnLazyAssetUrl),
      ...Array.from(failedLazyAssetUrls).reverse()
    ].filter((url): url is string => !!url);
    const failedPreloads = getUnrepairedPreloads();
    const suspects = hasUnnamedTruncatedFile ? getPreloadedAssetUrls() : [];
    let urls = Array.from(
      new Set([
        ...Array.from(new Set(known)).slice(0, MAX_TRACKED_FAILED_LAZY_ASSETS),
        ...failedPreloads,
        ...suspects
      ])
    );
    if (urls.length === 0) urls = extractOwnEntryScriptUrls();
    if (urls.length === 0) return result;
    result.attempted = urls.length;
    result.chunks = Array.from(
      new Set(
        urls
          .map(extractLazyAssetPathname)
          .filter((path): path is string => !!path)
      )
    ).slice(0, MAX_TRACED_REVALIDATED_CHUNKS);
    const controller = new AbortController();
    const refreshes = urls.map(async (url) => {
      const response = await fetch(url, {
        cache: 'reload',
        mode: 'cors',
        credentials: 'same-origin',
        signal: controller.signal
      });
      if (!response.ok) return;
      // read to the end, or the browser may not commit it to its cache
      await response.arrayBuffer();
      if (failedPreloadUrls.has(url)) failedPreloadUrls.set(url, true);
      if (!result.timedOut) result.refreshed += 1;
    });
    // raced, not only aborted: a fetch that ignores the abort cannot hold the
    // reload
    const timeout = new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        result.timedOut = true;
        controller.abort();
        resolve();
      }, failedPreloads.length || suspects.length
        ? LAZY_IMPORT_REVALIDATE_PRELOADS_TIMEOUT_MS
        : LAZY_IMPORT_REVALIDATE_TIMEOUT_MS);
    });
    await Promise.race([Promise.allSettled(refreshes), timeout]);
  } catch {
    // best effort: the reload goes ahead either way
  } finally {
    clearTimeout(timer);
  }
  return result;
}

function describeRevalidation({
  attempted,
  refreshed,
  timedOut,
  chunks
}: LazyAssetRevalidation) {
  return {
    revalidated: refreshed > 0,
    attempted,
    refreshed,
    ...(timedOut ? { timedOut: true } : {}),
    ...(chunks.length ? { chunks } : {})
  };
}

type LazyImportReloadReason = 'update' | 'truncated' | 'export' | 'connection';

// Why a reload can fix this failure, or null when it can't.
// - truncated: the chunk arrived cut off; the browser keeps it broken.
// - update: a newer deploy replaced the chunk (or the entry assets).
// - connection: never decided here (see importWithRecovery).
// A chunk that merely failed to download never reloads by itself (it could
// land offline on the browser's error page, or drop typed work).
// Every reload is capped: never within a minute of the last (the URL param
// holds even without sessionStorage), and at most twice per path a session.
async function getLazyImportReloadReason(
  error: unknown,
  { confirmedStaleOnly }: { confirmedStaleOnly: boolean }
): Promise<LazyImportReloadReason | null> {
  if (typeof window === 'undefined') return null;
  const failedUrl = getLazyImportFailureUrl(error);
  let reason: LazyImportReloadReason | null = null;
  if (isTruncatedScriptError(error)) {
    if (confirmedStaleOnly) return null;
    reason = 'truncated';
  } else if (isChunkExportError(error)) {
    if (!isPageUsable()) return null;
    reason = 'export';
  } else if (failedUrl && (await isLikelyStaleLazyImportAsset(failedUrl))) {
    reason = 'update';
  } else if (confirmedStaleOnly) {
    return null;
  } else if (!failedUrl && (await hasNewDeployedIndexHtml())) {
    // Safari import errors carry no URL: compare the deployed entry assets
    reason = 'update';
  } else {
    return null;
  }
  // the probes above can take seconds: another reload may own the page by now
  if (manualRecoveryPromise || autoRecoveryInFlight) return null;
  return reason;
}

// Whether the caps above allow one more automatic reload. Reads only: the
// budget is spent just before the page is replaced, so a recovery that backs
// off (a live timed game, the member's own Reload) leaves it whole.
function canSpendLazyImportReloadBudget(reason: LazyImportReloadReason) {
  if (hasRecentLazyImportReload(window.location.href)) return false;
  try {
    if (typeof window.sessionStorage === 'undefined') return false;
    const lastReload =
      Number(
        window.sessionStorage.getItem(LAZY_IMPORT_RELOAD_STORAGE_KEY)
      ) || 0;
    if (
      lastReload &&
      Date.now() - lastReload <= LAZY_IMPORT_RELOAD_COOLDOWN_MS
    ) {
      return false;
    }
    const limit = reason === 'export' ? 1 : LAZY_IMPORT_MAX_RELOADS_PER_PATH;
    const spent = readLazyImportReloadCounts()[window.location.pathname] || 0;
    return spent < limit;
  } catch {
    return false;
  }
}

// False when the reload is not allowed or could not be recorded: an unrecorded
// reload could loop.
function spendLazyImportReloadBudget(reason: LazyImportReloadReason) {
  if (!canSpendLazyImportReloadBudget(reason)) return false;
  try {
    const reloadCounts = readLazyImportReloadCounts();
    const pathname = window.location.pathname;
    reloadCounts[pathname] = (reloadCounts[pathname] || 0) + 1;
    window.sessionStorage.setItem(
      LAZY_IMPORT_RELOAD_COUNTS_KEY,
      JSON.stringify(reloadCounts)
    );
    window.sessionStorage.setItem(
      LAZY_IMPORT_RELOAD_STORAGE_KEY,
      String(Date.now())
    );
    return true;
  } catch {
    return false;
  }
}

function clearLazyImportReloadGuards() {
  try {
    if (typeof window === 'undefined') return;
    if (typeof window.sessionStorage === 'undefined') return;
    window.sessionStorage.removeItem(LAZY_IMPORT_RELOAD_STORAGE_KEY);
    window.sessionStorage.removeItem(LAZY_IMPORT_RELOAD_COUNTS_KEY);
  } catch {}
}

function readLazyImportReloadCounts(): Record<string, number> {
  try {
    const raw = window.sessionStorage.getItem(LAZY_IMPORT_RELOAD_COUNTS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

// Rendered with plain DOM because this runs outside the React tree and the
// document is about to be replaced; it also blocks repeat taps that would
// otherwise stack history entries while the reload is in flight.
function showLazyImportReloadOverlay(
  reason: LazyImportReloadReason | 'manual'
) {
  try {
    if (typeof document === 'undefined' || !document.body) return;
    if (document.getElementById(LAZY_IMPORT_OVERLAY_ID)) return;
    const overlay = document.createElement('div');
    overlay.id = LAZY_IMPORT_OVERLAY_ID;
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'assertive');
    overlay.style.cssText =
      'position: fixed; inset: 0; z-index: 2147483647;' +
      'display: flex; flex-direction: column; align-items: center;' +
      'justify-content: center; gap: 1.5rem; padding: 2rem;' +
      `background: ${Color.white(0.96)}; color: ${Color.darkerGray()};` +
      'text-align: center; cursor: wait;';
    const style = document.createElement('style');
    style.textContent = `@keyframes ${LAZY_IMPORT_OVERLAY_ID}-spin { to { transform: rotate(360deg); } }`;
    const spinner = document.createElement('div');
    spinner.style.cssText =
      'width: 3.5rem; height: 3.5rem; border-radius: 50%;' +
      `border: 0.4rem solid ${Color.borderGray()};` +
      `border-top-color: ${Color.logoBlue()};` +
      `animation: ${LAZY_IMPORT_OVERLAY_ID}-spin 0.8s linear infinite;`;
    const title = document.createElement('div');
    title.textContent =
      reason === 'update' ? `${SITE_NAME} has been updated!` : 'Reloading...';
    title.style.cssText = 'font-size: 1.7rem; font-weight: bold;';
    const message = document.createElement('div');
    message.textContent =
      reason === 'update'
        ? 'Loading the new version...'
        : 'Part of the page did not finish loading. Trying again...';
    message.style.cssText = 'font-size: 1.3rem;';
    overlay.append(style, spinner, title, message);
    document.body.appendChild(overlay);
    // Still here long after the reload began: it was cancelled (a "Leave
    // site?" prompt answered Stay) or stalled, so never trap the page.
    const timer = window.setTimeout(
      () => overlay.remove(),
      LAZY_IMPORT_OVERLAY_MAX_MS
    );
    window.addEventListener('pagehide', () => window.clearTimeout(timer), {
      once: true
    });
    window.addEventListener('pageshow', (event) => {
      if ((event as PageTransitionEvent).persisted) {
        overlay.remove();
      }
    });
  } catch {
    // The overlay is purely cosmetic; never let it block the reload.
  }
}

// Mikey 12-09: an automatic reload never lands during live timed gameplay
// (Word Battle, Arena, Grammarbles, Wordle). A chunk that fails in the
// background after a deploy would otherwise wipe the turn and its timer. The
// failure surfaces in place instead (its boundary offers Reload, which
// reloadForLazyImportRecovery still honours), and the next failure after the
// game recovers automatically as usual.
function isAutomaticLazyReloadDeferred() {
  try {
    if (typeof document === 'undefined') return false;
    return hasActiveTimedGameplay(document);
  } catch {
    return false;
  }
}

// The automatic (silent) recovery reload. Returns false when it was deferred,
// not allowed, or another reload owns the page. `manualRecoveriesBefore` is the
// count when this recovery began: a manual reload that already finished its
// downloads is still navigating, and must not be preempted either.
async function reloadAfterLazyImportFailure(
  reason: LazyImportReloadReason,
  error: unknown,
  manualRecoveriesBefore: number
) {
  const manualTookOver = () =>
    !!manualRecoveryPromise || manualRecoveryCount !== manualRecoveriesBefore;
  // a game can start while the stale probes run
  if (
    manualTookOver() ||
    autoRecoveryInFlight ||
    isAutomaticLazyReloadDeferred()
  ) {
    return false;
  }
  if (!canSpendLazyImportReloadBudget(reason)) return false;
  autoRecoveryInFlight = true;
  try {
    showLazyImportReloadOverlay(reason);
    // A broken file may sit in the HTTP cache, where a reload alone would find
    // it again. After an update the old file is simply gone.
    const revalidation =
      reason === 'update'
        ? null
        : await revalidateFailedLazyAssets(collectFailedLazyAssetUrls(error));
    // the member tapped Reload meanwhile: the overlay is theirs now
    if (manualTookOver()) return false;
    // still not downloading: a reload would not help. (A tap meanwhile landed on
    // the overlay, so it does not count as using the page.)
    if (reason === 'connection') {
      const isComplete = (pass: LazyAssetRevalidation | null) =>
        !!pass?.attempted && pass.refreshed === pass.attempted;
      let allRefreshed = isComplete(revalidation);
      if (allRefreshed && getUnrepairedPreloads().length > 0) {
        // another part of the page failed while these downloaded
        allRefreshed = isComplete(await revalidateFailedLazyAssets());
        if (manualTookOver()) return false;
      }
      if (!allRefreshed || getUnrepairedPreloads().length > 0) {
        removeLazyImportReloadOverlay();
        return false;
      }
    }
    // a game can also start while the files download; the budget is spent only
    // once nothing else can stop the reload
    if (
      isAutomaticLazyReloadDeferred() ||
      !spendLazyImportReloadBudget(reason)
    ) {
      removeLazyImportReloadOverlay();
      return false;
    }
    noteClientReload('lazy-chunk-recovery', {
      truncated: reason === 'truncated',
      reason,
      msg: String((error as Error)?.message || error || '').slice(0, 160),
      ...(revalidation ? describeRevalidation(revalidation) : {})
    });
    replacePageForLazyImportRecovery({
      param: LAZY_IMPORT_RELOAD_PARAM,
      staleParam: LAZY_IMPORT_MANUAL_RECOVERY_PARAM
    });
    return true;
  } finally {
    autoRecoveryInFlight = false;
  }
}

function removeLazyImportReloadOverlay() {
  try {
    document.getElementById(LAZY_IMPORT_OVERLAY_ID)?.remove();
  } catch {
    // cosmetic, like the overlay itself
  }
}

// The URL of the file that failed, and only that: an error's sourceURL can be
// the healthy entry bundle, which would hide a new deploy from
// getLazyImportReloadReason (see collectFailedLazyAssetUrls for those).
export function getLazyImportFailureUrl(error: unknown) {
  const request = (error as { request?: unknown })?.request;
  if (typeof request === 'string' && request.trim()) {
    return request.trim();
  }
  const targetSrc = (error as { target?: { src?: unknown } })?.target?.src;
  if (typeof targetSrc === 'string' && targetSrc.trim()) {
    return targetSrc.trim();
  }
  const targetHref = (error as { target?: { href?: unknown } })?.target?.href;
  if (typeof targetHref === 'string' && targetHref.trim()) {
    return targetHref.trim();
  }
  const message = String((error as Error)?.message || error || '');
  return (
    message.match(
      /(?:https?:\/\/[^\s"'`<>)]*|\.\/[\w.-]+|\/[^\s"'`<>)]*|(?:\.{1,2}\/)?assets\/[^\s"'`<>)]*)\.(?:js|css)\b[^\s"'`<>)]*/i
    )?.[0] ||
    null
  );
}

// Every own built file this failure points at, most specific first; all are
// remembered for the next recovery reload.
function collectFailedLazyAssetUrls(
  error: unknown,
  importer?: unknown
): string[] {
  if (typeof window === 'undefined') return [];
  const candidates: unknown[] = [getLazyImportFailureUrl(error)];
  // A file that arrived but would not parse or link is named here (Safari,
  // Firefox). For a failed download these name the healthy importing file.
  if (isTruncatedScriptError(error) || isChunkExportError(error)) {
    const source = error as { sourceURL?: unknown; fileName?: unknown } | null;
    candidates.push(source?.sourceURL, source?.fileName);
    if (
      isTruncatedScriptError(error) &&
      !candidates.some((url) => toOwnLazyAssetUrl(url))
    ) {
      hasUnnamedTruncatedFile = true;
    }
  }
  const urls = Array.from(
    new Set([
      ...candidates.map(toOwnLazyAssetUrl),
      ...(importer ? getImporterAssetUrls(importer) : [])
    ])
  ).filter((url): url is string => !!url);
  // the most specific is recorded last, so the cap drops it last
  [...urls].reverse().forEach(recordFailedLazyAssetUrl);
  return urls;
}

function recordFailedLazyAssetUrl(rawUrl: string | null | undefined) {
  const url = toOwnLazyAssetUrl(rawUrl);
  if (!url) return;
  failedLazyAssetUrls.delete(url);
  failedLazyAssetUrls.add(url);
  if (failedLazyAssetUrls.size > MAX_TRACKED_FAILED_LAZY_ASSETS) {
    const oldest = failedLazyAssetUrls.values().next().value;
    if (oldest) failedLazyAssetUrls.delete(oldest);
  }
}

// The exact URL the browser loads (and caches) one of our built files under,
// or null when rawUrl is not one of them.
function toOwnLazyAssetUrl(rawUrl: unknown): string | null {
  if (typeof window === 'undefined' || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    if (/^\.\/[\w.-]+\.(?:js|css)$/i.test(trimmed)) {
      const base = getLazyAssetBaseUrl();
      return base ? cleanOwnLazyAssetUrl(new URL(trimmed, base)) : null;
    }
    if (/^(?:\.\/)?assets\//.test(trimmed)) {
      const assetOrigin = getAssetOrigin();
      return cleanOwnLazyAssetUrl(
        new URL(
          `/${trimmed.replace(/^\.\//, '')}`,
          // a file: module (tests) has the opaque origin 'null'
          assetOrigin && assetOrigin !== 'null'
            ? assetOrigin
            : window.location.origin
        )
      );
    }
    return cleanOwnLazyAssetUrl(new URL(trimmed, window.location.href));
  } catch {
    return null;
  }
}

function cleanOwnLazyAssetUrl(url: URL): string | null {
  if (!isOwnAssetOrigin(url.origin)) return null;
  if (!url.pathname.startsWith('/assets/')) return null;
  if (!getLazyImportAssetExtension(url.pathname)) return null;
  // a retry's copy: the cached file is the one without the param
  url.searchParams.delete(LAZY_IMPORT_FRESH_COPY_PARAM);
  url.hash = '';
  return url.toString();
}

// What a chunk's `./other-chunk.js` is relative to: this module's own URL in a
// build (every chunk sits in /assets/), or null in development (/src/...).
// The entry script stands in when this module has no web URL (tests).
function getLazyAssetBaseUrl(): string | null {
  try {
    const url = new URL(import.meta.url);
    if (/^https?:$/.test(url.protocol) && url.pathname.startsWith('/assets/')) {
      return import.meta.url;
    }
  } catch {
    // fall through to the entry script
  }
  return extractOwnEntryScriptUrls()[0] || null;
}

function extractOwnEntryScriptUrls(): string[] {
  try {
    if (typeof document === 'undefined') return [];
    const urls = extractScriptSrcs(document.documentElement?.outerHTML || '')
      .map((src) => {
        try {
          return cleanOwnLazyAssetUrl(new URL(src, window.location.href));
        } catch {
          return null;
        }
      })
      .filter((url): url is string => !!url);
    return Array.from(new Set(urls)).slice(0, MAX_REVALIDATED_ENTRY_SCRIPTS);
  } catch {
    return [];
  }
}

async function isLikelyStaleLazyImportAsset(rawUrl: string) {
  try {
    const url = new URL(rawUrl, window.location.href);
    if (!isOwnAssetOrigin(url.origin)) return false;
    const assetExtension = getLazyImportAssetExtension(url.pathname);
    if (!url.pathname.startsWith('/assets/') || !assetExtension) {
      return false;
    }
    const response = await fetchWithProbeTimeout(url.toString(), {
      cache: 'no-store',
      method: 'HEAD'
    });
    if (response.status === 404 || response.status === 410) return true;
    if (!response.ok) return false;
    const contentType = response.headers.get('content-type') || '';
    if (!contentType) return false;
    if (assetExtension === 'css') return !/text\/css/i.test(contentType);
    return !/javascript|ecmascript/i.test(contentType);
  } catch {
    return false;
  }
}

// Built assets load from the immutable *.vercel.app deployment origin
// (vite.config.ts renderBuiltUrl), not the page origin; this module is one of
// them, so its own URL names that origin (the page origin in development).
function getAssetOrigin() {
  try {
    return new URL(import.meta.url).origin;
  } catch {
    return '';
  }
}

function isOwnAssetOrigin(origin: string) {
  return (
    origin === window.location.origin ||
    (!!origin && origin !== 'null' && origin === getAssetOrigin())
  );
}

// The failed chunk's own URL, when the browser named it (Chromium, Firefox).
function getFreshCopyChunkUrl(error: unknown) {
  if (typeof window === 'undefined') return null;
  if (isTruncatedScriptError(error)) return null;
  const failedUrl = getLazyImportFailureUrl(error);
  if (!failedUrl) return null;
  try {
    return toFreshCopyCandidate(new URL(failedUrl, window.location.href));
  } catch {
    return null;
  }
}

// The `./chunk.js` specifiers in an importer's built source: Vite emits
// `import("./content-CA8FY4Cc.js")` there. Development imports (/src/...ts)
// never match.
function getImporterChunkSpecifiers(source: string) {
  return Array.from(
    source.matchAll(/\bimport\(\s*["'`](\.\/[\w.-]+\.js)["'`]\s*\)/g),
    (match) => match[1]
  );
}

// The built files an importer names: its chunks first, then any preload list
// written out in it (Vite usually keeps that list in a shared table instead,
// `__vite__mapDeps([0,1])`, which cannot be read from here).
function getImporterAssetUrls(importer: unknown): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const source = Function.prototype.toString.call(importer);
    const literals = Array.from(
      source.matchAll(
        /["'`]((?:(?:\.\/|\/)?assets\/[\w./-]+\.(?:js|css))|(?:\.\/[\w.-]+\.(?:js|css)))["'`]/gi
      ),
      (match) => match[1]
    );
    const urls = [...getImporterChunkSpecifiers(source), ...literals]
      .map(toOwnLazyAssetUrl)
      .filter((url): url is string => !!url);
    return Array.from(new Set(urls)).slice(0, MAX_TRACKED_FAILED_LAZY_ASSETS);
  } catch {
    return [];
  }
}

// The one chunk an importer loads, or null when it loads several.
function getImporterChunkUrl(importer: unknown) {
  if (typeof window === 'undefined') return null;
  try {
    const source = Function.prototype.toString.call(importer);
    const specifiers = getImporterChunkSpecifiers(source);
    if (new Set(specifiers).size !== 1) return null;
    const base = getLazyAssetBaseUrl();
    return base ? toFreshCopyCandidate(new URL(specifiers[0], base)) : null;
  } catch {
    return null;
  }
}

// only our own built JS chunks are ever imported again
function toFreshCopyCandidate(url: URL) {
  if (getLazyImportAssetExtension(url.pathname) !== 'js') return null;
  return cleanOwnLazyAssetUrl(url);
}

// Never reused: the browser keeps a failed fresh copy under its URL too.
let freshCopyCount = 0;
function withFreshCopyParam(url: string) {
  freshCopyCount += 1;
  const next = new URL(url);
  next.searchParams.set(
    LAZY_IMPORT_FRESH_COPY_PARAM,
    `${Date.now().toString(36)}${freshCopyCount}`
  );
  return next.toString();
}

function isPageVisible() {
  return (
    typeof document === 'undefined' || document.visibilityState !== 'hidden'
  );
}

function isPageUsable() {
  return (
    isPageVisible() &&
    (typeof navigator === 'undefined' || navigator.onLine !== false)
  );
}

// Waits until the page is visible (no timeout: nobody is looking) and the
// device says it is online, but only until offlineDeadline for the online
// part, since onLine can be wrong; never resolves on a hidden page.
function waitUntilPageCanLoad(offlineDeadline: number) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    let offlineTimer: ReturnType<typeof setTimeout> | null = null;
    let done = false;
    const check = () => {
      if (done) return;
      if (!isPageVisible()) return;
      if (navigator.onLine === false && Date.now() < offlineDeadline) {
        if (!offlineTimer) {
          offlineTimer = setTimeout(() => {
            offlineTimer = null;
            check();
          }, Math.max(0, offlineDeadline - Date.now()));
        }
        return;
      }
      finish();
    };
    const finish = () => {
      if (done) return;
      done = true;
      if (offlineTimer) clearTimeout(offlineTimer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
      resolve();
    };
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    check();
  });
}

function getLazyImportAssetExtension(pathname: string) {
  if (pathname.endsWith('.js')) return 'js';
  if (pathname.endsWith('.css')) return 'css';
  return '';
}

async function hasNewDeployedIndexHtml() {
  try {
    const response = await fetchWithProbeTimeout(`${window.location.origin}/`, {
      cache: 'no-store'
    });
    if (!response.ok) return false;
    const contentType = response.headers.get('content-type') || '';
    if (!/text\/html/i.test(contentType)) return false;
    const deployedAssets = extractEntryScriptPaths(await response.text());
    const runningAssets = extractEntryScriptPaths(
      document.documentElement.outerHTML
    );
    if (deployedAssets.length === 0 || runningAssets.length === 0) {
      // Cannot compare (unexpected html shape); allow the reload rather than
      // stranding a genuinely stale client.
      return true;
    }
    return deployedAssets.join('|') !== runningAssets.join('|');
  } catch {
    return false;
  }
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
