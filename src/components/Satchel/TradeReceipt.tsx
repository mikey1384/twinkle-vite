import React, { useEffect, useRef } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { useRevealOnChange } from './useRevealOnChange';

export interface TradeReceiptInfo {
  title: string;
  message: string;
  // Coins and items changed hands, so it is among the past trades.
  traded?: boolean;
  // That was the last one they had to sell.
  soldOut?: boolean;
}

// The server recognised a retry of a trade that had already worked.
export const REPEATED_TRADE_RECEIPT: TradeReceiptInfo = {
  title: 'Already went through',
  message:
    'Your earlier try worked, so we didn’t do it a second time. Want another one? Tap Done and send it again.'
};

// Takes the place of the order form once the server confirms an action: the
// answer appears where the tap happened, and the same order can't be sent
// again by accident.
export default function TradeReceipt({
  receipt,
  coins,
  onDone,
  onBackToRecipe,
  onOpenMyTrades
}: {
  receipt: TradeReceiptInfo;
  coins: number;
  onDone: () => void;
  // For an ingredient the Forge sent them to buy.
  onBackToRecipe?: () => void;
  // Left out where My Trades has nothing to show for this trade.
  onOpenMyTrades?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useRevealOnChange(ref, receipt);
  // The pressed button is gone; move focus here so the answer is read out.
  useEffect(() => {
    // Never while the member is typing somewhere else.
    if (document.activeElement?.matches('input, textarea, select')) return;
    ref.current?.focus({ preventScroll: true });
  }, [receipt]);
  return (
    <div
      ref={ref}
      className={receiptCls}
      data-testid="ah-receipt"
      role="status"
      tabIndex={-1}
    >
      <div className="receipt-copy">
        <strong>
          <Icon icon="circle-check" /> {receipt.title}
        </strong>
        <p>{receipt.message}</p>
      </div>
      <p className="receipt-balance">
        Your balance: {addCommasToNumber(coins)} Coins
      </p>
      <div className="receipt-actions">
        {onBackToRecipe && (
          <Button
            variant="solid"
            color="green"
            tone="flat"
            uppercase={false}
            onClick={onBackToRecipe}
          >
            Back to recipe
          </Button>
        )}
        <Button
          variant={onBackToRecipe ? 'outline' : 'solid'}
          color={onBackToRecipe ? 'darkerGray' : 'green'}
          tone="flat"
          uppercase={false}
          onClick={onDone}
        >
          Done
        </Button>
        {onOpenMyTrades && (
          <Button
            variant="outline"
            color="darkerGray"
            tone="flat"
            uppercase={false}
            onClick={onOpenMyTrades}
          >
            See My Trades
          </Button>
        )}
      </div>
    </div>
  );
}

const receiptCls = css`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border: 1px solid #86efac;
  border-radius: 10px;
  background: #f0fdf4;
  scroll-margin: 76px 0 96px;
  outline: none;
  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.45;
    color: #14532d;
    overflow-wrap: anywhere;
  }
  .receipt-copy strong {
    display: block;
    margin-bottom: 4px;
    font-size: 16px;
    color: #166534;
  }
  .receipt-balance {
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  .receipt-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .receipt-actions button {
    flex: 1 1 130px;
    min-height: 44px;
  }
`;
