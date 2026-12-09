import { useContentContext } from '~/contexts';
import { recommendationRootTypeMatches } from '~/helpers/recommendationInvalidation';

// Cards that render posts from their own list (Earn's "Worth recommending?",
// the mission starter picks) seed each post into the content store. Reading
// the recommendations back from the store keeps them in step with every
// canonical update: a socket invalidation refetch (a note made private in
// another tab), a recommend or note-save response. The list a card loaded is
// only the fallback until its entry exists.
export function useStoredRecommendations({
  contentType,
  contentId,
  rootType,
  fallback
}: {
  contentType: string;
  contentId: number;
  rootType?: string;
  fallback?: unknown;
}): any[] {
  const entry = useContentContext(
    (v: any) => v.state[`${contentType}${contentId}`]
  );
  if (
    entry &&
    Array.isArray(entry.recommendations) &&
    recommendationRootTypeMatches({ contentType, rootType }, entry.rootType)
  ) {
    return entry.recommendations;
  }
  return Array.isArray(fallback) ? fallback : [];
}
