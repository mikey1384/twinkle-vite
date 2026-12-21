import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Modal from '~/components/Modal';
import ModalFooter from '~/components/Modal/Footer';
import { useAppContext } from '~/contexts';
import { playerHistoryPage } from '~/contexts/Chat/playerHistory';
import type { PlayerWorld } from '~/contexts/Chat/worldFrame';
import {
  GENERAL_CHAT_ID,
  subscribeGeneralChatFeed,
  WORLD_ORIGIN_BUILD_ID
} from '~/helpers/generalChatFeed';
import useBlockedUsers from '~/helpers/hooks/useBlockedUsers';
import { socket } from '~/constants/sockets/api';
import { Color } from '~/constants/css';
import WorldOriginBanner from '../Message/MessageBody/WorldOriginBanner';

type Page = ReturnType<typeof playerHistoryPage>;

export default function PlayerHistoryModal({
  userId, world, channelId, onClose
}: {
  userId: number;
  world: PlayerWorld;
  channelId: number;
  onClose: () => void;
}) {
  const load = useAppContext((v) => v.requestHelpers.loadPlayerHistory);
  const { blockedIds } = useBlockedUsers();
  const body = useRef<HTMLDivElement>(null);
  // Keep only cursors for navigation. Going back rechecks the original
  // sources and permissions instead of displaying a cached page.
  const [trail, setTrail] = useState<string[]>([]);
  const before = trail.at(-1);
  const [retry, setRetry] = useState(0);
  const [snapshot, setSnapshot] = useState<{
    cursor?: string;
    blocked: ReadonlySet<number>;
    page: Page | null;
  }>();
  const page = snapshot && snapshot.cursor === before && snapshot.blocked === blockedIds
    ? snapshot.page
    : undefined;

  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [before]);

  useEffect(() => {
    let revision = 0;
    let generalIds: Set<string> | undefined;
    async function read(clear: boolean) {
      const request = ++revision;
      if (clear || document.hidden) setSnapshot(undefined);
      if (document.hidden) return;
      try {
        const data = await load(userId, world, before);
        if (request !== revision) return;
        const next = playerHistoryPage(data, world, channelId, blockedIds);
        generalIds = new Set(next.messages
          .filter((row) => row.kind === 'general')
          .map((row) => row.sourceId));
        setSnapshot({ cursor: before, blocked: blockedIds, page: next });
      } catch {
        if (request === revision)
          setSnapshot({ cursor: before, blocked: blockedIds, page: null });
      }
    }
    const refresh = () => void read(true);
    const clear = () => {
      revision++;
      setSnapshot(undefined);
    };
    const unsubscribe = subscribeGeneralChatFeed((event) => {
      if ((event.type === 'delete' || event.type === 'edit') &&
          event.subchannelId === 0 &&
          (!generalIds || generalIds.has(String(event.messageId)))) refresh();
    });
    refresh();
    const timer = window.setInterval(() => void read(false), 30000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    socket.on('disconnect', clear);
    socket.on('connect', refresh);
    return () => {
      revision++;
      unsubscribe();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
      socket.off('disconnect', clear);
      socket.off('connect', refresh);
    };
  }, [before, blockedIds, channelId, load, retry, userId, world]);

  return (
    <Modal isOpen title="Earlier messages" modalKey="PlayerHistory" bodyRef={body} onClose={onClose}>
      <div className={panel}>
        {!page?.messages.length && (
          <p role="status">
            {page === undefined
              ? 'Loading messages…'
              : page === null
                ? 'Earlier messages are unavailable.'
                : page.before ? 'No messages on this page.' : 'No earlier messages here.'}
          </p>
        )}
        {page?.messages.map((row) => (
          <article key={row.key}>
            <header>
              <strong>{row.username}</strong>
              <span className="source">{row.kind === 'general' ? 'General' : 'Firestar'}</span>
              <time>{new Date(row.timeStamp * 1000).toLocaleString()}</time>
            </header>
            <WorldOriginBanner
              settings={{ worldOrigin: {
                buildId: WORLD_ORIGIN_BUILD_ID,
                landmarkId: row.landmarkId,
                landmarkLabel: row.landmarkLabel,
                frame: row.frame
              } }}
              messageId={row.frame ? Number(row.sourceId) : undefined}
              channelId={row.kind === 'general' ? GENERAL_CHAT_ID : channelId}
              senderUserId={row.userId}
              myId={userId}
            />
            <p>{row.content}</p>
          </article>
        ))}
      </div>
      <ModalFooter
        start={
          <>
            <Button variant="ghost" style={{ borderRadius: '8px' }} onClick={onClose}>
              Close
            </Button>
            <Button
              variant="soft"
              style={{ borderRadius: '8px' }}
              onClick={() => setRetry((n) => n + 1)}
            >
              {page === null ? 'Try again' : 'Refresh'}
            </Button>
          </>
        }
        end={
          <>
            {trail.length > 0 && (
              <Button
                variant="soft"
                style={{ borderRadius: '8px' }}
                onClick={() => setTrail((old) => old.slice(0, -1))}
              >
                Newer
              </Button>
            )}
            {page?.before && (
              <Button
                style={{ borderRadius: '8px' }}
                onClick={() => setTrail([...trail, page.before!])}
              >
                Older
              </Button>
            )}
          </>
        }
      />
    </Modal>
  );
}

const panel = css`
  width: 100%;
  min-width: 0;
  overflow-wrap: anywhere;
  article { padding: 1.4rem 0; }
  article + article { border-top: 1px solid var(--tw-line, ${Color.borderGray(0.6)}); }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35rem 0.7rem;
    margin-bottom: 0.6rem;
    font-size: 1.25rem;
    color: var(--tw-muted, ${Color.darkGray()});
  }
  .source {
    display: inline-flex;
    align-items: center;
    padding: 0.1rem 0.55rem;
    border-radius: 6px;
    border: 1px solid var(--tw-line, ${Color.borderGray(0.75)});
    background: var(--tw-surface-2, ${Color.whiteGray()});
    font-size: 1.15rem;
    font-weight: 600;
    color: var(--tw-muted, ${Color.darkerGray()});
  }
  strong { font-size: 1.5rem; color: var(--tw-ink, ${Color.black()}); }
  time { margin-left: auto; }
  p { margin: 0.5rem 0; line-height: 1.5; white-space: pre-wrap; color: var(--tw-ink, ${Color.black()}); }
`;
