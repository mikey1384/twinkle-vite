import React, { useMemo, useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import ErrorBoundary from '~/components/ErrorBoundary';
import moment from 'moment';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { SITE_NAME } from '~/constants/siteBrand';
import { useReplyCardPresentation } from './ReplyCardPresentation';

interface Member {
  id: number;
  username: string;
}

// The wide notice every sale and offer uses in chat: the thing on both sides,
// what happened in the middle. Pressing it opens the thing.
export default function MarketNotice({
  art,
  children,
  componentPath,
  timeStamp,
  onOpen
}: {
  art: React.ReactNode;
  children: (
    onMenuShownChange: (shown: boolean) => void
  ) => React.ReactNode;
  componentPath: string;
  timeStamp?: number;
  onOpen: () => void;
}) {
  const inReply = useReplyCardPresentation();
  const [usermenuShown, setUsermenuShown] = useState(false);
  const displayedTimeStamp = useMemo(
    () => (timeStamp ? moment.unix(timeStamp).format('lll') : ''),
    [timeStamp]
  );

  return (
    <ErrorBoundary componentPath={componentPath}>
      <div
        data-quote-own-click
        style={{
          width: '100%',
          padding: inReply ? '1rem' : '2rem 1rem',
          display: 'flex',
          justifyContent: 'center',
          flexDirection: 'column',
          marginTop: inReply ? 0 : '3rem',
          marginBottom: inReply ? 0 : '3rem',
          borderRadius: inReply ? '0.8rem' : undefined
        }}
        className={css`
          cursor: pointer;
          background: ${Color.whiteGray()};
          &:hover {
            background: ${Color.highlightGray()};
          }
        `}
        onClick={() => {
          if (!usermenuShown) onOpen();
        }}
      >
        <div
          className={css`
            display: flex;
            width: 100%;
            height: 100%;
            padding: ${inReply ? '0' : '0 2rem'};
            @media (max-width: ${mobileMaxWidth}) {
              padding: 0 0.5rem 0 0.5rem;
            }
          `}
        >
          <div
            className={css`
              display: flex;
              justify-content: flex-start;
              align-items: center;
              width: 5rem;
            `}
          >
            {art}
          </div>
          <div
            className={css`
              width: ${inReply ? 'auto' : 'calc(100% - 5rem)'};
              flex: ${inReply ? '1 1 0' : 'initial'};
              min-width: 0;
              margin: ${inReply ? '0 0.8rem' : '0 0 0 3rem'};
              display: flex;
              flex-direction: column;
              justify-content: center;
              align-items: center;
            `}
          >
            <div
              className={css`
                flex-grow: 1;
                display: flex;
                justify-content: center;
                font-size: ${inReply ? '1.3rem' : '1.7rem'};
                line-height: 1.5;
                @media (max-width: ${mobileMaxWidth}) {
                  font-size: 1.2rem;
                }
              `}
            >
              <div
                style={{
                  display: 'flex',
                  width: '100%',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center'
                }}
              >
                {children(setUsermenuShown)}
                {displayedTimeStamp && (
                  <div
                    className={css`
                      font-size: 1.3rem;
                      margin-top: ${inReply ? '0.5rem' : '1.7rem'};
                      font-family: Roboto, sans-serif;
                      color: ${Color.darkerGray()};
                      @media (max-width: ${mobileMaxWidth}) {
                        font-size: 1.2rem;
                      }
                    `}
                  >
                    {displayedTimeStamp}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div
            className={css`
              display: flex;
              justify-content: flex-end;
              align-items: center;
              width: 5rem;
            `}
          >
            {art}
          </div>
        </div>
      </div>
    </ErrorBoundary>
  );
}

// "You bought Card #12 from Leo for 300 Twinkle Coins", or "Leo sold Card #12
// to you ..." when the seller is the one who finished the sale.
export function SaleNotice({
  art,
  buyer,
  myId,
  price,
  seller,
  soldBySeller,
  timeStamp,
  what,
  onOpen
}: {
  art: React.ReactNode;
  buyer: Member;
  myId: number;
  price: number;
  seller: Member;
  soldBySeller: boolean;
  timeStamp: number;
  what: string;
  onOpen: () => void;
}) {
  const [first, second] = soldBySeller ? [seller, buyer] : [buyer, seller];
  return (
    <MarketNotice
      art={art}
      componentPath={`Chat/Message/SaleNotice/${soldBySeller ? 'sell' : 'buy'}`}
      timeStamp={timeStamp}
      onOpen={onOpen}
    >
      {(onMenuShownChange) => (
        <div style={{ maxWidth: '100%', overflowWrap: 'anywhere' }}>
          <UsernameText
            displayedName={first.id === myId ? 'You' : first.username}
            color={Color.black()}
            onMenuShownChange={onMenuShownChange}
            user={first}
          />{' '}
          {soldBySeller ? 'sold' : 'bought'}{' '}
          <b style={{ color: Color.black() }}>{what}</b>{' '}
          {soldBySeller ? 'to' : 'from'}{' '}
          <UsernameText
            displayedName={second.id === myId ? 'you' : second.username}
            color={Color.black()}
            onMenuShownChange={onMenuShownChange}
            user={second}
          />{' '}
          for <b style={{ color: Color.black() }}>{addCommasToNumber(price)}</b>{' '}
          {SITE_NAME} {price === 1 ? 'Coin' : 'Coins'}
        </div>
      )}
    </MarketNotice>
  );
}
