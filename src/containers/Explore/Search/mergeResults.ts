// One search over videos, posts and links (Mikey, 2027-01-02: staff could not
// find students' contest videos, because some were posted as subjects).
export const SEARCH_TYPES = ['video', 'subject', 'url'] as const;
export type SearchType = (typeof SEARCH_TYPES)[number];

export interface SearchResult {
  id: number;
  contentType: string;
  timeStamp?: number;
  // 0 the very title, 1 the words as typed, 2 every word, 3 only some
  searchRank?: number;
}
export interface SearchPage {
  type: SearchType;
  results: SearchResult[];
  loadMoreButton: boolean;
}

const LOOSE = 3;
const rank = (result: SearchResult) => Number(result.searchRank ?? 2);

/** Best matches first, then the newest. `more` is what still has a next page. */
export function mergeResults(pages: SearchPage[]): {
  results: SearchResult[];
  more: SearchType[];
} {
  // one true match anywhere, and looser ones are only in the way
  const exact = pages.some((page) => page.results.some((r) => rank(r) < LOOSE));
  const kept = pages.filter(
    (page) => !exact || page.results.every((r) => rank(r) < LOOSE)
  );
  return {
    results: kept
      .flatMap((page) => page.results)
      .sort(
        (a, b) =>
          rank(a) - rank(b) ||
          Number(b.timeStamp || 0) - Number(a.timeStamp || 0)
      ),
    more: kept.filter((page) => page.loadMoreButton).map((page) => page.type)
  };
}
