import { isProtectedByHigherRecommender } from '~/helpers/contentPermissions';

interface CommentActionPermissionOptions {
  canDelete: boolean;
  canEdit: boolean;
  // the highest hierarchy level among the comment's recommenders, and the
  // viewer's own: a higher recommender locks Edit and Delete for moderators
  // below them, never for the comment's own author (12-09)
  maxRecommenderLevel?: number;
  viewerHierarchyLevel?: number;
  uploaderId?: number;
  uploaderLevel?: number;
  userId?: number;
  userLevel?: number;
}

export function getCommentActionPermissions({
  canDelete,
  canEdit,
  maxRecommenderLevel,
  uploaderId,
  uploaderLevel,
  userId,
  userLevel,
  viewerHierarchyLevel
}: CommentActionPermissionOptions) {
  const userIsUploader = Boolean(
    userId && uploaderId && Number(userId) === Number(uploaderId)
  );
  if (
    isProtectedByHigherRecommender({
      maxRecommenderLevel,
      viewerHierarchyLevel,
      viewerIsOwner: userIsUploader
    })
  ) {
    return {
      userCanDeleteThis: false,
      userCanEditThis: false,
      userIsUploader
    };
  }
  const userHasHigherLevel = Boolean(
    Number.isFinite(userLevel) &&
      Number.isFinite(uploaderLevel) &&
      Number(userLevel) > Number(uploaderLevel)
  );

  return {
    userCanDeleteThis:
      userIsUploader || (canDelete && userHasHigherLevel),
    userCanEditThis: userIsUploader || (canEdit && userHasHigherLevel),
    userIsUploader
  };
}
