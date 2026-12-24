import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import Channel from './Channel';
import Icon from '~/components/Icon';
import { Color } from '~/constants/css';
import { useAppContext, useChatContext } from '~/contexts';
import { getLumineListCursor, type LumineChatKind } from '~/contexts/Chat/lumineChats';
import { channelHasCanonicalUnread } from '~/helpers/chatUnreadProjection';
import useLumineChats from '../hooks/useLumineChats';
import type { PlayerRoomsState } from '../hooks/usePlayerRooms';

const SECTIONS: {
  kind: LumineChatKind;
  title: string;
  icon: string;
  color: string;
}[] = [
  { kind: 'player', title: 'Player chats', icon: 'play', color: '#047857' },
  { kind: 'team', title: 'App teams', icon: 'sparkles', color: '#4338ca' },
  { kind: 'movie', title: 'Movie teams', icon: 'film', color: '#a3004b' }
];
const SHORT_LIST_LENGTH = 5;
const FOLDED_KEY = 'lumineChatFolded';

export default function LumineChannels({
  currentPathId,
  playerRooms
}: {
  currentPathId?: string | number;
  playerRooms: PlayerRoomsState;
}) {
  const { groups, unjoinedRooms, roomsFailed } = useLumineChats(playerRooms);
  const loadMoreChannels = useAppContext(
    (v) => v.requestHelpers.loadMoreChannels
  );
  const chatType = useChatContext((v) => v.state.chatType);
  const channelsObj = useChatContext((v) => v.state.channelsObj);
  const customChannelNames = useChatContext((v) => v.state.customChannelNames);
  const lumineChannelIds = useChatContext((v) => v.state.lumineChannelIds);
  const lumineLoadMore = useChatContext((v) => v.state.lumineLoadMore);
  const selectedChannelId = useChatContext((v) => v.state.selectedChannelId);
  const onLoadMoreChannels = useChatContext(
    (v) => v.actions.onLoadMoreChannels
  );
  const [folded, setFolded] = useState<Record<string, boolean>>(readFolded);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [loadingKind, setLoadingKind] = useState<LumineChatKind | null>(null);
  const loadingRef = useRef(false);

  return (
    <>
      {SECTIONS.map(({ kind, title, icon, color }) => {
        const channels = groups[kind];
        const isPlayer = kind === 'player';
        if (
          !channels.length &&
          !(isPlayer && (unjoinedRooms.length || roomsFailed))
        ) {
          return null;
        }
        const isFolded = !!folded[kind];
        const isExpanded = !!expanded[kind];
        const hasMore = !!lumineLoadMore?.[kind];
        // the open chat always keeps its row, even far down the list
        const shown = isFolded
          ? []
          : isExpanded
            ? channels
            : channels.filter(
                ({ id }, index) =>
                  index < SHORT_LIST_LENGTH ||
                  (!chatType && id === selectedChannelId)
              );
        const hiddenUnread = channels.some(
          (channel) =>
            !shown.includes(channel) && channelHasCanonicalUnread(channel)
        );
        const listId = `lumine-chats-${kind}`;
        return (
          <section key={kind} aria-label={title}>
            <button
              type="button"
              className={headingClass}
              style={{ color }}
              aria-expanded={!isFolded}
              aria-controls={listId}
              onClick={() => toggleFolded(kind)}
            >
              <Icon icon={icon} />
              <span className="title">{title}</span>
              {isFolded && hiddenUnread && <UnreadDot />}
              <Icon
                className="chevron"
                icon={isFolded ? 'chevron-right' : 'chevron-down'}
              />
            </button>
            <div id={listId} hidden={isFolded}>
              {shown.map((channel) => (
                <Channel
                  key={channel.id}
                  channel={channel}
                  currentPathId={currentPathId}
                  customChannelNames={customChannelNames}
                  chatType={chatType}
                  selectedChannelId={selectedChannelId}
                  isKindShown={false}
                />
              ))}
              {isPlayer &&
                unjoinedRooms.map((room) => (
                  <Link
                    key={room.world}
                    to={`/chat/${room.pathId}`}
                    className={joinRowClass}
                    title={`Join ${room.name}`}
                  >
                    <span className="tile" aria-hidden="true">
                      <Icon icon={room.world === 'firestar' ? 'cubes' : 'globe'} />
                    </span>
                    <span className="name">{room.name}</span>
                    <span className="join">Join</span>
                  </Link>
                ))}
              {isPlayer && roomsFailed && (
                <div className={failedClass}>
                  <span role="status">Player chats didn’t load.</span>
                  <button
                    type="button"
                    disabled={playerRooms.loading}
                    onClick={() => void playerRooms.refresh()}
                  >
                    Try again
                  </button>
                </div>
              )}
              {isExpanded && hasMore && (
                <button
                  type="button"
                  className={moreClass}
                  disabled={loadingKind === kind}
                  onClick={() => void loadMore(kind)}
                >
                  {loadingKind === kind ? 'Loading…' : 'Load more'}
                </button>
              )}
              {(channels.length > SHORT_LIST_LENGTH || hasMore) && (
                <button
                  type="button"
                  className={moreClass}
                  onClick={() =>
                    setExpanded((prev) => ({ ...prev, [kind]: !prev[kind] }))
                  }
                >
                  {isExpanded
                    ? 'Show fewer'
                    : `Show all ${channels.length}${hasMore ? '+' : ''}`}
                  {!isExpanded && hiddenUnread && <UnreadDot />}
                </button>
              )}
            </div>
          </section>
        );
      })}
    </>
  );

  function toggleFolded(kind: LumineChatKind) {
    const next = { ...folded, [kind]: !folded[kind] };
    setFolded(next);
    try {
      localStorage.setItem(FOLDED_KEY, JSON.stringify(next));
    } catch {
      // the fold still works for this visit
    }
  }

  async function loadMore(kind: LumineChatKind) {
    if (loadingRef.current) return;
    const cursor = getLumineListCursor({
      channelIds: lumineChannelIds?.[kind] || [],
      channelsObj
    });
    if (!cursor) return;
    loadingRef.current = true;
    setLoadingKind(kind);
    try {
      const type = `lumine_${kind}`;
      const channels = await loadMoreChannels({
        type,
        ...cursor,
        currentChannelId: selectedChannelId
      });
      onLoadMoreChannels({ type, channels });
    } catch (error) {
      console.error('Failed to load more Lumine chats:', error);
    } finally {
      loadingRef.current = false;
      setLoadingKind(null);
    }
  }
}

