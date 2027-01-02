import { withCampaign } from './analyticsCampaign';
import {
  getStoredItem,
  persistAuthToken,
  setStoredItem
} from '~/helpers/userDataHelpers';

declare global {
  interface Window {
    __twinkleHandoffHash?: string;
  }
}

function resolveDefaultApiUrl(): string {
  const env = (import.meta as any)?.env;
  const raw =
    env?.VITE_URL ||
    (env?.PROD ? 'https://api.twinkle.network' : 'http://localhost:3500');
  return String(raw).replace(/\/+$/, '');
}

export const TRUSTED_TWINKLE_HANDOFF_ORIGINS: ReadonlySet<string> = new Set([
  'https://www.twin-kle.com',
  'https://twin-kle.com',
  'https://www.twinkle.network',
  'https://twinkle.network'
]);

const LEGACY_TWINKLE_HOSTS: ReadonlySet<string> = new Set([
  'twin-kle.com',
  'www.twin-kle.com'
]);

const DEFAULT_CANONICAL_ORIGIN = 'https://www.twinkle.network';
const HANDOFF_PATH = '/auth/handoff';
const MAX_NEXT_LENGTH = 2_048;
const ISSUE_TIMEOUT_MS = 2_500;
const REDEEM_TIMEOUT_MS = 4_000;
const HANDOFF_CODE_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F]/;

// Exempt interactive auth, capture, and secret-bearing token routes from any
// auto-handoff redirect so tokens in path/query/hash are never rerouted.
const HANDOFF_EXEMPT_PREFIXES = [
  HANDOFF_PATH,
  '/lumine-app/signin',
  '/app-capture',
  '/reset',
  '/verify',
  '/join',
  '/cli',
  // AI app consent (OAuth state, PKCE challenge) and Connected AI Apps
  '/mcp',
  '/signup/guardian',
  '/app-secrets/parent',
  '/domain/parent',
  '/domains/manage',
  '/lumine-pass/parent',
  '/lumine-pass/success',
  '/billing/manage',
  '/term-pass',
  '/hagwon-ask',
  '/hagwon-check',
  '/parent'
] as const;

const ALLOWED_HANDOFF_PREF_KEYS = [
  'profileTheme',
  'routeProfileTheme',
  'twinkle-build-nav-hidden'
] as const;

export function isTrustedHandoffTargetOrigin(raw: unknown): boolean {
  const value = String(raw ?? '').trim();
  if (!value) return false;
  try {
    const parsed = new globalThis.URL(value);
    if (
      parsed.protocol !== 'https:' ||
      parsed.username ||
      parsed.password ||
      parsed.pathname !== '/' ||
      parsed.search ||
      parsed.hash
    ) {
      return false;
    }
    return TRUSTED_TWINKLE_HANDOFF_ORIGINS.has(parsed.origin.toLowerCase());
  } catch {
    return false;
  }
}

export function resolveCanonicalHandoffOrigin(
  rawOrigin = import.meta.env?.VITE_CANONICAL_WEB_ORIGIN
): string {
  const candidate = String(rawOrigin ?? '').trim();
  if (candidate && isTrustedHandoffTargetOrigin(candidate)) {
    return new globalThis.URL(candidate).origin.toLowerCase();
  }
  return DEFAULT_CANONICAL_ORIGIN;
}

// Open-redirect-proof relative path validator: percent-decodes pathname to
// block encoded /%61uth/handoff loops and // tricks; always returns a safe
// same-origin path starting with '/'.
export function validateHandoffNextPath(raw: unknown): string {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_NEXT_LENGTH) return '/';
  if (CONTROL_CHAR_PATTERN.test(trimmed) || trimmed.includes('\\')) return '/';
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';
  try {
    const parsed = new globalThis.URL(trimmed, 'https://twinkle.invalid');
    if (parsed.origin !== 'https://twinkle.invalid') return '/';
    if (!parsed.pathname.startsWith('/') || parsed.pathname.startsWith('//')) {
      return '/';
    }
    const decodedPath = decodeURIComponent(parsed.pathname);
    if (
      !decodedPath.startsWith('/') ||
      decodedPath.startsWith('//') ||
      decodedPath.includes('\\') ||
      CONTROL_CHAR_PATTERN.test(decodedPath)
    ) {
      return '/';
    }
    const lowerPath = decodedPath.replace(/\/+$/, '').toLowerCase() || '/';
    if (
      lowerPath === HANDOFF_PATH ||
      lowerPath.startsWith(`${HANDOFF_PATH}/`)
    ) {
      return '/';
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return '/';
  }
}

