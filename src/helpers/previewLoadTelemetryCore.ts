export type PreviewLoadFailureStage = 'initial_timeout' | 'final_failure';
export type PreviewLoadFailureVariant = 'runtime' | 'workspace';
export type PreviewLoadFailureBrowserFamily =
  | 'chrome'
  | 'safari'
  | 'firefox'
  | 'edge'
  | 'samsung'
  | 'opera'
  | 'webview'
  | 'other';

export interface PreviewLoadFailurePayload {
  buildId: number;
  previewHost: string;
  parentOrigin: string;
  variant: PreviewLoadFailureVariant;
  stage: PreviewLoadFailureStage;
  hadOnLoad: boolean;
  attempt: number;
  elapsedMs: number;
  isMobile: boolean;
  browserFamily: PreviewLoadFailureBrowserFamily;
  viewportWidth: number;
  hasPublicAddress: boolean;
  clientVersion: string;
}

export interface PreviewLoadFailureInput {
  buildId: number;
  previewSrc: string | null | undefined;
  variant: PreviewLoadFailureVariant;
  stage: PreviewLoadFailureStage;
  hadOnLoad: boolean;
  attempt: number;
  elapsedMs: number;
  hasPublicAddress: boolean;
  sessionKey?: string;
}

export interface PreviewLoadFailureEnvironment {
  apiUrl: string;
  clientVersion: string;
  fetchImpl?: typeof fetch | null;
  locationHref?: string;
  locationOrigin?: string;
  userAgent?: string;
  viewportWidth?: number;
  isMobile?: boolean;
}

const MAX_DEDUPE_KEYS = 200;

export function detectPreviewBrowserFamily(
  userAgent: string
): PreviewLoadFailureBrowserFamily {
  const ua = String(userAgent || '');
  if (!ua) return 'other';
  if (/kakaotalk|naver\(|instagram|line\/|fban|fbav|fb_iab|\bwv\b/i.test(ua)) {
    return 'webview';
  }
  if (/samsungbrowser\//i.test(ua)) return 'samsung';
  if (/edg(?:a|ios)?\//i.test(ua)) return 'edge';
  if (/opr\/|opera/i.test(ua)) return 'opera';
  if (/firefox\/|fxios\//i.test(ua)) return 'firefox';
  if (/chrome\/|crios\//i.test(ua)) return 'chrome';
  if (/safari\//i.test(ua)) return 'safari';
  return 'other';
}

export function extractPreviewHost(
  src: string | null | undefined,
  baseHref?: string
): string {
  const raw = String(src || '').trim();
  if (!raw) return '';
  try {
    const resolvedBase =
      baseHref ||
      (typeof window !== 'undefined' ? window.location.href : undefined);
    const parsed = resolvedBase ? new URL(raw, resolvedBase) : new URL(raw);
    return parsed.host.toLowerCase();
  } catch {
    return '';
  }
}

export function createPreviewLoadFailureReporter() {
  const reportedKeys = new Set<string>();

  function reset() {
    reportedKeys.clear();
  }

  function report(
    input: PreviewLoadFailureInput,
    env: PreviewLoadFailureEnvironment
  ): boolean {
    const buildId = Number(input.buildId);
    if (!Number.isSafeInteger(buildId) || buildId <= 0) return false;

    const locationHref =
      env.locationHref ??
      (typeof window !== 'undefined' ? window.location.href : '');
    const parentOrigin =
      env.locationOrigin ??
      (typeof window !== 'undefined' ? window.location.origin : '');
    const previewHost = extractPreviewHost(input.previewSrc, locationHref);
    if (!previewHost || !parentOrigin) return false;

    const dedupeKey = [
      input.sessionKey || '',
      buildId,
      previewHost,
      input.variant,
      input.stage,
      input.attempt
    ].join('|');
    if (reportedKeys.has(dedupeKey)) return false;
    if (reportedKeys.size >= MAX_DEDUPE_KEYS) {
      reportedKeys.clear();
    }
    reportedKeys.add(dedupeKey);

    const userAgent =
      env.userAgent ??
      (typeof navigator !== 'undefined' ? navigator.userAgent : '');
    const viewportWidth =
      env.viewportWidth ??
      (typeof window !== 'undefined' ? Math.round(window.innerWidth || 0) : 0);

    const payload: PreviewLoadFailurePayload = {
      buildId,
      previewHost,
      parentOrigin,
      variant: input.variant,
      stage: input.stage,
      hadOnLoad: Boolean(input.hadOnLoad),
      attempt: Math.max(1, Math.min(10, Math.floor(Number(input.attempt) || 1))),
      elapsedMs: Math.max(
        0,
        Math.min(120_000, Math.round(Number(input.elapsedMs) || 0))
      ),
      isMobile: Boolean(env.isMobile),
      browserFamily: detectPreviewBrowserFamily(userAgent),
      viewportWidth: Math.max(0, Math.min(10_000, Math.round(viewportWidth))),
      hasPublicAddress: Boolean(input.hasPublicAddress),
      clientVersion: String(env.clientVersion || '')
    };

    const fetchFn =
      env.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn || !env.apiUrl) return false;

    try {
      void Promise.resolve(
        fetchFn(`${env.apiUrl}/build/preview/load-failure`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify(payload)
        })
      ).catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  return { report, reset };
}
