// Lightweight, privacy-first telemetry client for the shared LiteHost shell
// (redsquareadventure.com, themathlab.app, every future custom domain, and
// *.lumine.app). Zero third-party scripts, zero cookies, zero localStorage IDs;
// visitToken is kept strictly in closure memory.
import { SHOWCASE_ENGAGED } from '~/helpers/showcaseEngagement';
import { USER_ACTIVITY_INPUT_EVENT } from '~/helpers/userActivity';
import type { BuildRuntimeObservationState } from '~/containers/Build/types/runtimeObservationTypes';
import type { LiteHostConfig } from './session';
import { appendLiteHostAmbassadorParams } from './ambassadorAttribution';
import {
  applyLiteHostShareDecision,
  readLiteHostShareCandidates
} from './shareCode';

export type LiteHostFunnelEvent =
  | 'badge_open'
  | 'click_open_on_twinkle'
  | 'click_make_your_own'
  | 'click_share'
  | 'click_signin_open'
  | 'click_ai_banner_cta';

export const LITE_HOST_FUNNEL_BITS: Record<LiteHostFunnelEvent, number> = {
  badge_open: 1 << 0,
  click_open_on_twinkle: 1 << 1,
  click_make_your_own: 1 << 2,
  click_share: 1 << 3,
  click_signin_open: 1 << 4,
  click_ai_banner_cta: 1 << 5
};

export const LITE_HOST_MILESTONE_SHIFT = 8;
export const LITE_HOST_MILESTONE_SLOTS = 8;

export interface LiteHostTelemetryErrorSample {
  kind: 'error' | 'unhandledrejection' | 'resource' | 'host_error';
  messageSample: string;
  sourceSample: string;
}

export interface LiteHostTelemetry {
  start(): void;
  waitForShareDecision(timeoutMs?: number): Promise<void>;
  recordRuntimeObservation(state: BuildRuntimeObservationState): void;
  trackFunnel(event: LiteHostFunnelEvent): void;
  trackMilestone(slot: number): void;
  flush(kind?: 'pulse' | 'end'): void;
  destroy(): void;
}

const PULSE_INTERVAL_MS = 60_000;
const IDLE_CUTOFF_MS = 120_000;
const ENGAGED_VISIBLE_MS = 10_000;
const EARLY_RENDER_PULSE_MS = 15_000;
const ERROR_FLUSH_DEBOUNCE_MS = 2_500;
const MILESTONE_FLUSH_DEBOUNCE_MS = 2_500;
const MAX_PULSES_PER_TAB = 30;
const MAX_ERRORS_PER_VISIT = 3;
const MAX_BOOT_MS = 120_000;
// The same trusted inputs the static host bootstrap records.
const TRUSTED_INPUT_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;

export function detectLiteHostSurface(
  hostname: string,
  root = 'lumine.app'
): 'custom_domain' | 'lumine_subdomain' {
  const host = String(hostname || '').trim().toLowerCase();
  const normalizedRoot = String(root || 'lumine.app').trim().toLowerCase();
  if (host.endsWith(`.${normalizedRoot}`) || host.endsWith('.localhost')) {
    return 'lumine_subdomain';
  }
  return 'custom_domain';
}

export function buildLiteHostOutboundUrl(
  baseUrl: string,
  config: Pick<LiteHostConfig, 'buildId' | 'root'>,
  hostname?: string
): string {
  try {
    const url = new URL(baseUrl);
    const resolvedHost =
      hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '');
    url.searchParams.set('from', 'lumine_host');
    url.searchParams.set('build', String(config.buildId));
    url.searchParams.set('surface', detectLiteHostSurface(resolvedHost, config.root));
    appendLiteHostAmbassadorParams(url, config.buildId);
    return url.toString();
  } catch {
    return baseUrl;
  }
}

