import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Modal from '~/components/Modal';
import useCoinConfirm from '~/components/Build/Coins/useCoinConfirm';
import { useAppContext, useKeyContext } from '~/contexts';
import { useDirectMessageResponseUpdater } from '~/helpers/hooks/useCollaborationDirectMessageUpdater';
import { applyCanonicalCoinsAndReconcile } from '~/helpers/canonicalUserCoins';
import {
  bidPayload,
  plotLabel,
  validBid,
  type Bid,
  type Plot,
  type Decision,
  type Offer,
  type Trade
} from '~/helpers/landTrade';

const card = css`
  width: 100%;
  max-width: 54rem;
  margin: 1rem auto;
  padding: 1.4rem;
  border: 1px solid #b9d5cd;
  border-radius: 1.4rem;
  background: #f6fcf9;
  box-sizing: border-box;
  color: #1c3840;
  font-size: 1.4rem;
  text-align: left;
  display: grid;
  gap: 1rem;
  overflow-wrap: anywhere;
  h4 {
    font-size: 1.6rem;
    margin: 0;
  }
  .plots {
    max-height: 35dvh;
    overflow: auto;
    overscroll-behavior: contain;
  }
  .plot {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    padding: 1rem 0.2rem;
    flex-wrap: wrap;
    border-top: 1px solid #d2e5df;
  }
  .where {
    display: grid;
    flex: 1 1 16rem;
    gap: 0.3rem;
  }
  .note {
    font-size: 1.25rem;
    color: #496269;
  }
  .amount {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  @media (max-width: 768px) {
    --tw-btn-h-sm: 44px;
  }
  input {
    width: 10rem;
    font-size: 1.6rem;
    min-height: 4.2rem;
    color: #132f37;
    background: white;
    border: 1px solid #8fadab;
    border-radius: 0.8rem;
    text-align: right;
    padding: 0 0.6rem;
  }
  [role='alert'],
  input[aria-invalid='true'] {
    color: #a32925;
  }
  .price {
    color: #895400;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .status {
    font-weight: 600;
    text-transform: capitalize;
  }
`;
const coins = (n: number) => n.toLocaleString() + ' Coins';
const date = (n: number) => new Date(n * 1000).toLocaleDateString();
const title = 'Firestar’s World';
const labels = {
  sell: 'Sell',
  keep: 'Keep',
  withdraw: 'Withdraw',
  takeover: 'Buy'
};
function PlotLine({
  plot,
  lead,
  children
}: {
  plot: string;
  lead: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="plot">
      <div className="where">
        <b>{lead}</b>
        <span className="note">{plotLabel(plot)}</span>
      </div>
      <div className="amount">{children}</div>
    </div>
  );
}

