import React, { useState } from 'react';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import MyOffer from '../MyOffer';
import MakeOffer from '../MakeOffer';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { applyCanonicalCoinsAndReconcile } from '~/helpers/canonicalUserCoins';
import { isOverAskPrice } from '~/components/Market/MarketPriceGuide';

export default function NonOwnerMenu({
  cardId,
  className,
  medianPrice,
  myId,
  myOffer,
  onRefreshListing,
  onSetWithdrawOfferModalShown,
  onSetOfferModalShown,
  price,
  style
}: {
  cardId: number;
  className?: string;
  medianPrice?: number | null;
  myId: number;
  myOffer?: any;
  onRefreshListing: (message: string) => void;
  onSetWithdrawOfferModalShown: (v: boolean) => void;
  onSetOfferModalShown: (v: boolean) => void;
  price: number;
  style?: React.CSSProperties;
}) {
  const buyAICard = useAppContext((v) => v.requestHelpers.buyAICard);
  const loadCoins = useAppContext((v) => v.requestHelpers.loadCoins);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const onUpdateAICard = useChatContext((v) => v.actions.onUpdateAICard);
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins);
  const banned = useKeyContext((v) => v.myState.banned);
  const [quote, setQuote] = useState<{
    cardId: number;
    userId: number;
    price: number;
  } | null>(null);
  const notEnoughTwinkleCoins = twinkleCoins < price;
  const disabled = !myId || !Number.isSafeInteger(price) || price <= 0 ||
    !Number.isFinite(twinkleCoins) || notEnoughTwinkleCoins || !!myOffer || !!banned?.aiCards;
  const showOverAskHint = isOverAskPrice(price, medianPrice);
  return (
    <div
      style={{
        width: '100%',
        minWidth: 0,
        maxWidth: '100%',
        boxSizing: 'border-box',
        overflowWrap: 'anywhere',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        flexDirection: 'column',
        ...style
      }}
      className={className}
    >
      <div>
        <Button
          className={css`
            @media (max-width: ${mobileMaxWidth}) {
              padding: 0.7rem !important;
            }
          `}
          disabled={disabled}
          onClick={() => setQuote({ cardId, userId: myId, price })}
          color="oceanBlue"
        >
          {!disabled && (
            <Icon
              className={css`
                font-size: 1.6rem;
                @media (max-width: ${mobileMaxWidth}) {
                  font-size: 1.1rem !important;
                }
              `}
              icon="shopping-cart"
            />
          )}
          <span
            className={css`
              font-size: 1.6rem;
              @media (max-width: ${mobileMaxWidth}) {
                font-size: 1.1rem;
              }
            `}
            style={{ marginLeft: '0.7rem' }}
          >
            <span
              className={css`
                font-size: 1.6rem;
                @media (max-width: ${mobileMaxWidth}) {
                  font-size: 1.1rem !important;
                }
              `}
            >
              {notEnoughTwinkleCoins
                ? 'Not enough coins'
                : myOffer
                  ? 'Withdraw offer first'
                  : 'Buy'}
            </span>
          </span>
        </Button>
      </div>
      <div>
        {myOffer ? (
          <MyOffer
            className={css`
              margin-top: 3rem;
              @media (max-width: ${mobileMaxWidth}) {
                margin-top: 1.5rem;
              }
            `}
            onSetWithdrawOfferModalShown={onSetWithdrawOfferModalShown}
            myOffer={myOffer}
          />
        ) : (
          <MakeOffer
            myId={myId}
            className={css`
              margin-top: 1.7rem;
              @media (max-width: ${mobileMaxWidth}) {
                margin-top: 1rem;
              }
            `}
            onSetOfferModalShown={onSetOfferModalShown}
          />
        )}
      </div>
      {showOverAskHint ? (
        <div
          role="note"
          data-testid="listed-menu-over-ask-hint"
          className={css`
            margin-top: 1.2rem;
            padding: 0.7rem 1rem;
            border-radius: 8px;
            background: #fffbeb;
            border: 1px solid #fde68a;
            color: #92400e;
            font-size: 1.2rem;
            font-weight: 600;
            line-height: 1.4;
            text-align: center;
            max-width: 24rem;
          `}
        >
          Listed above typical sales — you can also make an offer
        </div>
      ) : null}
      {quote && quote.cardId === cardId && quote.userId === myId && (
        <ConfirmModal
          modalOverModal
          disabled={disabled || price !== quote.price}
          onHide={() => setQuote(null)}
          descriptionFontSize="1.7rem"
          title={`Buy Card #${cardId}`}
          description={price !== quote.price ? (
            'The price changed. Cancel to review the new price.'
          ) : (
            <span>
              Buy this card for <b>{addCommasToNumber(quote.price)}</b> coins?
            </span>
          )}
          onConfirm={handleConfirmBuy}
        />
      )}
    </div>
  );

  async function handleConfirmBuy() {
    if (
      disabled || !quote || quote.userId !== myId ||
      quote.cardId !== cardId || quote.price !== price
    ) return;
    try {
      const result = await buyAICard(cardId, quote.price, myId);
      void applyCanonicalCoinsAndReconcile({
        coins: result.coins,
        loadCoins,
        onSetUserState,
        userId: myId
      });
      onUpdateAICard({ cardId, newState: result.card });
    } catch (error: any) {
      onRefreshListing(
        error?.code === 'PRICE_CHANGED'
          ? 'The price changed. Review the new price before buying.'
          : error?.code === 'NOT_FOR_SALE'
            ? 'This card is no longer for sale.'
            : 'Couldn’t confirm the purchase. Check the updated card.'
      );
    } finally {
      setQuote(null);
    }
  }
}
