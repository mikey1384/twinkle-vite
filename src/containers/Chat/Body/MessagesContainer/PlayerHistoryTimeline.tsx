import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import moment from 'moment';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import ProfilePic from '~/components/ProfilePic';
import UsernameText from '~/components/Texts/UsernameText';
import { Color, mobileMaxWidth } from '~/constants/css';
import { socket } from '~/constants/sockets/api';
import { useAppContext } from '~/contexts';
import {
  isPlayerHistoryAccessError,
  loadPlayerHistorySlice,
  mergeHeadPlayerHistoryRefresh,
  mergePlayerHistoryPages,
  reloadPlayerHistoryCursors,
  toChronologicalHistory,
  type EarlierMessage
} from '~/contexts/Chat/playerHistory';
import {
  collectAtlasRegionOptions,
  matchesPlayerRegionFilter,
  PLAYER_WORLD_LABELS,
  playerRegionLabel,
  type PlayerRegionOption
} from '~/contexts/Chat/playerRooms';
import type { PlayerWorld } from '~/contexts/Chat/worldFrame';
import {
  GENERAL_CHAT_ID,
  subscribeGeneralChatFeed,
  WORLD_ORIGIN_BUILD_ID
} from '~/helpers/generalChatFeed';
import useBlockedUsers from '~/helpers/hooks/useBlockedUsers';
import WorldOriginBanner from '../../Message/MessageBody/WorldOriginBanner';
import { MessageStyle } from '../../Styles';
import { chatAuthorClass } from '../../typography';

interface HistoryState {
  status: 'loading' | 'ready' | 'error';
  messages: EarlierMessage[];
  nextCursor: string | null;
  pagesLoaded: number;
}

const initialHistoryState: HistoryState = {
  status: 'loading',
  messages: [],
  nextCursor: null,
  pagesLoaded: 0
};

const revokedHistoryState: HistoryState = {
  status: 'error',
  messages: [],
  nextCursor: null,
  pagesLoaded: 0
};

const BACKGROUND_POLL_INTERVAL_MS = 120_000;

