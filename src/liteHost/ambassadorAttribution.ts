// LiteHost first-party App Ambassador attribution (Mikey, 2026-12-06).
// Captures `?by=<handle>` on *.lumine.app / custom domains, AND implicit
// custom-domain visits (with zero query string), stores first-touch attribution
// in origin localStorage (14-day TTL), requests a server-signed token via
// POST /user/bridge-ambassador/visit (fail-open), and forwards `by` + `amb`
// onto `/lumine-app/signin` and outbound `twin-kle.com` links.
import type { LiteHostConfig } from './session';

const TTL_MS = 14 * 24 * 60 * 60 * 1000;
const CODE_RE = /^[A-Za-z0-9_.-]{2,32}$/;
const TOKEN_PREFIX = 'ba_';
const STORAGE_KEY = (buildId: number) => `lumine-amb-ref:${buildId}`;

export interface LiteHostAmbassadorRef {
  code: string;
  token?: string;
  expiresAt: number;
}

function normalizeHandle(raw: unknown): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^@+/, '');
  return CODE_RE.test(cleaned) ? cleaned : '';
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

export function readLiteHostAmbassadorRef(
  buildId: number,
  nowMs = Date.now()
): LiteHostAmbassadorRef | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY(buildId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiteHostAmbassadorRef;
    if (!parsed || Number(parsed.expiresAt) <= nowMs) {
      window.localStorage.removeItem(STORAGE_KEY(buildId));
      return null;
    }
    const code = normalizeHandle(parsed.code);
    const token = isValidToken(parsed.token) ? parsed.token : undefined;
    if (!code && !token) return null;
    return { code, token, expiresAt: Number(parsed.expiresAt) };
  } catch {
    return null;
  }
}

function writeLiteHostAmbassadorRef(
  buildId: number,
  ref: LiteHostAmbassadorRef
) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY(buildId), JSON.stringify(ref));
  } catch {
    // private browsing fallback
  }
}

export function isCustomDomainHost(hostname: string, root: string): boolean {
  const host = String(hostname || '').trim().toLowerCase();
  const normalizedRoot = String(root || 'lumine.app').trim().toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.localhost')) return false;
  if (host === normalizedRoot || host.endsWith(`.${normalizedRoot}`)) return false;
  return true;
}

/**
 * Capture `?by=<handle>` OR direct custom-domain arrival on LiteHost boot.
 * Never throws and never delays app frame boot.
 */
export function captureLiteHostAmbassadorAttribution(
  config: Pick<LiteHostConfig, 'buildId' | 'root' | 'apiOrigin'>
) {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search || '');
  const by = normalizeHandle(params.get('by'));
  const customDomain = isCustomDomainHost(window.location.hostname, config.root);
  if (!by && !customDomain) return;

  const existing = readLiteHostAmbassadorRef(config.buildId);
  const nowMs = Date.now();
  // First-touch preserved while unexpired, unless upgrading unsigned handle to signed token.
  if (by && !existing) {
    writeLiteHostAmbassadorRef(config.buildId, {
      code: by,
      expiresAt: nowMs + TTL_MS
    });
  }
  if (existing?.token) return;

  const effectiveBy = existing?.code || by || '';
  void fetch(`${config.apiOrigin}/user/bridge-ambassador/visit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      buildId: config.buildId,
      host: window.location.host,
      ...(effectiveBy ? { by: effectiveBy } : {})
    })
  })
    .then((res) => (res.ok ? res.json() : null))
    .then((data: any) => {
      if (!data?.attributed) return;
      const code = normalizeHandle(data.referralCode) || effectiveBy;
      const token = isValidToken(data.token) ? data.token : undefined;
      if (code || token) {
        writeLiteHostAmbassadorRef(config.buildId, {
          code,
          ...(token ? { token } : {}),
          expiresAt: Date.now() + TTL_MS
        });
      }
    })
    .catch(() => {
      // fail-open
    });
}

export function appendLiteHostAmbassadorParams(
  url: URL,
  buildId: number
): URL {
  const ref = readLiteHostAmbassadorRef(buildId);
  if (!ref) return url;
  if (ref.code && !url.searchParams.get('by')) {
    url.searchParams.set('by', ref.code);
  }
  if (ref.token && !url.searchParams.get('amb')) {
    url.searchParams.set('amb', ref.token);
  }
  return url;
}
