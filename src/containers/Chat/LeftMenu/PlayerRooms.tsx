import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { Color } from '~/constants/css';
import { socket } from '~/constants/sockets/api';
import { useAppContext, useChatContext } from '~/contexts';
import {
  filterUnjoinedPlayerRooms,
  type PlayerRoomSummary
} from '~/contexts/Chat/playerRooms';
import { isPlayerWorld } from '~/contexts/Chat/worldFrame';

// Auto-loads available Player Chat rooms and live-syncs joined status against
// canonical ChatContext so already-joined rooms never duplicate the channel
// list below or show stale "Join ..." labels.
export default function PlayerRooms({ userId }: { userId: number }) {
  const loadPlayerRooms = useAppContext((v) => v.requestHelpers.loadPlayerRooms);
  const homeChannelIds = useChatContext((v) => v.state.homeChannelIds);
  const favoriteChannelIds = useChatContext((v) => v.state.favoriteChannelIds);
  const channelsObj = useChatContext((v) => v.state.channelsObj);

  const [rooms, setRooms] = useState<PlayerRoomSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(false);

  const refresh = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    try {
      const data = await loadPlayerRooms(userId);
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      const valid = Array.isArray(data?.rooms)
        ? data.rooms.filter(
            (room: PlayerRoomSummary) =>
              room &&
              isPlayerWorld(room.world) &&
              Number.isSafeInteger(room.channelId) &&
              room.channelId > 0 &&
              Number.isSafeInteger(room.pathId) &&
              room.pathId > 0
          )
        : [];
      setRooms(valid);
      setFailed(false);
    } catch {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setFailed(true);
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [loadPlayerRooms, userId]);

  useEffect(() => {
    mountedRef.current = true;
    const invalidate = () => {
      requestIdRef.current += 1;
    };
    void refresh();
    const handleConnect = () => void refresh();
    socket.on('connect', handleConnect);
    return () => {
      mountedRef.current = false;
      invalidate();
      socket.off('connect', handleConnect);
    };
  }, [refresh]);

  // Re-sync with server whenever a known Player Chat room enters or leaves
  // the user's sidebar lists (e.g. after joining or leaving).
  const membershipSignature = useMemo(() => {
    if (!rooms?.length) return '';
    return rooms
      .map((room) => {
        const inHome = homeChannelIds.includes(room.channelId) ? '1' : '0';
        const inFav = favoriteChannelIds.includes(room.channelId) ? '1' : '0';
        const ch = channelsObj?.[room.channelId];
        const loaded = ch?.loaded ? '1' : '0';
        return `${room.channelId}:${inHome}${inFav}${loaded}`;
      })
      .join('|');
  }, [channelsObj, favoriteChannelIds, homeChannelIds, rooms]);

  const prevSignatureRef = useRef('');
  useEffect(() => {
    if (!membershipSignature) return;
    if (
      prevSignatureRef.current &&
      prevSignatureRef.current !== membershipSignature
    ) {
      void refresh();
    }
    prevSignatureRef.current = membershipSignature;
  }, [membershipSignature, refresh]);

  const unjoinedRooms = useMemo(() => {
    if (!rooms) return [];
    return filterUnjoinedPlayerRooms({
      rooms,
      userId,
      homeChannelIds,
      favoriteChannelIds,
      channelsObj
    });
  }, [channelsObj, favoriteChannelIds, homeChannelIds, rooms, userId]);

  if (failed && !rooms?.length) {
    return (
      <section aria-label="Player Chat" className={discoverySectionClass}>
        <div className="player-chat-heading">Player Chat</div>
        <div className="player-chat-error">
          <span role="status">Player Chat is unavailable.</span>
          <button type="button" disabled={loading} onClick={() => void refresh()}>
            Try again
          </button>
        </div>
      </section>
    );
  }

  // Zero wasted sidebar space once every available Player Chat room is joined
  // (joined rooms already live directly in the channel list below).
  if (unjoinedRooms.length === 0) {
    return null;
  }

  return (
    <section aria-label="Player Chat" className={discoverySectionClass}>
      <div className="player-chat-heading">Player Chat</div>
      <div className="player-chat-list">
        {unjoinedRooms.map((room) => (
          <Link
            key={room.world}
            to={`/chat/${room.pathId}`}
            className="player-chat-join-row"
            title={`Join ${room.name}`}
          >
            <span className="player-chat-world-icon" aria-hidden="true">
              <Icon icon={room.world === 'firestar' ? 'cubes' : 'globe'} />
            </span>
            <span className="player-chat-join-label">Join {room.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

const discoverySectionClass = css`
  width: 100%;
  padding: 0.65rem 0.85rem 0.75rem;
  border-bottom: 1px solid var(--ui-border, ${Color.borderGray(0.55)});
  color: var(--tw-ink, ${Color.black()});

  .player-chat-heading {
    margin-bottom: 0.45rem;
    padding: 0 0.2rem;
    font-size: 1.15rem;
    font-weight: 700;
    letter-spacing: 0.02em;
    color: var(--tw-muted, ${Color.darkGray()});
  }

  .player-chat-list {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .player-chat-join-row {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    min-height: 3.6rem;
    padding: 0.6rem 0.85rem;
    border-radius: 8px;
    border: 1px solid var(--tw-line, ${Color.borderGray(0.65)});
    background: var(--tw-surface, ${Color.white()});
    color: var(--tw-ink, ${Color.black()});
    font-size: 1.3rem;
    font-weight: 600;
    line-height: 1.3;
    text-decoration: none;
    transition: background 0.15s ease, border-color 0.15s ease;
    &:focus-visible {
      outline: 2px solid ${Color.logoBlue()};
      outline-offset: 2px;
    }
    @media (hover: hover) and (pointer: fine) {
      &:hover {
        background: ${Color.highlightGray(0.7)};
        border-color: ${Color.logoBlue(0.55)};
      }
    }
    @media (pointer: coarse) {
      min-height: 44px;
    }
  }

  .player-chat-world-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.2rem;
    height: 2.2rem;
    flex: 0 0 auto;
    border-radius: 6px;
    background: ${Color.logoBlue(0.1)};
    color: ${Color.logoBlue()};
    font-size: 1.2rem;
  }

  .player-chat-join-label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .player-chat-error {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.5rem;
    padding: 0.25rem 0.2rem;
    font-size: 1.25rem;
    color: var(--tw-muted, ${Color.darkGray()});
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 3.6rem;
      padding: 0.55rem 1.05rem;
      border-radius: 8px;
      border: 1px solid var(--tw-line, ${Color.borderGray()});
      background: var(--tw-surface, ${Color.white()});
      color: var(--tw-ink, ${Color.blackGray()});
      font: inherit;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease;
      &:focus-visible {
        outline: 2px solid ${Color.logoBlue()};
        outline-offset: 2px;
      }
      @media (hover: hover) and (pointer: fine) {
        &:hover:not(:disabled) {
          background: ${Color.highlightGray()};
        }
      }
      @media (pointer: coarse) {
        min-height: 44px;
      }
    }
  }
`;
