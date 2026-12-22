// Higher-level recommender protection (12-09). Mirrors twinkle-api
// helpers/user/moderationLevel.ts getActualUserHierarchyLevel and
// helpers/content/recommenderProtection.ts: once a member recommends a post,
// no moderator below that member's hierarchy level can edit or delete it.
// The post's own author is never the target (Mikey 12-09): they keep Edit and
// Delete whoever recommended it. The server enforces this; the client only
// hides the actions.

// Mikey (#5) and programmer (#263)
const OWNER_USER_IDS = new Set([5, 263]);
const ADMIN_USER_TYPES = new Set(['webmaster', 'admin', 'creator', 'founder']);
const ADMIN_MANAGEMENT_LEVEL = 3;
export const SUPERMOD_HIERARCHY_LEVEL = 7;
export const HEADTEACHER_HIERARCHY_LEVEL = 7;
export const HEADMASTER_HIERARCHY_LEVEL = 9;
export const ADMIN_HIERARCHY_LEVEL = 11;

// the post types the server protects (recommenderProtection.ts postTypes)
const RECOMMENDER_PROTECTED_CONTENT_TYPES = new Set([
  'subject',
  'comment',
  'video',
  'url',
  'picture'
]);

export function isRecommenderProtectedContentType(contentType?: string | null) {
  return RECOMMENDER_PROTECTED_CONTENT_TYPES.has(String(contentType || ''));
}

export interface HierarchyUser {
  id?: number | null;
  userId?: number | null;
  userType?: string | null;
  level?: number | null;
  managementLevel?: number | null;
  actualUserHierarchyLevel?: number | null;
}

export function getViewerActualHierarchyLevel(
  user?: HierarchyUser | null
): number {
  if (!user) return 0;
  const reported = Number(user.actualUserHierarchyLevel);
  if (Number.isFinite(reported) && reported > 0) return reported;
  const userType = String(user.userType || '').toLowerCase();
  let level = Math.max(0, Number(user.level) || 0);
  if (userType === 'supermod') level = SUPERMOD_HIERARCHY_LEVEL;
  else if (userType === 'headmaster') {
    level = Math.max(level, HEADMASTER_HIERARCHY_LEVEL);
  } else if (userType === 'headteacher') {
    level = Math.max(level, HEADTEACHER_HIERARCHY_LEVEL);
  }
  const id = Number(user.id ?? user.userId ?? 0);
  if (
    OWNER_USER_IDS.has(id) ||
    Number(user.managementLevel) >= ADMIN_MANAGEMENT_LEVEL ||
    ADMIN_USER_TYPES.has(userType)
  ) {
    level = Math.max(ADMIN_HIERARCHY_LEVEL, level);
  }
  return level;
}

// The live recommendations carry each recommender's hierarchy level, so they
// win over a possibly stale maxRecommenderLevel once a pick is added or taken
// back. Without levels on them (or with no picks loaded), the content's own
// field decides; POST /content/recommend refreshes that field too.
export function resolveMaxRecommenderLevel({
  maxRecommenderLevel,
  recommendations
}: {
  maxRecommenderLevel?: number | null;
  recommendations?: { actualUserHierarchyLevel?: number | null }[] | null;
}): number {
  const reported = Math.max(0, Number(maxRecommenderLevel) || 0);
  if (!Array.isArray(recommendations) || recommendations.length === 0) {
    return reported;
  }
  let computed = 0;
  let allLevelsKnown = true;
  for (const recommendation of recommendations) {
    const level = readHierarchyLevel(recommendation?.actualUserHierarchyLevel);
    if (level === undefined) allLevelsKnown = false;
    else computed = Math.max(computed, level);
  }
  return allLevelsKnown ? computed : Math.max(computed, reported);
}

// A recommender's hierarchy level when it is actually known. Number(null) is
// 0, so a pick whose level is null, undefined, blank or NaN would otherwise
// read as a known level-0 recommender and hide the content's positive
// maxRecommenderLevel, unlocking a lower-level moderator's actions.
export function readHierarchyLevel(value: unknown): number | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string' && value.trim() === '') return undefined;
  if (typeof value !== 'number' && typeof value !== 'string') return undefined;
  const level = Number(value);
  return Number.isFinite(level) && level >= 0 ? level : undefined;
}

// True when the viewer is the content's author: either the caller already
// knows (viewerIsOwner) or both ids are known and match.
export function isViewerContentOwner({
  viewerId,
  ownerId,
  viewerIsOwner
}: {
  viewerId?: number | null;
  ownerId?: number | null;
  viewerIsOwner?: boolean | null;
}): boolean {
  if (viewerIsOwner === true) return true;
  const viewer = Number(viewerId);
  const owner = Number(ownerId);
  return (
    Number.isFinite(viewer) && viewer > 0 && Number.isFinite(owner) && viewer === owner
  );
}

