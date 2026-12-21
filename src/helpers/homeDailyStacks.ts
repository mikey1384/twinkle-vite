import { siteDayIndex } from './siteDay';

export type DailyKind = 'today' | 'reading' | 'bounty';

export interface DailyStack {
  kind: DailyKind;
  dayIndex: number;
  count: number;
}

export type StackFeed = Record<string, any>;

export const dayForPost = (seconds: number) => siteDayIndex(seconds * 1000);

// Release groups use the app's publication day in Korea, independent of
// the UTC day used for completion stacks and the viewer's local time.
const releaseDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'Asia/Seoul'
});

export function getHomeAppUpdateLabel(feed: StackFeed) {
  if (feed.contentType !== 'build') return;
  const count = Number(feed.appUpdateCount);
  if (!Number.isSafeInteger(count) || count < 1) return;
  const label = `${count} ${count === 1 ? 'update' : 'updates'}`;
  if (!feed.feedActivityType) return `${label} on launch day`;
  if (feed.feedActivityType !== 'buildUpdate') return;
  const date = new Date(Number(feed.timeStamp) * 1000);
  return date.getTime() > 0 ? `${label} on ${releaseDate.format(date)}` : label;
}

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

// The server applies the minimum before pagination. Validate the marker's
// shape here and use its day to match older rows retained across a refresh.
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
      tag.count <= 0 ||
      !Number.isSafeInteger(tag.dayIndex) ||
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