export function parseHandoffHash(hash: string): { code: string; next: string } {
  const rawHash = String(hash || '');
  if (!rawHash || !rawHash.startsWith('#')) return { code: '', next: '' };
  const params = new URLSearchParams(rawHash.slice(1));
  const rawCode = (params.get('code') || '').trim();
  const rawNext = params.get('next') || '';
  return {
    code: HANDOFF_CODE_PATTERN.test(rawCode) ? rawCode : '',
    next: rawNext ? validateHandoffNextPath(rawNext) : ''
  };
}

export function extractHandoffCodeFromHash(hash: string): string {
  return parseHandoffHash(hash).code;
}

export function isHandoffExemptPath(pathname: string): boolean {
  let decoded = String(pathname || '');
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    return true;
  }
  const lower = decoded.replace(/\/+$/, '').toLowerCase() || '/';
  return HANDOFF_EXEMPT_PREFIXES.some(
    (prefix) => lower === prefix || lower.startsWith(`${prefix}/`)
  );
}

// Carry both #code and fallback #next strictly in the URL fragment (never in
// the HTTP query string) so neither the code nor destination details hit
// Vercel/proxy access logs or Referer headers.
export function buildHandoffTargetUrl({
  targetOrigin,
  nextPath,
  code
}: {
  targetOrigin: string;
  nextPath: string;
  code: string;
}): string | null {
  if (!isTrustedHandoffTargetOrigin(targetOrigin)) return null;
  if (!HANDOFF_CODE_PATTERN.test(code)) return null;
  const origin = new globalThis.URL(targetOrigin).origin.toLowerCase();
  const safeNext = validateHandoffNextPath(nextPath);
  return `${origin}${HANDOFF_PATH}#code=${encodeURIComponent(
    code
  )}&next=${encodeURIComponent(safeNext)}`;
}

function collectSafeHandoffPrefs(
  readItem: (key: string) => string | null = getStoredItem
): Record<string, string> {
  const prefs: Record<string, string> = {};
  for (const key of ALLOWED_HANDOFF_PREF_KEYS) {
    try {
      const value = readItem(key);
      if (
        typeof value === 'string' &&
        value.trim() &&
        value.trim().length <= 128 &&
        !CONTROL_CHAR_PATTERN.test(value)
      ) {
        prefs[key] = value.trim();
      }
    } catch {
      // ignore storage errors
    }
  }
  return prefs;
}

function applySafeHandoffPrefs(
  prefs: unknown,
  writeItem: (key: string, value: string) => boolean = setStoredItem
) {
  if (!prefs || typeof prefs !== 'object' || Array.isArray(prefs)) return;
  for (const key of ALLOWED_HANDOFF_PREF_KEYS) {
    const raw = (prefs as Record<string, unknown>)[key];
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (
      !trimmed ||
      trimmed.length > 128 ||
      CONTROL_CHAR_PATTERN.test(trimmed)
    ) {
      continue;
    }
    try {
      writeItem(key, trimmed);
    } catch {
      // ignore storage errors
    }
  }
}

