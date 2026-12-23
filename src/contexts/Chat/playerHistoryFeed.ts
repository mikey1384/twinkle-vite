import {
  isPlayerHistoryAccessError,
  loadPlayerHistorySlice,
  mergePlayerHistoryPages,
  refreshPlayerHistory,
  type EarlierMessage
} from './playerHistory';
import type { PlayerWorld } from './worldFrame';

export interface PlayerHistoryState {
  status: 'loading' | 'ready' | 'error';
  // Newest first.
  messages: EarlierMessage[];
  nextCursor: string | null;
  loadingMore: boolean;
  loadMoreError: boolean;
}

export const loadingPlayerHistory: PlayerHistoryState = {
  status: 'loading',
  messages: [],
  nextCursor: null,
  loadingMore: false,
  loadMoreError: false
};

type Reach = 'newest' | 'oldest';

// The loaded part of one room's game messages, for one account. It runs one
// request at a time. Only the latest one may change the state, and a refresh
// asked for in the meantime runs after it, so a slow reply never replaces
// newer data and never brings back a deleted message.
export function createPlayerHistoryFeed({
  loadPage,
  world,
  channelId,
  getBlocked,
  onChange
}: {
  loadPage: (before?: string) => Promise<any>;
  world: PlayerWorld;
  channelId: number;
  getBlocked: () => ReadonlySet<number>;
  onChange: (state: PlayerHistoryState) => void;
}) {
  let state = loadingPlayerHistory;
  let latest = 0;
  let stopped = false;
  let running: 'first' | 'older' | Reach | null = null;
  let waiting: Reach | null = null;
  const changed = new Set<string>();

  return { refresh, reread, loadEarlier, retry, stop };

  function refresh(reach: Reach): void {
    if (stopped) return;
    if (running) wait(reach);
    // Once it has failed, or access is gone, only coming back tries again.
    else if (state.status === 'error' && reach === 'newest') return;
    else if (state.status !== 'ready') loadFirst();
    else {
      const { messages, nextCursor } = state;
      void run(reach, (source) =>
        refreshPlayerHistory({ ...source, messages, nextCursor, reach })
      );
    }
  }

  // A message was edited or deleted. A page on its way may hold it as it was.
  function reread(key: string) {
    if (isLoaded(key)) refresh('oldest');
    else if (running) changed.add(key);
  }

  function isLoaded(key: string) {
    return state.messages.some((row) => row.key === key);
  }

  function loadEarlier() {
    const { messages, nextCursor } = state;
    if (stopped || !nextCursor || running === 'first' || running === 'older')
      return;
    // The reader's own request goes first. The refresh runs again after it.
    if (running) wait(running);
    set({ loadingMore: true, loadMoreError: false });
    void run('older', async (source) => {
      const older = await loadPlayerHistorySlice({
        ...source,
        startCursor: nextCursor
      });
      return {
        messages: mergePlayerHistoryPages([messages, older.messages]),
        nextCursor: older.nextCursor
      };
    });
  }

  // The rest of the chat stays on screen while a failed first page is retried.
  function retry() {
    if (stopped || running) return;
    set({ loadingMore: true });
    loadFirst();
  }

  function stop() {
    stopped = true;
    latest += 1;
  }

  function loadFirst() {
    void run('first', async (source) => {
      const { messages, nextCursor } = await loadPlayerHistorySlice(source);
      return { status: 'ready', messages, nextCursor };
    });
  }

  async function run(
    kind: NonNullable<typeof running>,
    load: (
      source: ReturnType<typeof createSource>
    ) => Promise<Partial<PlayerHistoryState>>
  ) {
    const request = ++latest;
    running = kind;
    let result: Partial<PlayerHistoryState>;
    try {
      result = await load(createSource(request));
    } catch (error) {
      result =
        kind === 'first' || isPlayerHistoryAccessError(error)
          ? { ...loadingPlayerHistory, status: 'error' }
          : { loadMoreError: kind === 'older' };
    }
    if (request !== latest) return;
    running = null;
    set({ ...result, loadingMore: false });
    if ([...changed].some(isLoaded)) wait('oldest');
    changed.clear();
    if (!waiting) return;
    const reach = waiting;
    waiting = null;
    refresh(reach);
  }

  function wait(reach: Reach) {
    if (waiting !== 'oldest') waiting = reach;
  }

  function createSource(request: number) {
    return {
      // A request that was replaced does not go on to its next page.
      loadPage: (before?: string) =>
        request === latest
          ? loadPage(before)
          : Promise.reject(new Error('Replaced by a newer request')),
      world,
      channelId,
      blocked: getBlocked()
    };
  }

  function set(change: Partial<PlayerHistoryState>) {
    state = { ...state, ...change };
    onChange(state);
  }
}