export function LandOfferEditor({
  keys,
  viewerId,
  onClose
}: {
  keys: string[];
  viewerId: number;
  onClose: (sent: boolean) => void;
}) {
  const request = useAppContext((v) => v.requestHelpers.requestLandTrade);
  const update = useDirectMessageResponseUpdater();
  const { requestCoinConfirm, coinConfirmModal } = useCoinConfirm();
  const [bids, setBids] = useState<Bid[]>([]);
  const [balance, setBalance] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(0);
  const total = bids.reduce((sum, p) => sum + Number(p.value), 0);
  const requestRef = useRef(request);
  requestRef.current = request;
  useEffect(() => {
    let live = true;
    requestRef
      .current(viewerId, 'quote', { keys })
      .then((q: { plots: Plot[]; balance: number }) => {
        if (!live) return;
        setBids(q.plots.map((p) => ({ ...p, value: String(p.min) })));
        setBalance(q.balance);
      })
      .catch((e: Error) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [viewerId, keys]);
  const valid = balance !== null && bids.length > 0 && bids.every(validBid);
  return (
    <Modal
      isOpen
      title="Offer to buy land"
      onClose={() => {
        if (!busy) onClose(sent > 0);
      }}
    >
      <div className={card}>
        {sent ? (
          <>
            <h4>{sent === 1 ? 'Offer sent' : sent + ' offers sent'}</h4>
            <div>Each owner can keep or sell each plot separately.</div>
            <Button color="success" onClick={() => onClose(true)}>
              Done
            </Button>
          </>
        ) : (
          <>
            {balance !== null ? (
              <>
                <h4>
                  {title} · {coins(balance)} available
                </h4>
                <div className="note">
                  Set a price for each plot. Nothing is paid until a sale.
                </div>
                <div className="plots">
                  {bids.map((p) => (
                    <PlotLine key={p.key} plot={p.key} lead={p.owner}>
                      <label>
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-invalid={!validBid(p)}
                          aria-label={
                            p.owner + ' ' + plotLabel(p.key) + ' offer in Coins'
                          }
                          value={p.value}
                          disabled={busy}
                          onChange={(e) =>
                            setBids(
                              bids.map((b) =>
                                b === p ? { ...b, value: e.target.value } : b
                              )
                            )
                          }
                        />
                        <div className="note">
                          {p.min.toLocaleString()}–{p.max.toLocaleString()}
                        </div>
                      </label>
                      <Button
                        disabled={busy}
                        size="sm"
                        onClick={() => setBids(bids.filter((b) => b !== p))}
                      >
                        Remove
                      </Button>
                    </PlotLine>
                  ))}
                </div>
                {valid && <b>Total offered · {coins(total)}</b>}
                {valid && total > balance && (
                  <span role="alert">
                    Your balance must cover all your offers.
                  </span>
                )}
                <Button
                  color="success"
                  disabled={busy || !valid || total > balance}
                  onClick={submit}
                >
                  Review offers
                </Button>
              </>
            ) : (
              !error && 'Checking ownership and prices…'
            )}
            {error && <div role="alert">{error}</div>}
          </>
        )}
      </div>
      {coinConfirmModal}
    </Modal>
  );
  async function submit() {
    if (!valid || busy || balance === null || total > balance) return;
    setBusy(true);
    setError('');
    try {
      const items = bids.map(bidPayload);
      if (
        !(await requestCoinConfirm({
          kind: 'land-offers',
          balance,
          totalCoins: total,
          items: bids.map((p, i) => ({
            label: p.owner + ' · ' + plotLabel(p.key),
            coins: items[i].coins
          }))
        }))
      )
        return;
      const result = await request(viewerId, 'make', { items });
      if (result.offers?.length !== items.length)
        throw new Error('Check your offers before trying again.');
      setSent(result.offers.length);
      for (const directMessage of result.directMessages || [])
        update({ directMessage });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
}

export default function LandTrade({
  messageId,
  channelId
}: {
  messageId: number;
  channelId: number;
}) {
  const viewerId = Number(useKeyContext((v) => v.myState.userId));
  const request = useAppContext((v) => v.requestHelpers.requestLandTrade);
  const loadCoins = useAppContext((v) => v.requestHelpers.loadCoins);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const { requestCoinConfirm, coinConfirmModal } = useCoinConfirm();
  const [trade, setTrade] = useState<Trade | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, refresh] = useState(0);
  const requestRef = useRef(request);
  requestRef.current = request;
  const serial = useRef(0);
  useEffect(() => {
    const nonce = ++serial.current;
    setError('');
    let mounted = true;
    requestRef
      .current(viewerId, 'read', { messageId, channelId })
      .then((data: Trade) => {
        if (mounted && nonce === serial.current) setTrade(data);
      })
      .catch((e: Error) => {
        if (mounted && nonce === serial.current) {
          setTrade(null);
          setError(e.message);
        }
      });
    const check = () => {
      if (!document.hidden) refresh((n) => n + 1);
    };
    document.addEventListener('visibilitychange', check);
    return () => {
      mounted = false;
      document.removeEventListener('visibilitychange', check);
    };
  }, [messageId, channelId, viewerId, version]);
  const first = trade?.offers[0],
    owner = trade?.role === 'owner';
  return (
    <div className={card} onClick={(e) => e.stopPropagation()}>
      <h4>Land trade · {title}</h4>
      {first && (
        <b>
          {owner
            ? first.offerer.username + ' offered to buy your land'
            : 'Your offers to ' + first.holder.username}
        </b>
      )}
      {!trade && !error && 'Checking offers…'}
      {trade && (
        <div className="plots">
          {trade.offers.map((o) => {
            const actions: Decision[] = owner
              ? ['keep', 'sell']
              : o.canTakeOver
                ? ['withdraw', 'takeover']
                : ['withdraw'];
            return (
              <PlotLine
                key={o.id}
                plot={o.key}
                lead={<span className="price">{coins(o.coins)}</span>}
              >
                {o.status === 'open' ? (
                  actions.map((a) => (
                    <Button
                      key={a}
                      size="sm"
                      color={
                        a === 'sell' || a === 'takeover'
                          ? 'success'
                          : 'blueGray'
                      }
                      disabled={busy}
                      onClick={() => answer(o, a)}
                    >
                      {labels[a]}
                    </Button>
                  ))
                ) : (
                  <span className="status">{o.status}</span>
                )}
              </PlotLine>
            );
          })}
        </div>
      )}
      {trade?.offers.some((o) => o.status === 'open') && first && (
        <span className="note">
          {owner
            ? 'You can keep each plot until it sells. If you don’t answer, the buyer'
            : 'If the owner doesn’t answer, you'}{' '}
          can buy between {date(first.takeoverAt)} and {date(first.lapsesAt)}.
        </span>
      )}
      {error && <div role="alert">{error}</div>}
      <Button size="sm" disabled={busy} onClick={() => refresh((n) => n + 1)}>
        Refresh
      </Button>
      {coinConfirmModal}
    </div>
  );
  async function answer(o: Offer, action: Decision) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const balance = action === 'takeover' ? await loadCoins() : 0;
      const confirmed = await requestCoinConfirm({
        kind: action,
        title: plotLabel(o.key),
        key: o.key,
        appTitle: title,
        coins: o.coins,
        offererName: o.offerer.username,
        holderName: o.holder.username,
        balance
      });
      if (!confirmed) return;
      const data = await request(viewerId, action, {
        messageId,
        channelId,
        offerId: o.id,
        key: o.key,
        coins: o.coins
      });
      ++serial.current;
      setTrade(data);
      setError(data.reason || '');
      if (data.balances)
        void applyCanonicalCoinsAndReconcile({
          coins: data.balances.coins,
          loadCoins,
          onSetUserState,
          userId: viewerId
        });
    } catch (e: any) {
      setTrade(null);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
}