async function fetchJsonWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<{ ok: boolean; status: number; data: any }> {
  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null;
  try {
    const response = await fetchImpl(url, {
      ...init,
      ...(controller ? { signal: controller.signal } : {})
    });
    let data: any = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    return { ok: response.ok, status: response.status, data };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface OriginHandoffBootstrapDeps {
  apiUrl?: string;
  enableAutoHandoff?: boolean;
  canonicalOrigin?: string;
  location?: Pick<
    Location,
    'hostname' | 'origin' | 'pathname' | 'search' | 'hash' | 'replace'
  >;
  history?: Pick<History, 'replaceState'>;
  isTopWindow?: boolean;
  capturedHeadHash?: string;
  fetchImpl?: typeof fetch;
  readItem?: (key: string) => string | null;
  writeItem?: (key: string, value: string) => boolean;
  saveAuthToken?: (token: string) => boolean;
}

export interface OriginHandoffBootstrapResult {
  redirected: boolean;
  redeemed: boolean;
}

// Voluntary seamless cross-origin navigation helper (e.g., alumnus/parent
// choosing to open a Stage5 twinkle.network surface without re-logging in).
export async function handoffToTwinkleOrigin({
  targetOrigin = resolveCanonicalHandoffOrigin(),
  nextPath = '/',
  apiUrl = resolveDefaultApiUrl(),
  fetchImpl = globalThis.fetch,
  readItem = getStoredItem,
  navigate = (url: string) => window.location.assign(url)
}: {
  targetOrigin?: string;
  nextPath?: string;
  apiUrl?: string;
  fetchImpl?: typeof fetch;
  readItem?: (key: string) => string | null;
  navigate?: (url: string) => void;
} = {}): Promise<boolean> {
  if (!isTrustedHandoffTargetOrigin(targetOrigin)) return false;
  const origin = new globalThis.URL(targetOrigin).origin.toLowerCase();
  const safeNext = withCampaign(validateHandoffNextPath(nextPath));
  const token = readItem('token') || '';
  if (!token) {
    navigate(`${origin}${safeNext}`);
    return true;
  }
  try {
    const response = await fetchJsonWithTimeout(
      fetchImpl,
      `${apiUrl}/user/origin-handoff`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          authorization: token
        },
        body: JSON.stringify({
          targetOrigin: origin,
          next: safeNext,
          prefs: collectSafeHandoffPrefs(readItem)
        })
      },
      ISSUE_TIMEOUT_MS
    );
    if (response.ok && typeof response.data?.code === 'string') {
      const targetUrl = buildHandoffTargetUrl({
        targetOrigin: origin,
        nextPath: response.data?.next || safeNext,
        code: response.data.code
      });
      if (targetUrl) {
        navigate(targetUrl);
        return true;
      }
    }
    if (response.status === 401) {
      navigate(`${origin}${safeNext}`);
      return true;
    }
  } catch {
    // Fall back cleanly without clearing local session.
  }
  return false;
}

