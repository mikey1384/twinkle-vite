import React from 'react';
import Icon from '~/components/Icon';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import OwnerMenu from './OwnerMenu';
import NonOwnerMenu from './NonOwnerMenu';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

export default function ListedMenu({
  burnXP,
  cardId,
  medianPrice,
  myId,
  myOffer,
  onRefreshListing,
  onSetWithdrawOfferModalShown,
  onSetOfferModalShown,
  userIsOwner,
  askPrice
}: {
  burnXP: number | string;
  cardId: number;
  medianPrice?: number | null;
  myId: number;
  myOffer: any;
  onRefreshListing: (message: string) => void;
  onSetWithdrawOfferModalShown: (v: boolean) => void;
  onSetOfferModalShown: (v: boolean) => void;
  userIsOwner: boolean;
  askPrice: number;
}) {
  const { colorKey: xpNumberColorKey } = useRoleColor('xpNumber', {
    fallback: 'logoGreen'
  });
  const xpNumberColor =
    xpNumberColorKey && xpNumberColorKey in Color
      ? xpNumberColorKey
      : 'logoGreen';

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
        flexDirection: 'column'
      }}
    >
      <div
        style={{
          flexDirection: 'column'
        }}
        className={css`
          padding: 1rem;
          font-size: 1.6rem;
          @media (max-width: ${mobileMaxWidth}) {
            padding: 0.5rem;
            font-size: 1.1rem;
          }
        `}
      >
        <div
          style={{ width: '100%', textAlign: 'center', marginBottom: '1rem' }}
        >
          <b style={{ color: Color.redOrange() }}>Burn</b> value
          <div style={{ marginTop: '0.5rem' }}>
            <b style={{ color: Color[xpNumberColor]() }}>
              {addCommasToNumber(burnXP)}
            </b>{' '}
            <b style={{ color: Color.gold() }}>XP</b>
          </div>
          <p
            className={css`
              margin-top: 0.5rem;
              font-size: 1.1rem;
              @media (max-width: ${mobileMaxWidth}) {
                margin-top: 0.3rem;
                font-size: 1.1rem;
              }
            `}
          >
            (Burning this card yields{' '}
            <b style={{ color: Color[xpNumberColor]() }}>
              {addCommasToNumber(burnXP)}
            </b>{' '}
            <b style={{ color: Color.gold() }}>XP</b>)
          </p>
        </div>
        {userIsOwner ? (
          <div style={{ textAlign: 'center' }}>
            You listed this card for
            <div style={{ marginTop: '0.5rem' }}>
              <Icon
                style={{ color: Color.brownOrange() }}
                icon="coins"
              />
              <span
                style={{
                  marginLeft: '0.5rem',
                  fontWeight: 'bold',
                  color: Color.darkerGray()
                }}
              >
                {addCommasToNumber(askPrice)}
              </span>
            </div>
          </div>
        ) : (
          <div style={{ textAlign: 'center' }}>
            Buy this card for
            <div
              style={{
                marginTop: '0.5rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Icon
                style={{ color: Color.brownOrange() }}
                icon="coins"
              />
              <span
                style={{
                  marginLeft: '0.5rem',
                  color: Color.darkerGray(),
                  fontWeight: 'bold'
                }}
              >
                {addCommasToNumber(askPrice)}
              </span>
            </div>
          </div>
        )}
      </div>
      {userIsOwner ? (
        <OwnerMenu style={{ marginTop: '1rem' }} cardId={cardId} />
      ) : (
        <NonOwnerMenu
          myId={myId}
          myOffer={myOffer}
          onRefreshListing={onRefreshListing}
          cardId={cardId}
          medianPrice={medianPrice}
          price={askPrice}
          onSetOfferModalShown={onSetOfferModalShown}
          onSetWithdrawOfferModalShown={onSetWithdrawOfferModalShown}
          className={css`
            margin-top: 1rem;
            @media (max-width: ${mobileMaxWidth}) {
              margin-top: 0;
            }
          `}
        />
      )}
    </div>
  );
}
