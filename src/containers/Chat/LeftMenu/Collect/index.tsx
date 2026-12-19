import React from 'react';
import { useKeyContext } from '~/contexts';
import { Color, mobileMaxWidth, tabletMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import {
  AI_CARD_CHAT_TYPE,
  TRADE_CHAT_TYPE,
  VOCAB_CHAT_TYPE
} from '~/constants/defaultValues';
import Icon from '~/components/Icon';
import ErrorBoundary from '~/components/ErrorBoundary';
import AICards from './AICards';
import Vocabulary from './Vocabulary';

export default function Collect({
  aiCardSelected,
  vocabSelected,
  tradeSelected = false,
  onClick
}: {
  aiCardSelected: boolean;
  vocabSelected: boolean;
  tradeSelected?: boolean;
  onClick: () => void;
}) {
  const collectType = useKeyContext((v) => v.myState.collectType);
  const displayedCollectType = tradeSelected
    ? TRADE_CHAT_TYPE
    : vocabSelected
      ? VOCAB_CHAT_TYPE
      : aiCardSelected
        ? AI_CARD_CHAT_TYPE
        : collectType;

  return (
    <ErrorBoundary componentPath="Chat/LeftMenu/Collect">
      <div
        role="button"
        tabIndex={0}
        aria-label={
          displayedCollectType === TRADE_CHAT_TYPE
            ? 'Trade'
            : displayedCollectType === AI_CARD_CHAT_TYPE
              ? 'AI Cards'
              : 'Word Master'
        }
        style={{
          cursor: 'pointer',
          borderBottom: '1px solid var(--ui-border)',
          background:
            aiCardSelected || vocabSelected || tradeSelected
              ? Color.highlightGray()
              : undefined
        }}
        className={`unselectable ${css`
          padding: 1rem;
          &:hover {
            background: ${Color.checkboxAreaGray()};
          }
          &:focus-visible { outline: 2px solid #64748b; outline-offset: -2px; }
          @container chat-channels (max-width: 180px) {
            padding: 0.7rem 0.6rem;
            > div > div:first-child {
              font-size: calc(14 * var(--px));
              display: flex;
              align-items: center;
              > svg { flex-shrink: 0; }
            }
            p { font-size: calc(12 * var(--px)); }
          }
@media (width > 1512px) { @container chat-channels (max-width: 18rem) {
            padding: 0.7rem 0.6rem;
            > div > div:first-child {
              font-size: calc(14 * var(--px));
              display: flex;
              align-items: center;
              > svg { flex-shrink: 0; }
            }
            p { font-size: calc(12 * var(--px)); }
          } }
        `}`}
        onClick={onClick}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onClick();
          }
        }}
      >
        {displayedCollectType === TRADE_CHAT_TYPE ? (
          <div style={{ height: '5rem', position: 'relative' }}>
            <div
              className={css`
                font-size: 1.7rem;
                @media (min-width: ${mobileMaxWidth}) and (max-width: ${tabletMaxWidth}) {
                  font-size: 1.3rem;
                }
              `}
            >
              <Icon icon="exchange-alt" />
              <span style={{ fontWeight: 'bold', marginLeft: '0.7rem' }}>
                Trade
              </span>
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0 }}>
              <p
                style={{
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  width: '100%'
                }}
              >
                Auction House, Satchel &amp; Shares
              </p>
            </div>
          </div>
        ) : displayedCollectType === AI_CARD_CHAT_TYPE ? (
          <AICards />
        ) : (
          <Vocabulary />
        )}
      </div>
    </ErrorBoundary>
  );
}
