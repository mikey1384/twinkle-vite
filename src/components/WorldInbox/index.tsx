import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { css } from '@emotion/css';
import { keyframes } from '@emotion/react';
import { useWorldJoin } from '~/components/useWorldJoin';
import LandTrade from '~/components/LandTrade';
import { useAppContext } from '~/contexts';
import { socket } from '~/constants/sockets/api';
import {
  CIEL_TWINKLE_ID,
  ZERO_TWINKLE_ID,
  cloudFrontURL
} from '~/constants/defaultValues';
import { Color } from '~/constants/css';
import { Z_INDEX } from '~/constants/zIndex';
import { APP_SHELL_KEYBOARD_INSET_STYLE } from '~/constants/appShell';
import useBlockedUsers from '~/helpers/hooks/useBlockedUsers';
import { modalStack } from '~/helpers/modalStack';
import {
  conversationLines,
  directHistory,
  directPartner,
  formatWorldInboxTime,
  resolveWorldInboxAvatarSrc,
  type Line,
  type Person
} from '~/helpers/worldInbox';

// Above the game iframe & fullscreenActivity layers (2_000_000 / 2_001_000),
// strictly below Modal stack (modalBase: 10_000_000) so coin confirmations,
// alerts, and trade modals always appear above the docked DM drawer.
const WORLD_INBOX_Z_INDEX = Z_INDEX.fullscreenActivityNested + 100;

