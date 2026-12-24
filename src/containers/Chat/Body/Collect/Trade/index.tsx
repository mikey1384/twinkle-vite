import React, { useCallback, useMemo } from 'react';
import { css } from '@emotion/css';
import { useNavigate, useSearchParams } from 'react-router-dom';
import FilterBar from '~/components/FilterBar';
import TwinkleTradeWorkspace, {
  type TradeRouteState
} from '~/components/Satchel/TwinkleTradeWorkspace';
import {
  AI_CARD_CHAT_TYPE,
  VOCAB_CHAT_TYPE
} from '~/constants/defaultValues';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext } from '~/contexts';
import {
  buildTradeSearchParams,
  parseTradeSearchParams
} from '~/containers/Explore/Trade/queryParams';
import { useTradeItemRoute } from '~/containers/Explore/Trade/useTradeItemRoute';

export default function ChatTrade() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { openItemSlug, onOpenItemChange } = useTradeItemRoute();
  const onSetCollectType = useAppContext(
    (v) => v.user.actions.onSetCollectType
  );

  const { tab, category } = useMemo(
    () => parseTradeSearchParams(searchParams),
    [searchParams]
  );

  const handleRouteStateChange = useCallback(
    (next: TradeRouteState) => {
      const nextParams = buildTradeSearchParams({
        tab: next.tab,
        category: next.category
      });
      setSearchParams(nextParams, { replace: true });
    },
    [setSearchParams]
  );

  return (
    <div className={rootCls} data-testid="chat-trade-container">
      <div className={navBarWrapCls}>
        <FilterBar
          className={css`
            @media (max-width: 480px) {
              font-size: 1.35rem !important;
              > .nav-section > nav {
                padding: 0.9rem 0.6rem !important;
              }
            }
          `}
          style={{
            height: '4.5rem',
            fontSize: '1.6rem',
            marginBottom: 0
          }}
        >
          <nav
            role="button"
            tabIndex={0}
            onClick={handleOpenVocabulary}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleOpenVocabulary();
              }
            }}
          >
            Word Master
          </nav>
          <nav className="active" data-testid="chat-trade-nav-active">
            Trade
          </nav>
          <nav
            role="button"
            tabIndex={0}
            data-twinkle-guide="ai-cards-entry"
            onClick={handleOpenAICards}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleOpenAICards();
              }
            }}
          >
            AI Cards
          </nav>
        </FilterBar>
      </div>

      <div className={scrollAreaCls} data-testid="chat-trade-workspace-scroll">
        <TwinkleTradeWorkspace
          mode="page"
          isActive
          initialTab={tab}
          initialAuctionCategory={category}
          onRouteStateChange={handleRouteStateChange}
          openItemSlug={openItemSlug}
          onOpenItemChange={onOpenItemChange}
        />
      </div>
    </div>
  );

  function handleOpenVocabulary() {
    onSetCollectType(VOCAB_CHAT_TYPE);
    navigate(`/chat/${VOCAB_CHAT_TYPE}`);
  }

  function handleOpenAICards() {
    onSetCollectType(AI_CARD_CHAT_TYPE);
    navigate(`/chat/${AI_CARD_CHAT_TYPE}`);
  }
}

const rootCls = css`
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  min-width: 0;
  background: var(--tw-canvas, #f5f7fa);
`;

const navBarWrapCls = css`
  z-index: 100;
  flex-shrink: 0;
`;

const scrollAreaCls = css`
  flex: 1 1 0;
  min-height: 0;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 1.4rem 1.6rem 2.4rem;
  box-sizing: border-box;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1rem 0.8rem calc(2.4rem + env(safe-area-inset-bottom, 0px));
  }
`;
