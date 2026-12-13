import React, { useMemo, useState } from 'react';
import Modal from '~/components/Modal';
import LegacyModalLayout from '~/components/Modal/LegacyModalLayout';
import Button from '~/components/Button';
import Input from '~/components/Texts/Input';
import Icon from '~/components/Icon';
import { useAppContext, useChatContext } from '~/contexts';
import { borderRadius, Color } from '~/constants/css';
import { SITE_NAME } from '~/constants/siteBrand';

export default function SellModal({
  card,
  displayOfferPrice,
  minimumOfferPrice,
  offers,
  offersLoaded,
  onHide
}: {
  card: any;
  displayOfferPrice: number;
  minimumOfferPrice: number;
  offers: any[];
  offersLoaded: boolean;
  onHide: () => void;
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
              height: '30rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column'
            }}
          >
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
            <Input
              onChange={handleAmountChange}
              placeholder="Amount"
              value={amount}
              style={{
                maxWidth: '25rem',
                fontSize: '1.7rem',
                padding: '0.5rem',
                borderRadius,
                lineHeight: 1.5,
                marginTop: '1rem'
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
                marginTop: '2rem'
              }}
            >
              List for Sale
            </Button>
            {offerers.length > 0 && (
              <div
                style={{
                  width: '50%',
                  fontSize: '1.4rem',
                  marginTop: '2rem',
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
