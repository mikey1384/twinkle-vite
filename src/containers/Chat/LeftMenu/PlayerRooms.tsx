import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import { Color } from '~/constants/css';
import { useAppContext } from '~/contexts';
import { isPlayerWorld, type PlayerWorld } from '~/contexts/Chat/worldFrame';

interface Room {
  world: PlayerWorld;
  pathId: number;
  name: string;
  isMember: boolean;
}

// Resolve only on demand. The normal Chat route owns membership, history,
// notifications and Back. An unavailable room never redirects to General.
export default function PlayerRooms({ userId }: { userId: number }) {
  const loadPlayerRooms = useAppContext((v) => v.requestHelpers.loadPlayerRooms);
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [loading, setLoading] = useState(false);

  return (
    <details
      className={css`
        width: 100%;
        padding: 0.45rem 0.8rem 0.55rem;
        border-bottom: 1px solid var(--ui-border, ${Color.borderGray(0.55)});
        font-size: 1.3rem;
        overflow-wrap: anywhere;
        color: var(--tw-ink, ${Color.black()});
        summary {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          min-height: 3.6rem;
          padding: 0.6rem 0.8rem;
          border-radius: 8px;
          font-weight: 700;
          color: var(--tw-ink, ${Color.blackGray()});
          cursor: pointer;
          list-style-position: inside;
          transition: background 0.15s ease;
        }
        a {
          display: flex;
          align-items: center;
          min-height: 3.8rem;
          padding: 0.7rem 0.9rem;
          margin-top: 0.35rem;
          border-radius: 8px;
          border: 1px solid var(--tw-line, ${Color.borderGray(0.65)});
          background: var(--tw-surface, ${Color.white()});
          color: var(--tw-ink, ${Color.black()});
          font-weight: 600;
          line-height: 1.3;
          text-decoration: none;
          transition: background 0.15s ease, border-color 0.15s ease;
        }
        .status {
          display: block;
          padding: 0.5rem 0.8rem;
          color: var(--tw-muted, ${Color.darkGray()});
        }
        .empty {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 0.45rem;
          padding: 0.5rem 0.8rem;
        }
        button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 3.6rem;
          padding: 0.6rem 1.1rem;
          border-radius: 8px;
          border: 1px solid var(--tw-line, ${Color.borderGray()});
          background: var(--tw-surface-2, ${Color.whiteGray()});
          color: var(--tw-ink, ${Color.blackGray()});
          font: inherit;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.15s ease;
        }
        summary:focus-visible,
        a:focus-visible,
        button:focus-visible {
          outline: 2px solid ${Color.logoBlue()};
          outline-offset: 2px;
        }
        @media (hover: hover) and (pointer: fine) {
          summary:hover {
            background: ${Color.highlightGray(0.75)};
          }
          a:hover {
            background: ${Color.highlightGray(0.7)};
            border-color: ${Color.logoBlue(0.55)};
          }
          button:hover {
            background: ${Color.highlightGray()};
          }
        }
        @media (pointer: coarse) {
          summary,
          a,
          button {
            min-height: 44px;
          }
        }
      `}
      onToggle={(event) => {
        if (event.currentTarget.open) void refresh();
      }}
    >
      <summary>Player Chat</summary>
      {loading ? (
        <span className="status" role="status">Loading rooms…</span>
      ) : rooms?.length ? (
        rooms.map((room) => (
          <Link key={room.world} to={`/chat/${room.pathId}`}>
            {room.isMember ? 'Open' : 'Join'} {room.name}
          </Link>
        ))
      ) : (
        <div className="empty">
          <span role="status">Player Chat is unavailable.</span>
          <button type="button" onClick={refresh}>Try again</button>
        </div>
      )}
    </details>
  );

  async function refresh() {
    if (loading) return;
    setLoading(true);
    try {
      const data = await loadPlayerRooms(userId);
      setRooms(data.rooms.filter((room: Room) =>
        isPlayerWorld(room.world) && Number.isSafeInteger(room.pathId) && room.pathId > 0
      ));
    } catch {
      setRooms(null);
    } finally {
      setLoading(false);
    }
  }
}
