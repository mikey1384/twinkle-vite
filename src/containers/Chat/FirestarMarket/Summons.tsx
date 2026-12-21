import React, { useEffect, useState, useRef } from 'react';
import { css } from '@emotion/css';
import { useAppContext, useChatContext } from '~/contexts';
import { getViewerAICardOffer } from '~/helpers/aiCardCanonicalUpdates';
import useBlockedUsers from '~/helpers/hooks/useBlockedUsers';
import WorldTradeModalHost, {
  type WorldTradeModalRequest
} from '../../Build/PreviewPanel/WorldTradeModalHost';
import { ownedCard, type Scope } from './market';

interface Summon {
  cardId: number;
  kind: 'guardian' | 'npc';
  name: string;
  word: string;
  imageUrl: string | null;
}
interface Player { id: number; username: string }

export default function Summons({ userId, channelId }: Scope) {
  const request = useAppContext((v) => v.requestHelpers.requestFirestarMarket);
  const search = useAppContext((v) => v.requestHelpers.searchChannelMembers);
  const loadDM = useAppContext((v) => v.requestHelpers.loadDMChannel);
  const loadCard = useAppContext((v) => v.requestHelpers.loadAICard);
  const updateCard = useChatContext((v) => v.actions.onUpdateAICard);
  const blocked = useBlockedUsers();
  const [summons, setSummons] = useState<Summon[]>([]);
  const [cursor, setCursor] = useState<{ assetId: number } | null>(null);
  const [picked, setPicked] = useState<Summon>();
  const [text, setText] = useState('');
  const [people, setPeople] = useState<Player[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [trade, setTrade] = useState<WorldTradeModalRequest | null>(null);
  const live = useRef(false);
  const [retry, setRetry] = useState(0);
  const [page, setPage] = useState<{ assetId: number } | null>(null);

  useEffect(() => {
    live.current = true;
    setBusy(true);
    let cancelled = false;
    request(userId, channelId, 'summons', { cursor: page })
      .then((data: { summons: Summon[]; cursor: { assetId: number } | null }) => {
        if (cancelled) return;
        setSummons((old) => (page ? [...old, ...data.summons] : data.summons));
        setCursor(data.cursor);
        setMessage('');
      })
      .catch((e: Error) => {
        if (!cancelled) setMessage(e.message);
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
      live.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelId, userId, retry, page]);

  useEffect(() => {
    let cancelled = false;
    const query = text.trim();
    if (!picked || query.length < 2) return;
    const timer = setTimeout(async () => {
      try {
        const result = await search({
          channelId,
          searchText: encodeURIComponent(query)
        });
        if (cancelled) return;
        const players = result.filter(
          (p: Player) =>
            Number.isSafeInteger(p.id) &&
            p.id > 0 &&
            p.id !== userId &&
            p.username
        );
        setPeople(players);
        setMessage(players.length ? '' : 'No matching players.');
      } catch {
        if (!cancelled) setMessage('Search failed. Try another name.');
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked, text, channelId, userId]);

  return (
    <>
      <p>
        Trade a resident or guardian with its AI Card. It leaves your land when
        the card changes hands. The new owner can place it again.
      </p>
      {message && <p role="status">{message}</p>}
      {busy && <p role="status">Checking…</p>}
      {picked ? (
        <>
          <div className="controls">
            <b>
              {picked.name} · {picked.word} #{picked.cardId}
            </b>
            <button
              disabled={busy}
              onClick={() => {
                setPicked(undefined);
                setText('');
                setPeople([]);
                setMessage('');
              }}
            >
              Change summon
            </button>
          </div>
          <label
            className={css`
              display: grid;
              gap: 0.45rem;
              width: 100%;
              font-weight: 600;
              input {
                width: 100%;
                min-width: 0;
              }
            `}
          >
            <span>Find a player in this room</span>
            <input
              type="search"
              placeholder="Player name"
              disabled={busy}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setPeople([]);
                setMessage('');
              }}
            />
          </label>
          <div className="list">
            {people
              .filter((p) => !blocked.blockedIds.has(p.id))
              .map((p) => (
                <button
                  key={p.id}
                  disabled={busy || blocked.status !== 'loaded'}
                  onClick={() => openTrade(p, picked)}
                >
                  Trade privately with {p.username}
                </button>
              ))}
          </div>
        </>
      ) : (
        <>
          {!summons.length && !busy && !message && !cursor && (
            <p>You don’t have any summons to trade yet.</p>
          )}
          <div className="list">
            {summons.map((s) => (
              <button
                key={s.cardId}
                disabled={busy}
                onClick={() => {
                  setPicked(s);
                  setMessage('');
                }}
                className={css`
                  display: flex;
                  align-items: center;
                  text-align: left;
                  gap: 1rem;
                  overflow-wrap: anywhere;
                `}
              >
                {s.imageUrl && (
                  <img
                    loading="lazy"
                    alt=""
                    width={48}
                    height={48}
                    src={s.imageUrl}
                    style={{ objectFit: 'cover', borderRadius: 8 }}
                  />
                )}
                <span>
                  {s.name} · {s.kind === 'npc' ? 'Resident' : 'Guardian'}
                  <br />
                  {s.word} · AI Card #{s.cardId}
                </span>
              </button>
            ))}
          </div>
          <div className="controls">
            {cursor && (
              <button disabled={busy} onClick={() => setPage(cursor)}>
                More summons
              </button>
            )}
            <button
              disabled={busy}
              onClick={() => {
                setPage(null);
                setRetry((r) => r + 1);
              }}
            >
              Refresh summons
            </button>
          </div>
        </>
      )}
      {trade && (
        <WorldTradeModalHost
          request={trade}
          onResolve={(result) => {
            setTrade(null);
            if (result.status === 'submitted') {
              setPicked(undefined);
              setPeople([]);
              setText('');
              setPage(null);
              setRetry((r) => r + 1);
            }
          }}
        />
      )}
    </>
  );

  async function openTrade(player: Player, summon: Summon) {
    if (
      busy ||
      trade ||
      player.id === userId ||
      blocked.blockedIds.has(player.id)
    )
      return;
    setBusy(true);
    setMessage('');
    try {
      const dm = await loadDM({ recipient: { id: player.id } });
      if (!live.current) return;
      if (
        !Number.isSafeInteger(dm?.channelId) ||
        dm.channelId < 0 ||
        dm.channelId === channelId
      )
        throw new Error('Could not open a private trade.');
      const { card } = await loadCard(summon.cardId, userId);
      if (!live.current) return;
      if (!ownedCard(card, userId, summon.cardId))
        throw new Error(
          'This card is no longer available. Choose another summon.'
        );
      updateCard({
        cardId: summon.cardId,
        newState: {
          ...card,
          myOffer: getViewerAICardOffer(card.myOffer, userId)
        }
      });
      setTrade({
        memberId: player.id,
        username: player.username,
        channelId: dm.channelId,
        pathId: dm.pathId || 0,
        initialOfferCardId: summon.cardId
      });
    } catch (error) {
      if (live.current)
        setMessage(error instanceof Error ? error.message : 'Try again.');
    } finally {
      if (live.current) setBusy(false);
    }
  }
}
