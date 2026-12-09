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
    if (!title || !path.startsWith('/') || path.startsWith('//')) continue;
    const key = `${highlight.contentType}:${highlight.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ ...highlight, title });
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
