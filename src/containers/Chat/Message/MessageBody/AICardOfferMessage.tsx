import React from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import CardThumb from '~/components/CardThumb';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { useChatContext } from '~/contexts';
import type { AICardOfferMessagePayload } from '~/helpers/aiCardOfferNotice';
import { SITE_NAME } from '~/constants/siteBrand';
import MarketNotice from './MarketNotice';

export default function AICardOfferMessage({
  myId,
  myUsername,
  offerDetails,
  senderUsername,
  timeStamp,
  onSetAICardModalCardId
}: {
  myId: number;
  myUsername: string;
  offerDetails: AICardOfferMessagePayload;
  senderUsername: string;
  timeStamp: number;
  onSetAICardModalCardId: (cardId: number) => void;
}) {
  const cardId = Number(offerDetails.cardId || 0);
  const price = Number(offerDetails.price || 0);
  const offerId = Number(offerDetails.offerId || 0);
  // Live overlay from the ai_card_sold / ai_card_offer_cancelled socket
  // events (general-room broadcasts, so both DM participants receive them).
  // Only terminal statuses land in this map, and an offer can never leave a
  // terminal state, so the overlay always wins over the hydrated payload.
  const liveStatus = useChatContext((v) =>
    offerId ? v.state.aiCardOfferNoticeStatusById?.[offerId] : undefined
  );
  const status = liveStatus || offerDetails.status;
  const offererIsMe = Number(offerDetails.offererId) === myId;

  return (
    <MarketNotice
      art={<CardThumb card={{ id: cardId } as any} />}
      componentPath="Chat/Message/AICardOfferMessage"
      timeStamp={timeStamp}
      onOpen={() => {
        if (cardId) onSetAICardModalCardId(cardId);
      }}
    >
      {(onMenuShownChange) => (
        <>
          <div>
            <UsernameText
              displayedName={offererIsMe ? 'You' : senderUsername}
              color={Color.black()}
              onMenuShownChange={onMenuShownChange}
              user={{
                id: Number(offerDetails.offererId),
                username: offererIsMe ? myUsername : senderUsername
              }}
            />{' '}
            made an offer on{' '}
            {offererIsMe ? (
              <b style={{ color: Color.black() }}>Card #{cardId}</b>
            ) : (
              <>
                your <b style={{ color: Color.black() }}>Card #{cardId}</b>
              </>
            )}{' '}
            for{' '}
            <b style={{ color: Color.black() }}>
              {addCommasToNumber(price)}
            </b>{' '}
            {SITE_NAME} {price === 1 ? 'Coin' : 'Coins'}
          </div>
          {status !== 'open' ? (
            <div
              className={css`
                margin-top: 0.5rem;
                font-size: 1.3rem;
                font-weight: bold;
                color: ${status === 'accepted'
                  ? Color.green()
                  : Color.darkerGray()};
                @media (max-width: ${mobileMaxWidth}) {
                  font-size: 1.1rem;
                }
              `}
            >
              {status === 'accepted'
                ? 'This offer was accepted.'
                : 'This offer has been withdrawn.'}
            </div>
          ) : null}
        </>
      )}
    </MarketNotice>
  );
}
