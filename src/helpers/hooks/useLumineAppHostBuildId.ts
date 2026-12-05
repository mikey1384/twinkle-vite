import { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';

// <slug>.lumine.app -> the public app's build id (helpers/lumineAppEmbedLinks).
// Answers are shared by every embed of the same address on the page. A found
// app is remembered; "nothing live there" only briefly (an app just published
// or renamed resolves once its address goes live a moment later), and a
// failed request not at all, so the next mount asks again.
const MISSING_TTL_MS = 30_000;
const answers = new Map<string, { buildId: number | null; at: number }>();
const pending = new Map<string, Promise<number | null>>();

export type LumineAppHostResolution =
  | { status: 'loading'; buildId: null }
  | { status: 'resolved'; buildId: number }
  | { status: 'missing'; buildId: null };

const LOADING: LumineAppHostResolution = { status: 'loading', buildId: null };
const MISSING: LumineAppHostResolution = { status: 'missing', buildId: null };

// Render reads any remembered answer (an instance never falls back to
// loading); only the effect, on mount or a new slug, asks again when the
// remembered "nothing live there" is stale. Entries are only ever replaced.
function cachedResolution(key: string): LumineAppHostResolution | null {
  if (!key) return MISSING;
  const answer = answers.get(key);
  if (!answer) return null;
  return answer.buildId
    ? { status: 'resolved', buildId: answer.buildId }
    : MISSING;
}

function isFreshAnswer(key: string) {
  const answer = answers.get(key);
  if (!answer) return false;
  // a stale "missing" stays readable (other mounted embeds of the address
  // keep showing it) until the refetch overwrites it
  return Boolean(answer.buildId) || Date.now() - answer.at < MISSING_TTL_MS;
}

export function useLumineAppHostBuildId(slug?: string | null): LumineAppHostResolution {
  const resolveAppAddressSlug = useAppContext(
    (v) => v.requestHelpers.resolveAppAddressSlug
  );
  const key = String(slug || '');
  // Keyed by slug, so a changed slug never shows the previous slug's app.
  const [fetched, setFetched] = useState<{
    key: string;
    resolution: LumineAppHostResolution;
  } | null>(null);
  useEffect(() => {
    if (!key || isFreshAnswer(key)) return;
    let cancelled = false;
    let request = pending.get(key);
    if (!request) {
      request = Promise.resolve(resolveAppAddressSlug(key))
        .then((buildId: number | null) => {
          const found = Number(buildId) > 0 ? Number(buildId) : null;
          answers.set(key, { buildId: found, at: Date.now() });
          return found;
        })
        .finally(() => pending.delete(key));
      pending.set(key, request);
    }
    request
      .then((buildId) => {
        if (cancelled) return;
        setFetched({
          key,
          resolution: buildId ? { status: 'resolved', buildId } : MISSING
        });
      })
      .catch(() => {
        if (!cancelled) setFetched({ key, resolution: MISSING });
      });
    return () => {
      cancelled = true;
    };
  }, [key, resolveAppAddressSlug]);

  if (fetched?.key === key) return fetched.resolution;
  return cachedResolution(key) || LOADING;
}
