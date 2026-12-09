import { useMemo } from 'react';
import { useKeyContext } from '~/contexts';
import {
  getViewerActualHierarchyLevel,
  isProtectedByHigherRecommender,
  isRecommenderProtectedContentType,
  resolveMaxRecommenderLevel
} from '~/helpers/contentPermissions';

// The signed-in member's hierarchy level: the session's
// actualUserHierarchyLevel, or the same rule worked out from their role.
export function useViewerHierarchyLevel() {
  const userId = useKeyContext((v) => v.myState.userId);
  const userType = useKeyContext((v) => v.myState.userType);
  const level = useKeyContext((v) => v.myState.level);
  const managementLevel = useKeyContext((v) => v.myState.managementLevel);
  const actualUserHierarchyLevel = useKeyContext(
    (v) => v.myState.actualUserHierarchyLevel
  );
  return useMemo(
    () =>
      userId
        ? getViewerActualHierarchyLevel({
            id: userId,
            userType,
            level,
            managementLevel,
            actualUserHierarchyLevel
          })
        : 0,
    [actualUserHierarchyLevel, level, managementLevel, userId, userType]
  );
}

// Every caller names the post's author, by id or as a known fact, so the
// author is never locked out of their own post (Mikey 12-09).
export type RecommenderProtectionOwner =
  | { ownerId: number | null | undefined; viewerIsOwner?: never }
  | { viewerIsOwner: boolean; ownerId?: never };

// True when a recommender above the viewer protects this post from the
// viewer's edits and deletes. The post's author is always exempt.
export default function useRecommenderProtection({
  contentType,
  maxRecommenderLevel,
  recommendations,
  ownerId,
  viewerIsOwner
}: {
  contentType?: string | null;
  maxRecommenderLevel?: number | null;
  recommendations?: { actualUserHierarchyLevel?: number | null }[] | null;
} & RecommenderProtectionOwner) {
  const viewerId = useKeyContext((v) => v.myState.userId);
  const viewerHierarchyLevel = useViewerHierarchyLevel();
  return useMemo(
    () =>
      isRecommenderProtectedContentType(contentType) &&
      isProtectedByHigherRecommender({
        maxRecommenderLevel: resolveMaxRecommenderLevel({
          maxRecommenderLevel,
          recommendations
        }),
        viewerHierarchyLevel,
        viewerId,
        ownerId,
        viewerIsOwner
      }),
    [
      contentType,
      maxRecommenderLevel,
      ownerId,
      recommendations,
      viewerHierarchyLevel,
      viewerId,
      viewerIsOwner
    ]
  );
}
