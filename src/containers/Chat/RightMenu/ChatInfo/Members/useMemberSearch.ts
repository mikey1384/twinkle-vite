import { useEffect, useRef, useState } from 'react';
import { useAppContext } from '~/contexts';

interface Member {
  id: number;
  username?: string;
  realName?: string;
  profilePicUrl?: string;
  lastActive?: number;
}

interface SearchResult {
  key: string;
  members: Member[];
  nextOffset: number | null;
  failed: boolean;
}

interface MoreRequest {
  key: string;
  offset: number;
  failed: boolean;
}

const SEARCH_DELAY_MS = 350;

// People already in the list match at once. When the server has looked through
// the whole group, its answer takes over: closest names first, page by page.
export default function useMemberSearch(channelId: number, members: Member[]) {
  const searchChannelMembers = useAppContext(
    (v) => v.requestHelpers.searchChannelMembers
  );
  const [query, setQuery] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [more, setMore] = useState<MoreRequest | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const text = query.trim();
  const key = `${channelId}:${attempt}:${text}`;

  // A newer search, clearing the box and leaving the group all cancel whatever
  // was still being asked for.
  useEffect(() => {
    if (!text) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    const timer = setTimeout(async () => {
      try {
        const page = await loadPage(0, controller.signal);
        if (controller.signal.aborted) return;
        setResult({ key, ...page, failed: false });
      } catch {
        if (controller.signal.aborted) return;
        setResult({ key, members: [], nextOffset: null, failed: true });
      }
    }, SEARCH_DELAY_MS);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
    // The request helper is stable and intentionally omitted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const answer = result?.key === key ? result : null;
  const answered = Boolean(answer && !answer.failed);
  const wanted = text.toLowerCase();
  const found =
    answer && !answer.failed
      ? answer.members
      : members.filter((member) =>
          member?.username?.toLowerCase().includes(wanted)
        );
  const currentMore =
    answered && more?.key === key && more.offset === answer?.nextOffset
      ? more
      : null;

  return {
    query,
    setQuery,
    text,
    found,
    searching: Boolean(text) && !answer,
    failed: Boolean(answer?.failed),
    loadMoreShown: answered && answer?.nextOffset !== null,
    loadingMore: Boolean(currentMore && !currentMore.failed),
    loadMoreFailed: Boolean(currentMore?.failed),
    loadMore: handleLoadMore,
    retry: () => setAttempt((value) => value + 1)
  };

  async function loadPage(offset: number, signal: AbortSignal) {
    const data = await searchChannelMembers({
      channelId,
      searchText: text,
      offset,
      signal
    });
    // A server from before ranked pages answers with everyone it found.
    if (Array.isArray(data)) return { members: data, nextOffset: null };
    if (!Array.isArray(data?.members)) throw new Error('Invalid member search');
    return {
      members: data.members as Member[],
      nextOffset: (data.nextOffset ?? null) as number | null
    };
  }

  async function handleLoadMore() {
    const controller = controllerRef.current;
    const offset = answer?.nextOffset;
    if (offset == null || !controller || controller.signal.aborted) return;
    if (currentMore && !currentMore.failed) return;
    setMore({ key, offset, failed: false });
    try {
      const page = await loadPage(offset, controller.signal);
      if (controller.signal.aborted) return;
      setResult((current) => {
        if (current?.key !== key || current.nextOffset !== offset) {
          return current;
        }
        const shown = new Set(current.members.map(({ id }) => Number(id)));
        return {
          ...current,
          members: current.members.concat(
            page.members.filter(({ id }) => !shown.has(Number(id)))
          ),
          nextOffset: page.nextOffset
        };
      });
    } catch {
      if (controller.signal.aborted) return;
      setMore({ key, offset, failed: true });
    }
  }
}
