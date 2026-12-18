import type { SpotlightExtraHighlight } from '~/types';

// At most this many "More from this app" rows fit under a Spotlight story.
export const SPOTLIGHT_EXTRA_HIGHLIGHT_LIMIT = 2;
// Phones keep the card height by showing only this many of those rows.
export const SPOTLIGHT_MOBILE_VISIBLE_EXTRA_HIGHLIGHTS = 1;

// The extra highlights worth a row: in-site paths with a title, never the
// lead story again, each once, in the API's order.
export function getSpotlightExtraHighlights(
  item: {
    id?: number;
    contentType?: string;
    extraHighlights?: SpotlightExtraHighlight[] | null;
  },
  limit = SPOTLIGHT_EXTRA_HIGHLIGHT_LIMIT
): SpotlightExtraHighlight[] {
  if (!Array.isArray(item?.extraHighlights)) return [];
  const seen = new Set([`${item.contentType}:${item.id}`]);
  const result: SpotlightExtraHighlight[] = [];
  for (const highlight of item.extraHighlights) {
    if (result.length >= limit) break;
    const title = String(highlight?.title || '').trim();
    const path = String(highlight?.path || '');
    const rawMomentPath = String(highlight?.momentPath || '');
    const momentPath =
      rawMomentPath.startsWith('/') && !rawMomentPath.startsWith('//')
        ? rawMomentPath
        : undefined;
    const rawNativePath = String((highlight as any)?.nativePath || '');
    const nativePath =
      rawNativePath.startsWith('/') && !rawNativePath.startsWith('//')
        ? rawNativePath
        : undefined;
    if (!title || !path.startsWith('/') || path.startsWith('//')) continue;
    const key = `${highlight.contentType}:${highlight.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      ...highlight,
      title,
      ...(momentPath ? { momentPath } : { momentPath: undefined }),
      ...(nativePath ? { nativePath } : {})
    });
  }
  return result;
}

export function spotlightHighlightLabel(highlight: SpotlightExtraHighlight) {
  return (
    String(highlight.signalLabel || '').trim() ||
    String(highlight.badgeLabel || '').trim()
  );
}

// How many grouped highlights the "+N more" pills stand for: everything
// besides the lead that is not on screen. Phones show fewer rows, so their
// pill counts the rows CSS hides too. When an older payload omits the group
// total, the received rows are the floor.
export function countHiddenSpotlightHighlights({
  groupTotal,
  shownCount,
  mobileVisibleCount = SPOTLIGHT_MOBILE_VISIBLE_EXTRA_HIGHLIGHTS
}: {
  groupTotal: number;
  shownCount: number;
  mobileVisibleCount?: number;
}) {
  const shown = Math.max(0, Math.floor(Number(shownCount) || 0));
  const others = Math.max(Math.floor(Number(groupTotal) || 0) - 1, shown);
  return {
    desktop: others - shown,
    mobile: others - Math.min(shown, Math.max(0, mobileVisibleCount))
  };
}

// A new public chat group's ranked moment (API 2.7.65): category
// 'public_group', badge "New Group", opened at the server's /chat/ path.
export function isPublicGroupSpotlight(item: {
  contentType?: string;
  category?: string;
}) {
  return item?.contentType === 'moment' && item.category === 'public_group';
}

export function publicGroupBadgeLabel(item: { badgeLabel?: string }) {
  const label = String(item?.badgeLabel || '').trim();
  return label || 'New Group';
}

// Live Member Activity Pulse (API 2.7.66) ---------------------------------

export interface SpotlightActor {
  id: number;
  username: string;
  profilePicUrl?: string | null;
}

export const SPOTLIGHT_PULSE_ACTOR_LIMIT = 3;

const NATIVE_PULSE_TYPES = new Set(['build', 'subject', 'video', 'url', 'picture']);

// What the slot's footer says: the live community line first (native items
// read `activityLine ?? signalLabel`), the participants who made it as a
// small avatar stack, and the creator kept as a quiet caption. A moment's
// own actor is the story, so it leads and carries no "by" caption.
export function getSpotlightPulse(item: {
  contentType?: string;
  activityLine?: string | null;
  signalLabel?: string | null;
  recentActors?: SpotlightActor[] | null;
  uploader?: { id?: number; username?: string } | null;
}) {
  const isNative = NATIVE_PULSE_TYPES.has(String(item?.contentType || ''));
  const signalLabel = String(item?.signalLabel || '').trim();
  // Strictly `activityLine ?? signalLabel`: an explicit empty line is the
  // server saying "no activity text", not a request for the fallback.
  const line =
    isNative && item?.activityLine != null
      ? String(item.activityLine).trim()
      : signalLabel;
  const creator = String(item?.uploader?.username || '').trim();
  const seen = new Set<number>();
  const actors: SpotlightActor[] = [];
  for (const actor of Array.isArray(item?.recentActors) ? item.recentActors : []) {
    if (actors.length >= SPOTLIGHT_PULSE_ACTOR_LIMIT) break;
    const id = Number(actor?.id);
    const username = String(actor?.username || '').trim();
    if (!Number.isSafeInteger(id) || id <= 0 || !username || seen.has(id)) {
      continue;
    }
    seen.add(id);
    actors.push({ id, username, profilePicUrl: actor.profilePicUrl ?? null });
  }
  return {
    line,
    actors,
    creator,
    creatorIsCaption: isNative && Boolean(creator)
  };
}

// A community achievement (API 2.7.66): moment category 'milestone'.
export function isMilestoneSpotlight(item: {
  contentType?: string;
  category?: string;
}) {
  return item?.contentType === 'moment' && item.category === 'milestone';
}

export function getSpotlightItemTargetPath(item: {
  path?: string;
  momentPath?: string;
  nativePath?: string;
}) {
  const nativePath = String(item?.nativePath || '').trim();
  if (nativePath.startsWith('/') && !nativePath.startsWith('//')) {
    return nativePath;
  }
  const momentPath = String(item?.momentPath || '').trim();
  if (momentPath.startsWith('/') && !momentPath.startsWith('//')) {
    return momentPath;
  }
  return String(item?.path || '/');
}

export function isCelebrationMomentItem(item: {
  contentType?: string;
  isCelebrationMoment?: boolean;
  path?: string;
  momentPath?: string;
}) {
  return Boolean(
    item?.contentType === 'moment' &&
      (item.isCelebrationMoment ||
        String(item.momentPath || item.path || '').startsWith('/moments/'))
  );
}

export function milestoneBadgeLabel(item: { badgeLabel?: string }) {
  const label = String(item?.badgeLabel || '').trim();
  return label || 'Milestone';
}

// Profile pictures arrive as CDN-relative paths; absolute URLs pass through.
export function spotlightAvatarSrc(
  profilePicUrl: string | null | undefined,
  cdnBase: string
) {
  const url = String(profilePicUrl || '').trim();
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${cdnBase}${url.startsWith('/') ? '' : '/'}${url}`;
}
