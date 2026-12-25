import React, { useMemo, useState } from 'react';
import Modal from '~/components/Modal';
import { AcquisitionLine } from './CardHistory';
import type { CardAcquisition } from './useCardHistory';
import LegacyModalLayout from '~/components/Modal/LegacyModalLayout';
import Button from '~/components/Button';
import Input from '~/components/Texts/Input';
import Icon from '~/components/Icon';
import MarketPriceGuide from '~/components/Market/MarketPriceGuide';
import type { MarketPriceHistoryPayload } from '~/components/Market/types';
import { useMarketPriceHistory } from '~/components/Market/useMarketPriceHistory';
import { isTotalMysteryQuality } from '~/components/AICard/totalMysteryGlow';
import { useAppContext, useChatContext } from '~/contexts';
import { borderRadius, Color } from '~/constants/css';
import { SITE_NAME } from '~/constants/siteBrand';

export default function SellModal({
  acquisition,
  burnXP,
  card,
  displayOfferPrice,
  minimumOfferPrice,
  offers,
  offersLoaded,
  onHide,
  priceGuideData
}: {
  acquisition?: CardAcquisition | null;
  burnXP?: number | string | null;
  card: any;
  displayOfferPrice: number;
  minimumOfferPrice: number;
  offers: any[];
  offersLoaded: boolean;
  onHide: () => void;
  priceGuideData?: MarketPriceHistoryPayload | null;
}) {
  const [posting, setPosting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const listAICard = useAppContext((v) => v.requestHelpers.listAICard);
  const onListAICard = useChatContext((v) => v.actions.onListAICard);
  const [amount, setAmount] = useState(0);
  const offerers = useMemo(() => {
    if (!offers || !offers.length) return [];
    return offers[0].users;
  }, [offers]);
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
      modalKey="SellModal"
      isOpen
      onClose={onHide}
      modalLevel={2}
      hasHeader={false}
      bodyPadding={0}
    >
      <LegacyModalLayout>
        <header>List for Sale</header>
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
              <div style={{ width: '100%', maxWidth: '44rem' }}>
                <MarketPriceGuide
                  data={activeGuideData}
                  loading={fetchedGuide.loading && !activeGuideData}
                  burnXP={burnXP}
                  onUseMedian={(median) => {
                    setErrorMessage('');
                    const nextVal = Math.max(median, minimumOfferPrice + 1);
                    setAmount(Math.min(nextVal, 999_999_999));
                  }}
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
              <Icon
                style={{ color: Color.brownOrange() }}
                icon="coins"
              />
              )
            </div>
            {acquisition?.type === 'bought' && (
              <AcquisitionLine acquisition={acquisition} />
            )}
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
            {errorMessage && (
              <div
                style={{
                  color: Color.red(),
                  fontSize: '1.4rem',
                  marginTop: '0.5rem'
                }}
              >
                {errorMessage}
              </div>
            )}
            <Button
              variant="solid"
              color="oceanBlue"
              onClick={handleCompleteListing}
              loading={posting}
              disabled={!amount || !offersLoaded}
              style={{
                borderRadius: 9,
                fontSize: '1.4rem',
                marginTop: '0.8rem'
              }}
            >
              List for Sale
            </Button>
            {offerers.length > 0 && (
              <div
                style={{
                  width: '100%',
                  maxWidth: '40rem',
                  textAlign: 'center',
                  fontSize: '1.4rem',
                  marginTop: '0.8rem',
                  color: Color.darkerGray()
                }}
              >
                {offerers.length} user{offerers.length === 1 ? '' : 's'} made
                offer for this card at {displayOfferPrice} {SITE_NAME} Coins. You
                can either accept their offer or list it for sale at a higher
                price.
              </div>
            )}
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
    setErrorMessage('');
    const newAmount = Number(amount.replace(/[^0-9]/g, ''));
    setAmount(Math.min(newAmount, 999_999_999));
  }

  async function handleCompleteListing() {
    if (amount < minimumOfferPrice + 1) {
      setErrorMessage(`The minimum price is ${minimumOfferPrice + 1}`);
      return;
    }
    setPosting(true);
    try {
      const result = await listAICard({ cardId: card.id, price: amount });
      if (result?.success && Number(result?.card?.id) === Number(card.id)) {
        onListAICard({ card: result.card });
        onHide();
      }
    } catch (error: any) {
      setErrorMessage(
        error?.response?.data?.error || error?.message || 'Listing failed'
      );
    } finally {
      setPosting(false);
    }
  }
}