const drawerEnter = keyframes`
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

const drawerClass = css`
  position: fixed;
  left: 12px;
  bottom: 58px;
  width: min(370px, calc(100vw - 24px));
  height: min(440px, 58dvh);
  max-height: calc(100dvh - 76px);
  z-index: ${WORLD_INBOX_Z_INDEX};
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  border-radius: 14px;
  background: rgba(11, 17, 30, 0.94);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(148, 163, 184, 0.24);
  box-shadow:
    0 18px 42px rgba(2, 6, 23, 0.6),
    0 4px 12px rgba(2, 6, 23, 0.36);
  color: #f8fafc;
  font-size: 14px;
  line-height: 1.4;
  animation: ${drawerEnter} 140ms ease-out;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }

  @media (max-width: 768px) {
    --tw-btn-h-sm: 44px;
    left: 8px;
    right: 8px;
    width: auto;
    bottom: calc(
      max(env(safe-area-inset-bottom, 0px), ${APP_SHELL_KEYBOARD_INSET_STYLE}) +
        8px
    );
    height: min(460px, 64dvh);
    max-height: calc(
      100dvh -
        max(
          env(safe-area-inset-bottom, 0px),
          ${APP_SHELL_KEYBOARD_INSET_STYLE}
        ) - 16px
    );
    border-radius: 16px;
  }

  .wi-header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px 8px 12px;
    background: rgba(15, 23, 42, 0.78);
    border-bottom: 1px solid rgba(148, 163, 184, 0.16);
    flex-shrink: 0;
    min-height: 46px;
  }

  .wi-title-group {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1;
    min-width: 0;
  }

  .wi-title-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: ${Color.skyBlue()};
    box-shadow: 0 0 8px ${Color.skyBlue(0.65)};
    flex-shrink: 0;
  }

  .wi-title {
    margin: 0;
    font-size: 14px;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: #f8fafc;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .wi-icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-width: 34px;
    min-height: 34px;
    padding: 0 8px;
    border-radius: 9px;
    border: 1px solid rgba(148, 163, 184, 0.22);
    background: rgba(30, 41, 59, 0.75);
    color: #e2e8f0;
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
    transition:
      background 120ms ease,
      border-color 120ms ease,
      color 120ms ease;
  }

  .wi-icon-btn:hover:not(:disabled) {
    background: rgba(51, 65, 85, 0.9);
    border-color: rgba(148, 163, 184, 0.42);
    color: #ffffff;
  }

  .wi-icon-btn:focus-visible {
    outline: 2px solid ${Color.skyBlue(0.85)};
    outline-offset: 1px;
  }

  .wi-icon-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .wi-close-btn {
    width: 34px;
    padding: 0;
    font-size: 20px;
    line-height: 1;
  }

  .wi-search-bar {
    padding: 8px 10px;
    border-bottom: 1px solid rgba(148, 163, 184, 0.12);
    background: rgba(15, 23, 42, 0.42);
    flex-shrink: 0;
  }

  .wi-input {
    width: 100%;
    min-width: 0;
    min-height: 36px;
    padding: 7px 11px;
    border-radius: 10px;
    border: 1px solid rgba(148, 163, 184, 0.26);
    background: rgba(15, 23, 42, 0.88);
    color: #f8fafc;
    font: inherit;
    font-size: 14px;
    line-height: 1.35;
    transition:
      border-color 120ms ease,
      box-shadow 120ms ease;
  }

  .wi-input::placeholder {
    color: #94a3b8;
  }

  .wi-input:focus {
    border-color: ${Color.skyBlue(0.85)};
    box-shadow: 0 0 0 2px ${Color.oceanBlue(0.28)};
    outline: none;
  }

  .wi-input:disabled {
    opacity: 0.55;
  }

  .wi-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: rgba(148, 163, 184, 0.35) transparent;
  }

  .wi-scroll::-webkit-scrollbar {
    width: 6px;
  }

  .wi-scroll::-webkit-scrollbar-track {
    background: transparent;
  }

  .wi-scroll::-webkit-scrollbar-thumb {
    background: rgba(148, 163, 184, 0.32);
    border-radius: 999px;
  }

  .wi-list {
    display: flex;
    flex-direction: column;
  }

  .wi-entry {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 50px;
    padding: 8px 12px;
    border: 0;
    border-bottom: 1px solid rgba(148, 163, 184, 0.1);
    background: transparent;
    color: #f8fafc;
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: background 120ms ease;
  }

  .wi-entry:hover {
    background: ${Color.oceanBlue(0.16)};
  }

  .wi-entry:focus-visible {
    outline: 2px solid ${Color.skyBlue(0.85)};
    outline-offset: -2px;
    background: ${Color.oceanBlue(0.18)};
  }

  .wi-entry-name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 14px;
    font-weight: 600;
    color: #f8fafc;
  }

  .wi-unread {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 22px;
    height: 20px;
    padding: 0 7px;
    border-radius: 999px;
    background: ${Color.darkOceanBlue()};
    color: #ffffff;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.01em;
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
  }

  .wi-entry-chevron {
    color: #94a3b8;
    font-size: 16px;
    line-height: 1;
    flex-shrink: 0;
  }

  .wi-avatar {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    overflow: hidden;
    flex-shrink: 0;
    background: linear-gradient(
      145deg,
      ${Color.darkOceanBlue(0.9)},
      rgba(30, 41, 59, 0.96)
    );
    border: 1px solid rgba(148, 163, 184, 0.28);
    color: #f8fafc;
    font-weight: 700;
    user-select: none;
  }

  .wi-avatar img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .wi-state {
    padding: 16px 14px;
    color: #cbd5e1;
    font-size: 13.5px;
    text-align: center;
  }

  .wi-state p {
    margin: 0;
  }

  .wi-action-row {
    padding: 8px 12px 12px;
    display: flex;
    justify-content: center;
  }

  .wi-action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    padding: 6px 14px;
    border-radius: 9px;
    border: 1px solid rgba(148, 163, 184, 0.26);
    background: rgba(30, 41, 59, 0.85);
    color: #e2e8f0;
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition:
      background 120ms ease,
      border-color 120ms ease;
  }

  .wi-action-btn:hover:not(:disabled) {
    background: rgba(51, 65, 85, 0.95);
    border-color: rgba(148, 163, 184, 0.44);
    color: #ffffff;
  }

  .wi-action-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .wi-feed-inner {
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .wi-msg {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    margin: 0;
  }

  .wi-msg.mine {
    align-items: flex-end;
  }

  .wi-bubble {
    max-width: 86%;
    margin: 0;
    padding: 8px 11px;
    border-radius: 14px 14px 14px 4px;
    background: rgba(30, 41, 59, 0.94);
    border: 1px solid rgba(148, 163, 184, 0.18);
    color: #f1f5f9;
    font-size: 13.5px;
    line-height: 1.42;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .wi-msg.mine .wi-bubble {
    border-radius: 14px 14px 4px 14px;
    background: ${Color.darkOceanBlue(0.96)};
    border-color: ${Color.lightBlue(0.28)};
    color: #ffffff;
  }

  .wi-time {
    font-size: 11px;
    color: #94a3b8;
    margin: 3px 4px 0;
  }

  .wi-land-trade-wrap {
    width: 100%;
    margin: 2px 0;
  }

  .wi-alert {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin: 0 10px 8px;
    padding: 8px 10px;
    border-radius: 10px;
    background: rgba(127, 29, 29, 0.42);
    border: 1px solid rgba(248, 113, 113, 0.42);
    color: #fecaca;
    font-size: 12.5px;
    flex-shrink: 0;
  }

  .wi-composer {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border-top: 1px solid rgba(148, 163, 184, 0.16);
    background: rgba(15, 23, 42, 0.8);
    flex-shrink: 0;
  }

  .wi-composer .wi-input {
    flex: 1;
  }

  .wi-send {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    padding: 0 14px;
    border-radius: 10px;
    border: 1px solid ${Color.lightBlue(0.28)};
    background: ${Color.darkOceanBlue()};
    color: #ffffff;
    font: inherit;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
    flex-shrink: 0;
    transition:
      background 120ms ease,
      opacity 120ms ease;
  }

  .wi-send:hover:not(:disabled) {
    background: ${Color.oceanBlue()};
  }

  .wi-send:focus-visible {
    outline: 2px solid ${Color.skyBlue(0.85)};
    outline-offset: 1px;
  }

  .wi-send:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  @media (max-width: 768px) {
    .wi-header {
      padding: 6px 8px 6px 12px;
      min-height: 54px;
    }

    .wi-icon-btn {
      min-width: 44px;
      min-height: 44px;
      padding: 0 10px;
    }

    .wi-close-btn {
      width: 44px;
      padding: 0;
    }

    .wi-input {
      min-height: 44px;
      font-size: 16px;
      padding: 9px 12px;
    }

    .wi-entry {
      min-height: 52px;
      padding: 8px 12px;
    }

    .wi-composer {
      align-items: stretch;
    }

    .wi-action-btn,
    .wi-send {
      min-height: 44px;
      padding: 0 16px;
    }

    .wi-send {
      min-width: 68px;
    }
  }
`;

function InboxAvatar({
  userId,
  username,
  profilePicUrl,
  size = 32
}: {
  userId: number;
  username: string;
  profilePicUrl?: string | null;
  size?: number;
}) {
  const cachedProfilePicUrl = useAppContext(
    (v) => v.user?.state?.userObj?.[userId]?.profilePicUrl
  );
  const src = resolveWorldInboxAvatarSrc(
    cachedProfilePicUrl || profilePicUrl,
    cloudFrontURL
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const initial = (username?.trim()?.[0] || '?').toUpperCase();

  return (
    <span
      className="wi-avatar"
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(12, Math.round(size * 0.44))
      }}
    >
      {src && !failed ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        initial
      )}
    </span>
  );
}

interface Props {
  viewerId: number;
  send: (
    id: number,
    text: string
  ) => Promise<{ channelId: number; messageId: number }>;
  onClose: () => void;
}

export default function WorldInbox({ viewerId, send, onClose }: Props) {
  const { blockedIds, status } = useBlockedUsers();
  const [partner, select] = useState<Person | null>(null);
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState<Person[]>([]);
  const [cursor, setCursor] = useState<{
    id: number;
    lastUpdated: number;
  } | null>(null);
  const [page, setPage] = useState<typeof cursor>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reload, refresh] = useState(0);
  const channels = useAppContext((v) => v.requestHelpers.loadMoreChannels);
  const search = useAppContext((v) => v.requestHelpers.searchUsers);
  const loaders = useRef({ channels, search });
  loaders.current = { channels, search };
  const drafts = useRef(new Map<number, string>());
  const drawerRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229) return;
      if (modalStack.getOpenCount() > 0) return;
      e.preventDefault();
      onCloseRef.current();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const allowed = (id: number) =>
    id > 0 &&
    id !== viewerId &&
    id !== Number(ZERO_TWINKLE_ID) &&
    id !== Number(CIEL_TWINKLE_ID) &&
    !blockedIds.has(id);

  // If the open DM partner is blocked (or otherwise disallowed), clear
  // `partner` state so the list/search/socket effect immediately resumes.
  useEffect(() => {
    if (!partner || status !== 'loaded') return;
    const isStillAllowed =
      partner.id > 0 &&
      partner.id !== viewerId &&
      partner.id !== Number(ZERO_TWINKLE_ID) &&
      partner.id !== Number(CIEL_TWINKLE_ID) &&
      !blockedIds.has(partner.id);
    if (!isStillAllowed) {
      setPage(null);
      select(null);
    }
  }, [partner, status, viewerId, blockedIds]);

  useEffect(() => {
    if (partner) return;
    let live = true;
    setLoading(true);
    setError(false);
    if (!page) setPeople([]);
    const timer = setTimeout(
      async () => {
        try {
          const needle = query.trim();
          const rows = needle
            ? await loaders.current.search(encodeURIComponent(needle))
            : await loaders.current.channels({
                type: 'home',
                currentChannelId: 0,
                lastId: page?.id || 0,
                lastUpdated: page?.lastUpdated || 0
              });
          if (!live) return;
          if (!Array.isArray(rows)) throw new Error();
          const next: Person[] = needle
            ? rows.map((u) => ({
                id: Number(u.id),
                username: u.username,
                profilePicUrl:
                  typeof u.profilePicUrl === 'string' && u.profilePicUrl.trim()
                    ? u.profilePicUrl.trim()
                    : null
              }))
            : rows
                .map((c) => directPartner(c, viewerId))
                .filter((p): p is Person => p !== null);
          setPeople((old) => [
            ...new Map(
              [...(page ? old : []), ...next].map((p) => [p.id, p])
            ).values()
          ]);
          setCursor(
            !needle && rows.length >= 20 ? rows[rows.length - 1] : null
          );
        } catch {
          if (live) setError(true);
        } finally {
          if (live) setLoading(false);
        }
      },
      query.trim() ? 250 : 0
    );
    function update(event: any) {
      if (
        !query &&
        (event?.channel?.twoPeople ||
          event?.members?.length === 2 ||
          event?.message?.members?.length === 2)
      ) {
        setPage(null);
        refresh((n) => n + 1);
      }
    }
    socket.on('new_message_received', update);
    socket.on('chat_invitation_received', update);
    return () => {
      live = false;
      clearTimeout(timer);
      socket.off('new_message_received', update);
      socket.off('chat_invitation_received', update);
    };
  }, [viewerId, query, partner, page, reload]);

  const entries = people.filter((p) => allowed(p.id));
  const activePartner =
    status === 'loaded' && partner && allowed(partner.id) ? partner : null;

  const drawer = (
    <div
      ref={drawerRef}
      className={drawerClass}
      role="dialog"
      aria-label={
        activePartner
          ? `Direct messages with ${activePartner.username}`
          : 'Direct messages'
      }
      data-world-inbox-drawer="true"
    >
      {status !== 'loaded' ? (
        <>
          <div className="wi-header">
            <div className="wi-title-group">
              <span className="wi-title-dot" aria-hidden="true" />
              <h2 className="wi-title">Direct messages</h2>
            </div>
            <button
              type="button"
              className="wi-icon-btn wi-close-btn"
              aria-label="Close direct messages"
              title="Close (Esc)"
              onClick={onClose}
            >
              ×
            </button>
          </div>
          <div className="wi-state">
            {status === 'error'
              ? 'Could not load your conversations.'
              : 'Loading…'}
          </div>
        </>
      ) : activePartner ? (
        <Thread
          key={activePartner.id}
          partner={activePartner}
          viewerId={viewerId}
          send={send}
          onClose={onClose}
          back={() => {
            setPage(null);
            select(null);
          }}
          drafts={drafts.current}
        />
      ) : (
        <>
          <div className="wi-header">
            <div className="wi-title-group">
              <span className="wi-title-dot" aria-hidden="true" />
              <h2 className="wi-title">Direct messages</h2>
            </div>
            <button
              type="button"
              className="wi-icon-btn wi-close-btn"
              aria-label="Close direct messages"
              title="Close (Esc)"
              onClick={onClose}
            >
              ×
            </button>
          </div>
          <div className="wi-search-bar">
            <input
              type="search"
              className="wi-input"
              aria-label="Find a member"
              placeholder="Find a member"
              value={query}
              onChange={(e) => {
                setPage(null);
                setQuery(e.target.value);
              }}
            />
          </div>
          <section className="wi-scroll wi-list" aria-label="Conversations">
            {entries.map((p) => (
              <button
                key={p.id}
                type="button"
                className="wi-entry"
                onClick={() => select(p)}
              >
                <InboxAvatar
                  userId={p.id}
                  username={p.username}
                  profilePicUrl={p.profilePicUrl}
                  size={34}
                />
                <span className="wi-entry-name">{p.username}</span>
                {!!p.unread && (
                  <small
                    className="wi-unread"
                    aria-label={`${p.unread} unread`}
                  >
                    {p.unread > 99 ? '99+' : p.unread}
                  </small>
                )}
                <span className="wi-entry-chevron" aria-hidden="true">
                  ›
                </span>
              </button>
            ))}
            {loading ? (
              <div className="wi-state">Loading…</div>
            ) : error ? (
              <div className="wi-action-row">
                <button
                  type="button"
                  className="wi-action-btn"
                  onClick={() => refresh((n) => n + 1)}
                >
                  Try again
                </button>
              </div>
            ) : (
              <>
                {!entries.length && (
                  <div className="wi-state">
                    <p>
                      {query
                        ? 'No matching members.'
                        : 'Search for someone to start a conversation.'}
                    </p>
                  </div>
                )}
                {cursor && (
                  <div className="wi-action-row">
                    <button
                      type="button"
                      className="wi-action-btn"
                      onClick={() => setPage(cursor)}
                    >
                      Older conversations
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}
    </div>
  );

  if (typeof document === 'undefined') return drawer;
  const portalTarget = document.getElementById('modal') || document.body;
  return createPortal(drawer, portalTarget);
}

function Thread({
  partner,
  viewerId,
  send,
  back,
  drafts,
  onClose
}: Props & { partner: Person; back: () => void; drafts: Map<number, string> }) {
  const lookup = useAppContext((v) => v.requestHelpers.loadDMChannel);
  const history = useAppContext((v) => v.requestHelpers.loadChatChannel);
  const loaders = useRef({ lookup, history });
  loaders.current = { lookup, history };
  const older = useAppContext((v) => v.requestHelpers.loadMoreChatMessages);
  const [text, setText] = useState(drafts.get(partner.id) || '');
  const [rows, setRows] = useState<Line[]>([]);
  const [channel, setChannel] = useState(partner.channelId || 0);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const feed = useRef<HTMLElement>(null);
  const feedContent = useRef<HTMLDivElement>(null);
  const end = useRef(true);
  const programmaticScroll = useRef(false);
  const active = useRef(false);
  const join = useWorldJoin(viewerId, partner.id, onClose);

  function scrollToEnd() {
    const f = feed.current;
    if (!f) return;
    const before = f.scrollTop;
    f.scrollTop = f.scrollHeight;
    if (Math.abs(f.scrollTop - before) >= 1) {
      programmaticScroll.current = true;
    }
  }

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  useEffect(() => {
    const contentEl = feedContent.current;
    if (!contentEl || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (end.current) {
        scrollToEnd();
      }
    });
    observer.observe(contentEl);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let current = true;
    async function load() {
      try {
        const id =
          channel ||
          Number(
            (await loaders.current.lookup({ recipient: { id: partner.id } }))
              ?.channelId || 0
          );
        if (!current) return;
        if (id && id !== channel) {
          setChannel(id);
          return;
        }
        const lines = id
          ? directHistory(
              await loaders.current.history({
                channelId: id,
                skipUpdateChannelId: true,
                hydrateMessages: true,
                fromWriter: true
              }),
              id,
              viewerId,
              partner.id
            )
          : [];
        if (!current) return;
        setRows(lines);
        setMore(lines.length >= 20);
        setReady(true);
      } catch {
        if (current) {
          setReady(false);
          setError('Could not load this conversation.');
        }
      }
    }
    void load();
    function update(e: any) {
      const id = Number(
        e?.channelId || e?.message?.channelId || e?.channel?.id
      );
      if (channel ? id === channel : Number(e?.message?.userId) === partner.id)
        setRefresh((n) => n + 1);
    }
    const names = [
      'new_message_received',
      'chat_invitation_received',
      'chat_message_edited',
      'chat_message_deleted'
    ];
    for (const name of names) socket.on(name, update);
    return () => {
      current = false;
      for (const name of names) socket.off(name, update);
    };
  }, [channel, refresh, viewerId, partner.id]);

  useEffect(() => {
    if (end.current) scrollToEnd();
  }, [rows]);

  return (
    <>
      <header className="wi-header">
        <button
          type="button"
          className="wi-icon-btn"
          aria-label="Back to conversations"
          onClick={back}
          disabled={busy}
        >
          ‹ Back
        </button>
        <div className="wi-title-group">
          <InboxAvatar
            userId={partner.id}
            username={partner.username}
            profilePicUrl={partner.profilePicUrl}
            size={26}
          />
          <h2 className="wi-title">{partner.username}</h2>
        </div>
        {join}
        <button
          type="button"
          className="wi-icon-btn wi-close-btn"
          aria-label="Close direct messages"
          title="Close (Esc)"
          onClick={onClose}
        >
          ×
        </button>
      </header>
      <section
        ref={feed}
        className="wi-scroll"
        onScroll={(e) => {
          const f = e.currentTarget;
          if (programmaticScroll.current) {
            programmaticScroll.current = false;
            end.current = true;
            return;
          }
          end.current = f.scrollHeight - f.scrollTop - f.clientHeight < 60;
        }}
      >
        <div ref={feedContent} className="wi-feed-inner">
          {!ready && !error && <div className="wi-state">Loading…</div>}
          {ready && !rows.length && (
            <div className="wi-state">
              <p>Start a private conversation with {partner.username}.</p>
            </div>
          )}
          {ready && more && (
            <div className="wi-action-row">
              <button
                type="button"
                className="wi-action-btn"
                disabled={busy}
                onClick={loadOlder}
              >
                Earlier messages
              </button>
            </div>
          )}
          {ready &&
            rows.map((m) =>
              m.rootType === 'landTrade' && m.isNotification ? (
                <div key={m.id} className="wi-land-trade-wrap">
                  <LandTrade messageId={m.id} channelId={channel} />
                </div>
              ) : (
                <article
                  key={m.id}
                  className={
                    Number(m.userId) === viewerId ? 'wi-msg mine' : 'wi-msg'
                  }
                >
                  <p className="wi-bubble">
                    {m.content ||
                      m.fileName ||
                      (m.transactionDetails
                        ? 'Trade in Chat'
                        : 'Attachment in Chat')}
                  </p>
                  <time className="wi-time">
                    {formatWorldInboxTime(m.timeStamp)}
                  </time>
                </article>
              )
            )}
        </div>
      </section>
      {error && (
        <div role="alert" className="wi-alert">
          <span>{error}</span>
          {!ready && (
            <button
              type="button"
              className="wi-action-btn"
              onClick={() => {
                setError('');
                setRefresh((n) => n + 1);
              }}
            >
              Retry
            </button>
          )}
        </div>
      )}
      <form className="wi-composer" onSubmit={post}>
        <input
          className="wi-input"
          aria-label={'Message ' + partner.username}
          placeholder="Private message"
          autoComplete="off"
          value={text}
          disabled={busy || !ready}
          onChange={(e) => {
            drafts.set(partner.id, e.target.value);
            setText(e.target.value);
          }}
        />
        <button
          type="submit"
          disabled={!ready || busy || !text.trim()}
          className="wi-send"
        >
          Send
        </button>
      </form>
    </>
  );

  async function post(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy || !text.trim()) return;
    setBusy(true);
    setError('');
    try {
      const result = await send(partner.id, text.trim());
      if (!result?.messageId || !result.channelId) throw new Error();
      drafts.delete(partner.id);
      if (!active.current) return;
      end.current = true;
      setText('');
      setChannel(result.channelId);
      setRefresh((n) => n + 1);
    } catch {
      setError(
        'Message could not be confirmed. Check the conversation before retrying.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function loadOlder() {
    if (!channel || busy || !rows.length) return;
    setBusy(true);
    try {
      const result = await older({
        channelId: channel,
        userId: viewerId,
        messageId: rows[0].id
      });
      if (Number(result.loadedChannelId) !== channel) throw new Error();
      const lines = conversationLines(
        Object.values(result.messagesObj),
        channel
      );
      end.current = false;
      setRows((current) => conversationLines([...lines, ...current], channel));
      setMore(lines.length >= 20);
    } catch {
      setError('Could not load earlier messages.');
    } finally {
      setBusy(false);
    }
  }
}
