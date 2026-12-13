import React, { useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import Icon from '~/components/Icon';
import ErrorBoundary from '~/components/ErrorBoundary';
import OfferDetailModal from './OfferDetailModal';
import { Color } from '~/constants/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { css } from '@emotion/css';
import { useRoleColor } from '~/theme/hooks/useRoleColor';


export default function OfferPriceListItem({
  cardId,
  offer,
  offerers,
  hiddenOfferIds,
  onHideOffer,
  ownerId,
  onSetActiveTab,
  onUserMenuShownChange,
  usermenuShown,
  userId
}: {
  cardId: number;
  offer: any;
  offerers: any[];
  hiddenOfferIds: number[];
  onHideOffer: (offerId: number) => Promise<void>;
  ownerId: number;
  onSetActiveTab: (v: string) => void;
  onUserMenuShownChange: (v: boolean) => void;
  usermenuShown: boolean;
  userId: number;
}) {
  const [offerDetailModalShown, setOfferDetailModalShown] = useState(false);
  const { colorKey: userLinkColorKey } = useRoleColor('userLink', {
    fallback: 'logoBlue'
  });
  const userLinkColor =
    userLinkColorKey && userLinkColorKey in Color
      ? userLinkColorKey
      : 'logoBlue';

  return (
    <ErrorBoundary componentPath="components/Modals/AICardModal/Offers/OfferListItem">
      <div
        className={css`
          flex: none;
          display: flex;
          gap: 8px;
          justify-content: space-between;
          align-items: center;
          min-height: 48px;
          padding: 12px;
          border: 1px solid var(--tw-line, #e2e8f0);
          border-radius: 9px;
          background: var(--tw-surface, #fff);
          color: var(--tw-muted, #64748b);
          font-size: 13px;
          line-height: 1.5;
          overflow-wrap: anywhere;
          cursor: pointer;
          @media (hover: hover) and (pointer: fine) {
            &:hover {
              border-color: #cbd5e1;
              background: var(--tw-well-hover, #f1f5f9);
            }
          }
        `}
        onClick={() => setOfferDetailModalShown(true)}
      >
        <div>
          <Icon
            style={{ color: Color.brownOrange() }}
            icon="coins"
          />
          <span style={{ marginLeft: '0.5rem' }}>
            <b style={{ color: Color.darkerGray() }}>
              {addCommasToNumber(offer.price)}
            </b>
            {' coins'}
          </span>
          <br />
          From{' '}
          <UsernameText
            onMenuShownChange={onUserMenuShownChange}
            color={Color[userLinkColor]()}
            displayedName={
              offerers[0]?.id === userId ? 'you' : offerers[0]?.username
            }
            user={{
              username: offerers[0]?.username,
              id: offerers[0]?.id
            }}
          />
          {offerers.length > 1 ? (
            <span>
              {' '}
              and {offerers.length - 1} other
              {offerers.length - 1 > 1 ? 's' : ''}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          aria-label={`View offers for ${offer.price} coins`}
          className={css`
            background: transparent;
            color: inherit;
            padding: 8px;
            border: 0;
            cursor: pointer;
          `}
        >
          <Icon icon="chevron-right" />
        </button>
      </div>
      {offerDetailModalShown && (
        <OfferDetailModal
          price={offer.price}
          cardId={cardId}
          hiddenOfferIds={hiddenOfferIds}
          onHideOffer={onHideOffer}
          onHide={() => setOfferDetailModalShown(false)}
          ownerId={ownerId}
          onSetActiveTab={onSetActiveTab}
          onUserMenuShownChange={onUserMenuShownChange}
          userLinkColor={userLinkColor}
          usermenuShown={usermenuShown}
          userId={userId}
        />
      )}
    </ErrorBoundary>
  );
}
