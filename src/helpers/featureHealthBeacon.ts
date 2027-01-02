// Feature Health Telemetry (2.7.74): thin client beacons for the blind spots
// the server cannot see (an error screen shown, a tour target missing, an RTC
// session falling back to WebSocket...). Counts only, never shown to anyone.
//
// Everything here is best effort: a beacon never throws, never awaits on the
// caller's path, never surfaces an error, and never repeats the same report
// within the cooldown, so no component can spam POST /telemetry/client-event.
// Pure module (no Vite env, no React) so the lite host and tests can load it.
//
// The sender is a direct keepalive fetch, never a lazy request-helper chunk:
// importWithRecovery reloads the page on a stale chunk, and a background
// beacon must never be able to do that. createRequestHelpers registers the
// API URL and its synchronous auth provider with setFeatureHealthTransport.

export const FEATURE_HEALTH_CLIENT_EVENTS = {
  word_battle_screen: ['error_banner', 'prepare_timeout', 'sync_error'],
  netcode_runtime: [
    'rtc_connected',
    'turn_relay_connected',
    'ws_fallback',
    'stall_detected',
    'session_recovered',
    'focus_handoff_failed'
  ],
  watch_challenge: ['spectate_started', 'challenge_clicked', 'challenge_error'],
  guided_tour: [
    'started',
    'step_viewed',
    'completed',
    'dismissed',
    'target_missing'
  ],
  spotlight_helpful: ['error'],
  ai_polish_ui: ['applied', 'undone', 'error'],
  explore_engagement: [
    'tab_view',
    'hero_click',
    'shelf_open',
    'see_all',
    'carousel_scroll',
    'subtab_switch',
    'search_submit',
    'newspaper_action'
  ],
  // detail: device:format:codec (videoTelemetry.ts), never a file or a person
  video_playback: [
    'started',
    'unsupported',
    'decode_error',
    'network_error',
    'no_picture'
  ],
  // detail: device:format. Says whether tags were found, never what they held
  video_location: ['removed', 'clean', 'failed', 'not_covered'],
  video_poster: ['failed'],
  // detail: teacher, parent, student or mikey (koreanCounts.ts)
  korean_site: [
    'day_ko',
    'day_en',
    'to_korean',
    'to_english',
    'post_korean',
    'post_original',
    'post_failed'
  ],
  guide: ['opened', 'show_me'],
  // kept by member, not in the shared counters (Satchel/forgeTelemetry.ts)
  forge: ['opened', 'looked', 'stamp_set', 'blocked', 'no_answer']
} as const;

export type FeatureHealthFeature = keyof typeof FEATURE_HEALTH_CLIENT_EVENTS;
export type FeatureHealthOutcome<F extends FeatureHealthFeature> =
  (typeof FEATURE_HEALTH_CLIENT_EVENTS)[F][number];
export type FeatureHealthMetaValue = string | number | boolean | null;
export type FeatureHealthMeta = Record<string, FeatureHealthMetaValue>;

export type FeatureHealthEvent = {
  [F in FeatureHealthFeature]: {
    feature: F;
    outcome: FeatureHealthOutcome<F>;
    detail?: string | null;
    meta?: Record<string, unknown> | null;
    // Local only (never sent): one connection attempt, match or tour run.
    // Events with an attemptKey are deduped once per attempt instead of by
    // the identical-key cooldown, so distinct attempts inside 60 s all count
    // (the per-session cap still applies).
    attemptKey?: string | number | null;
  };
}[FeatureHealthFeature];

export interface ClientFeatureHealthPayload {
  feature: FeatureHealthFeature;
  outcome: string;
  detail?: string;
  meta?: FeatureHealthMeta;
}

export const FEATURE_HEALTH_DETAIL_MAX = 48;
export const FEATURE_HEALTH_META_MAX_KEYS = 8;
// Serialized (JSON) meta never exceeds this many bytes.
export const FEATURE_HEALTH_META_MAX_BYTES = 512;
export const FEATURE_HEALTH_DEFAULT_COOLDOWN_MS = 60_000;
// A hard per-page-session ceiling on top of the per-key cooldown.
export const FEATURE_HEALTH_MAX_PER_SESSION = 60;
const MAX_TRACKED_KEYS = 200;

