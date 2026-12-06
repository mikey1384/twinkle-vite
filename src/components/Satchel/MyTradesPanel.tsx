import React, { useCallback, useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import { useAppContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { formatTimeRemaining } from './auctionHouseMath';
import { getSatchelIconUri, getSatchelRarityLightMeta } from './itemArt';
import type { MyAuctionHousePayload } from './types';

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
  onGoSellMaterial,
  onInspectCard
}: {
  refreshVersion?: number;
  onMutated: () => Promise<void>;
  onGoSellMaterial: () => void;
  onInspectCard: (cardId: number) => void;
}) {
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
  const [activity, setActivity] = useState<MyAuctionHousePayload | null>(null);
  const [myCardsListed, setMyCardsListed] = useState<any[]>([]);
  const [myCardBids, setMyCardBids] = useState<any[]>([]);
  const [incomingCardOffers, setIncomingCardOffers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    const seq = ++reqSeqRef.current;
    try {
      setError('');
      const [ahRes, listedRes, outgoingRes, incomingRes] = await Promise.all([
        loadMyAuctionHouseActivity(),
        loadMyListedAICards(0).catch(() => ({ cards: [] })),
        getMyAICardOffers(0).catch(() => ({ offers: [] })),
        getIncomingCardOffers(undefined, false).catch(() => ({ offers: [] }))
      ]);
      if (seq !== reqSeqRef.current) return;
      setActivity(ahRes);
      setMyCardsListed(Array.isArray(listedRes?.cards) ? listedRes.cards : []);
      setMyCardBids(Array.isArray(outgoingRes?.offers) ? outgoingRes.offers : []);
      setIncomingCardOffers(
        Array.isArray(incomingRes?.offers) ? incomingRes.offers : []
      );
      if (ahRes?.reclaimedItems?.length > 0) {
        const summary = ahRes.reclaimedItems
          .map((r: any) => `${r.quantity}× ${r.itemName}`)
          .join(', ');
        setNotice(`Returned expired listings to your Satchel: ${summary}.`);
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
    onMutated
  ]);

  useEffect(() => {
    void refresh();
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

  return (
    <div className={rootCls}>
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

      {/* 1. Active Material Listings */}
      <section className={cardCls}>
        <div className={cardHeadCls}>
          <div>
            <h3>Active Material Listings</h3>
            <p>
              {activeListings.length} of {maxSlots} slots used · Cancel anytime
              with 0 fee
            </p>
          </div>
          <button
            type="button"
            className={primaryBtnCls}
            onClick={onGoSellMaterial}
          >
            <Icon icon="tag" />
            <span>List Material</span>
          </button>
        </div>

        {activeListings.length === 0 ? (
          <div className={emptyBoxCls}>
            You have no active material listings right now.
          </div>
        ) : (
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
                    <div className="row-name">{listing.itemName}</div>
                    <div className="row-meta">
                      <span className="meta-part">
                        {listing.quantityRemaining} of {listing.quantityTotal}{' '}
                        left
                      </span>
                      <strong className="meta-part">
                        {addCommasToNumber(listing.unitPriceCoins)} Coins/ea
                      </strong>
                      <span className="meta-time">
                        {formatTimeRemaining(listing.expiresAt)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={dangerOutlineBtnCls}
                    disabled={cancellingId !== null}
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
          </div>
        )}
      </section>

      {/* 2. AI Card Listings & Offers (Canonical AI Card Marketplace) */}
      <section className={cardCls}>
        <div className={cardHeadCls}>
          <div>
            <h3>AI Card Listings &amp; Offers</h3>
            <p>
              Tap any card to accept an offer, adjust your listing, or cancel a
              bid
            </p>
          </div>
        </div>

        {myCardsListed.length === 0 &&
        incomingCardOffers.length === 0 &&
        myCardBids.length === 0 ? (
          <div className={emptyBoxCls}>
            No active AI Card listings or bids right now.
          </div>
        ) : (
          <div className={aiCardSummaryGridCls}>
            <div className={subListBoxCls}>
              <div className="sub-head">
                <span>Your Listed Cards ({myCardsListed.length})</span>
              </div>
              {myCardsListed.length === 0 ? (
                <div className="sub-empty">None listed</div>
              ) : (
                myCardsListed.slice(0, 6).map((card: any) => (
                  <button
                    key={card.id}
                    type="button"
                    className={miniActionRowCls}
                    onClick={() => onInspectCard(Number(card.id))}
                  >
                    <span className="mini-title">
                      {card.word || `Card #${card.id}`}
                    </span>
                    <span className="mini-price">
                      {card.askPrice
                        ? `${addCommasToNumber(card.askPrice)} Coins`
                        : 'Listed'}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className={subListBoxCls}>
              <div className="sub-head">
                <span>Incoming Offers ({incomingCardOffers.length})</span>
              </div>
              {incomingCardOffers.length === 0 ? (
                <div className="sub-empty">No incoming offers</div>
              ) : (
                incomingCardOffers.slice(0, 6).map((offer: any) => (
                  <button
                    key={offer.id}
                    type="button"
                    className={miniActionRowCls}
                    onClick={() => onInspectCard(Number(offer.cardId))}
                  >
                    <span className="mini-title">
                      {offer.card?.word || `Card #${offer.cardId}`}
                    </span>
                    <span className="mini-price incoming">
                      {addCommasToNumber(offer.price)} Coins
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className={subListBoxCls}>
              <div className="sub-head">
                <span>Your Open Bids ({myCardBids.length})</span>
              </div>
              {myCardBids.length === 0 ? (
                <div className="sub-empty">No outgoing bids</div>
              ) : (
                myCardBids.slice(0, 6).map((offer: any) => (
                  <button
                    key={offer.id}
                    type="button"
                    className={miniActionRowCls}
                    onClick={() => onInspectCard(Number(offer.cardId))}
                  >
                    <span className="mini-title">
                      {offer.card?.word || `Card #${offer.cardId}`}
                    </span>
                    <span className="mini-price">
                      {addCommasToNumber(offer.price)} Coins
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </section>

      {/* 3. Recent Material Trades */}
      <section className={cardCls}>
        <div className={cardHeadCls}>
          <div>
            <h3>Recent Material Trades</h3>
            <p>Completed Auction House buys and sales</p>
          </div>
        </div>

        {recentTrades.length === 0 ? (
          <div className={emptyBoxCls}>
            Your completed Auction House material trades will appear here.
          </div>
        ) : (
          <div className={listCls}>
            {recentTrades.map((trade) => {
              const meta = getSatchelRarityLightMeta(trade.rarity);
              const isBuy = trade.role === 'buy';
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
                        {isBuy ? 'Bought' : 'Sold'}
                      </span>
                      <span className="row-name">
                        {trade.quantity}× {trade.itemName}
                      </span>
                    </div>
                    <div className="row-meta">
                      <span>
                        {addCommasToNumber(trade.unitPriceCoins)} Coins/ea
                      </span>
                      <span className="meta-part">
                        {isBuy ? 'from' : 'to'} {trade.counterpartyUsername}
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
      </section>
    </div>
  );
}

const rootCls = css`
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  min-width: 0;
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
  flex-wrap: wrap;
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
    flex: 1 1 200px;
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
    white-space: nowrap;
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

const aiCardSummaryGridCls = css`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.9rem;
  @media (max-width: 820px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const subListBoxCls = css`
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 0;
  .sub-head {
    font-size: 13px;
    font-weight: 800;
    color: #334155;
  }
  .sub-empty {
    font-size: 13px;
    color: #64748b;
    padding: 4px 0;
  }
`;

const miniActionRowCls = css`
  width: 100%;
  min-height: 44px;
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  text-align: left;
  &:hover {
    border-color: #2563eb;
  }
  .mini-title {
    font-size: 14px;
    font-weight: 700;
    color: #0f172a;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .mini-price {
    font-size: 13px;
    font-weight: 700;
    color: #1d4ed8;
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
  }
  .mini-price.incoming {
    color: #15803d;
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

const dangerOutlineBtnCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid #fca5a5;
  background: #ffffff;
  color: #b91c1c;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
  @media (max-width: 600px) {
    width: 100%;
  }
  &:hover:not(:disabled) {
    background: #fef2f2;
    border-color: #ef4444;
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
