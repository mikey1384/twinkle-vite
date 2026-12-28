import React, { useCallback, useEffect, useRef, useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import { useAppContext, useKeyContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { formatTimeRemaining } from './auctionHouseMath';
import {
  buyOrderQuantityLabel,
  describeSettledTrades,
  loadSettledTradeActivity
} from './auctionHouseActivity';
import TradeFold from './TradeFold';
import { useRevealOnChange } from './useRevealOnChange';
import { prettifyItemSlug } from './auctionHouseMarket';
import { getSatchelIconUri, getSatchelRarityLightMeta } from './itemArt';
import type {
  AuctionHouseBuyOrder,
  AuctionHouseCommoditiesPayload,
  MyAuctionHousePayload
} from './types';

interface ItemMeta {
  name: string;
  iconKey: string;
  rarity: string;
}

const BUY_ORDER_STATUS_LABEL: Record<AuctionHouseBuyOrder['status'], string> = {
  active: 'Open',
  filled: 'Filled',
  cancelled: 'Cancelled',
  expired: 'Expired'
};

function formatShortDate(unixSeconds: number): string {
  if (!unixSeconds) return '';
  try {
    return new Date(unixSeconds * 1000).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return '';
  }
}

export default function MyTradesPanel({
  refreshVersion = 0,
  onMutated,
  showPastTrades = false,
  onGoSellMaterial,
  onOpenShares,
  onInspectCard,
  onBrowseMarket
}: {
  refreshVersion?: number;
  onMutated: () => Promise<void>;
  // Arriving from the receipt of a trade that is now one of these.
  showPastTrades?: boolean;
  onGoSellMaterial: () => void;
  onOpenShares: () => void;
  onInspectCard: (cardId: number) => void;
  onBrowseMarket?: (itemSlug: string) => void;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const loadAuctionHouseCommodities = useAppContext(
    (v) => v.requestHelpers.loadAuctionHouseCommodities
  );
  const cancelAuctionHouseBuyOrder = useAppContext(
    (v) => v.requestHelpers.cancelAuctionHouseBuyOrder
  );
  const reclaimAuctionHouseBuyOrders = useAppContext(
    (v) => v.requestHelpers.reclaimAuctionHouseBuyOrders
  );
  const loadMyAuctionHouseActivity = useAppContext(
    (v) => v.requestHelpers.loadMyAuctionHouseActivity
  );
  const cancelAuctionHouseListing = useAppContext(
    (v) => v.requestHelpers.cancelAuctionHouseListing
  );
  const loadMyListedAICards = useAppContext(
    (v) => v.requestHelpers.loadMyListedAICards
  );
  const getMyAICardOffers = useAppContext(
    (v) => v.requestHelpers.getMyAICardOffers
  );
  const getIncomingCardOffers = useAppContext(
    (v) => v.requestHelpers.getIncomingCardOffers
  );

  const reqSeqRef = useRef(0);
  const cancellingRef = useRef(false);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const [activity, setActivity] = useState<MyAuctionHousePayload | null>(null);
  const [myCardsListed, setMyCardsListed] = useState<any[]>([]);
  const [myCardBids, setMyCardBids] = useState<any[]>([]);
  const [incomingCardOffers, setIncomingCardOffers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [finishedOpen, setFinishedOpen] = useState(false);
  const [pastOpen, setPastOpen] = useState(showPastTrades);
  const pastRef = useRef<HTMLDivElement>(null);
  const [showAllCards, setShowAllCards] = useState(false);
  const [cancellingBidId, setCancellingBidId] = useState<number | null>(null);
  const [itemMetaBySlug, setItemMetaBySlug] = useState<
    Record<string, ItemMeta>
  >({});

  useRevealOnChange(feedbackRef, error || notice);
  useRevealOnChange(pastRef, showPastTrades && !loading);

  const applyCoins = useCallback(
    (coins: unknown) => {
      if (typeof coins === 'number' && userId) {
        onSetUserState({ userId, newState: { twinkleCoins: coins } });
      }
    },
    [onSetUserState, userId]
  );

  const refresh = useCallback(async () => {
    const seq = ++reqSeqRef.current;
    try {
      setError('');
      const [settled, listedRes, outgoingRes, incomingRes] = await Promise.all([
        loadSettledTradeActivity({
          readActivity: loadMyAuctionHouseActivity,
          reclaim: reclaimAuctionHouseBuyOrders,
          applyCoins,
          isCurrent: () => seq === reqSeqRef.current
        }),
        loadMyListedAICards(0).catch(() => ({ cards: [] })),
        getMyAICardOffers(0).catch(() => ({ offers: [] })),
        getIncomingCardOffers(undefined, false).catch(() => ({ offers: [] }))
      ]);
      if (!settled || seq !== reqSeqRef.current) return;
      const { activity: ahRes, refundedCoins, reclaimedItems } = settled;
      setActivity(ahRes);
      setMyCardsListed(Array.isArray(listedRes?.cards) ? listedRes.cards : []);
      setMyCardBids(
        Array.isArray(outgoingRes?.offers) ? outgoingRes.offers : []
      );
      setIncomingCardOffers(
        Array.isArray(incomingRes?.offers) ? incomingRes.offers : []
      );
      // Buy orders carry only an item slug: name and art come from the
      // market catalog.
      if ((ahRes?.buyOrders || []).length > 0) {
        loadAuctionHouseCommodities()
          .then((payload: AuctionHouseCommoditiesPayload) => {
            if (seq !== reqSeqRef.current) return;
            const next: Record<string, ItemMeta> = {};
            for (const c of payload?.commodities || []) {
              next[c.itemSlug] = {
                name: c.name,
                iconKey: c.iconKey,
                rarity: c.rarity
              };
            }
            setItemMetaBySlug(next);
          })
          .catch(() => {});
      }
      const note = describeSettledTrades({ reclaimedItems, refundedCoins });
      if (note) setNotice(note);
      if (reclaimedItems.length > 0) {
        await onMutated();
      }
    } catch (err: any) {
      if (seq !== reqSeqRef.current) return;
      setError(
        err?.message ||
          err?.response?.data?.error ||
          'Could not load your trade activity. Please try again.'
      );
    } finally {
      if (seq === reqSeqRef.current) {
        setLoading(false);
      }
    }
  }, [
    loadMyAuctionHouseActivity,
    loadMyListedAICards,
    getMyAICardOffers,
    getIncomingCardOffers,
    loadAuctionHouseCommodities,
    reclaimAuctionHouseBuyOrders,
    applyCoins,
    onMutated
  ]);

  useEffect(() => {
    void refresh();
    return () => {
      reqSeqRef.current++;
    };
  }, [refresh, refreshVersion]);

  async function handleCancelListing(listingId: number, itemName: string) {
    if (cancellingRef.current || cancellingId !== null) return;
    cancellingRef.current = true;
    setCancellingId(listingId);
    setError('');
    setNotice('');
    try {
      const res = await cancelAuctionHouseListing(listingId);
      setNotice(
        res.returnedQuantity > 0
          ? `Cancelled listing and returned ${res.returnedQuantity}× ${itemName} to your Satchel (0 fee).`
          : `Listing updated.`
      );
      await Promise.all([refresh(), onMutated()]);
    } catch (err: any) {
      setError(
        err?.message ||
          err?.response?.data?.error ||
          'Could not cancel that listing right now.'
      );
    } finally {
      cancellingRef.current = false;
      setCancellingId(null);
    }
  }

  async function handleCancelBuyOrder(orderId: number, itemName: string) {
    if (cancellingRef.current || cancellingBidId !== null) return;
    cancellingRef.current = true;
    setCancellingBidId(orderId);
    setError('');
    setNotice('');
    try {
      const res = await cancelAuctionHouseBuyOrder(orderId);
      applyCoins(res?.coins);
      const refunded = Number(res?.refundedCoins) || 0;
      setNotice(
        refunded > 0
          ? `Cancelled your ${itemName} buy order and refunded ${addCommasToNumber(refunded)} Coins.`
          : 'That buy order was already closed.'
      );
      await refresh();
    } catch (err: any) {
      setError(err?.message || 'Could not cancel that buy order right now.');
    } finally {
      cancellingRef.current = false;
      setCancellingBidId(null);
    }
  }

  function itemMetaFor(slug: string): ItemMeta {
    return (
      itemMetaBySlug[slug] || {
        name: prettifyItemSlug(slug),
        iconKey: slug,
        rarity: 'common'
      }
    );
  }

  if (loading) {
    return (
      <div style={{ padding: '3rem 0' }}>
        <Loading text="Loading your trades & bids..." />
      </div>
    );
  }

  const activeListings = activity?.activeListings || [];
  const recentTrades = activity?.recentTrades || [];
  const maxSlots = activity?.maxActiveListings ?? 25;
  const buyOrders = activity?.buyOrders || [];
  const activeBuyOrders = buyOrders.filter((o) => o.status === 'active');
  const closedBuyOrders = buyOrders
    .filter((o) => o.status !== 'active')
    .slice(0, 8);
  const openCount = activeListings.length + activeBuyOrders.length;
  const cancelling = cancellingId !== null || cancellingBidId !== null;
  const maxBidSlots = activity?.maxActiveBuyOrders ?? 20;
  const coinsHeld = activeBuyOrders.reduce(
    (sum, o) => sum + (Number(o.escrowedCoins) || 0),
    0
  );

  const renderBuyOrder = (order: AuctionHouseBuyOrder) => {
    const item = itemMetaFor(order.itemSlug);
    const meta = getSatchelRarityLightMeta(item.rarity as any);
    const isActive = order.status === 'active';
    const isCancelling = cancellingBidId === order.id;
    return (
      <div
        key={order.id}
        className={listingRowCls}
        style={isActive ? undefined : { opacity: 0.72 }}
      >
        <div
          className="icon-box"
          style={{ background: meta.bg, borderColor: meta.border }}
        >
          <img
            src={getSatchelIconUri(item.iconKey)}
            alt=""
            className="icon-img"
          />
        </div>
        <div className="row-info">
          <div className="row-name">
            {isActive && 'Buying '}
            {onBrowseMarket ? (
              <button
                type="button"
                className={linkBtnCls}
                onClick={() => onBrowseMarket(order.itemSlug)}
              >
                {item.name}
              </button>
            ) : (
              item.name
            )}
            {!isActive && (
              <span className={statusChipCls}>
                {BUY_ORDER_STATUS_LABEL[order.status]}
              </span>
            )}
          </div>
          <div className="row-meta">
            <span className="meta-part">{buyOrderQuantityLabel(order)}</span>
            <strong className="meta-part">
              {addCommasToNumber(order.unitPrice)} Coins each
            </strong>
            {isActive ? (
              <>
                <span className="meta-part">
                  {addCommasToNumber(order.escrowedCoins)} held
                </span>
                <span className="meta-time">
                  {formatTimeRemaining(order.expiresAt)}
                </span>
              </>
            ) : (
              <span className="meta-time">
                {formatShortDate(order.updatedAt)}
              </span>
            )}
          </div>
        </div>
        {isActive && (
          <button
            type="button"
            className={cancelBtnCls}
            disabled={cancelling}
            aria-label={isCancelling ? undefined : `Cancel buying ${item.name}`}
            onClick={() => void handleCancelBuyOrder(order.id, item.name)}
          >
            <Icon
              icon={isCancelling ? 'spinner' : 'xmark'}
              spin={isCancelling}
            />
            <span>{isCancelling ? 'Refunding...' : 'Cancel'}</span>
          </button>
        )}
      </div>
    );
  };

  // Offers waiting for an answer come first.
  const cardRows = [
    ...incomingCardOffers.map((offer: any) => ({
      key: `in:${offer.id}`,
      cardId: Number(offer.cardId),
      label: 'Offer for you',
      incoming: true,
      word: offer.card?.word || `Card #${offer.cardId}`,
      price: `${addCommasToNumber(offer.price)} Coins`
    })),
    ...myCardsListed.map((card: any) => ({
      key: `sale:${card.id}`,
      cardId: Number(card.id),
      label: 'For sale',
      incoming: false,
      word: card.word || `Card #${card.id}`,
      price: card.askPrice
        ? `${addCommasToNumber(card.askPrice)} Coins`
        : 'Listed'
    })),
    ...myCardBids.map((offer: any) => ({
      key: `out:${offer.id}`,
      cardId: Number(offer.cardId),
      label: 'Your offer',
      incoming: false,
      word: offer.card?.word || `Card #${offer.cardId}`,
      price: `${addCommasToNumber(offer.price)} Coins`
    }))
  ];
  const shownCardRows = showAllCards ? cardRows : cardRows.slice(0, 6);

  return (
    <div className={rootCls}>
      <div ref={feedbackRef} className={feedbackCls}>
        {notice && (
          <div className={successBannerCls} role="status">
            <Icon icon="circle-check" />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div className={errorBannerCls} role="alert">
            <span>{error}</span>
            <button
              type="button"
              className={secondaryBtnCls}
              onClick={() => void refresh()}
            >
              Retry
            </button>
          </div>
        )}
      </div>

      <section className={cardCls}>
        <div className={cardHeadCls}>
          <div>
            <h3>Open now</h3>
            <p>
              {openCount === 0
                ? 'Nothing waiting to sell or buy'
                : 'Cancel any time for free'}
            </p>
          </div>
          <button
            type="button"
            className={primaryBtnCls}
            onClick={onGoSellMaterial}
          >
            <Icon icon="tag" />
            <span>Sell a material</span>
          </button>
        </div>
        {openCount > 0 && (
          <>
            <div className={listCls}>
              {activeListings.map((listing) => {
                const meta = getSatchelRarityLightMeta(listing.rarity);
                const isCancelling = cancellingId === listing.id;
                return (
                  <div key={listing.id} className={listingRowCls}>
                    <div
                      className="icon-box"
                      style={{ background: meta.bg, borderColor: meta.border }}
                    >
                      <img
                        src={getSatchelIconUri(listing.iconKey)}
                        alt=""
                        className="icon-img"
                      />
                    </div>
                    <div className="row-info">
                      <div className="row-name">Selling {listing.itemName}</div>
                      <div className="row-meta">
                        <span className="meta-part">
                          {listing.quantityRemaining} of {listing.quantityTotal}{' '}
                          left
                        </span>
                        <strong className="meta-part">
                          {addCommasToNumber(listing.unitPriceCoins)} Coins each
                        </strong>
                        <span className="meta-time">
                          {formatTimeRemaining(listing.expiresAt)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={cancelBtnCls}
                      disabled={cancelling}
                      aria-label={
                        isCancelling
                          ? undefined
                          : `Cancel selling ${listing.itemName}`
                      }
                      onClick={() =>
                        void handleCancelListing(listing.id, listing.itemName)
                      }
                    >
                      <Icon
                        icon={isCancelling ? 'spinner' : 'xmark'}
                        spin={isCancelling}
                      />
                      <span>{isCancelling ? 'Cancelling...' : 'Cancel'}</span>
                    </button>
                  </div>
                );
              })}
              {activeBuyOrders.map(renderBuyOrder)}
            </div>
            <p className={slotsCls}>
              {coinsHeld > 0 &&
                `${addCommasToNumber(coinsHeld)} Coins set aside · `}
              Selling {activeListings.length} of {maxSlots} · Buying{' '}
              {activeBuyOrders.length} of {maxBidSlots}
            </p>
          </>
        )}
      </section>

      <section className={cardCls}>
        <div className={cardHeadCls}>
          <div>
            <h3>AI Cards</h3>
            <p>
              {cardRows.length === 0
                ? 'No cards for sale and no offers right now'
                : 'Tap a card to accept an offer or make a change'}
            </p>
          </div>
        </div>
        {cardRows.length > 0 && (
          <div className={listCls}>
            {shownCardRows.map((row) => (
              <button
                key={row.key}
                type="button"
                className={cardRowCls}
                onClick={() => onInspectCard(row.cardId)}
              >
                <span className="card-copy">
                  <small className={row.incoming ? 'is-incoming' : undefined}>
                    {row.label}
                  </small>
                  <strong>{row.word}</strong>
                </span>
                <span className="card-price">{row.price}</span>
                <Icon icon="chevron-right" />
              </button>
            ))}
            {cardRows.length > 6 && (
              <button
                type="button"
                className={secondaryBtnCls}
                aria-expanded={showAllCards}
                onClick={() => setShowAllCards((all) => !all)}
              >
                {showAllCards ? 'Show fewer' : `Show all ${cardRows.length}`}
              </button>
            )}
          </div>
        )}
      </section>

      <div className={sharesLinkCls}>
        <span>Project share listings and offers are with Project Shares.</span>
        <button type="button" className={secondaryBtnCls} onClick={onOpenShares}>
          See share orders
        </button>
      </div>

      <div ref={pastRef} className={pastTradesCls}>
        <TradeFold
          title="Past trades"
          summary={recentTrades.length || 'None yet'}
          open={pastOpen}
          onToggle={() => setPastOpen((open) => !open)}
        >
          {recentTrades.length === 0 ? (
            <div className={emptyBoxCls}>
              Things you buy and sell will show up here.
            </div>
          ) : (
            <div className={listCls}>
              {recentTrades.map((trade) => {
                const meta = getSatchelRarityLightMeta(trade.rarity);
                const isBuy = trade.role === 'buy';
                // Exactly one source: a listing (ask) or a buy order (bid).
                const viaBuyOrder = trade.buyOrderId != null;
                return (
                  <div key={trade.id} className={tradeRowCls}>
                    <div
                      className="icon-box"
                      style={{ background: meta.bg, borderColor: meta.border }}
                    >
                      <img
                        src={getSatchelIconUri(trade.iconKey)}
                        alt=""
                        className="icon-img"
                      />
                    </div>
                    <div className="row-info">
                      <div className="row-title-line">
                        <span className={isBuy ? 'badge-buy' : 'badge-sell'}>
                          {isBuy
                            ? viaBuyOrder
                              ? 'Bid filled'
                              : 'Bought'
                            : viaBuyOrder
                              ? 'Instant sold'
                              : 'Sold'}
                        </span>
                        <span className="row-name">
                          {trade.quantity}× {trade.itemName}
                        </span>
                      </div>
                      <div className="row-meta">
                        <span>
                          {addCommasToNumber(trade.unitPriceCoins)} Coins each
                        </span>
                        <span className="meta-part">
                          {isBuy ? 'from' : 'to'}{' '}
                          <UsernameText
                            plain
                            user={{
                              id: trade.counterpartyUserId,
                              username: trade.counterpartyUsername
                            }}
                          />
                        </span>
                      </div>
                    </div>
                    <div className="trade-coins">
                      <strong className={isBuy ? 'coins-out' : 'coins-in'}>
                        {isBuy
                          ? `−${addCommasToNumber(trade.grossCoins)}`
                          : `+${addCommasToNumber(trade.sellerNetCoins)}`}{' '}
                        Coins
                      </strong>
                      <span className="fee-note">
                        {!isBuy && trade.feeCoins > 0
                          ? `${addCommasToNumber(trade.feeCoins)} fee · ${formatShortDate(trade.createdAt)}`
                          : formatShortDate(trade.createdAt)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TradeFold>
      </div>

      {closedBuyOrders.length > 0 && (
        <TradeFold
          title="Finished buy orders"
          summary={closedBuyOrders.length}
          open={finishedOpen}
          onToggle={() => setFinishedOpen((open) => !open)}
        >
          <div className={listCls}>{closedBuyOrders.map(renderBuyOrder)}</div>
        </TradeFold>
      )}
    </div>
  );
}

const rootCls = css`
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  min-width: 0;
`;

const linkBtnCls = css`
  /* A full-size tap target without making the row taller. */
  padding: 14px 0;
  margin: -14px 0;
  border: none;
  background: none;
  font: inherit;
  color: inherit;
  cursor: pointer;
  text-align: left;
  &:hover {
    text-decoration: underline;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
    border-radius: 4px;
  }
`;

const statusChipCls = css`
  display: inline-flex;
  align-items: center;
  margin-left: 6px;
  padding: 0 7px;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  font-size: 11px;
  font-weight: 700;
  vertical-align: middle;
`;

const pastTradesCls = css`
  scroll-margin: 76px 0 96px;
`;

const sharesLinkCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  font-size: 14px;
  color: var(--tw-muted, #475569);
  button {
    min-height: 44px;
  }
`;

const cardCls = css`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1.25rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
`;

const cardHeadCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  h3 {
    margin: 0 0 3px;
    font-size: 16px;
    font-weight: 800;
    color: #0f172a;
  }
  p {
    margin: 0;
    font-size: 13px;
    color: #64748b;
  }
`;

const slotsCls = css`
  margin: 0;
  font-size: 13px;
  color: #64748b;
`;

const cardRowCls = css`
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 56px;
  padding: 8px 12px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #f8fafc;
  color: #0f172a;
  font: inherit;
  text-align: left;
  cursor: pointer;
  .card-copy {
    flex: 1 1 auto;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  small {
    display: block;
    font-size: 12.5px;
    color: #64748b;
    &.is-incoming {
      font-weight: 700;
      color: #15803d;
    }
  }
  strong,
  .card-price {
    font-size: 14px;
  }
  .card-price {
    flex-shrink: 0;
    font-weight: 700;
  }
  > svg {
    font-size: 12px;
    color: #64748b;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
`;

const listCls = css`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const listingRowCls = css`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  .icon-box {
    width: 42px;
    height: 42px;
    border-radius: 9px;
    border: 1px solid;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .icon-img {
    width: 28px;
    height: 28px;
    image-rendering: pixelated;
  }
  .row-info {
    flex: 1 1 auto;
    min-width: 0;
  }
  .row-name {
    font-size: 14px;
    font-weight: 700;
    color: #0f172a;
    margin-bottom: 3px;
  }
  .row-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    font-size: 13px;
    color: #475569;
    font-variant-numeric: tabular-nums;
  }
  .meta-part {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .meta-time {
    white-space: nowrap;
    color: #64748b;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 999px;
    padding: 1px 8px;
    font-size: 12px;
    font-weight: 600;
  }
`;

const tradeRowCls = css`
  ${listingRowCls};
  flex-wrap: nowrap;
  align-items: flex-start;
  .row-info {
    flex: 1 1 auto;
    min-width: 0;
  }
  .row-title-line {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    margin-bottom: 3px;
  }
  .badge-buy {
    font-size: 12px;
    font-weight: 800;
    padding: 2px 8px;
    border-radius: 999px;
    background: #eff6ff;
    color: #1d4ed8;
  }
  .badge-sell {
    font-size: 12px;
    font-weight: 800;
    padding: 2px 8px;
    border-radius: 999px;
    background: #dcfce7;
    color: #15803d;
  }
  .trade-coins {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    text-align: right;
    flex-shrink: 0;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .coins-in {
    font-size: 14px;
    color: #15803d;
  }
  .coins-out {
    font-size: 14px;
    color: #0f172a;
  }
  .fee-note {
    font-size: 12px;
    color: #64748b;
  }
`;

const primaryBtnCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid #2563eb;
  background: #2563eb;
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  &:hover {
    background: #1d4ed8;
    border-color: #1d4ed8;
  }
`;

const secondaryBtnCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #1e293b;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  &:hover {
    background: #f8fafc;
    border-color: #94a3b8;
  }
`;

const cancelBtnCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
  &:hover:not(:disabled) {
    background: #f8fafc;
    border-color: #94a3b8;
  }
  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const emptyBoxCls = css`
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 14px;
  color: #64748b;
  font-size: 14px;
  text-align: center;
`;

const feedbackCls = css`
  display: flex;
  flex-direction: column;
  gap: 8px;
  scroll-margin: 76px 0 96px;
  &:empty {
    display: none;
  }
`;

const successBannerCls = css`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f0fdf4;
  border: 1px solid #86efac;
  color: #166534;
  font-size: 14px;
  font-weight: 700;
`;

const errorBannerCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fef2f2;
  border: 1px solid #fca5a5;
  color: #991b1b;
  font-size: 14px;
  font-weight: 700;
`;
