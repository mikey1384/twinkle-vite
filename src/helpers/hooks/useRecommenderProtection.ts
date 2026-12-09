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

// True when a recommender above the viewer protects this post: Edit and
// Delete are hidden, even from its author.
export default function useRecommenderProtection({
  contentType,
  maxRecommenderLevel,
  recommendations
}: {
  contentType?: string | null;
  maxRecommenderLevel?: number | null;
  recommendations?: { actualUserHierarchyLevel?: number | null }[] | null;
}) {
  const viewerHierarchyLevel = useViewerHierarchyLevel();
  return useMemo(
    () =>
      isRecommenderProtectedContentType(contentType) &&
      isProtectedByHigherRecommender({
        maxRecommenderLevel: resolveMaxRecommenderLevel({
          maxRecommenderLevel,
          recommendations
        }),
        viewerHierarchyLevel
      }),
    [contentType, maxRecommenderLevel, recommendations, viewerHierarchyLevel]
  );
}
