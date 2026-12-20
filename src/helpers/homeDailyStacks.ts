export type DailyKind = 'today' | 'reading' | 'bounty';

export interface DailyStack {
  kind: DailyKind;
  dayIndex: number;
  count: number;
}

export type StackFeed = Record<string, any>;

const epoch = Date.UTC(2022, 0, 1);
export const dayForPost = (seconds: number) =>
  Math.floor((seconds * 1000 - epoch) / 86400000);

function kindOf(feed: StackFeed): DailyKind | undefined {
  if (
    feed?.contentType === 'bounty' &&
    !(Number(feed.totalRecommendations) > 0)
  )
    return 'bounty';
  if (
    feed?.contentType === 'arenaChallenge' &&
    feed.previewContent?.kind === 'today'
  )
    return 'today';
  if (
    feed?.contentType === 'aiStory' &&
    feed.previewContent &&
    !Number(feed.previewContent.isListening)
  )
    return 'reading';
}

// The server counts all visible posts before pagination. Only its marker can
// start a stack. Older rows retained across a refresh can still duplicate it.
export function getDailyStacks(feeds: StackFeed[]) {
  const stacks = new Map<number, DailyStack>();
  const hidden = new Set<number>();
  const keys = new Set<string>();
  feeds.forEach((feed, index) => {
    const tag = feed?.dailyStack;
    if (
      !tag ||
      !feed.contentId ||
      !feed.feedId ||
      !Number.isSafeInteger(tag.count) ||
      tag.count < 5 ||
      !Number.isInteger(tag.dayIndex) ||
      !tag.kind ||
      tag.kind !== kindOf(feed)
    )
      return;
    const key = tag.kind + ':' + tag.dayIndex;
    if (keys.has(key)) hidden.add(index);
    else {
      keys.add(key);
      stacks.set(index, tag);
    }
  });
  if (keys.size)
    feeds.forEach((feed, index) => {
      if (stacks.has(index)) return;
      const kind = kindOf(feed);
      if (kind && keys.has(kind + ':' + dayForPost(Number(feed.timeStamp))))
        hidden.add(index);
    });
  return { stacks, hidden };
}

export function appendStackItems(current: StackFeed[], page: StackFeed[]) {
  const seen = new Set(current.map((row) => Number(row.feedId)));
  return [
    ...current,
    ...page.filter((row) => {
      const id = Number(row?.feedId);
      if (
        !row?.contentId ||
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        seen.has(id)
      )
        return false;
      seen.add(id);
      return true;
    })
  ];
}

export function groupStackItems(kind: DailyKind, rows: StackFeed[]) {
  const groups = new Map<number, StackFeed[]>();
  for (const row of rows) {
    const id = kind === 'bounty' ? Number(row.previewContent?.buildId || 0) : 0;
    const group = groups.get(id);
    if (group) group.push(row);
    else groups.set(id, [row]);
  }
  return [...groups.values()];
}