export function isAllowedFeatureHealthEvent(
  feature: unknown,
  outcome: unknown
): feature is FeatureHealthFeature {
  if (typeof feature !== 'string' || typeof outcome !== 'string') return false;
  if (!Object.prototype.hasOwnProperty.call(FEATURE_HEALTH_CLIENT_EVENTS, feature)) {
    return false;
  }
  const outcomes = FEATURE_HEALTH_CLIENT_EVENTS[
    feature as FeatureHealthFeature
  ] as readonly string[];
  return outcomes.includes(outcome);
}

/**
 * A lowercase token matching [a-z0-9_:-]{0,48}: anything else becomes `_`,
 * runs of `_` collapse, edges are trimmed. Never carries raw text.
 */
export function sanitizeFeatureHealthDetail(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw !== 'string' && typeof raw !== 'number') return '';
  return String(raw)
    .toLowerCase()
    .replace(/[^a-z0-9_:-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_:-]+|[_:-]+$/g, '')
    .slice(0, FEATURE_HEALTH_DETAIL_MAX)
    .replace(/[_:-]+$/g, '');
}

/**
 * A flat object of primitives: keys become [a-z0-9_]{1,32}, strings become
 * detail-style tokens (no raw text), non-finite numbers and nested values are
 * dropped, at most 8 keys. Returns undefined when nothing survives.
 */
export function sanitizeFeatureHealthMeta(
  meta: unknown
): FeatureHealthMeta | undefined {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return undefined;
  const out: FeatureHealthMeta = {};
  let count = 0;
  for (const [rawKey, value] of Object.entries(meta as Record<string, unknown>)) {
    if (count >= FEATURE_HEALTH_META_MAX_KEYS) break;
    const key = rawKey
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32);
    if (!key || Object.prototype.hasOwnProperty.call(out, key)) continue;
    let clean: FeatureHealthMetaValue | undefined;
    if (value === null) clean = null;
    else if (typeof value === 'boolean') clean = value;
    else if (typeof value === 'number') {
      clean = Number.isFinite(value) ? value : undefined;
    } else if (typeof value === 'string') {
      clean = sanitizeFeatureHealthDetail(value);
    }
    if (clean === undefined) continue;
    out[key] = clean;
    count += 1;
  }
  // Byte cap: drop the last keys until the serialized object fits.
  const keys = Object.keys(out);
  while (keys.length > 0 && featureHealthByteLength(JSON.stringify(out)) > FEATURE_HEALTH_META_MAX_BYTES) {
    const last = keys.pop();
    if (last !== undefined) delete out[last];
  }
  return keys.length > 0 ? out : undefined;
}

function featureHealthByteLength(text: string) {
  if (typeof TextEncoder === 'function') {
    return new TextEncoder().encode(text).length;
  }
  return text.length;
}

/** The wire payload for an allowlisted event, or null for anything else. */
export function buildFeatureHealthPayload(
  event: unknown
): ClientFeatureHealthPayload | null {
  if (!event || typeof event !== 'object') return null;
  const { feature, outcome, detail, meta } = event as Record<string, unknown>;
  if (!isAllowedFeatureHealthEvent(feature, outcome)) return null;
  const payload: ClientFeatureHealthPayload = {
    feature,
    outcome: outcome as string
  };
  const cleanDetail = sanitizeFeatureHealthDetail(detail);
  if (cleanDetail) payload.detail = cleanDetail;
  const cleanMeta = sanitizeFeatureHealthMeta(meta);
  if (cleanMeta) payload.meta = cleanMeta;
  return payload;
}

// The only server/client error codes a detail may carry; anything else is
// reduced to http_<status> or network.
export const FEATURE_HEALTH_KNOWN_ERROR_CODES = [
  'battle_prepare_timeout',
  'insufficient_coins',
  'practice_not_allowed',
  'twinkle_ai_disabled',
  'unauthorized',
  'rate_limited',
  'daily_limit_reached',
  'timeout'
] as const;

