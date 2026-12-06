// First-party App Ambassador & Friend / Creator Code attribution helper
// (Mikey, 2026-12-06; projects/bridge-builder-ambassador/SPEC.md).
//
// Stores first-touch attribution in a 14-day SameSite=Lax first-party cookie
// and localStorage so visitors arriving via `*.lumine.app/?by=<handle>`, a
// verified custom domain, or `twin-kle.com/?by=<handle>` automatically carry
// their code into sign-up without any third-party tracking.

export const AMBASSADOR_STORAGE_KEY = 'twinkle-ambassador-ref:v1';
export const AMBASSADOR_COOKIE_NAME = 'twinkle_amb_ref';
export const AMBASSADOR_TTL_SECONDS = 14 * 24 * 60 * 60;
const AMBASSADOR_TTL_MS = AMBASSADOR_TTL_SECONDS * 1000;
const REFERRAL_CODE_RE = /^[A-Za-z0-9_.-]{2,32}$/;
const TOKEN_PREFIX = 'ba_';

export interface StoredAmbassadorAttribution {
  code: string;
  token?: string;
  buildId?: number;
  domainKind?: 'free' | 'domain' | 'code';
  capturedAt: number;
  expiresAt: number;
}

export function normalizeReferralCode(raw: unknown): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^@+/, '');
  if (!cleaned || !REFERRAL_CODE_RE.test(cleaned)) return '';
  return cleaned;
}

function isValidToken(raw: unknown): raw is string {
  return (
    typeof raw === 'string' &&
    raw.startsWith(TOKEN_PREFIX) &&
    raw.length > 20 &&
    raw.length <= 1024 &&
    /^[A-Za-z0-9_.-]+$/.test(raw)
  );
}

function setFirstPartyCookie(value: string, maxAgeSeconds: number) {
  if (typeof document === 'undefined') return;
  try {
    const isHttps =
      typeof window !== 'undefined' && window.location?.protocol === 'https:';
    const parts = [
      `${AMBASSADOR_COOKIE_NAME}=${encodeURIComponent(value)}`,
      'Path=/',
      `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
      'SameSite=Lax'
    ];
    if (isHttps) parts.push('Secure');
    document.cookie = parts.join('; ');
  } catch {
    // ignore in restricted browsing contexts
  }
}

function readFirstPartyCookie(): string {
  if (typeof document === 'undefined') return '';
  try {
    const raw = document.cookie || '';
    for (const part of raw.split(';')) {
      const idx = part.indexOf('=');
      if (idx <= 0) continue;
      if (part.slice(0, idx).trim() !== AMBASSADOR_COOKIE_NAME) continue;
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  } catch {
    // ignore
  }
  return '';
}

export function getStoredAmbassadorAttribution(
  nowMs = Date.now()
): StoredAmbassadorAttribution | null {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(AMBASSADOR_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredAmbassadorAttribution;
        if (parsed && Number(parsed.expiresAt) > nowMs) {
          const code = normalizeReferralCode(parsed.code);
          const token = isValidToken(parsed.token) ? parsed.token : undefined;
          if (code || token) {
            return {
              code,
              token,
              buildId:
                Number(parsed.buildId) > 0 ? Math.floor(Number(parsed.buildId)) : undefined,
              domainKind:
                parsed.domainKind === 'domain' ||
                parsed.domainKind === 'free' ||
                parsed.domainKind === 'code'
                  ? parsed.domainKind
                  : undefined,
              capturedAt: Number(parsed.capturedAt) || nowMs,
              expiresAt: Number(parsed.expiresAt)
            };
          }
        } else {
          window.localStorage.removeItem(AMBASSADOR_STORAGE_KEY);
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  const cookieVal = readFirstPartyCookie();
  if (!cookieVal) return null;
  if (isValidToken(cookieVal)) {
    return {
      code: '',
      token: cookieVal,
      capturedAt: nowMs,
      expiresAt: nowMs + AMBASSADOR_TTL_MS
    };
  }
  const code = normalizeReferralCode(cookieVal);
  if (!code) return null;
  return {
    code,
    capturedAt: nowMs,
    expiresAt: nowMs + AMBASSADOR_TTL_MS
  };
}

export function saveAmbassadorAttribution(
  input: {
    code?: string | null;
    token?: string | null;
    buildId?: number | null;
    domainKind?: 'free' | 'domain' | 'code';
    overwrite?: boolean;
  },
  nowMs = Date.now()
): StoredAmbassadorAttribution | null {
  const code = normalizeReferralCode(input.code);
  const token = isValidToken(input.token) ? input.token : undefined;
  if (!code && !token) return null;

  const existing = getStoredAmbassadorAttribution(nowMs);
  // First-touch attribution is preserved unless expired, explicitly overwritten,
  // or upgrading an unsigned handle with a server-signed token for the same code.
  if (existing && !input.overwrite) {
    const upgradingSameCode =
      Boolean(token && !existing.token) &&
      (!code || !existing.code || code.toLowerCase() === existing.code.toLowerCase());
    if (!upgradingSameCode) {
      return existing;
    }
  }

  const next: StoredAmbassadorAttribution = {
    code: code || existing?.code || '',
    ...(token ? { token } : existing?.token && !input.overwrite ? { token: existing.token } : {}),
    ...(input.buildId && input.buildId > 0
      ? { buildId: Math.floor(input.buildId) }
      : existing?.buildId && !input.overwrite
        ? { buildId: existing.buildId }
        : {}),
    ...(input.domainKind ? { domainKind: input.domainKind } : {}),
    capturedAt: existing && !input.overwrite ? existing.capturedAt : nowMs,
    expiresAt: nowMs + AMBASSADOR_TTL_MS
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(AMBASSADOR_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore private-mode storage errors
    }
  }
  const cookiePayload = next.token || next.code;
  if (cookiePayload) {
    setFirstPartyCookie(cookiePayload, AMBASSADOR_TTL_SECONDS);
  }
  return next;
}

export function clearAmbassadorAttribution() {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(AMBASSADOR_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  setFirstPartyCookie('', 0);
}

/** Parse `?by=<handle>` and `?amb=<signedToken>` from a URL search string. */
export function parseAmbassadorParams(search: string): {
  by: string;
  token: string;
} {
  try {
    const params = new URLSearchParams(search || '');
    const by = normalizeReferralCode(params.get('by'));
    const rawAmb = String(params.get('amb') || '').trim();
    const token = isValidToken(rawAmb) ? rawAmb : '';
    return { by, token };
  } catch {
    return { by: '', token: '' };
  }
}

export function buildAmbassadorShareUrl(
  baseUrl: string,
  handle: string
): string | null {
  const clean = normalizeReferralCode(handle);
  if (!clean) return null;
  try {
    const parsed = new URL(baseUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    parsed.searchParams.set('by', clean);
    return parsed.toString();
  } catch {
    return null;
  }
}
