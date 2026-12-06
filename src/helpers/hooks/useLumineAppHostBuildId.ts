import { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import type { PublicAppAddress } from '~/helpers/publicAppAddress';
import { seedPublicAppAddress } from './usePublicAppAddress';

// <slug>.lumine.app (helpers/lumineAppEmbedLinks) or a custom domain written
// as a bare address -> the public app's build id and its canonical public
// address (the API's choice: a live custom domain, else <slug>.lumine.app;
// the embed card's Open app goes there). Answers are shared by every embed
// of the same address on the page. Found apps refresh after 5 minutes (so a
// newly bought custom domain or slug rename picks up without a full reload);
// "nothing live there" refreshes after 30s; failed requests are never cached.
const MISSING_TTL_MS = 30_000;
const RESOLVED_TTL_MS = 5 * 60_000;
const MAX_CACHE_ENTRIES = 500;
interface Answer {
  buildId: number | null;
  address: PublicAppAddress | null;
  at: number;
}
const answers = new Map<string, Answer>();
const pending = new Map<string, Promise<Answer>>();

function rememberAnswer(key: string, answer: Answer) {
  if (answers.has(key)) answers.delete(key);
  if (answers.size >= MAX_CACHE_ENTRIES) {
    const now = answer.at;
    for (const [candidateKey, candidate] of answers) {
      const ttl = candidate.buildId ? RESOLVED_TTL_MS : MISSING_TTL_MS;
      if (now - candidate.at >= ttl) answers.delete(candidateKey);
    }
    while (answers.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = answers.keys().next().value;
      if (oldestKey === undefined) break;
      answers.delete(oldestKey);
    }
  }
  answers.set(key, answer);
  if (answer.buildId) {
    seedPublicAppAddress(answer.buildId, answer.address);
  }
}

export function resetLumineAppHostTargetCacheForTests() {
  answers.clear();
  pending.clear();
}

export type LumineAppHostTarget = { slug: string } | { host: string };

export type LumineAppHostResolution =
  | { status: 'loading'; buildId: null; address: null }
  | { status: 'resolved'; buildId: number; address: PublicAppAddress | null }
  | { status: 'missing'; buildId: null; address: null };

const LOADING: LumineAppHostResolution = {
  status: 'loading',
  buildId: null,
  address: null
};
const MISSING: LumineAppHostResolution = {
  status: 'missing',
  buildId: null,
  address: null
};

function targetKey(target?: LumineAppHostTarget | null) {
  if (!target) return '';
  if ('host' in target) return target.host ? `host:${target.host}` : '';
  return target.slug ? `slug:${target.slug}` : '';
}

function toResolution(answer: Answer): LumineAppHostResolution {
  return answer.buildId
    ? { status: 'resolved', buildId: answer.buildId, address: answer.address }
    : MISSING;
}

// Render reads any remembered answer (an instance never falls back to
// loading); only the effect, on mount or a new target, refreshes stale
// entries. Cache eviction happens only at the 500-entry bound in rememberAnswer.
function cachedResolution(key: string): LumineAppHostResolution | null {
  if (!key) return MISSING;
  const answer = answers.get(key);
  if (!answer) return null;
  return toResolution(answer);
}

function isFreshAnswer(key: string) {
  const answer = answers.get(key);
  if (!answer) return false;
  // Stale entries stay readable (other mounted embeds of the address keep
  // showing them without flashing back to loading) until the refetch overwrites.
  const ttl = answer.buildId ? RESOLVED_TTL_MS : MISSING_TTL_MS;
  return Date.now() - answer.at < ttl;
}

export function useLumineAppHostTarget(
  target?: LumineAppHostTarget | null
): LumineAppHostResolution {
  const resolveAppAddress = useAppContext(
    (v) => v.requestHelpers.resolveAppAddress
  );
  const key = targetKey(target);
  // Keyed by target, so a changed address never shows the previous one's app.
  const [fetched, setFetched] = useState<{
    key: string;
    resolution: LumineAppHostResolution;
  } | null>(null);
  useEffect(() => {
    if (!key) return;
    if (isFreshAnswer(key)) {
      // Snapshot fresh cache hits into component state so later 500-entry
      // eviction never turns a mounted embed back into LOADING.
      const hit = cachedResolution(key);
      if (hit) {
        setFetched((prev) =>
          prev?.key === key ? prev : { key, resolution: hit }
        );
      }
      return;
    }
    let cancelled = false;
    let request = pending.get(key);
    if (!request) {
      const separator = key.indexOf(':');
      const kind = key.slice(0, separator);
      const value = key.slice(separator + 1);
      request = Promise.resolve(
        resolveAppAddress(kind === 'host' ? { host: value } : { slug: value })
      )
        .then((result: { buildId: number; address: PublicAppAddress | null } | null) => {
          const buildId = Number(result?.buildId) > 0 ? Number(result?.buildId) : null;
          const answer: Answer = {
            buildId,
            address: buildId ? result?.address || null : null,
            at: Date.now()
          };
          rememberAnswer(key, answer);
          return answer;
        })
        .finally(() => pending.delete(key));
      pending.set(key, request);
    }
    request
      .then((answer) => {
        if (cancelled) return;
        setFetched({ key, resolution: toResolution(answer) });
      })
      .catch(() => {
        // Preserve any previously resolved cached card on a transient refresh error.
        if (!cancelled && !cachedResolution(key)) {
          setFetched({ key, resolution: MISSING });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, resolveAppAddress]);

  if (fetched?.key === key) return fetched.resolution;
  return cachedResolution(key) || LOADING;
}
