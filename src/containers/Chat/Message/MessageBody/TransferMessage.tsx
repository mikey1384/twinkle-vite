import React, { useMemo } from 'react';
import CardThumb from '~/components/CardThumb';
import { useChatContext } from '~/contexts';
import MarketNotice, { SaleNotice } from './MarketNotice';

export default function TransferMessage({
  myId,
  myUsername,
  partner,
  transferDetails,
  onSetAICardModalCardId
}: {
  myId: number;
  myUsername: string;
  partner: {
    id: number;
    username: string;
  };
  transferDetails: any;
  onSetAICardModalCardId: (cardId: number) => void;
}) {
  const cardObj = useChatContext((v) => v.state.cardObj);
  const card = transferDetails.card;
  const transferredCardIsBurned = useMemo(
    () => !!cardObj[card?.id]?.isBurned,
    [cardObj, card?.id]
  );
  const isPurchase = !!transferDetails.askId;
  const isSale = !!transferDetails.offerId;
  const me = { id: myId, username: myUsername };
  const art = (
    <CardThumb
      card={{ ...card, isBurned: !!card?.isBurned || transferredCardIsBurned }}
    />
  );

  if (!isPurchase && !isSale) {
    return (
      <MarketNotice
        art={art}
        componentPath="Chat/Message/TransferMessage"
        onOpen={handleOpen}
      >
        {() => null}
      </MarketNotice>
    );
  }
  return (
    <SaleNotice
      art={art}
      myId={myId}
      buyer={transferDetails.to === myId ? me : partner}
      seller={transferDetails.from === myId ? me : partner}
      soldBySeller={!isPurchase}
      what={`Card #${card.id}`}
      price={
        isPurchase ? transferDetails.ask?.price : transferDetails.offer?.price
      }
      timeStamp={transferDetails.timeStamp}
      onOpen={handleOpen}
    />
  );

  function handleOpen() {
    onSetAICardModalCardId(card.id);
  }
}
