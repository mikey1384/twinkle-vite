import {
  createBuildRewardRequestError,
  extractRewardRetryAfterSeconds,
  isBuildRewardRateLimitError,
  type BuildRewardRequestError
} from './buildRewardRequestError';

const GLOBAL_BUCKET = 'build-api:global';
const READ_BUCKET = 'build-api:read';
const WRITE_BUCKET = 'build-api:write';

export const DEFAULT_REWARD_RATE_LIMIT_COOLDOWN_MS = 5_000;
export const MAX_REWARD_RATE_LIMIT_COOLDOWN_MS = 120_000;

const READ_OPERATIONS = new Set([
  'bank-progress',
  'bank-status',
  'bank-result'
]);

interface CooldownEntry {
  untilMs: number;
  code: string;
  message: string;
  bucket: string;
}

export function rewardRateLimitBucketForOperation(operation: string): string {
  const normalized = operation.replace(/^once-/, '');
  return READ_OPERATIONS.has(normalized) ? READ_BUCKET : WRITE_BUCKET;
}

// Per-(session, build, bucket) cooldown triggered by server 429 responses.
// Prevents a learner or app retry loop from firing dozens of rapid HTTP calls
// into an active Retry-After window while allowing a scheduled retry once the
// window expires.
export function createRewardRateLimitCooldown({
  now = Date.now,
  maxEntries = 200,
  minCooldownMs = 1_000,
  maxCooldownMs = MAX_REWARD_RATE_LIMIT_COOLDOWN_MS,
  defaultCooldownMs = DEFAULT_REWARD_RATE_LIMIT_COOLDOWN_MS
}: {
  now?: () => number;
  maxEntries?: number;
  minCooldownMs?: number;
  maxCooldownMs?: number;
  defaultCooldownMs?: number;
} = {}) {
  const entries = new Map<string, CooldownEntry>();

  const makeKey = (sessionKey: string, buildId: number, bucket: string) =>
    `${sessionKey}::${buildId}::${bucket}`;

  const prune = (currentMs: number) => {
    for (const [key, entry] of entries) {
      if (entry.untilMs <= currentMs) entries.delete(key);
    }
    while (entries.size > maxEntries) {
      const oldestKey = entries.keys().next().value;
      if (oldestKey === undefined) break;
      entries.delete(oldestKey);
    }
  };

  const readEntry = (
    sessionKey: string,
    buildId: number,
    bucket: string,
    currentMs: number
  ): CooldownEntry | null => {
    const key = makeKey(sessionKey, buildId, bucket);
    const entry = entries.get(key);
    if (!entry) return null;
    if (entry.untilMs <= currentMs) {
      entries.delete(key);
      return null;
    }
    return entry;
  };

  return {
    record(
      sessionKey: string,
      buildId: number,
      operation: string,
      error: unknown
    ) {
      if (!isBuildRewardRateLimitError(error)) return;
      const err = error as Record<string, any>;
      const data = err?.response?.data;
      const rawCode = data?.code ?? err?.code;
      const code =
        typeof rawCode === 'string' && rawCode.trim()
          ? rawCode.trim()
          : 'build_api_rate_limited';
      // Per-challenge 2-second wrong-answer retry gaps (build_reward_throttled)
      // must not lock out unrelated write operations on the whole build bucket.
      if (code === 'build_reward_throttled') return;
      const currentMs = now();
      const retryAfterSeconds = extractRewardRetryAfterSeconds(error, now);
      const rawCooldownMs =
        retryAfterSeconds != null ? retryAfterSeconds * 1000 : defaultCooldownMs;
      const cooldownMs = Math.min(
        maxCooldownMs,
        Math.max(minCooldownMs, rawCooldownMs)
      );
      const rawBucket =
        typeof data?.bucket === 'string' && data.bucket.trim()
          ? data.bucket.trim()
          : typeof data?.rateLimit?.bucket === 'string' &&
              data.rateLimit.bucket.trim()
            ? data.rateLimit.bucket.trim()
            : rewardRateLimitBucketForOperation(operation);
      const message =
        typeof data?.error === 'string' && data.error.trim()
          ? data.error.trim()
          : 'Build app API rate limit exceeded';
      const untilMs = currentMs + cooldownMs;
      const opBucket = rewardRateLimitBucketForOperation(operation);
      const bucketsToRecord =
        rawBucket !== GLOBAL_BUCKET && rawBucket !== opBucket
          ? [rawBucket, opBucket]
          : [rawBucket];
      for (const bucket of bucketsToRecord) {
        const key = makeKey(sessionKey, buildId, bucket);
        const existing = entries.get(key);
        if (existing && existing.untilMs >= untilMs) continue;
        entries.set(key, { untilMs, code, message, bucket });
      }
      if (entries.size > maxEntries) prune(currentMs);
    },

    getActive(sessionKey: string, buildId: number, operation: string) {
      const currentMs = now();
      const globalEntry = readEntry(sessionKey, buildId, GLOBAL_BUCKET, currentMs);
      const opBucket = rewardRateLimitBucketForOperation(operation);
      const opEntry = readEntry(sessionKey, buildId, opBucket, currentMs);
      const active =
        globalEntry && opEntry
          ? globalEntry.untilMs >= opEntry.untilMs
            ? globalEntry
            : opEntry
          : globalEntry || opEntry;
      if (!active) return null;
      const remainingMs = active.untilMs - currentMs;
      return {
        remainingMs,
        retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
        code: active.code,
        message: active.message,
        bucket: active.bucket
      };
    },

    toActiveError(
      sessionKey: string,
      buildId: number,
      operation: string
    ): BuildRewardRequestError | null {
      const active = this.getActive(sessionKey, buildId, operation);
      if (!active) return null;
      return createBuildRewardRequestError({
        message: active.message,
        code: active.code,
        status: 429,
        retryAfterSeconds: active.retryAfterSeconds
      });
    },

    clear() {
      entries.clear();
    }
  };
}
