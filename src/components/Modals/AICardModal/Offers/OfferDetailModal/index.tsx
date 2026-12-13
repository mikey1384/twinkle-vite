import React, { useEffect, useMemo, useRef, useState } from 'react';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import OfferListItem from './OfferListItem';
import RoundList from '~/components/RoundList';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import Loading from '~/components/Loading';
import { Color } from '~/constants/css';
import { useAppContext, useChatContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { applyCanonicalCoinsAndReconcile } from '~/helpers/canonicalUserCoins';

export default function OfferDetailModal({
  onHide,
  cardId,
  hiddenOfferIds,
  onHideOffer,
  onUserMenuShownChange,
  onSetActiveTab,
  ownerId,
  price,
  userLinkColor,
  usermenuShown,
  userId
}: {
  onHide: () => void;
  cardId: number;
  hiddenOfferIds: number[];
  onHideOffer: (offerId: number) => Promise<void>;
  onUserMenuShownChange: (v: boolean) => void;
  onSetActiveTab: (v: string) => void;
  ownerId: number;
  price: number;
  userLinkColor: string;
  usermenuShown: boolean;
  userId: number;
}) {
  const isAcceptingRef = useRef(false);
  const loadCoins = useAppContext((v) => v.requestHelpers.loadCoins);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const onUpdateAICard = useChatContext((v) => v.actions.onUpdateAICard);
  const [offerAcceptModalObj, setOfferAcceptModalObj] = useState<{
    [key: string]: any;
  } | null>(null);
  const [offers, setOffers] = useState<{ [key: string]: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreShown, setLoadMoreShown] = useState(false);
  const getOffersForCardByPrice = useAppContext(
    (v) => v.requestHelpers.getOffersForCardByPrice
  );
  const sellAICard = useAppContext((v) => v.requestHelpers.sellAICard);
  const hiddenSet = useMemo(() => new Set(hiddenOfferIds), [hiddenOfferIds]);
  const visibleOffers = useMemo(
    () => offers.filter((offer) => !hiddenSet.has(offer.id)),
    [offers, hiddenSet]
  );
  useEffect(() => {
    init();
    async function init() {
      setLoading(true);
      const { offers, loadMoreShown } = await getOffersForCardByPrice({
        cardId,
        price
      });
      setOffers(offers);
      setLoadMoreShown(loadMoreShown);
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Modal
      modalKey="OfferDetailModal"
      isOpen
      onClose={onHide}
      size="md"
      modalLevel={2}
      closeOnBackdropClick={!usermenuShown}
      header={
        <div>
          <Icon style={{ color: Color.brownOrange() }} icon="coins" />{' '}
          {addCommasToNumber(price)} Offers
        </div>
      }
      footer={
        <Button variant="ghost" style={{ borderRadius: 9 }} onClick={onHide}>
          Close
        </Button>
      }
    >
      <div style={{ width: '100%' }}>
        <RoundList>
          {loading ? (
            <Loading />
          ) : visibleOffers.length === 0 ? (
            <div
              style={{
                padding: '2rem',
                textAlign: 'center',
                color: Color.darkGray(),
                fontSize: '1.3rem'
              }}
            >
              No offers at this price
            </div>
          ) : (
            visibleOffers.map((offer) => (
              <OfferListItem
                key={offer.id}
                cardId={cardId}
                ownerId={ownerId}
                offer={offer}
                onHideOffer={onHideOffer}
                onAcceptClick={(offer) => setOfferAcceptModalObj(offer)}
                userLinkColor={userLinkColor}
                onUserMenuShownChange={onUserMenuShownChange}
                userId={userId}
              />
            ))
          )}
        </RoundList>
        {!loading && loadMoreShown && (
          <LoadMoreButton
            style={{ marginTop: '1rem' }}
            loading={loadingMore}
            filled
            onClick={handleLoadMoreoffers}
          />
        )}
      </div>
      {!!offerAcceptModalObj && (
        <ConfirmModal
          modalOverModal
          onHide={() => setOfferAcceptModalObj(null)}
          title={<div>Accept offer for card #{cardId}</div>}
          description={
            <div>
              Accept{' '}
              <Icon style={{ color: Color.brownOrange() }} icon="coins" />
              <b style={{ color: Color.darkerGray(), marginLeft: '2px' }}>
                {addCommasToNumber(price)}
              </b>{' '}
              offer for <b>Card #{cardId}</b> from{' '}
              <b>{offerAcceptModalObj?.username}</b>?
            </div>
          }
          descriptionFontSize="1.7rem"
          onConfirm={handleConfirmAcceptOffer}
        />
      )}
    </Modal>
  );

  async function handleConfirmAcceptOffer() {
    if (!isAcceptingRef.current) {
      isAcceptingRef.current = true;
      try {
        const result = await sellAICard({
          offerId: offerAcceptModalObj?.id
        });
        void applyCanonicalCoinsAndReconcile({
          coins: result.coins,
          loadCoins,
          onSetUserState,
          userId
        });
        onUpdateAICard({ cardId, newState: result.card });
        setOfferAcceptModalObj(null);
        onSetActiveTab('myMenu');
        onHide();
      } finally {
        isAcceptingRef.current = false;
      }
    }
  }

  async function handleLoadMoreoffers() {
    setLoadingMore(true);
    const { offers: loadedOffers, loadMoreShown } =
      await getOffersForCardByPrice({
        cardId,
        price,
        lastTimeStamp: offers[offers.length - 1].timeStamp
      });
    setOffers((v) => [...v, ...loadedOffers]);
    setLoadMoreShown(loadMoreShown);
    setLoadingMore(false);
  }
}
