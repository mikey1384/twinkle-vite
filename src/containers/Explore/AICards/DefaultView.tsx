import React, { useState } from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import AICard from '~/components/AICard';
import Loading from '~/components/Loading';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import { useExploreContext } from '~/contexts';

const aiCardGridClass = css`
  width: 100%;
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(176px, 1fr));
  gap: 16px;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
`;

export default function DefaultView({
  cards,
  cardObj,
  loading,
  loadAICards,
  navigate,
  search
}: {
  cards: any[];
  cardObj: any;
  loading: boolean;
  loadAICards: (lastInteraction: number, lastId: number) => any;
  navigate: (url: string) => any;
  search: string;
}) {
  const loadMoreShown = useExploreContext((v) => v.state.aiCards.loadMoreShown);
  const onLoadMoreAICards = useExploreContext(
    (v) => v.actions.onLoadMoreAICards
  );
  const [loadingMore, setLoadingMore] = useState(false);

  if (loading) {
    return (
      <div style={{ padding: '48px 0' }}>
        <Loading />
      </div>
    );
  }

  return (
    <div style={{ width: '100%' }}>
      <div className={aiCardGridClass} data-testid="ai-cards-grid">
        {cards.map((card) => (
          <div
            key={card.id}
            data-scroll-anchor-id={`explore-ai-cards:default:${card.id}`}
            data-scroll-anchor-secondary-id={String(card.id)}
            data-scroll-anchor-content-key={`ai-card:${card.id}`}
            style={{ width: '100%', minWidth: 0 }}
          >
            <AICard
              card={cardObj[card.id] ? cardObj[card.id] : card}
              fluid
              onClick={() => {
                const searchParams = new URLSearchParams(search);
                searchParams.set('cardId', String(card.id));
                const decodedURL = decodeURIComponent(searchParams.toString());
                navigate(`./?${decodedURL}`);
              }}
              detailShown
            />
          </div>
        ))}
      </div>
      {loadMoreShown ? (
        <div
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
            marginTop: '3.2rem',
            marginBottom: '4rem'
          }}
        >
          <LoadMoreButton
            loading={loadingMore}
            filled
            onClick={handleLoadMoreAICards}
          />
        </div>
      ) : (
        <div style={{ height: '4rem' }} />
      )}
    </div>
  );

  async function handleLoadMoreAICards() {
    const lastInteraction = cards[cards?.length - 1]?.lastInteraction;
    setLoadingMore(true);
    const lastId = cards[cards?.length - 1]?.id;
    const { cards: newCards, loadMoreShown } = await loadAICards(
      lastInteraction,
      lastId
    );
    onLoadMoreAICards({ cards: newCards, loadMoreShown });
    setLoadingMore(false);
  }
}