export default function PlayerHistoryTimeline({
  userId,
  world,
  channelId,
  hasLiveMessages,
  selectedRegion = '',
  onClearRegionFilter,
  onObservedRegionsChange
}: {
  userId: number;
  world: PlayerWorld;
  channelId: number;
  hasLiveMessages: boolean;
  selectedRegion?: string;
  onClearRegionFilter?: () => void;
  onObservedRegionsChange?: (regions: PlayerRegionOption[]) => void;
}) {
  const loadPlayerHistory = useAppContext(
    (v) => v.requestHelpers.loadPlayerHistory
  );
  const { blockedIds } = useBlockedUsers();
  const [state, setState] = useState<HistoryState>(initialHistoryState);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const revisionRef = useRef(0);
  const loadMoreRequestIdRef = useRef(0);
  const initialSlicePagesRef = useRef(1);
  const headKeysRef = useRef<Set<string>>(new Set());
  const headNextCursorRef = useRef<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const loadingMoreRef = useRef(false);

  const loadPage = useCallback(
    (before?: string) => loadPlayerHistory(userId, world, before),
    [loadPlayerHistory, userId, world]
  );

  useEffect(() => {
    let active = true;
    loadingMoreRef.current = false;
    setLoadingMore(false);
    setLoadMoreError(false);

    const bumpRevision = () => {
      revisionRef.current += 1;
      return revisionRef.current;
    };

    const resetInFlightLoadMore = () => {
      loadMoreRequestIdRef.current += 1;
      loadingMoreRef.current = false;
      setLoadingMore(false);
    };

    async function loadInitial() {
      const requestId = bumpRevision();
      setState(initialHistoryState);
      if (document.hidden) return;
      try {
        const slice = await loadPlayerHistorySlice({
          loadPage,
          world,
          channelId,
          blocked: blockedIds
        });
        if (!active || requestId !== revisionRef.current) return;
        initialSlicePagesRef.current = Math.max(1, slice.cursorsUsed.length);
        headKeysRef.current = new Set(slice.messages.map((m) => m.key));
        headNextCursorRef.current = slice.nextCursor;
        setState({
          status: 'ready',
          messages: slice.messages,
          nextCursor: slice.nextCursor,
          pagesLoaded: slice.cursorsUsed.length
        });
      } catch {
        if (!active || requestId !== revisionRef.current) return;
        setState(revokedHistoryState);
      }
    }

    async function refreshLoadedPages(options?: { headOnly?: boolean }) {
      if (document.hidden || loadingMoreRef.current) return;
      const current = stateRef.current;
      if (current.status === 'loading' && current.pagesLoaded === 0) {
        return loadInitial();
      }
      const requestId = bumpRevision();
      try {
        if (options?.headOnly && current.pagesLoaded > initialSlicePagesRef.current) {
          const reloadedHead = await reloadPlayerHistoryCursors({
            loadPage,
            pageCount: initialSlicePagesRef.current,
            world,
            channelId,
            blocked: blockedIds
          });
          if (!active || requestId !== revisionRef.current) return;
          const prevHeadKeys = headKeysRef.current;
          const prevHeadNextCursor = headNextCursorRef.current;
          const merged = mergeHeadPlayerHistoryRefresh({
            prevMessages: stateRef.current.messages,
            prevHeadKeys,
            prevHeadNextCursor,
            headMessages: reloadedHead.messages,
            headNextCursor: reloadedHead.nextCursor,
            blocked: blockedIds
          });
          headKeysRef.current = merged.nextHeadKeys;
          headNextCursorRef.current = merged.nextHeadNextCursor;
          setState((prev) => ({
            ...prev,
            status: 'ready',
            messages: merged.messages
          }));
          return;
        }
        const reloaded = await reloadPlayerHistoryCursors({
          loadPage,
          pageCount: Math.max(1, current.pagesLoaded),
          headPageCount: initialSlicePagesRef.current,
          world,
          channelId,
          blocked: blockedIds
        });
        if (!active || requestId !== revisionRef.current) return;
        headKeysRef.current = new Set(reloaded.headMessages.map((m) => m.key));
        headNextCursorRef.current = reloaded.headNextCursor;
        setState({
          status: 'ready',
          messages: reloaded.messages,
          nextCursor: reloaded.nextCursor,
          pagesLoaded: reloaded.pagesLoaded
        });
      } catch (error) {
        if (!active || requestId !== revisionRef.current) return;
        if (
          isPlayerHistoryAccessError(error) ||
          stateRef.current.messages.length === 0
        ) {
          setState(revokedHistoryState);
        }
      }
    }

    const handleVisibilityOrOnline = () => {
      if (!document.hidden) void refreshLoadedPages();
    };
    const handleReconnect = () => {
      void refreshLoadedPages();
    };
    const handleDisconnect = () => {
      bumpRevision();
      resetInFlightLoadMore();
    };
    const unsubscribe = subscribeGeneralChatFeed((event) => {
      if (
        (event.type === 'delete' || event.type === 'edit') &&
        event.subchannelId === 0
      ) {
        const loaded = stateRef.current.messages;
        if (
          loaded.some(
            (row) =>
              row.kind === 'general' &&
              row.sourceId === String(event.messageId)
          )
        ) {
          void refreshLoadedPages();
        }
      }
    });

    void loadInitial();
    const timer = window.setInterval(() => {
      if (active && stateRef.current.status === 'ready') {
        void refreshLoadedPages({
          headOnly:
            stateRef.current.pagesLoaded > initialSlicePagesRef.current
        });
      }
    }, BACKGROUND_POLL_INTERVAL_MS);
    document.addEventListener('visibilitychange', handleVisibilityOrOnline);
    window.addEventListener('online', handleVisibilityOrOnline);
    socket.on('connect', handleReconnect);
    socket.on('disconnect', handleDisconnect);

    return () => {
      active = false;
      bumpRevision();
      resetInFlightLoadMore();
      unsubscribe();
      window.clearInterval(timer);
      document.removeEventListener(
        'visibilitychange',
        handleVisibilityOrOnline
      );
      window.removeEventListener('online', handleVisibilityOrOnline);
      socket.off('connect', handleReconnect);
      socket.off('disconnect', handleDisconnect);
    };
  }, [blockedIds, channelId, loadPage, retryCount, world]);

  const handleLoadEarlier = useCallback(async () => {
    const cursor = stateRef.current.nextCursor;
    if (!cursor || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(false);
    const loadMoreId = ++loadMoreRequestIdRef.current;
    try {
      const slice = await loadPlayerHistorySlice({
        loadPage,
        startCursor: cursor,
        world,
        channelId,
        blocked: blockedIds
      });
      if (loadMoreId !== loadMoreRequestIdRef.current) return;
      setState((prev) => ({
        status: 'ready',
        messages: mergePlayerHistoryPages(
          [prev.messages, slice.messages],
          blockedIds
        ),
        nextCursor: slice.nextCursor,
        pagesLoaded: prev.pagesLoaded + slice.cursorsUsed.length
      }));
    } catch (error) {
      if (loadMoreId !== loadMoreRequestIdRef.current) return;
      if (isPlayerHistoryAccessError(error)) {
        setState(revokedHistoryState);
      } else {
        setLoadMoreError(true);
      }
    } finally {
      if (loadMoreId === loadMoreRequestIdRef.current) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [blockedIds, channelId, loadPage, world]);

  const unblockedMessages = useMemo(
    () => state.messages.filter((row) => !blockedIds.has(row.userId)),
    [blockedIds, state.messages]
  );

  useEffect(() => {
    if (world !== 'atlas' || !onObservedRegionsChange) return;
    onObservedRegionsChange(collectAtlasRegionOptions(unblockedMessages));
  }, [onObservedRegionsChange, unblockedMessages, world]);

  const chronologicalMessages = useMemo(() => {
    const matching = selectedRegion
      ? unblockedMessages.filter((row) =>
          matchesPlayerRegionFilter(row.landmarkId, selectedRegion)
        )
      : unblockedMessages;
    return toChronologicalHistory(matching);
  }, [selectedRegion, unblockedMessages]);

  const worldLabel = PLAYER_WORLD_LABELS[world];
  const activeRegionLabel = selectedRegion
    ? playerRegionLabel(world, selectedRegion)
    : '';

  return (
    <section
      aria-label={`Earlier messages from ${worldLabel}`}
      data-testid="player-history-timeline"
      className={timelineClass}
    >
      <div className="history-top-controls">
        {state.status === 'loading' && chronologicalMessages.length === 0 ? (
          <div className="history-status" role="status">
            <Icon icon="clock-rotate-left" />
            <span>Loading earlier messages…</span>
          </div>
        ) : state.status === 'error' && chronologicalMessages.length === 0 ? (
          <div className="history-status error" role="status">
            <span>Earlier messages are unavailable.</span>
            <button
              type="button"
              className="history-action-btn"
              onClick={() => setRetryCount((n) => n + 1)}
            >
              Try again
            </button>
          </div>
        ) : state.nextCursor ? (
          <div className="history-load-more-wrap">
            <button
              type="button"
              className="history-action-btn"
              disabled={loadingMore}
              onClick={handleLoadEarlier}
            >
              <Icon icon="clock-rotate-left" />
              <span>
                {loadingMore
                  ? 'Loading earlier messages…'
                  : 'Load earlier messages'}
              </span>
            </button>
            {loadMoreError && (
              <span className="history-inline-error" role="status">
                Could not load earlier messages. Try again.
              </span>
            )}
          </div>
        ) : chronologicalMessages.length > 0 ? (
          <p className="history-start-note">
            Beginning of earlier messages from{' '}
            {activeRegionLabel || worldLabel}
          </p>
        ) : !hasLiveMessages && !selectedRegion ? (
          <p className="history-start-note" role="status">
            No messages yet in {worldLabel}. Say hello to start the
            conversation!
          </p>
        ) : null}

        {selectedRegion &&
        state.status === 'ready' &&
        chronologicalMessages.length === 0 &&
        !hasLiveMessages ? (
          <div className="history-status" role="status">
            <span>No messages in {activeRegionLabel}.</span>
            {onClearRegionFilter ? (
              <button
                type="button"
                className="history-action-btn"
                onClick={onClearRegionFilter}
              >
                Show all regions
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {chronologicalMessages.map((row) => {
        const displayedTimeStamp = moment.unix(row.timeStamp).format('lll');
        const sourceLabel = row.kind === 'general' ? 'General' : worldLabel;
        return (
          <article
            key={row.key}
            data-player-history-key={row.key}
            aria-label={`Earlier message from ${row.username}`}
            className={historyRowClass}
          >
            <div className={MessageStyle.container}>
              <div className={MessageStyle.profilePic}>
                <ProfilePic
                  style={{ width: '100%' }}
                  userId={row.userId}
                  profilePicUrl={row.profilePicUrl || ''}
                />
              </div>
              <div className={MessageStyle.content}>
                <div className={MessageStyle.authorRow}>
                  <UsernameText
                    className={chatAuthorClass}
                    color="#334155"
                    textStyle={{ fontWeight: 600 }}
                    user={{
                      id: row.userId,
                      username: row.username
                    }}
                  />
                  <span className="history-source-badge">{sourceLabel}</span>
                  <span className={MessageStyle.timeStamp}>
                    {displayedTimeStamp}
                  </span>
                </div>
                <WorldOriginBanner
                  settings={{
                    worldOrigin: {
                      buildId: WORLD_ORIGIN_BUILD_ID,
                      landmarkId: row.landmarkId,
                      landmarkLabel: row.landmarkLabel,
                      frame: row.frame
                    }
                  }}
                  messageId={row.frame ? Number(row.sourceId) : undefined}
                  channelId={
                    row.kind === 'general' ? GENERAL_CHAT_ID : channelId
                  }
                  atlasChannelId={channelId}
                  playerWorld={world}
                  senderUserId={row.userId}
                  myId={userId}
                />
                <div className={MessageStyle.messageWrapper}>
                  <div
                    className={MessageStyle.messageSurface}
                    data-message-surface={
                      row.userId === userId ? 'own' : undefined
                    }
                  >
                    <p className="history-message-text">{row.content}</p>
                  </div>
                </div>
              </div>
            </div>
          </article>
        );
      })}

      {chronologicalMessages.length > 0 && (
        <div className="history-divider" role="separator">
          <span>
            {hasLiveMessages
              ? 'Live Player Chat starts here'
              : `Earlier messages from ${activeRegionLabel || worldLabel}`}
          </span>
        </div>
      )}
    </section>
  );
}

const timelineClass = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  padding-top: 1.6rem;

  .history-top-controls {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
    padding: 0.8rem 1.2rem 1.2rem;
    overflow-anchor: none;
  }

  .history-load-more-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
  }

  .history-status {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 0.7rem;
    padding: 0.8rem 1.2rem;
    border-radius: 8px;
    border: 1px solid var(--tw-line, ${Color.borderGray(0.65)});
    background: var(--tw-surface-2, ${Color.whiteGray()});
    color: var(--tw-muted, ${Color.darkerGray()});
    font-size: max(13px, 1.3rem);
    font-weight: 500;
  }

  .history-action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
    min-height: 3.6rem;
    padding: 0.65rem 1.3rem;
    border-radius: 8px;
    border: 1px solid var(--tw-line, ${Color.borderGray(0.85)});
    background: var(--tw-surface, ${Color.white()});
    color: var(--tw-ink, ${Color.blackGray()});
    font: inherit;
    font-size: max(13px, 1.3rem);
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease;
    &:disabled {
      opacity: 0.65;
      cursor: default;
    }
    &:focus-visible {
      outline: 2px solid ${Color.logoBlue()};
      outline-offset: 2px;
    }
    @media (hover: hover) and (pointer: fine) {
      &:hover:not(:disabled) {
        background: ${Color.highlightGray(0.75)};
        border-color: ${Color.logoBlue(0.55)};
      }
    }
    @media (pointer: coarse) {
      min-height: 44px;
    }
  }

  .history-inline-error {
    font-size: max(12px, 1.2rem);
    color: var(--tw-muted, ${Color.darkerGray()});
  }

  .history-start-note {
    margin: 0.2rem 0 0.4rem;
    font-size: max(12px, 1.25rem);
    color: var(--tw-muted, ${Color.darkGray()});
    text-align: center;
  }

  .history-divider {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin: 1rem 1.4rem 0.8rem;
    color: var(--tw-muted, ${Color.darkGray()});
    font-size: max(12px, 1.2rem);
    font-weight: 600;
    &::before,
    &::after {
      content: '';
      flex: 1 1 0;
      height: 1px;
      background: var(--tw-line, ${Color.borderGray(0.6)});
    }
    span {
      white-space: nowrap;
    }
  }
`;

const historyRowClass = css`
  width: 100%;
  display: block;

  .history-source-badge {
    display: inline-flex;
    align-items: center;
    padding: 0.1rem 0.55rem;
    border-radius: 6px;
    border: 1px solid var(--tw-line, ${Color.borderGray(0.75)});
    background: var(--tw-surface-2, ${Color.whiteGray()});
    color: var(--tw-ink, ${Color.blackGray()});
    font-size: max(11px, 1.1rem);
    font-weight: 600;
    line-height: 1.3;
  }

  .history-message-text {
    margin: 0;
    line-height: 1.5;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    color: var(--tw-ink, ${Color.black()});
    font-size: 1.45rem;
    @media (max-width: ${mobileMaxWidth}) {
      font-size: 1.4rem;
    }
  }
`;
