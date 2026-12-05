import { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import type { PublicAppAddress } from '~/helpers/publicAppAddress';

// <slug>.lumine.app (helpers/lumineAppEmbedLinks) or a custom domain written
// as a bare address -> the public app's build id and its canonical public
// address (the API's choice: a live custom domain, else <slug>.lumine.app;
// the embed card's Open app goes there). Answers are shared by every embed
// of the same address on the page. A found app is remembered; "nothing live
// there" only briefly (an app just published or renamed resolves once its
// address goes live a moment later), and a failed request not at all, so
// the next mount asks again.
const MISSING_TTL_MS = 30_000;
interface Answer {
  buildId: number | null;
  address: PublicAppAddress | null;
  at: number;
}
const answers = new Map<string, Answer>();
const pending = new Map<string, Promise<Answer>>();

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
// loading); only the effect, on mount or a new target, asks again when the
// remembered "nothing live there" is stale. Entries are only ever replaced.
function cachedResolution(key: string): LumineAppHostResolution | null {
  if (!key) return MISSING;
  const answer = answers.get(key);
  if (!answer) return null;
  return toResolution(answer);
}

function isFreshAnswer(key: string) {
  const answer = answers.get(key);
  if (!answer) return false;
  // a stale "missing" stays readable (other mounted embeds of the address
  // keep showing it) until the refetch overwrites it
  return Boolean(answer.buildId) || Date.now() - answer.at < MISSING_TTL_MS;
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
    if (!key || isFreshAnswer(key)) return;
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
          answers.set(key, answer);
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
        if (!cancelled) setFetched({ key, resolution: MISSING });
      });
    return () => {
      cancelled = true;
    };
  }, [key, resolveAppAddress]);

  if (fetched?.key === key) return fetched.resolution;
  return cachedResolution(key) || LOADING;
}
