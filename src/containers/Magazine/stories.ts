// One ordinary public editorial Subject per story. Only add a mapping after
// publication. Page ranges are shared by both translations, like bookmarks.
interface Story {
  issue: number;
  first: number;
  last: number;
  subjectId: number;
}

const published: readonly Story[] = [
  { issue: 1, first: 18, last: 19, subjectId: 37582 }
];

export function discussionForSpread(
  issue: number,
  first: number,
  last: number,
  count: number
) {
  const validRange = (start: number, end: number) =>
    Number.isSafeInteger(start) &&
    Number.isSafeInteger(end) &&
    start >= 1 &&
    start <= end &&
    end <= count;
  if (!Number.isSafeInteger(count) || !validRange(first, last)) return null;
  const [story, other] = published.filter(
    (s) =>
      s.issue === issue &&
      validRange(s.first, s.last) &&
      s.first <= last &&
      s.last >= first
  );
  // Never silently choose between stories that share a desktop spread.
  if (
    !story ||
    other ||
    !Number.isSafeInteger(story.subjectId) ||
    story.subjectId < 1
  )
    return null;
  return story;
}