function knownFeatureHealthErrorCode(value: unknown): string {
  if (typeof value !== 'string') return '';
  const lower = value.toLowerCase();
  if (lower === 'econnaborted' || lower === 'etimedout') return 'timeout';
  return (FEATURE_HEALTH_KNOWN_ERROR_CODES as readonly string[]).includes(lower)
    ? lower
    : '';
}

function httpStatusCode(value: unknown): string {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 100 &&
    value <= 599
    ? `http_${value}`
    : '';
}

/**
 * A short error code for a detail (never message text or arbitrary server
 * prose). Handles raw Axios errors ({ response: { status, data }, request,
 * code }) and errors already normalized by handleError ({ status, code,
 * isTransportError }). Returns a code from the closed known list, else
 * `http_<status>`, else `network` for a request that never got an answer,
 * else ''.
 */
export function featureHealthErrorCode(error: unknown): string {
  try {
    if (!error || typeof error !== 'object') return '';
    const e = error as {
      response?: { status?: unknown; data?: { code?: unknown } | null } | null;
      request?: unknown;
      status?: unknown;
      code?: unknown;
      isTransportError?: unknown;
    };
    const response =
      e.response && typeof e.response === 'object' ? e.response : null;
    const known =
      knownFeatureHealthErrorCode(response?.data?.code) ||
      knownFeatureHealthErrorCode(e.code);
    if (known) return known;
    if (response) {
      const status = httpStatusCode(response.status);
      if (status) return status;
    }
    if (e.isTransportError === true) return 'network';
    if (!response) {
      const status = httpStatusCode(e.status);
      if (status) return status;
      if (e.request || e.code === 'ERR_NETWORK') return 'network';
    }
    return '';
  } catch {
    return '';
  }
}

export function featureHealthDedupeKey(payload: ClientFeatureHealthPayload) {
  return `${payload.feature}|${payload.outcome}|${payload.detail || ''}`;
}

export type FeatureHealthSender = (
  payload: ClientFeatureHealthPayload
) => unknown;

/**
 * A beacon with its own cooldown memory. report() returns true only when the
 * event was handed to the sender; the sender's result (or rejection) is
 * ignored. A viewer without auth is checked first, so logged-out events never
 * use up a cooldown key or the per-session budget.
 */