// A recommender above the viewer protects the post from the viewer's edits
// and deletes, unless the viewer wrote it: the author is always exempt.
export function isProtectedByHigherRecommender({
  maxRecommenderLevel,
  viewerHierarchyLevel,
  viewerId,
  ownerId,
  viewerIsOwner
}: {
  maxRecommenderLevel?: number | null;
  viewerHierarchyLevel?: number | null;
  viewerId?: number | null;
  ownerId?: number | null;
  viewerIsOwner?: boolean | null;
}): boolean {
  if (isViewerContentOwner({ viewerId, ownerId, viewerIsOwner })) return false;
  return Number(maxRecommenderLevel || 0) > Number(viewerHierarchyLevel || 0);
}

// The highest hierarchy level on a complete recommendation list: 0 for an
// empty list, undefined when a pick lacks its level (so a caller keeps the
// level it already has instead of guessing low).
export function maxRecommenderLevelOfList(
  recommendations?: { actualUserHierarchyLevel?: number | null }[] | null
): number | undefined {
  if (!Array.isArray(recommendations)) return undefined;
  let max = 0;
  for (const recommendation of recommendations) {
    const level = readHierarchyLevel(recommendation?.actualUserHierarchyLevel);
    if (level === undefined) return undefined;
    max = Math.max(max, level);
  }
  return max;
}

// A numeric maxRecommenderLevel from an API response (0 included), else
// undefined.
export function readMaxRecommenderLevel(response: any): number | undefined {
  const value = response?.maxRecommenderLevel;
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : undefined;
}

// Change Image swaps the attachment on a subject or comment, and it is the
// author's alone. attachmentLocked is the caller's owner-aware lock
// (useRecommenderProtection or isProtectedByHigherRecommender with the owner
// named), so it is never set for the author: authors keep Change Image on
// their own recommended post (12-09).
export function canReplaceContentAttachment({
  isReplaceable,
  contentType,
  contentId,
  userIsUploader,
  attachmentLocked
}: {
  isReplaceable?: boolean | null;
  contentType?: string | null;
  contentId?: number | null;
  userIsUploader?: boolean | null;
  attachmentLocked?: boolean | null;
}): boolean {
  return Boolean(
    isReplaceable &&
      (contentType === 'subject' || contentType === 'comment') &&
      Number(contentId) > 0 &&
      userIsUploader === true &&
      !attachmentLocked
  );
}

// Only a non-author moderator below the recommender ever sees this.
export const RECOMMENDER_PROTECTION_NOTICE =
  'A higher-level member recommended this post, so only its author or a member at that level or above can edit or delete it.';

// The API's 403 for a write blocked by a higher-level recommender (code
// HIGHER_LEVEL_RECOMMENDER, or only its message on routes that send none).
export function isRecommenderProtectionError(error: any) {
  if (!error || Number(error.status) !== 403) return false;
  return (
    error.code === 'HIGHER_LEVEL_RECOMMENDER' ||
    /recommended by a higher-level member|higher-level member recommended/i.test(
      String(error.message || '')
    )
  );
}

// What to tell the member when an edit or delete fails: the protection
// notice for that 403, the fallback otherwise.
export function describeContentMutationError(error: any, fallback: string) {
  return isRecommenderProtectionError(error)
    ? RECOMMENDER_PROTECTION_NOTICE
    : fallback;
}

// The member's user level as the API resolves it (helpers/user/
// moderationLevel.ts resolveUserLevel): a supermod is level 7 whatever their
// AP; anyone else gets the higher of the session's level and their AP tier.
// AP progress bars keep using the AP tier itself.
export const SUPERMOD_USER_LEVEL = 7;
export function getEffectiveUserLevel({
  userType,
  sessionLevel,
  apLevel
}: {
  userType?: string | null;
  sessionLevel?: number | null;
  apLevel?: number | null;
}): number {
  if (String(userType || '').toLowerCase() === 'supermod') {
    return SUPERMOD_USER_LEVEL;
  }
  return Math.max(Number(sessionLevel) || 0, Number(apLevel) || 0);
}

// Admins and supermods hold a role, not a level earned with AP, so their
// profile, title and achievements never show one (Mikey 2026-12-22).
export function holdsStaffRole(user?: HierarchyUser | null): boolean {
  if (!user) return false;
  const userType = String(user.userType || '').toLowerCase();
  return (
    userType === 'supermod' ||
    ADMIN_USER_TYPES.has(userType) ||
    OWNER_USER_IDS.has(Number(user.id ?? user.userId ?? 0))
  );
}