export function sanitizeReferrerOrigin(rawReferrer: string): string {
  const trimmed = String(rawReferrer || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

export function sanitizeTelemetryMessage(raw: unknown): string {
  return String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/https?:\/\/[^\s)'"]+/gi, '[url]')
    .replace(/\b(?:bearer|token|key|secret|pass|auth|jwt)[=:\s]+[A-Za-z0-9._~+/=-]{8,}/gi, '[redacted]')
    .replace(/\b[A-Za-z0-9_-]{24,}\.[A-Za-z0-9_-]{24,}(?:\.[A-Za-z0-9_-]{16,})?\b/g, '[token]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

export function sanitizeTelemetrySource(filename: unknown, lineNumber?: unknown): string {
  const raw = String(filename || '').trim();
  if (!raw) return '';
  const base = raw
    .replace(/^https?:\/\/[^/]+/i, '')
    .split('?')[0]
    .split('#')[0]
    .replace(/^.*\//, '')
    .replace(/[^\w.:-]/g, '');
  if (!base) return '';
  const line = Number(lineNumber);
  const suffix = Number.isFinite(line) && line > 0 ? `:${Math.floor(line)}` : '';
  return `${base}${suffix}`.slice(0, 120);
}

const TELEMETRY_PATH_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TELEMETRY_PATH_LONG_HEX_RE = /[0-9a-f]{16,}/i;
const TELEMETRY_PATH_EMAIL_RE = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
const TELEMETRY_PATH_OPAQUE_TOKEN_RE = /^[A-Za-z0-9._~-]{24,}$/;
export const MAX_TELEMETRY_PATH_LENGTH = 64;

function stripLoneSurrogates(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < input.length ? input.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += input[i] + input[i + 1];
        i += 1;
      }
    } else if (code < 0xdc00 || code > 0xdfff) {
      out += input[i];
    }
  }
  return out;
}

export function sanitizeTelemetryPathname(rawPathname: unknown): string {
  let text = stripLoneSurrogates(
    String(rawPathname || '').replace(/[\u0000-\u001f\u007f]+/g, '')
  ).trim();
  if (!text) return '/';
  text = text.split('?')[0].split('#')[0].trim();
  if (!text) return '/';
  try {
    text = decodeURIComponent(text);
  } catch {
    // Keep undecoded string if malformed percent-encoding.
  }
  text = stripLoneSurrogates(text.replace(/[\u0000-\u001f\u007f]+/g, ''))
    .split('?')[0]
    .split('#')[0]
    .trim();
  if (!text) return '/';
  if (!text.startsWith('/')) text = `/${text}`;
  text = text.replace(/\/{2,}/g, '/');
  if (text.length > 1 && text.endsWith('/')) {
    text = text.replace(/\/+$/, '') || '/';
  }
  if (text === '/') return '/';

  const segments = text.split('/').filter(Boolean).map((segment) => {
    const cleanSeg = segment.replace(/\s+/g, '-');
    if (TELEMETRY_PATH_EMAIL_RE.test(cleanSeg)) return ':email';
    if (TELEMETRY_PATH_UUID_RE.test(cleanSeg)) return ':id';
    if (TELEMETRY_PATH_LONG_HEX_RE.test(cleanSeg)) {
      return cleanSeg.replace(/[0-9a-f]{16,}/gi, ':id');
    }
    if (
      TELEMETRY_PATH_OPAQUE_TOKEN_RE.test(cleanSeg) &&
      /[a-zA-Z]/.test(cleanSeg) &&
      /\d/.test(cleanSeg)
    ) {
      return ':id';
    }
    return cleanSeg;
  });

  let normalized = `/${segments.join('/')}`;
  const codePoints = Array.from(normalized);
  if (codePoints.length > MAX_TELEMETRY_PATH_LENGTH) {
    normalized = codePoints.slice(0, MAX_TELEMETRY_PATH_LENGTH).join('');
    if (normalized.length > 1 && normalized.endsWith('/')) {
      normalized = normalized.slice(0, -1) || '/';
    }
  }
  return normalized || '/';
}

export interface LiteHostTelemetryDeps {
  fetchImpl?: typeof fetch;
  sendBeaconImpl?: (url: string, data?: BodyInit | null) => boolean;
  nowMs?: () => number;
  perfNowMs?: () => number;
  win?: Window;
  doc?: Document;
  nav?: Navigator;
}

export function createLiteHostTelemetry({
  config,
  getAccessToken,
  deps = {}
}: {
  config: Pick<LiteHostConfig, 'buildId' | 'versionId' | 'apiOrigin' | 'root'>;
  getAccessToken: () => Promise<string | null>;
  deps?: LiteHostTelemetryDeps;
}): LiteHostTelemetry {
  const win = deps.win ?? (typeof window !== 'undefined' ? window : undefined);
  const doc = deps.doc ?? (typeof document !== 'undefined' ? document : undefined);
  const nav = deps.nav ?? (typeof navigator !== 'undefined' ? navigator : undefined);
  const fetchFn =
    deps.fetchImpl ??
    (typeof fetch === 'function' ? fetch.bind(globalThis) : undefined);
  const sendBeaconFn =
    deps.sendBeaconImpl ??
    (nav && typeof nav.sendBeacon === 'function' ? nav.sendBeacon.bind(nav) : undefined);
  const nowMs = deps.nowMs ?? (() => Date.now());
  const perfNowMs =
    deps.perfNowMs ??
    (() => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : 0));

  let pendingShareDecision: Promise<void> | undefined;
  let started = false;
  let destroyed = false;
  let ended = false;
  // Strictly in closure memory — never persisted to cookies or storage.
  let visitToken: string | null = null;
  let pulseCount = 0;
  let firstEngagementPulseSent = false;
  let earlyRenderPulseSent = false;
  let earlyRenderTimer: ReturnType<typeof setTimeout> | null = null;
  let errorFlushTimer: ReturnType<typeof setTimeout> | null = null;
  let milestoneFlushTimer: ReturnType<typeof setTimeout> | null = null;
  let periodicTimer: ReturnType<typeof setInterval> | null = null;

  // Dwell & engagement state
  let visibleSinceMs: number | null =
    !doc || doc.visibilityState !== 'hidden' ? nowMs() : null;
  let activeVisibleMs = 0;
  let lastActivityAtMs = nowMs();
  let hostInteracted = false;
  // Sticky: true only after trusted, visible pointer/key/scroll input (host
  // or relayed from the app frame). Time, rendering and focus never set it.
  let interacted = false;
  let engaged = false;
  let meaningfulRender = false;

  // Runtime health & funnel state
  let booted = false;
  let bootMs: number | null = null;
  let funnelFlags = 0;
  const seenErrorKeys = new Set<string>();
  let pendingErrors: LiteHostTelemetryErrorSample[] = [];
  let pendingPostStartFlush: 'pulse' | 'end' | null = null;

  function accumulateVisibleTime(atMs = nowMs()) {
    if (visibleSinceMs === null) return;
    const effectiveEnd = Math.min(atMs, lastActivityAtMs + IDLE_CUTOFF_MS);
    if (effectiveEnd > visibleSinceMs) {
      activeVisibleMs += effectiveEnd - visibleSinceMs;
    }
    visibleSinceMs = atMs;
    if (!engaged && meaningfulRender && hostInteracted && activeVisibleMs >= ENGAGED_VISIBLE_MS) {
      engaged = true;
    }
  }

  function recordActivity(source: 'iframe' | 'host') {
    const atMs = nowMs();
    accumulateVisibleTime(atMs);
    lastActivityAtMs = atMs;
    if (visibleSinceMs !== null) {
      visibleSinceMs = atMs;
    }
    if (source === 'iframe') {
      engaged = true;
      maybeSendFirstEngagementPulse();
    } else {
      hostInteracted = true;
      if (meaningfulRender && activeVisibleMs >= ENGAGED_VISIBLE_MS) {
        engaged = true;
        maybeSendFirstEngagementPulse();
      }
    }
  }

  function maybeSendFirstEngagementPulse() {
    if (firstEngagementPulseSent || !engaged) return;
    firstEngagementPulseSent = true;
    sendBeaconPayload('pulse');
  }

  function enqueueError(sample: LiteHostTelemetryErrorSample) {
    if (seenErrorKeys.size >= MAX_ERRORS_PER_VISIT) return;
    if (!sample.messageSample && !sample.sourceSample) return;
    const key = `${sample.kind}|${sample.messageSample}|${sample.sourceSample}`;
    if (seenErrorKeys.has(key)) return;
    seenErrorKeys.add(key);
    pendingErrors.push(sample);
    // Schedule a short debounced pulse so boot crashes before meaningfulRender
    // are reported even if the visitor bounces quickly without pagehide.
    if (!errorFlushTimer && !destroyed && !ended) {
      errorFlushTimer = setTimeout(() => {
        errorFlushTimer = null;
        if (!destroyed && !ended && pendingErrors.length > 0) {
          sendBeaconPayload('pulse');
        }
      }, ERROR_FLUSH_DEBOUNCE_MS);
    }
  }

  function sendBeaconPayload(kind: 'pulse' | 'end') {
    if (destroyed || ended) return;
    if (kind === 'end') {
      ended = true;
    } else if (pulseCount >= MAX_PULSES_PER_TAB) {
      return;
    }

    if (errorFlushTimer) {
      clearTimeout(errorFlushTimer);
      errorFlushTimer = null;
    }
    if (milestoneFlushTimer) {
      clearTimeout(milestoneFlushTimer);
      milestoneFlushTimer = null;
    }

    accumulateVisibleTime();

    if (!visitToken) {
      pendingPostStartFlush = kind === 'end' ? 'end' : pendingPostStartFlush || 'pulse';
      return;
    }

    if (kind === 'pulse') {
      pulseCount += 1;
    }

    const errorsToSend = pendingErrors.length > 0 ? pendingErrors.slice(0, MAX_ERRORS_PER_VISIT) : undefined;
    pendingErrors = [];

    const payload = JSON.stringify({
      token: visitToken,
      activeSeconds: Math.floor(activeVisibleMs / 1000),
      engaged,
      interacted:
        interacted ||
        Boolean((win as { __lumineInteracted?: unknown } | undefined)?.__lumineInteracted === true),
      booted,
      ...(bootMs !== null ? { bootMs } : {}),
      funnelFlags,
      ...(errorsToSend ? { errors: errorsToSend } : {})
    });

    const url = `${config.apiOrigin}/build/${config.buildId}/site-telemetry/${kind}`;

    // On pagehide/end, prefer synchronous sendBeacon first so unloading tabs
    // never depend on async promise rejection callbacks or risk double delivery.
    if (kind === 'end' && sendBeaconFn && typeof Blob === 'function') {
      try {
        if (sendBeaconFn(url, new Blob([payload], { type: 'text/plain' }))) {
          return;
        }
      } catch {
        // fall through to keepalive fetch
      }
    }

    // Zero-preflight CORS simple request (`text/plain` + no custom headers) with keepalive.
    try {
      if (fetchFn) {
        void fetchFn(url, {
          method: 'POST',
          keepalive: true,
          headers: { 'content-type': 'text/plain' },
          body: payload
        }).catch(() => {
          // fail-open; never retry asynchronously on pagehide
        });
        return;
      }
    } catch {
      // fall through to sendBeacon fallback for non-end when fetch throws synchronously
    }

    if (sendBeaconFn && typeof Blob === 'function') {
      try {
        sendBeaconFn(url, new Blob([payload], { type: 'text/plain' }));
      } catch {
        // ignore
      }
    }
  }

  let reportedShowcasePlay = false;
  const onIframeActivity = () => {
    // verified runtime-user-activity relay from the app frame
    if (doc?.visibilityState === 'visible') interacted = true;
    recordActivity('iframe');
    if (!reportedShowcasePlay && meaningfulRender && doc?.visibilityState === 'visible' && win?.parent && win.parent !== win) {
      const parentOrigin = sanitizeReferrerOrigin(doc.referrer);
      if (/^https:\/\/(?:www\.)?(?:twin-kle\.com|twinkle\.network|lumine\.network)$/.test(parentOrigin)) {
        win.parent.postMessage(SHOWCASE_ENGAGED, parentOrigin);
        reportedShowcasePlay = true;
      }
    }
  };
  const onHostInput = () => recordActivity('host');
  const onTrustedInput = (event: Event) => {
    if (event?.isTrusted === true && doc?.visibilityState === 'visible') {
      interacted = true;
    }
  };
  const onVisibilityChange = () => {
    if (!doc) return;
    const atMs = nowMs();
    if (doc.visibilityState === 'hidden') {
      accumulateVisibleTime(atMs);
      visibleSinceMs = null;
      sendBeaconPayload('pulse');
    } else {
      visibleSinceMs = atMs;
      lastActivityAtMs = atMs;
    }
  };
  const onPageHide = () => {
    sendBeaconPayload('end');
  };
  const onWindowError = (event: ErrorEvent) => {
    const target = event?.target as HTMLElement | null;
    if (target && target !== (win as unknown) && typeof target.tagName === 'string') {
      const tag = target.tagName.toLowerCase();
      if (tag === 'script' || tag === 'link' || tag === 'img') {
        const src = (target as any).src || (target as any).href || '';
        enqueueError({
          kind: 'resource',
          messageSample: sanitizeTelemetryMessage(`Failed to load ${tag}`),
          sourceSample: sanitizeTelemetrySource(src)
        });
      }
      return;
    }
    enqueueError({
      kind: 'host_error',
      messageSample: sanitizeTelemetryMessage(event?.message || event?.error?.message || 'Host error'),
      sourceSample: sanitizeTelemetrySource(event?.filename, event?.lineno)
    });
  };
  const onUnhandledRejection = (event: PromiseRejectionEvent) => {
    const reason = event?.reason;
    const msg =
      typeof reason === 'string'
        ? reason
        : reason && typeof reason === 'object' && 'message' in reason
          ? (reason as any).message
          : 'Unhandled rejection';
    enqueueError({
      kind: 'host_error',
      messageSample: sanitizeTelemetryMessage(msg),
      sourceSample: ''
    });
  };

  function installListeners() {
    if (!win || !doc) return;
    win.addEventListener(USER_ACTIVITY_INPUT_EVENT, onIframeActivity);
    win.addEventListener('pointerdown', onHostInput, { passive: true });
    win.addEventListener('keydown', onHostInput, { passive: true });
    for (const type of TRUSTED_INPUT_EVENTS) {
      win.addEventListener(type, onTrustedInput, { capture: true, passive: true });
    }
    win.addEventListener('pagehide', onPageHide);
    win.addEventListener('error', onWindowError, true);
    win.addEventListener('unhandledrejection', onUnhandledRejection);
    doc.addEventListener('visibilitychange', onVisibilityChange);

    periodicTimer = setInterval(() => {
      if (destroyed || ended) return;
      if (doc.visibilityState === 'hidden') return;
      const atMs = nowMs();
      if (atMs - lastActivityAtMs > IDLE_CUTOFF_MS) return;
      accumulateVisibleTime(atMs);
      sendBeaconPayload('pulse');
    }, PULSE_INTERVAL_MS);
  }

  function start() {
    if (started || destroyed) return;
    started = true;
    installListeners();

    const host = win?.location?.hostname ? win.location.hostname.toLowerCase() : '';
    if (!win || !host || !fetchFn) return;

    const referrer = sanitizeReferrerOrigin(doc?.referrer || '');
    let utmSource = '';
    try {
      utmSource = new URLSearchParams(win.location.search || '').get('utm_source') || '';
    } catch {
      utmSource = '';
    }
    const pathname = sanitizeTelemetryPathname(win.location.pathname || '/');
    const pathDepth = Math.min(
      10,
      pathname.split('/').filter(Boolean).length
    );
    const webdriver = Boolean(nav?.webdriver);
    // Campaign candidates (`?r=`); the API picks and returns the accepted one.
    const shareCandidates = readLiteHostShareCandidates(config.buildId, win as any);

    const startRequest = getAccessToken()
      .catch(() => null)
      .then((accessToken) => {
        if (destroyed) return null;
        return fetchFn(`${config.apiOrigin}/build/${config.buildId}/site-telemetry/start`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...(accessToken ? { authorization: accessToken } : {})
          },
          body: JSON.stringify({
            host,
            versionId: config.versionId,
            referrer,
            utmSource: utmSource.slice(0, 64),
            pathname,
            pathDepth,
            webdriver,
            ...(shareCandidates.shareCode
              ? { shareCode: shareCandidates.shareCode }
              : {}),
            ...(shareCandidates.fallbackShareCode
              ? { fallbackShareCode: shareCandidates.fallbackShareCode }
              : {})
          })
        });
      })
      .then((response) => (response && response.ok && response.status === 200 ? response.json() : null))
      .then((data: any) => {
        if (data && typeof data === 'object' && 'acceptedShareCode' in data) {
          applyLiteHostShareDecision(
            config.buildId,
            data.acceptedShareCode,
            shareCandidates,
            win as any
          );
        }
        if (destroyed) return;
        const token = typeof data?.token === 'string' ? data.token.trim() : '';
        if (!token) return;
        visitToken = token;
        if (pendingPostStartFlush) {
          const flushKind = pendingPostStartFlush;
          pendingPostStartFlush = null;
          if (flushKind === 'end') ended = false;
          sendBeaconPayload(flushKind);
        }
      })
      .catch(() => {
        // Telemetry is strictly fail-open and never disrupts the hosted app.
      });
    if (shareCandidates.shareCode) {
      pendingShareDecision = startRequest.finally(() => {
        pendingShareDecision = undefined;
      });
    }
  }

  async function waitForShareDecision(timeoutMs = 2500) {
    if (!pendingShareDecision) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        pendingShareDecision,
        new Promise<void>((resolve) => { timer = setTimeout(resolve, timeoutMs); })
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  function recordRuntimeObservation(state: BuildRuntimeObservationState) {
    if (destroyed || !state) return;

    if (state.health?.booted && !booted) {
      booted = true;
      const elapsed = Math.round(perfNowMs());
      bootMs = elapsed > 0 ? Math.min(MAX_BOOT_MS, elapsed) : null;
    }

    if (state.health?.meaningfulRender && !meaningfulRender) {
      meaningfulRender = true;
      if (!earlyRenderTimer && !earlyRenderPulseSent && !firstEngagementPulseSent) {
        earlyRenderTimer = setTimeout(() => {
          earlyRenderTimer = null;
          if (destroyed || ended) return;
          if (doc && doc.visibilityState === 'hidden') return;
          accumulateVisibleTime();
          if (hostInteracted && activeVisibleMs >= ENGAGED_VISIBLE_MS) {
            engaged = true;
          }
          if (!earlyRenderPulseSent) {
            earlyRenderPulseSent = true;
            if (engaged) firstEngagementPulseSent = true;
            sendBeaconPayload('pulse');
          }
        }, EARLY_RENDER_PULSE_MS);
      }
    }

    if (Array.isArray(state.issues)) {
      for (const issue of state.issues) {
        if (seenErrorKeys.size >= MAX_ERRORS_PER_VISIT) break;
        if (issue.kind !== 'error' && issue.kind !== 'unhandledrejection') continue;
        enqueueError({
          kind: issue.kind,
          messageSample: sanitizeTelemetryMessage(issue.message),
          sourceSample: sanitizeTelemetrySource(issue.filename, issue.lineNumber)
        });
      }
    }
  }

  function trackFunnel(event: LiteHostFunnelEvent) {
    if (destroyed) return;
    const bit = LITE_HOST_FUNNEL_BITS[event];
    if (!bit) return;
    const wasSet = Boolean(funnelFlags & bit);
    funnelFlags |= bit;
    recordActivity('host');
    // Outbound links open a new tab / may leave quickly: pulse immediately once.
    if (
      !wasSet &&
      (event === 'click_open_on_twinkle' || event === 'click_make_your_own')
    ) {
      sendBeaconPayload('pulse');
    }
  }

  function trackMilestone(slot: number) {
    if (destroyed || ended) return;
    if (!Number.isInteger(slot) || slot < 0 || slot >= LITE_HOST_MILESTONE_SLOTS) {
      return;
    }
    const bit = 1 << (LITE_HOST_MILESTONE_SHIFT + slot);
    if (funnelFlags & bit) return;
    funnelFlags |= bit;
    if (!milestoneFlushTimer) {
      milestoneFlushTimer = setTimeout(() => {
        milestoneFlushTimer = null;
        if (!destroyed && !ended) {
          sendBeaconPayload('pulse');
        }
      }, MILESTONE_FLUSH_DEBOUNCE_MS);
    }
  }

  function flush(kind: 'pulse' | 'end' = 'pulse') {
    sendBeaconPayload(kind);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (earlyRenderTimer) {
      clearTimeout(earlyRenderTimer);
      earlyRenderTimer = null;
    }
    if (errorFlushTimer) {
      clearTimeout(errorFlushTimer);
      errorFlushTimer = null;
    }
    if (milestoneFlushTimer) {
      clearTimeout(milestoneFlushTimer);
      milestoneFlushTimer = null;
    }
    if (periodicTimer) {
      clearInterval(periodicTimer);
      periodicTimer = null;
    }
    if (win && doc) {
      win.removeEventListener(USER_ACTIVITY_INPUT_EVENT, onIframeActivity);
      win.removeEventListener('pointerdown', onHostInput);
      win.removeEventListener('keydown', onHostInput);
      for (const type of TRUSTED_INPUT_EVENTS) {
        win.removeEventListener(type, onTrustedInput, { capture: true });
      }
      win.removeEventListener('pagehide', onPageHide);
      win.removeEventListener('error', onWindowError, true);
      win.removeEventListener('unhandledrejection', onUnhandledRejection);
      doc.removeEventListener('visibilitychange', onVisibilityChange);
    }
  }

  return {
    start,
    waitForShareDecision,
    recordRuntimeObservation,
    trackFunnel,
    trackMilestone,
    flush,
    destroy
  };
}