function UnreadDot() {
  return <span className="dot" role="img" aria-label="Unread messages" />;
}

function readFolded(): Record<string, boolean> {
  try {
    const value = JSON.parse(localStorage.getItem(FOLDED_KEY) || '{}');
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

const dotStyles = `
  .dot {
    width: 9px;
    height: 9px;
    flex: none;
    border-radius: 50%;
    background: ${Color.logoBlue()};
  }
`;

const headingClass = css`
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 0.7rem;
  width: 100%;
  min-height: 36px;
  padding: 0.7rem 1rem;
  border: 0;
  border-top: 1px solid var(--ui-border-strong);
  background: #f8fafc;
  font-family: inherit;
  font-size: 1.25rem;
  font-weight: 800;
  text-align: left;
  cursor: pointer;
  .title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chevron {
    font-size: 1.1rem;
    color: #64748b;
  }
  ${dotStyles}
  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: -2px;
  }
  @media (pointer: coarse) {
    min-height: 44px;
  }
`;

const joinRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  min-height: 48px;
  padding: 0.6rem 1rem;
  color: #334155;
  font-size: 1.4rem;
  text-decoration: none;
  .tile {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    flex: none;
    border-radius: 8px;
    border: 1px dashed #22a06b;
    color: #047857;
  }
  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
  }
  .join {
    flex: none;
    padding: 0.3rem 0.9rem;
    border-radius: 8px;
    background: #ecfdf5;
    border: 1px solid #a7f3d0;
    color: #047857;
    font-weight: 800;
    font-size: 1.2rem;
  }
  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: -2px;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: ${Color.highlightGray(0.7)};
      text-decoration: none;
    }
  }
`;

const moreClass = css`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  width: 100%;
  min-height: 40px;
  border: 0;
  background: transparent;
  color: #4338ca;
  font-family: inherit;
  font-size: 1.3rem;
  font-weight: 700;
  cursor: pointer;
  ${dotStyles}
  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: -2px;
  }
  @media (pointer: coarse) {
    min-height: 44px;
  }
`;

const failedClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
  padding: 0.8rem 1rem;
  font-size: 1.3rem;
  color: ${Color.darkGray()};
  button {
    min-height: 36px;
    padding: 0.4rem 1rem;
    border-radius: 8px;
    border: 1px solid var(--ui-border-strong);
    background: ${Color.white()};
    font: inherit;
    font-weight: 700;
    cursor: pointer;
    @media (pointer: coarse) {
      min-height: 44px;
    }
  }
`;