export function createFeatureHealthBeacon({
  getSender,
  isAuthorized = () => true,
  now = () => Date.now(),
  cooldownMs = FEATURE_HEALTH_DEFAULT_COOLDOWN_MS,
  maxPerSession = FEATURE_HEALTH_MAX_PER_SESSION
}: {
  getSender: () => FeatureHealthSender | null | undefined;
  isAuthorized?: () => boolean;
  now?: () => number;
  cooldownMs?: number;
  maxPerSession?: number;
}) {
  const lastSentAt = new Map<string, number>();
  const sentAttempts = new Set<string>();
  let sentCount = 0;

  function makeRoom(store: Map<string, number> | Set<string>, key: string) {
    if (store.has(key)) {
      store.delete(key);
    } else if (store.size >= MAX_TRACKED_KEYS) {
      const oldest = store.keys().next().value;
      if (oldest !== undefined) store.delete(oldest);
    }
  }

  function report(event: FeatureHealthEvent): boolean {
    try {
      const payload = buildFeatureHealthPayload(event);
      if (!payload) return false;
      const sender = getSender();
      if (typeof sender !== 'function') return false;
      if (!isAuthorized()) return false;
      if (sentCount >= maxPerSession) return false;
      const key = featureHealthDedupeKey(payload);
      const rawAttempt = (event as { attemptKey?: unknown }).attemptKey;
      const attempt =
        typeof rawAttempt === 'string' || typeof rawAttempt === 'number'
          ? String(rawAttempt)
          : '';
      if (attempt) {
        const attemptKey = `${key}|${attempt}`;
        if (sentAttempts.has(attemptKey)) return false;
        makeRoom(sentAttempts, attemptKey);
        sentAttempts.add(attemptKey);
      } else {
        const at = now();
        const previous = lastSentAt.get(key);
        if (previous !== undefined && at - previous < cooldownMs) return false;
        makeRoom(lastSentAt, key);
        lastSentAt.set(key, at);
      }
      sentCount += 1;
      const result = sender(payload) as { catch?: unknown } | undefined;
      if (result && typeof result.catch === 'function') {
        (result as Promise<unknown>).catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  function reset() {
    lastSentAt.clear();
    sentAttempts.clear();
    sentCount = 0;
  }

  return { report, reset };
}

export type FeatureHealthAuth = () =>
  | { headers?: Record<string, unknown> }
  | null
  | undefined;

export interface FeatureHealthTransport {
  url: string;
  auth: FeatureHealthAuth;
  fetchImpl?: typeof fetch;
}

let registeredTransport: FeatureHealthTransport | null = null;

/**
 * Wired by createRequestHelpers (full site and lite host): the telemetry URL
 * and the synchronous auth provider. The newest registration wins.
 */
export function setFeatureHealthTransport(
  transport: FeatureHealthTransport | null
) {
  registeredTransport = transport;
}

function authorizationOf(auth: FeatureHealthAuth | undefined) {
  try {
    const headers = auth?.()?.headers;
    const authorization = headers?.authorization;
    return typeof authorization === 'string' && authorization
      ? authorization
      : '';
  } catch {
    return '';
  }
}

/** True when the registered auth provider has a token right now. */
export function hasFeatureHealthAuth(): boolean {
  return Boolean(authorizationOf(registeredTransport?.auth));
}

/**
 * The direct sender: one keepalive POST through the registered transport.
 * Auth is read again at dispatch, so nothing is ever queued for a later
 * login. Resolves false when nothing was sent.
 */
export function sendClientFeatureHealth(payload: unknown): Promise<boolean> {
  const transport = registeredTransport;
  if (!transport) return Promise.resolve(false);
  return postClientFeatureHealth({
    auth: transport.auth,
    url: transport.url,
    payload,
    fetchImpl: transport.fetchImpl
  });
}

const defaultBeacon = createFeatureHealthBeacon({
  getSender: () => (registeredTransport ? sendClientFeatureHealth : null),
  isAuthorized: hasFeatureHealthAuth
});

/** Fire-and-forget: report one allowlisted client health event. */
export function reportFeatureHealth(event: FeatureHealthEvent): void {
  defaultBeacon.report(event);
}

/** Tests only: forget cooldowns and the session budget. */
export function resetFeatureHealthBeaconForTests() {
  defaultBeacon.reset();
}

/**
 * The network half of recordClientFeatureHealth: skips logged-out viewers
 * before any request, posts once with keepalive (no retries, no scheduler, no
 * interceptors), and swallows every failure, including a 404 while the API is
 * mid-deploy. Resolves true only on a 2xx.
 */
export async function postClientFeatureHealth({
  auth,
  url,
  payload,
  fetchImpl
}: {
  auth: FeatureHealthAuth;
  url: string;
  payload: unknown;
  fetchImpl?: typeof fetch;
}): Promise<boolean> {
  try {
    const headers = auth()?.headers;
    const authorization = headers?.authorization;
    if (typeof authorization !== 'string' || !authorization) return false;
    const body = buildFeatureHealthPayload(payload);
    if (!body) return false;
    const doFetch =
      fetchImpl || (typeof fetch === 'function' ? fetch : undefined);
    if (!doFetch) return false;
    const stringHeaders: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    for (const [name, value] of Object.entries(headers || {})) {
      if (typeof value === 'string' && value) stringHeaders[name] = value;
    }
    const response = await doFetch(url, {
      method: 'POST',
      headers: stringHeaders,
      body: JSON.stringify(body),
      keepalive: true
    });
    return Boolean(response?.ok);
  } catch {
    return false;
  }
}
