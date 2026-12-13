import React, { useMemo, useState } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import OfferPriceListItem from './OfferPriceListItem';
import Icon from '~/components/Icon';
import MakeOffer from '../MakeOffer';
import { actionPanel } from '../actionPanel';
import Loading from '~/components/Loading';
import { useKeyContext } from '~/contexts';
import { getVisibleOfferGroups } from './helpers';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

export default function Offers({
  cardId,
  getOffersForCard,
  offers,
  hiddenOfferIds,
  onHideOffer,
  onSetOffers,
  onSetLoadMoreShown,
  onUserMenuShownChange,
  loaded,
  loadMoreShown,
  onSetActiveTab,
  onSetOfferModalShown,
  ownerId,
  usermenuShown
}: {
  cardId: number;
  getOffersForCard: any;
  offers: any[];
  hiddenOfferIds: number[];
  onHideOffer: (offerId: number) => Promise<void>;
  onSetOffers: (v: any) => void;
  onSetLoadMoreShown: (v: boolean) => void;
  onUserMenuShownChange: (v: boolean) => void;
  loaded: boolean;
  loadMoreShown: boolean;
  onSetActiveTab: (v: string) => void;
  onSetOfferModalShown: (v: boolean) => void;
  ownerId: number;
  usermenuShown: boolean;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const [loadingMore, setLoadingMore] = useState(false);
  const isOwner = ownerId === userId;

  const visibleOffers = useMemo(
    () => getVisibleOfferGroups(offers, isOwner ? hiddenOfferIds : []),
    [isOwner, offers, hiddenOfferIds]
  );

  return (
    <ErrorBoundary componentPath="components/Modals/AICardModal/UnlistedMenu/OwnerMenu/Offers">
      <div
        className={`${actionPanel} ${css`
          gap: 8px;
          max-height: max(280px, 42vh);
          overflow-y: auto;
          @media (max-width: ${mobileMaxWidth}) {
            max-height: max(220px, 38vh);
          }
        `}`}
      >
        {loaded ? (
          visibleOffers.length === 0 ? (
            <div
              className={css`
                flex: 1;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                text-align: center;
                gap: 6px;
                font-size: 13px;
                line-height: 1.45;
                color: var(--tw-muted, #64748b);
                strong {
                  color: var(--tw-body, #334155);
                  font-size: 16px;
                }
              `}
            >
              <Icon icon="coins" style={{ fontSize: 21, opacity: 0.65, marginBottom: 4 }} />
              <strong>No offers yet</strong>
              <span>{isOwner ? 'Offers for this card will appear here.' : 'Be the first to make an offer.'}</span>
              {!isOwner && (
                <MakeOffer
                  style={{ marginTop: 8 }}
                  myId={userId}
                  onSetOfferModalShown={onSetOfferModalShown}
                />
              )}
            </div>
          ) : (
            <>
              {visibleOffers.map((offer) => {
                let offerers = offer.users;
                const myOffer = offerers.find(
                  (offerer: { id: number }) => offerer.id === userId
                );
                if (myOffer) {
                  offerers = [myOffer].concat(
                    offerers.filter(
                      (offerer: { id: number }) => offerer.id !== userId
                    )
                  );
                }
                return (
                  <OfferPriceListItem
                    key={offer.price}
                    cardId={cardId}
                    offer={offer}
                    offerers={offerers}
                    hiddenOfferIds={isOwner ? hiddenOfferIds : []}
                    onHideOffer={onHideOffer}
                    onSetActiveTab={onSetActiveTab}
                    onUserMenuShownChange={onUserMenuShownChange}
                    ownerId={ownerId}
                    userId={userId}
                    usermenuShown={usermenuShown}
                  />
                );
              })}
            </>
          )
        ) : (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Loading />
          </div>
        )}
        {loadMoreShown && (
          <LoadMoreButton
            filled
            loading={loadingMore}
            onClick={handleLoadMore}
            style={{
              width: '100%',
              borderRadius: 9,
              border: 0
            }}
          />
        )}
      </div>
    </ErrorBoundary>
  );

  async function handleLoadMore() {
    setLoadingMore(true);
    const lastPrice = offers[offers.length - 1].price;
    const { offers: loadedOffers, loadMoreShown } = await getOffersForCard({
      cardId,
      lastPrice
    });
    onSetOffers((prevOffers: any[]) => [...prevOffers, ...loadedOffers]);
    onSetLoadMoreShown(loadMoreShown);
    setLoadingMore(false);
  }
}
