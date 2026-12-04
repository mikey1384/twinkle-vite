import {
  extractRewardRetryAfterSeconds,
  isBuildRewardRateLimitError
} from './buildRewardRequestError';

// A question-bank generation is a server job (todo #130). bank-generate admits
// it and answers at once with { generationPending: true }; the server writes
// and checks the question in the background. This waits for that job by its
// request ID: lock-free progress reads until it is done or failed, then one
// read of its canonical result. A lost reply never repeats the paid work:
// sending bank-generate again with the same request ID reads the same job,
// and after a reload a new request for the same topic joins the running job.
export async function runRewardBankGeneration<
  T extends { generationPending?: boolean; [key: string]: unknown }
>({
  generate,
  readProgress,
  readResult,
  transient,
  canonicalFailure,
  isRateLimited = isBuildRewardRateLimitError,
  getRetryAfterMs,
  now = Date.now,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  timeoutMs = 20 * 60_000,
  pollMs = 2000,
  maxBackoffMs = 30_000,
  maxRetryAfterMs = 120_500,
  maxRateLimitRetries = 4,
  maxGenerateTransientRetries = 6,
  resultReads = 5
}: {
  generate: () => Promise<T>;
  readProgress: () => Promise<{ phase?: unknown } | null | undefined>;
  readResult: () => Promise<T>;
  // A lost connection, a timeout or a restarting server: worth asking again.
  transient: (error: unknown) => boolean;
  // The server's own answer about this job (failed, expired, not found). Final.
  canonicalFailure: (error: unknown) => boolean;
  // True API/throttle 429s that deserve Retry-After / exponential backoff.
  isRateLimited?: (error: unknown) => boolean;
  // Optional Retry-After parser returning milliseconds to wait.
  getRetryAfterMs?: (error: unknown) => number | null;
  now?: () => number;
  sleep?: (ms: number) => Promise<unknown>;
  timeoutMs?: number;
  pollMs?: number;
  maxBackoffMs?: number;
  maxRetryAfterMs?: number;
  maxRateLimitRetries?: number;
  maxGenerateTransientRetries?: number;
  resultReads?: number;
}): Promise<T> {
  const deadline = now() + timeoutMs;
  const resolveRetryAfterMs = (error: unknown): number | null => {
    if (getRetryAfterMs) return getRetryAfterMs(error);
    const seconds = extractRewardRetryAfterSeconds(error, now);
    return seconds != null ? seconds * 1000 : null;
  };
  const computeRateLimitWaitMs = (attempt: number, error: unknown): number => {
    const expBackoff = Math.min(
      maxBackoffMs,
      pollMs * Math.pow(2, Math.max(0, attempt - 1))
    );
    const headerWait = resolveRetryAfterMs(error);
    if (headerWait != null && Number.isFinite(headerWait) && headerWait > 0) {
      return Math.max(expBackoff, Math.min(headerWait, maxRetryAfterMs));
    }
    return expBackoff;
  };
  const computeTransientBackoffMs = (attempt: number): number =>
    Math.min(maxBackoffMs, pollMs * Math.pow(2, Math.max(0, attempt - 1)));

  let lastError: unknown;
  let rateLimitHits = 0;
  let generateTransientHits = 0;
  for (;;) {
    try {
      const result = await generate();
      rateLimitHits = 0;
      if (!result.generationPending) return result;
      break;
    } catch (error) {
      if (isRateLimited(error)) {
        rateLimitHits += 1;
        if (rateLimitHits > maxRateLimitRetries) throw error;
        const waitMs = computeRateLimitWaitMs(rateLimitHits, error);
        if (waitMs <= 0 || now() + waitMs >= deadline) throw error;
        lastError = error;
        await sleep(waitMs);
        continue;
      }
      if (!transient(error) || now() >= deadline) throw error;
      generateTransientHits += 1;
      if (generateTransientHits > maxGenerateTransientRetries) throw error;
      lastError = error;
      const waitMs = Math.max(
        0,
        Math.min(
          computeTransientBackoffMs(generateTransientHits),
          deadline - now()
        )
      );
      await sleep(waitMs);
    }
  }

  let reads = 0;
  let transientHits = 0;
  let progressDone = false;
  let nextDelayMs = pollMs;
  while (now() < deadline) {
    const sleepMs = Math.max(0, Math.min(nextDelayMs, deadline - now()));
    nextDelayMs = pollMs;
    await sleep(sleepMs);
    if (!progressDone) {
      try {
        const progress = await readProgress();
        rateLimitHits = 0;
        transientHits = 0;
        if (progress?.phase !== 'done' && progress?.phase !== 'failed') continue;
        progressDone = true;
      } catch (error) {
        if (isRateLimited(error)) {
          rateLimitHits += 1;
          if (rateLimitHits > maxRateLimitRetries) throw error;
          const waitMs = computeRateLimitWaitMs(rateLimitHits, error);
          if (waitMs <= 0 || now() + waitMs >= deadline) throw error;
          lastError = error;
          nextDelayMs = waitMs;
          continue;
        }
        if (!transient(error)) throw error;
        transientHits += 1;
        lastError = error;
        nextDelayMs = computeTransientBackoffMs(transientHits + 1);
        continue;
      }
    }
    try {
      const result = await readResult();
      rateLimitHits = 0;
      transientHits = 0;
      if (!result.generationPending) return result;
      // Defensive: if the server still reports pending, resume progress polling.
      progressDone = false;
    } catch (error) {
      if (isRateLimited(error)) {
        rateLimitHits += 1;
        if (rateLimitHits > maxRateLimitRetries) throw error;
        const waitMs = computeRateLimitWaitMs(rateLimitHits, error);
        if (waitMs <= 0 || now() + waitMs >= deadline) throw error;
        lastError = error;
        nextDelayMs = waitMs;
        continue;
      }
      // Never turn a failed, expired or missing job into another generation
      // or invent a successful question.
      if (canonicalFailure(error) || !transient(error)) throw error;
      lastError = error;
      if (++reads >= resultReads) throw error;
      transientHits += 1;
      nextDelayMs = computeTransientBackoffMs(transientHits + 1);
    }
  }
  throw (
    lastError ||
    new Error(
      'This question is still being prepared. Reopen the topic to check it.'
    )
  );
}
