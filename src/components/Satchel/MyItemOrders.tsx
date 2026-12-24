import React from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { formatTimeRemaining } from './auctionHouseMath';
import type { AuctionHouseBuyOrder, AuctionHouseListing } from './types';

// The member's own open orders for the material on screen, one row per order,
// so an accidental second order is visible (and cancellable) where it was made.
export default function MyItemOrders({
  buyOrders,
  listings,
  cancellingKey,
  disabled,
  onCancelBuyOrder,
  onCancelListing
}: {
  buyOrders: AuctionHouseBuyOrder[];
  listings: AuctionHouseListing[];
  cancellingKey: string;
  disabled: boolean;
  onCancelBuyOrder: (order: AuctionHouseBuyOrder) => void;
  onCancelListing: (listing: AuctionHouseListing) => void;
}) {
  if (!buyOrders.length && !listings.length) return null;
  const rows = [
    ...buyOrders.map((order) => ({
      key: `buy:${order.id}`,
      title: `Buying ${addCommasToNumber(order.qtyRemaining)} at ${addCommasToNumber(
        order.unitPrice
      )} Coins each`,
      detail: `${addCommasToNumber(order.escrowedCoins)} Coins held`,
      expiresAt: order.expiresAt,
      onCancel: () => onCancelBuyOrder(order)
    })),
    ...listings.map((listing) => ({
      key: `sell:${listing.id}`,
      title: `Selling ${addCommasToNumber(
        listing.quantityRemaining
      )} at ${addCommasToNumber(listing.unitPriceCoins)} Coins each`,
      detail: `${addCommasToNumber(
        listing.quantityTotal - listing.quantityRemaining
      )} sold`,
      expiresAt: listing.expiresAt,
      onCancel: () => onCancelListing(listing)
    }))
  ];
  return (
    <section
      className={wrapCls}
      aria-label="Your open orders"
      data-testid="ah-my-item-orders"
    >
      <h4>Your open orders</h4>
      {rows.map((row) => (
        <div key={row.key} className="order-row">
          <div className="order-copy">
            <strong>{row.title}</strong>
            <span>
              {row.detail} · {formatTimeRemaining(row.expiresAt)}
            </span>
          </div>
          <Button
            variant="outline"
            color="darkerGray"
            tone="flat"
            uppercase={false}
            size="sm"
            loading={cancellingKey === row.key}
            disabled={disabled}
            onClick={row.onCancel}
            aria-label={`Cancel: ${row.title}`}
          >
            Cancel
          </Button>
        </div>
      ))}
    </section>
  );
}

const wrapCls = css`
  display: flex;
  flex-direction: column;
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 10px;
  padding: 10px 12px 4px;
  h4 {
    margin: 0 0 2px;
    font-size: 13px;
    font-weight: 700;
    color: #475569;
  }
  .order-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 0;
  }
  .order-row + .order-row {
    border-top: 1px solid var(--tw-line, #e2e8f0);
  }
  .order-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    overflow-wrap: anywhere;
    font-variant-numeric: tabular-nums;
  }
  strong {
    font-size: 14px;
    color: #0f172a;
  }
  .order-copy span {
    font-size: 12.5px;
    color: #64748b;
  }
  button {
    flex-shrink: 0;
    min-height: 44px;
  }
`;
