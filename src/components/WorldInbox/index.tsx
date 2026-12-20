import { useWorldJoin } from '~/components/useWorldJoin';
import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import { useAppContext } from '~/contexts';
import { socket } from '~/constants/sockets/api';
import { CIEL_TWINKLE_ID, ZERO_TWINKLE_ID } from '~/constants/defaultValues';
import useBlockedUsers from '~/helpers/hooks/useBlockedUsers';
import {
  conversationLines,
  directHistory,
  directPartner,
  type Line,
  type Person
} from '~/helpers/worldInbox';
import LandTrade from '~/components/LandTrade';

const panel = css`
  height: min(50rem, 61dvh);
  display: flex;
  flex-direction: column;
  min-height: 0;
  font-size: 1.4rem;
  gap: 1rem;
  color: #213652;
  section {
    flex: 1;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
  }
  form,
  header {
    display: flex;
    align-items: center;
    gap: 0.8rem;
  }
  header b {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  input,
  button {
    border: 1px solid #cad6e6;
    border-radius: 1rem;
    padding: 1rem;
    font: inherit;
    min-height: 4.2rem;
  }
  input {
    flex: 1;
    min-width: 0;
    background: white;
    color: #182943;
    font-size: 1.6rem;
  }
  > input {
    flex: none;
  }
  button {
    background: #f1f6fc;
    color: #194373;
    font-weight: 600;
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.6;
  }
  button.entry {
    display: flex;
    align-items: center;
    gap: 1rem;
    width: 100%;
    text-align: left;
    background: white;
    border: 0;
    border-bottom: 1px solid #e6eef5;
  }
  button.entry:hover {
    background: #eef6ff;
  }
  .entry span {
    border-radius: 50%;
    width: 3.5rem;
    height: 3.5rem;
    display: grid;
    place-items: center;
    background: #e4f0ff;
  }
  .entry small,
  button.primary {
    background: #2456c0;
    color: white;
  }
  .entry small {
    border-radius: 1rem;
    margin-left: auto;
    padding: 0.2rem 0.7rem;
  }
  article {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    margin: 0.5rem 0;
  }
  article.mine {
    align-items: flex-end;
  }
  article p {
    max-width: 85%;
    padding: 0.9rem 1.2rem;
    border-radius: 1.4rem;
    background: #edf1f6;
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  article.mine p {
    background: #e0edff;
  }
  time {
    font-size: 1.1rem;
    color: #536582;
    margin: 0.3rem;
  }
  [role='alert'] {
    color: #a3332d;
  }
`;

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
  const allowed = (id: number) =>
    id > 0 &&
    id !== viewerId &&
    id !== Number(ZERO_TWINKLE_ID) &&
    id !== Number(CIEL_TWINKLE_ID) &&
    !blockedIds.has(id);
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
            ? rows.map((u) => ({ id: Number(u.id), username: u.username }))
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
  return (
    <Modal isOpen onClose={onClose} title="Direct messages" size="md">
      <div className={panel}>
        {status !== 'loaded' ? (
          <span>
            {status === 'error'
              ? 'Could not load your conversations.'
              : 'Loading…'}
          </span>
        ) : partner && allowed(partner.id) ? (
          <Thread
            key={partner.id}
            {...{ partner, viewerId, send, onClose }}
            back={() => {
              setPage(null);
              select(null);
            }}
            drafts={drafts.current}
          />
        ) : (
          <>
            <input
              type="search"
              aria-label="Find a member"
              placeholder="Find a member"
              value={query}
              onChange={(e) => {
                setPage(null);
                setQuery(e.target.value);
              }}
            />
            <section>
              {entries.map((p) => (
                <button key={p.id} className="entry" onClick={() => select(p)}>
                  <span>{p.username?.slice(0, 1)}</span>
                  {p.username}
                  {!!p.unread && <small>New</small>}
                </button>
              ))}
              {loading ? (
                <span>Loading…</span>
              ) : error ? (
                <button onClick={() => refresh((n) => n + 1)}>Try again</button>
              ) : (
                <>
                  {!entries.length && (
                    <p>
                      {query
                        ? 'No matching members.'
                        : 'Search for someone to start a conversation.'}
                    </p>
                  )}
                  {cursor && (
                    <button onClick={() => setPage(cursor)}>
                      Older conversations
                    </button>
                  )}
                </>
              )}
            </section>
          </>
        )}
      </div>
    </Modal>
  );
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
  const end = useRef(true);
  const active = useRef(false);
  const join = useWorldJoin(viewerId, partner.id, onClose);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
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
    if (end.current && feed.current)
      feed.current.scrollTop = feed.current.scrollHeight;
  }, [rows]);
  return (
    <>
      <header>
        <button onClick={back} disabled={busy}>
          ‹ Back
        </button>
        <b>{partner.username}</b>
        {join}
      </header>
      <section
        ref={feed}
        onScroll={(e) => {
          const f = e.currentTarget;
          end.current = f.scrollHeight - f.scrollTop - f.clientHeight < 60;
        }}
      >
        {!ready && !error && 'Loading…'}
        {ready && !rows.length && (
          <p>Start a private conversation with {partner.username}.</p>
        )}
        {ready && more && (
          <button disabled={busy} onClick={loadOlder}>
            Earlier messages
          </button>
        )}
        {ready &&
          rows.map((m) =>
            m.rootType === 'landTrade' && m.isNotification ? (
              <LandTrade key={m.id} messageId={m.id} channelId={channel} />
            ) : (
              <article
                key={m.id}
                className={Number(m.userId) === viewerId ? 'mine' : ''}
              >
                <p>
                  {m.content ||
                    m.fileName ||
                    (m.transactionDetails
                      ? 'Trade in Chat'
                      : 'Attachment in Chat')}
                </p>
                <time>{new Date(m.timeStamp * 1000).toLocaleString()}</time>
              </article>
            )
          )}
      </section>
      {error && (
        <div role="alert">
          {error}{' '}
          {!ready && (
            <button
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
      <form onSubmit={post}>
        <input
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
        <button disabled={!ready || busy || !text.trim()} className="primary">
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
