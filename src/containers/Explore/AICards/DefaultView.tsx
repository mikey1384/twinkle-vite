import React, { useState } from 'react';
import CardGrid from './CardGrid';
import Loading from '~/components/Loading';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import { useExploreContext } from '~/contexts';

export default function DefaultView({
  cards,
  loading,
  loadAICards,
  navigate,
  search
}: {
  cards: any[];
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
      <CardGrid
        cards={cards}
        view="default"
        navigate={navigate}
        search={search}
      />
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
