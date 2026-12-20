import React, { useState } from 'react';
import Modal from '~/components/Modal';
import LegacyModalLayout from '~/components/Modal/LegacyModalLayout';
import Button from '~/components/Button';
import Input from '~/components/Texts/Input';
import Icon from '~/components/Icon';
import MarketPriceGuide from '~/components/Market/MarketPriceGuide';
import type { MarketPriceHistoryPayload } from '~/components/Market/types';
import { useMarketPriceHistory } from '~/components/Market/useMarketPriceHistory';
import { isTotalMysteryQuality } from '~/components/AICard/totalMysteryGlow';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { borderRadius, Color } from '~/constants/css';
import { applyCanonicalCoinsAndReconcile } from '~/helpers/canonicalUserCoins';
import { useDirectMessageResponseUpdater } from '~/helpers/hooks/useCollaborationDirectMessageUpdater';

export default function OfferModal({
  askPrice,
  burnXP,
  card,
  cardId,
  onHide,
  myId,
  onSetOffers,
  priceGuideData,
  twinkleCoins
}: {
  askPrice: number;
  burnXP?: number | string | null;
  card?: {
    quality?: string | null;
    level?: number | null;
    isMystery?: number | boolean;
    isTotalMystery?: number | boolean;
  } | null;
  cardId: number;
  onHide: () => void;
  myId: number;
  onSetOffers: (arg: any) => void;
  priceGuideData?: MarketPriceHistoryPayload | null;
  twinkleCoins: number;
}) {
  const [posting, setPosting] = useState(false);
  const [amount, setAmount] = useState(0);
  const postAICardOffer = useAppContext(
    (v) => v.requestHelpers.postAICardOffer
  );
  const loadCoins = useAppContext((v) => v.requestHelpers.loadCoins);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const onUpdateAICard = useChatContext((v) => v.actions.onUpdateAICard);
  const updateDirectMessageResponse = useDirectMessageResponseUpdater();
  const banned = useKeyContext((v) => v.myState.banned);
  const askPriceIsLargerThanOne = askPrice > 1;
  const hiddenQuality =
    isTotalMysteryQuality(card?.quality) ||
    (Boolean(card?.isTotalMystery) && Boolean(card?.isMystery));
  const shouldFetchGuide =
    !priceGuideData &&
    Boolean(!hiddenQuality && (card?.quality || card?.level));
  const fetchedGuide = useMarketPriceHistory(
    shouldFetchGuide
      ? {
          assetType: 'ai_card',
          quality: card?.quality || null,
          level: card?.level ?? null,
          window: '30d'
        }
      : null,
    { enabled: shouldFetchGuide }
  );
  const activeGuideData = priceGuideData || fetchedGuide.data;

  return (
    <Modal
      modalKey="OfferModal"
      isOpen
      size="xl"
      onClose={onHide}
      modalLevel={2}
      hasHeader={false}
      bodyPadding={0}
    >
      <LegacyModalLayout>
        <header>Make an Offer</header>
        <main>
          <div
            style={{
              minHeight: '30rem',
              padding: '2rem 1.6rem',
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
              gap: '1.2rem'
            }}
          >
            {!hiddenQuality && (activeGuideData || fetchedGuide.loading) ? (
              <div style={{ width: '100%', maxWidth: '46rem' }}>
                <MarketPriceGuide
                  data={activeGuideData}
                  loading={fetchedGuide.loading && !activeGuideData}
                  burnXP={burnXP}
                  askPrice={askPrice > 0 ? askPrice : null}
                  onUseMedian={(median) => handleAmountChange(String(median))}
                />
              </div>
            ) : null}
            <div
              style={{
                fontSize: '1.7rem',
                fontWeight: 'bold',
                color: Color.darkerGray(),
                display: 'flex',
                alignItems: 'center'
              }}
            >
              Set price (
              <Icon style={{ color: Color.brownOrange() }} icon="coins" />)
            </div>
            <Input
              onChange={handleAmountChange}
              placeholder="Amount"
              value={amount}
              style={{
                maxWidth: '25rem',
                fontSize: '1.7rem',
                padding: '0.5rem',
                borderRadius,
                lineHeight: 1.5
              }}
            />
            <Button
              variant="solid"
              color="oceanBlue"
              loading={posting}
              onClick={handlePostOffer}
              disabled={!amount || !myId || !!banned?.aiCards}
              style={{
                borderRadius: 9,
                fontSize: '1.4rem',
                marginTop: '0.8rem'
              }}
            >
              Make Offer
            </Button>
          </div>
        </main>
        <footer>
          <Button variant="ghost" style={{ borderRadius: 9 }} onClick={onHide}>
            Close
          </Button>
        </footer>
      </LegacyModalLayout>
    </Modal>
  );

  function handleAmountChange(amount: string) {
    const newAmount = Number(amount.replace(/[^0-9]/g, ''));
    const amounts = [newAmount, twinkleCoins];
    if (askPriceIsLargerThanOne) {
      amounts.push(askPrice - 1);
    }
    setAmount(Math.min(...amounts));
  }

  async function handlePostOffer() {
    setPosting(true);
    try {
      const result = await postAICardOffer({ cardId, price: amount, userId: myId });
      updateDirectMessageResponse({ directMessage: result.directMessage });
      const confirmedOffer = result.offer;
      const confirmedOfferer = {
        ...confirmedOffer.user,
        offerId: confirmedOffer.id
      };
      onSetOffers((prevOffers: any[]) => {
        const nextOffers = [];
        let found = false;
        for (const offer of prevOffers) {
          const newOffer = { ...offer };
          if (offer.price === confirmedOffer.price) {
            found = true;
            newOffer.users = offer.users.some(
              (offerer: { offerId?: number }) =>
                offerer.offerId === confirmedOffer.id
            )
              ? offer.users
              : [...offer.users, confirmedOfferer];
          }
          nextOffers.push(newOffer);
        }
        if (!found) {
          nextOffers.unshift({
            price: confirmedOffer.price,
            users: [confirmedOfferer]
          });
        }
        return nextOffers;
      });
      void applyCanonicalCoinsAndReconcile({
        coins: result.coins,
        loadCoins,
        onSetUserState,
        userId: myId
      });
      onUpdateAICard({ cardId, newState: result.card });
      onHide();
    } finally {
      setPosting(false);
    }
  }
}
