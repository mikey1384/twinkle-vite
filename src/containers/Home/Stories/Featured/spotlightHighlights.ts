import type { SpotlightExtraHighlight } from '~/types';

// At most this many "More from this app" rows fit under a Spotlight story.
export const SPOTLIGHT_EXTRA_HIGHLIGHT_LIMIT = 2;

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