// Pre-mount bootstrap hook run in src/main.tsx before applyThemeVars and
// ReactDOM.createRoot().render(...):
// 1. On /auth/handoff: requires top-level window and refuses to silently
//    overwrite an existing localStorage token (prevents Login CSRF / session
//    fixation). Strips #code immediately, redeems via POST body only, persists
//    the new JWT + userId + theme prefs, and rewrites the URL to `next`.
// 2. Contingency sender (STRICTLY OFF by default in Dual-Origin Mode unless
//    VITE_ENABLE_ORIGIN_HANDOFF=1 is explicitly enabled): silently hands off
//    twin-kle.com sessions without any banner or flicker, exempting auth &
//    secret-bearing routes and failing open on transient API errors.
export async function runOriginHandoffBootstrap(
  deps: OriginHandoffBootstrapDeps = {}
): Promise<OriginHandoffBootstrapResult> {
  if (typeof window === 'undefined' && !deps.location) {
    return { redirected: false, redeemed: false };
  }
  const loc = deps.location || window.location;
  const hist = deps.history || window.history;
  const fetchImpl = deps.fetchImpl || globalThis.fetch;
  const apiUrl = (deps.apiUrl || resolveDefaultApiUrl()).replace(/\/+$/, '');
  const readItem = deps.readItem || getStoredItem;
  const writeItem = deps.writeItem || setStoredItem;
  const saveAuthToken =
    deps.saveAuthToken ||
    ((token: string) => persistAuthToken(token, { preserveNavSession: true }));
  const isTopWindow =
    deps.isTopWindow !== undefined
      ? deps.isTopWindow
      : (() => {
          try {
            return window.self === window.top;
          } catch {
            return false;
          }
        })();

  const normalizedPathname =
    String(loc.pathname || '')
      .replace(/\/+$/, '')
      .toLowerCase() || '/';

  // 1. Receiver: /auth/handoff (or /auth/handoff/)
  if (normalizedPathname === HANDOFF_PATH) {
    let rawHash = deps.capturedHeadHash ?? '';
    if (!rawHash && typeof window !== 'undefined' && window.__twinkleHandoffHash) {
      rawHash = window.__twinkleHandoffHash;
      delete window.__twinkleHandoffHash;
    }
    if (!rawHash) {
      rawHash = loc.hash || '';
    }
    const parsedHash = parseHandoffHash(rawHash);
    const searchParams = new URLSearchParams(loc.search || '');
    const fallbackNext =
      parsedHash.next || validateHandoffNextPath(searchParams.get('next'));

    // Strip any remaining hash/query immediately before any network call.
    try {
      hist.replaceState(null, '', HANDOFF_PATH);
    } catch {
      // ignore in restricted contexts
    }

    let finalNext = fallbackNext;
    let redeemed = false;
    const existingToken = readItem('token') || '';

    // Security invariant (Login CSRF / session fixation defense):
    // Only redeem in a top-level browsing context and NEVER silently overwrite
    // an already-signed-in session on this origin.
    if (isTopWindow && parsedHash.code && !existingToken) {
      try {
        const response = await fetchJsonWithTimeout(
          fetchImpl,
          `${apiUrl}/user/origin-handoff/redeem`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: parsedHash.code })
          },
          REDEEM_TIMEOUT_MS
        );
        if (
          response.ok &&
          typeof response.data?.token === 'string' &&
          response.data.token
        ) {
          const saved = saveAuthToken(response.data.token);
          if (saved) {
            redeemed = true;
            if (
              Number.isSafeInteger(Number(response.data?.userId)) &&
              Number(response.data.userId) > 0
            ) {
              try {
                writeItem('userId', String(response.data.userId));
              } catch {
                // ignore storage errors
              }
            }
            applySafeHandoffPrefs(response.data?.prefs, writeItem);
          }
          if (typeof response.data?.next === 'string') {
            finalNext = validateHandoffNextPath(response.data.next);
          }
        }
      } catch {
        // Expired/network failure: fall through cleanly to finalNext with no loop.
      }
    }

    try {
      hist.replaceState(null, '', finalNext);
    } catch {
      // ignore
    }
    return { redirected: false, redeemed };
  }

  // 2. Contingency auto-handoff sender (OFF by default in Dual-Origin Mode).
  const autoEnabled =
    deps.enableAutoHandoff !== undefined
      ? deps.enableAutoHandoff
      : import.meta.env?.VITE_ENABLE_ORIGIN_HANDOFF === '1';
  if (!autoEnabled || !isTopWindow) {
    return { redirected: false, redeemed: false };
  }

  const host = String(loc.hostname || '').toLowerCase();
  if (!LEGACY_TWINKLE_HOSTS.has(host) || isHandoffExemptPath(loc.pathname)) {
    return { redirected: false, redeemed: false };
  }

  const targetOrigin = resolveCanonicalHandoffOrigin(deps.canonicalOrigin);
  if (loc.origin.toLowerCase() === targetOrigin) {
    return { redirected: false, redeemed: false };
  }

  // Never forward a fragment from the source URL into the API request body;
  // preserve pathname + search cleanly (secret-bearing routes are exempted above).
  const safeNext = withCampaign(validateHandoffNextPath(
    `${loc.pathname || '/'}${loc.search || ''}`
  ));
  const token = readItem('token') || '';

  if (!token) {
    loc.replace(`${targetOrigin}${safeNext}${loc.hash || ''}`);
    return { redirected: true, redeemed: false };
  }

  try {
    const response = await fetchJsonWithTimeout(
      fetchImpl,
      `${apiUrl}/user/origin-handoff`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          authorization: token
        },
        body: JSON.stringify({
          targetOrigin,
          next: safeNext,
          prefs: collectSafeHandoffPrefs(readItem)
        })
      },
      ISSUE_TIMEOUT_MS
    );
    if (response.ok && typeof response.data?.code === 'string') {
      const targetUrl = buildHandoffTargetUrl({
        targetOrigin,
        nextPath: response.data?.next || safeNext,
        code: response.data.code
      });
      if (targetUrl) {
        loc.replace(targetUrl);
        return { redirected: true, redeemed: false };
      }
    }
    if (response.status === 401) {
      // Stored token on legacy origin is already invalid; move cleanly as logged-out.
      loc.replace(`${targetOrigin}${safeNext}${loc.hash || ''}`);
      return { redirected: true, redeemed: false };
    }
  } catch {
    // Transient API failure/timeout: stay on current origin seamlessly (no logout).
  }

  return { redirected: false, redeemed: false };
}
