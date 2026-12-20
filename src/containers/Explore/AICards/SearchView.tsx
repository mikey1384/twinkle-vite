import React, { useEffect, useMemo, useRef, useState } from 'react';
import Loading from '~/components/Loading';
import CardGrid from './CardGrid';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import { Link } from 'react-router-dom';
import { useAppContext, useKeyContext, useExploreContext } from '~/contexts';
import EmptyStateMessage from '~/components/EmptyStateMessage';
import reportAICardIssueEvent from '~/helpers/reportAICardIssueEvent';
import {
  aiCardSearchFiltersDiffer,
  findAICardFilterMismatches
} from './searchFilterUtils';

export default function SearchView({
  filters,
  navigate,
  onSetNumCards,
  onSetTotalBv,
  search
}: {
  filters: any;
  navigate: (url: string) => any;
  onSetNumCards: (numCards: number) => any;
  onSetTotalBv: (arg: { totalBv: number; numHiddenBvCards: number }) => any;
  search: string;
}) {
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadFilteredAICards = useAppContext(
    (v) => v.requestHelpers.loadFilteredAICards
  );
  const filteredLoaded = useExploreContext(
    (v) => v.state.aiCards.filteredLoaded
  );
  const filteredCards = useExploreContext((v) => v.state.aiCards.filteredCards);
  const filteredLoadMoreShown = useExploreContext(
    (v) => v.state.aiCards.filteredLoadMoreShown
  );
  const onLoadFilteredAICards = useExploreContext(
    (v) => v.actions.onLoadFilteredAICards
  );
  const onLoadMoreFilteredAICards = useExploreContext(
    (v) => v.actions.onLoadMoreFilteredAICards
  );
  const onSetPrevAICardFilters = useExploreContext(
    (v) => v.actions.onSetPrevAICardFilters
  );
  const username = useKeyContext((v) => v.myState.username);
  const prevFilters = useExploreContext((v) => v.state.aiCards.prevFilters);
  const searchVersionRef = useRef(0);
  const filtersDirty = useMemo(
    () => aiCardSearchFiltersDiffer(prevFilters, filters),
    [prevFilters, filters]
  );

  useEffect(() => {
    let cancelled = false;
    searchVersionRef.current += 1;
    init();
    async function init() {
      const filterChanged = aiCardSearchFiltersDiffer(prevFilters, filters);

      if (!filteredLoaded || filterChanged) {
        onSetNumCards(0);
        onSetTotalBv({ totalBv: 0, numHiddenBvCards: 0 });
        setLoading(true);
        const { cards, loadMoreShown, numCards, totalBv, numHiddenBvCards } =
          await loadFilteredAICards({
            filters
          });
        handleReportFilterMismatches({ cards, filters });
        if (cancelled) return;
        onSetTotalBv({ totalBv, numHiddenBvCards });
        onSetNumCards(numCards);
        if (!filteredLoaded || filterChanged) {
          onLoadFilteredAICards({ cards, loadMoreShown });
        }
      }
      if (cancelled) return;
      setLoading(false);
      if (filterChanged && Object.keys(filters)?.length) {
        onSetPrevAICardFilters(filters);
      }
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    filters?.owner,
    filters?.style,
    filters?.word,
    filters?.quality,
    filters?.color,
    filters?.isBuyNow,
    filters?.isMystery,
    filters?.isTotalMystery,
    filters?.engine,
    filters?.minPrice,
    filters?.maxPrice
  ]);

  const isCheckingMyCards = useMemo(() => {
    return Object.keys(filters)?.length === 1 && filters.owner;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Object.keys(filters)?.length, filters?.owner]);

  const noCardsLabel = useMemo(() => {
    if (Object.keys(filters)?.length === 1 && filters.owner) {
      return `${
        username === filters.owner ? `You don't` : `${filters.owner} doesn't`
      } own any AI Cards`;
    }
    return 'No Matching Cards';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCheckingMyCards, username]);

  if (loading || !filteredLoaded || filtersDirty) {
    return (
      <div style={{ padding: '48px 0' }}>
        <Loading />
      </div>
    );
  }

  return (
    <div style={{ width: '100%' }}>
      {filteredCards?.length ? (
        <CardGrid
          cards={filteredCards}
          view="filtered"
          navigate={navigate}
          search={search}
        />
      ) : (
        <div
          style={{
            padding: '5rem 1rem',
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center'
          }}
        >
          {isCheckingMyCards ? (
            <EmptyStateMessage
              autoWidth
              caption={
                <Link
                  style={{ fontSize: '1.5rem' }}
                  to="/ai-cards/?search[isBuyNow]=true"
                >
                  Buy AI Cards
                </Link>
              }
            >
              {noCardsLabel}
            </EmptyStateMessage>
          ) : (
            <EmptyStateMessage style={{ width: '100%', maxWidth: '40rem' }}>
              {noCardsLabel}
            </EmptyStateMessage>
          )}
        </div>
      )}
      {filteredLoadMoreShown ? (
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
    const searchVersion = searchVersionRef.current;
    const lastCard = filteredCards[filteredCards?.length - 1];
    let lastInteraction, lastPrice, lastId;
    if (filters.isBuyNow) {
      lastPrice = lastCard.askPrice;
      lastId = lastCard.id;
    } else {
      lastInteraction = lastCard.lastInteraction;
      lastId = lastCard.id;
    }
    setLoadingMore(true);
    const { cards: newCards, loadMoreShown } = await loadFilteredAICards({
      lastInteraction,
      lastPrice,
      lastId,
      filters
    });
    handleReportFilterMismatches({ cards: newCards, filters, loadMore: true });
    if (searchVersion === searchVersionRef.current) {
      onLoadMoreFilteredAICards({ cards: newCards, loadMoreShown });
    }
    setLoadingMore(false);
  }

  function handleReportFilterMismatches({
    cards,
    filters: requestFilters,
    loadMore
  }: {
    cards: any[];
    filters: any;
    loadMore?: boolean;
  }) {
    const mismatches = findAICardFilterMismatches(cards || [], requestFilters);
    if (!mismatches.length) return;
    reportAICardIssueEvent({
      issueType: 'filter_mismatch',
      pathname: `${window.location.pathname}${window.location.search}`,
      filters: requestFilters,
      details: {
        mismatches: mismatches.slice(0, 5),
        mismatchCount: mismatches.length,
        cardsReturned: cards?.length || 0,
        loadMore: !!loadMore
      }
    });
  }
}
