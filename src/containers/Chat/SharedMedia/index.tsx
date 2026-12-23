import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '~/components/Icon';
import { Color } from '~/constants/css';
import { useAppContext } from '~/contexts';
import useBlockedUsers from '~/helpers/hooks/useBlockedUsers';
import { useChatPins } from '../Pins/context';
import Panel from './Panel';
import Browser from './Browser';
import AttachmentDialog from './AttachmentDialog';
import useSharedMedia from './useSharedMedia';
import {
  sharedAttachmentPath,
  type SharedAttachment,
  type SharedMediaKind
} from '~/helpers/chatSharedMedia';

function showInChat(
  pins: NonNullable<ReturnType<typeof useChatPins>>,
  item: SharedAttachment
) {
  if (item.game?.fromHistory)
    pins.openPlayerHistory(item.id, item.game.historyBefore ?? null);
  else void pins.jump(item.id);
}

export default function SharedMedia({
  channelId,
  channelPath,
  currentTopic,
  compact = false,
  gameRoom = false
}: {
  channelId: number;
  channelPath: string;
  channelName?: string;
  currentTopic?: { id: number; title: string };
  compact?: boolean;
  // Asks for the pictures of the game that people sent with their messages.
  gameRoom?: boolean;
}) {
  const readItem = useAppContext(
    (v) => v.requestHelpers.loadChatSharedMediaItem
  );
  const pins = useChatPins();
  const navigate = useNavigate();
  const location = useLocation();
  const pendingJump = useRef<{ item: SharedAttachment; path: string } | null>(
    null
  );
  const [shown, setShown] = useState(false);
  const [kind, setKind] = useState<SharedMediaKind>('all');
  const [topicId, setTopicId] = useState(0);
  const [selected, setSelected] = useState<SharedAttachment | null>(null);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [action, setAction] = useState('');
  const [error, setError] = useState('');
  const media = useSharedMedia(
    { channelId, kind, topicId, ...(gameRoom && { games: true as const }) },
    { enabled: !compact || shown || Boolean(selected) }
  );
  const { blockedIds } = useBlockedUsers();
  const page = useMemo(
    () => ({
      ...media.page,
      items: media.page.items.filter(
        (item) => !item.game || !blockedIds.has(item.userId)
      )
    }),
    [blockedIds, media.page]
  );
  const actionRequest = useRef(0);
  const actionVisibility = useRef<{
    item: SharedAttachment;
    version: string;
  } | null>(null);
  const busy = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    resetAction();
  }, [kind, topicId]);
  useEffect(() => {
    const active = actionVisibility.current;
    if (active && active.version !== media.getVersion(active.item)) resetAction();
    // The revision announces canonical visibility changes; the active item's
    // version distinguishes its deletion from an unrelated text message.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [media.revision]);
  useEffect(() => {
    setTopicId(0);
  }, [currentTopic?.id]);

  useEffect(() => {
    const pending = pendingJump.current;
    if (!pending) return;
    if (location.pathname !== pending.path) {
      pendingJump.current = null;
      return;
    }
    // Let normal routing align the header and reply destination before
    // opening older history. The existing composer keeps the draft.
    if (
      pins?.snapshot?.channelId === channelId &&
      pins.snapshot.topicId === pending.item.topicId &&
      pins.snapshot.subchannelId === pending.item.subchannelId
    ) {
      pendingJump.current = null;
      showInChat(pins, pending.item);
    }
  }, [location.pathname, pins, channelId]);

  return (
    <>
      {compact ? (
        <div
          className={css`
            width: 100%;
            padding: 0 1rem 0.9rem;
          `}
        >
          <button
            type="button"
            onClick={() => open('all')}
            aria-label="Open shared photos and files"
            className={css`
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 0.6rem;
              width: 100%;
              min-height: 3.6rem;
              padding: 0.65rem 0.95rem;
              border-radius: 8px;
              border: 1px solid var(--tw-line, ${Color.borderGray(0.7)});
              background: var(--tw-surface, ${Color.white()});
              color: var(--tw-ink, ${Color.blackGray()});
              font: inherit;
              font-size: 1.25rem;
              font-weight: 600;
              cursor: pointer;
              transition: background 0.15s ease, border-color 0.15s ease;
              .compact-media-label {
                display: inline-flex;
                align-items: center;
                gap: 0.55rem;
                min-width: 0;
                > span {
                  white-space: nowrap;
                  overflow: hidden;
                  text-overflow: ellipsis;
                }
              }
              &:focus-visible {
                outline: 2px solid ${Color.logoBlue()};
                outline-offset: 2px;
              }
              @media (hover: hover) and (pointer: fine) {
                &:hover {
                  background: ${Color.highlightGray(0.7)};
                  border-color: ${Color.logoBlue(0.5)};
                }
              }
              @media (pointer: coarse) {
                min-height: 44px;
              }
            `}
          >
            <span className="compact-media-label">
              <Icon icon="images" />
              <span>Photos &amp; files</span>
            </span>
            <Icon icon="chevron-right" />
          </button>
        </div>
      ) : (
        <Panel
          items={page.items}
          loading={media.loading}
          error={media.error}
          onSelect={select}
          onOpen={open}
          autoFill={!shown && !selected}
          nextCursor={page.nextCursor}
          onNeedMore={media.loadMore}
        />
      )}
      {error && !shown && !selected && (
        <p
          role="alert"
          className={css`
            margin: 8px;
            font-size: 1.1rem;
            color: #a33f39;
          `}
        >
          {error}
        </p>
      )}
      {shown && (
        <Browser
          page={page}
          loading={media.loading}
          error={error || media.error}
          kind={kind}
          topicId={topicId}
          currentTopic={currentTopic?.id ? currentTopic : undefined}
          pendingId={pendingId}
          onKind={setKind}
          onTopic={setTopicId}
          onSelect={select}
          onClose={close}
          onMore={media.loadMore}
          onRetry={() => {
            setError('');
            void media.refresh();
          }}
        />
      )}
      {selected && (
        <AttachmentDialog
          item={selected}
          action={action}
          error={error}
          onClose={() => {
            actionRequest.current++;
            busy.current = false;
            setSelected(null);
            setAction('');
            setError('');
          }}
          onDownload={() => runAction('download')}
          onJump={pins ? () => runAction('jump') : undefined}
        />
      )}
    </>
  );

  function resetAction() {
    actionRequest.current++;
    actionVisibility.current = null;
    busy.current = false;
    setSelected(null);
    setPendingId(null);
    setAction('');
    setError('');
  }
  function open(nextKind: SharedMediaKind) {
    pendingJump.current = null;
    setError('');
    setKind(nextKind);
    setShown(true);
    if (media.error) void media.refresh();
  }
  function close() {
    actionRequest.current++;
    busy.current = false;
    setShown(false);
    setKind('all');
    setTopicId(0);
    setError('');
    setPendingId(null);
    setAction('');
  }
  async function select(item: SharedAttachment) {
    if (busy.current) return;
    busy.current = true;
    const version = ++actionRequest.current;
    const mediaVersion = media.getVersion(item);
    actionVisibility.current = { item, version: mediaVersion };
    setPendingId(item.id);
    setError('');
    try {
      const fresh = await readItem({ channelId, messageId: item.id });
      if (
        !mounted.current ||
        version !== actionRequest.current ||
        mediaVersion !== media.getVersion(item)
      )
        return;
      setSelected(fresh);
    } catch {
      if (mounted.current && version === actionRequest.current)
        setError('Couldn’t open this attachment. It may have been removed.');
    } finally {
      if (mounted.current && version === actionRequest.current) {
        busy.current = false;
        setPendingId(null);
      }
    }
  }
  async function runAction(nextAction: 'download' | 'jump') {
    if (!selected || busy.current) return;
    busy.current = true;
    const version = ++actionRequest.current;
    const mediaVersion = media.getVersion(selected);
    actionVisibility.current = { item: selected, version: mediaVersion };
    setAction(nextAction);
    setError('');
    try {
      const fresh = await readItem({
        channelId,
        messageId: selected.id,
        download: nextAction === 'download'
      });
      if (
        !mounted.current ||
        version !== actionRequest.current ||
        mediaVersion !== media.getVersion(selected)
      )
        return;
      if (nextAction === 'download') {
        if (!fresh.downloadUrl) throw new Error('No download URL');
        const link = document.createElement('a');
        link.href = fresh.downloadUrl;
        link.download = fresh.name;
        document.body.appendChild(link);
        link.click();
        link.remove();
      } else if (pins) {
        const path = sharedAttachmentPath(channelPath, fresh);
        if (!path)
          throw new Error('The original conversation is no longer available');
        setSelected(null);
        close();
        if (
          location.pathname === path &&
          pins.snapshot?.topicId === fresh.topicId &&
          pins.snapshot?.subchannelId === fresh.subchannelId
        ) {
          showInChat(pins, fresh);
        } else {
          pendingJump.current = { item: fresh, path };
          navigate(path);
        }
      }
    } catch {
      if (mounted.current && version === actionRequest.current)
        setError(
          'Couldn’t open this attachment. It may have been removed. Please try again.'
        );
    } finally {
      if (mounted.current && version === actionRequest.current) {
        busy.current = false;
        setAction('');
      }
    }
  }
}
