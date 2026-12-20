import React, { useMemo, useState } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import moment from 'moment';
import UsernameText from '~/components/Texts/UsernameText';
import Button from '~/components/Button';
import { useAppContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';

export default function OfferListItem({
  offer,
  onHideOffer,
  onUserMenuShownChange,
  onAcceptClick,
  cardId,
  ownerId,
  userLinkColor,
  userId
}: {
  offer: any;
  onHideOffer: (offerId: number) => Promise<void>;
  onUserMenuShownChange: (v: boolean) => void;
  onAcceptClick: (offer: any) => void;
  cardId: number;
  ownerId: number;
  userLinkColor: string;
  userId: number;
}) {
  const [accepting, setAccepting] = useState(false);
  const [togglingHide, setTogglingHide] = useState(false);
  const isOwner = ownerId === userId;
  const isOwnOffer = offer.userId === userId;
  const deleteAICardOffer = useAppContext(
    (v) => v.requestHelpers.deleteAICardOffer
  );
  const displayedTimeStamp = useMemo(
    () => moment.unix(offer.timeStamp).format('lll'),
    [offer.timeStamp]
  );
  return (
    <ErrorBoundary componentPath="components/Modals/AICardModal/Offers/OfferListItem">
      <nav
        className={css`
          min-height: 6rem;
          padding: 10px;
          overflow-wrap: anywhere;
          color: var(--tw-body, #334155);
          display: flex;
          justify-content: center;
          align-items: center;
          font-size: 1.6rem;
          @media (max-width: ${mobileMaxWidth}) {
            min-height: 48px;
            font-size: 1.1rem;
          }
        `}
      >
        <div
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.8rem',
            justifyContent: 'space-between'
          }}
        >
          <div
            style={{
              flexGrow: 1,
              display: 'flex',
              flexBasis: '16rem',
              minWidth: 0
            }}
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
                <span> offer </span> from{' '}
              </span>
              <UsernameText
                onMenuShownChange={onUserMenuShownChange}
                color={Color[userLinkColor]()}
                displayedName={offer.userId === userId ? 'you' : offer?.username}
                user={{
                  username: offer?.username,
                  id: offer?.userId
                }}
              />{' '}
              <span
                className={css`
                  font-size: 1.2rem;
                  color: ${Color.darkGray()};
                  @media (max-width: ${mobileMaxWidth}) {
                    font-size: 1.1rem;
                  }
                `}
              >
                ({displayedTimeStamp})
              </span>
            </div>
          </div>
          {isOwner && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Button
                onClick={handleAcceptClick}
                color="oceanBlue"
                variant="solid"
                mobilePadding="0.5rem"
                style={{ borderRadius: 9 }}
                loading={accepting}
              >
                <span
                  className={css`
                    font-size: 1.5rem;
                    @media (max-width: ${mobileMaxWidth}) {
                      font-size: 1.1rem;
                    }
                  `}
                >
                  {isOwnOffer ? 'Take Coins' : 'Accept'}
                </span>
              </Button>
              {!isOwnOffer && (
                <Button
                  onClick={handleToggleHide}
                  color="darkGray"
                  variant="ghost"
                  mobilePadding="0.5rem"
                  style={{ borderRadius: 9 }}
                  loading={togglingHide}
                >
                  <Icon icon="eye-slash" />
                  <span
                    className={css`
                      margin-left: 0.5rem;
                      font-size: 1.5rem;
                      @media (max-width: ${mobileMaxWidth}) {
                        font-size: 1.1rem;
                      }
                    `}
                  >
                    Hide
                  </span>
                </Button>
              )}
            </div>
          )}
        </div>
      </nav>
    </ErrorBoundary>
  );

  async function handleToggleHide() {
    setTogglingHide(true);
    try {
      await onHideOffer(offer.id);
    } finally {
      setTogglingHide(false);
    }
  }

  async function handleAcceptClick() {
    if (offer.userId === userId) {
      try {
        setAccepting(true);
        await deleteAICardOffer({
          offerId: offer.id,
          userId,
          cardId
        });
      } catch (error) {
        console.error(error);
        setAccepting(false);
      }
    } else {
      onAcceptClick(offer);
    }
  }
}
