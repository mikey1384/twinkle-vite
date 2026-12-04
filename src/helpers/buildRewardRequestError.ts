import axios from 'axios';

export interface BuildRewardRequestError extends Error {
  code?: string;
  status?: number;
  retryAfterSeconds?: number;
}

const REWARD_REQUEST_ERROR_TAG = Symbol('twinkle.buildRewardRequestError');
const MAX_RETRY_AFTER_SECONDS = 300;
const RATE_LIMIT_ERROR_CODES = new Set([
  'build_api_rate_limited',
  'build_reward_throttled'
]);

function readHeaderValue(headers: unknown, name: string): unknown {
  if (!headers || typeof headers !== 'object') return undefined;
  const record = headers as Record<string, unknown>;
  if (typeof (record as { get?: unknown }).get === 'function') {
    const viaGet = (record as { get: (key: string) => unknown }).get(name);
    if (viaGet != null) return viaGet;
  }
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(record)) {
    if (key.toLowerCase() === lower) return value;
  }
  return undefined;
}

function parseRetryAfterSecondsValue(
  raw: unknown,
  now: () => number = Date.now
): number | null {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return null;
    return Math.min(MAX_RETRY_AFTER_SECONDS, Math.max(1, Math.ceil(raw)));
  }
  const text = String(raw).trim();
  if (!text) return null;
  const numeric = Number(text);
  if (Number.isFinite(numeric)) {
    if (numeric <= 0) return null;
    return Math.min(MAX_RETRY_AFTER_SECONDS, Math.max(1, Math.ceil(numeric)));
  }
  const parsedDateMs = Date.parse(text);
  if (Number.isFinite(parsedDateMs)) {
    const deltaSeconds = (parsedDateMs - now()) / 1000;
    if (deltaSeconds <= 0) return null;
    return Math.min(
      MAX_RETRY_AFTER_SECONDS,
      Math.max(1, Math.ceil(deltaSeconds))
    );
  }
  return null;
}

export function extractRewardRetryAfterSeconds(
  error: unknown,
  now: () => number = Date.now
): number | null {
  if (!error || typeof error !== 'object') return null;
  const err = error as Record<string, any>;
  const direct = parseRetryAfterSecondsValue(err.retryAfterSeconds, now);
  if (direct != null) return direct;
  const response = err.response;
  if (!response || typeof response !== 'object') return null;
  const fromHeader = parseRetryAfterSecondsValue(
    readHeaderValue(response.headers, 'retry-after'),
    now
  );
  if (fromHeader != null) return fromHeader;
  const data = response.data;
  if (!data || typeof data !== 'object') return null;
  return (
    parseRetryAfterSecondsValue(data.retryAfterSeconds, now) ??
    parseRetryAfterSecondsValue(data.retryAfter, now) ??
    parseRetryAfterSecondsValue(data.rateLimit?.retryAfter, now)
  );
}

// Only true rate-limit 429s (build API / reward throttle, or a bare gateway 429
// with no business error code). Business 429s like ai_energy_depleted or
// build_reward_bank_generation_limit are final and must never be retried.
export function isBuildRewardRateLimitError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as Record<string, any>;
  const status = Number(err.response?.status ?? err.status ?? 0);
  // For Axios HTTP errors, err.code is always 'ERR_BAD_REQUEST' on 4xx;
  // only inspect err.code when there is no HTTP response object (e.g. a
  // locally normalized BuildRewardRequestError).
  const rawCode = err.response ? err.response.data?.code : err.code;
  const code = typeof rawCode === 'string' ? rawCode.trim() : '';
  if (RATE_LIMIT_ERROR_CODES.has(code)) return true;
  return status === 429 && !code;
}

export function createBuildRewardRequestError({
  message,
  code,
  status,
  retryAfterSeconds
}: {
  message: string;
  code?: string;
  status?: number;
  retryAfterSeconds?: number | null;
}): BuildRewardRequestError {
  const result = new Error(message) as BuildRewardRequestError & {
    [REWARD_REQUEST_ERROR_TAG]?: true;
  };
  result[REWARD_REQUEST_ERROR_TAG] = true;
  if (typeof code === 'string' && code) result.code = code;
  if (typeof status === 'number' && status > 0) result.status = status;
  if (
    typeof retryAfterSeconds === 'number' &&
    Number.isFinite(retryAfterSeconds) &&
    retryAfterSeconds > 0
  ) {
    result.retryAfterSeconds = Math.min(
      MAX_RETRY_AFTER_SECONDS,
      Math.max(1, Math.ceil(retryAfterSeconds))
    );
  }
  return result;
}

// Twinkle.rewards runtime errors keep the server's code, HTTP status and
// Retry-After seconds (like Twinkle.cardCraft's), so Build apps can tell
// build_reward_budget_reached (409), build_rewards_unavailable (409) or
// build_api_rate_limited (429) from a real failure. The host bridge forwards
// error.code, error.status and error.retryAfterSeconds to the app.
export function toBuildRewardRequestError(
  error: unknown
): BuildRewardRequestError {
  if (
    error instanceof Error &&
    (error as { [REWARD_REQUEST_ERROR_TAG]?: boolean })[
      REWARD_REQUEST_ERROR_TAG
    ] === true
  ) {
    return error as BuildRewardRequestError;
  }
  const data = axios.isAxiosError(error) ? error.response?.data : null;
  const retryAfterSeconds = axios.isAxiosError(error)
    ? extractRewardRetryAfterSeconds(error)
    : null;
  return createBuildRewardRequestError({
    message:
      data?.error ||
      (axios.isAxiosError(error)
        ? error.message
        : 'Could not complete reward request.'),
    code: typeof data?.code === 'string' && data.code ? data.code : undefined,
    status:
      axios.isAxiosError(error) && error.response?.status
        ? error.response.status
        : undefined,
    retryAfterSeconds
  });
}
