import React, { useEffect, useMemo, useState, useRef } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import AICardModal from '~/components/Modals/AICardModal';
import CardSearchPanel from './CardSearchPanel';
import DefaultView from './DefaultView';
import SearchView from './SearchView';
import SavedView from './SavedView';
import {
  isSavedAICardsView,
  savedAICardsPath
} from '~/contexts/Explore/savedAICards';
import AICardsMarketBanner from './AICardsMarketBanner';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import SelectAICardModal from './SelectAICardModal';
import { Color } from '~/constants/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { returnBurnValueLabel } from '~/helpers/aiCardBurnValue';
import { useLocation, useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import { useAppContext, useKeyContext, useExploreContext } from '~/contexts';
import {
  aiCardSearchFiltersDiffer,
  readCardFilters
} from './searchFilterUtils';
import SatchelModal from '~/components/Satchel/SatchelModal';
import {
  aiCardsQueryWithout,
  parseAICardsTourQuery
} from '~/helpers/guideTour';

const countActionBarClass = css`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 14px;
  min-height: 32px;
`;

const countMetaClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 10px;
  font-size: 13.5px;
  font-weight: 600;
  color: #475569;
  font-variant-numeric: tabular-nums;
`;

const countActionsClass = css`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
`;

const launcherAnchorClass = css`
  display: inline-flex;
  border-radius: 999px;
`;

export default function AICards() {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const username = useKeyContext((v) => v.myState.username);
  const { search, state } = useLocation();
  const saved = isSavedAICardsView(search);
  const [selectAICardModalShown, setSelectAICardModalShown] = useState(false);
  const [loading, setLoading] = useState(false);
  const aiCardModalCardId =
    Number(new URLSearchParams(search).get('cardId')) || null;
  const [dropdownShown, setDropdownShown] = useState(false);
  const filters = useMemo(() => readCardFilters(search), [search]);
  const [priceRange, setPriceRange] = useState(() => {
    const searchParams = new URLSearchParams(search);
    return {
      min: searchParams.get('search[minPrice]') || '',
      max: searchParams.get('search[maxPrice]') || ''
    };
  });
  const loadAICards = useAppContext((v) => v.requestHelpers.loadAICards);
  const loaded = useExploreContext((v) => v.state.aiCards.loaded);
  const cards = useExploreContext((v) => v.state.aiCards.cards);
  const numCards = useExploreContext((v) => v.state.aiCards.numCards);
  const numFilteredCards = useExploreContext(
    (v) => v.state.aiCards.numFilteredCards
  );
  const filteredCardsTotalBv = useExploreContext(
    (v) => v.state.aiCards.filteredCardsTotalBv
  );
  const filteredCardsNumHiddenBv = useExploreContext(
    (v) => v.state.aiCards.filteredCardsNumHiddenBv
  );
  const onLoadAICards = useExploreContext((v) => v.actions.onLoadAICards);
  const onSetNumFilteredCards = useExploreContext(
    (v) => v.actions.onSetNumFilteredCards
  );
  const onSetFilteredCardsTotalBv = useExploreContext(
    (v) => v.actions.onSetFilteredCardsTotalBv
  );
  const prevAICardFilters = useExploreContext(
    (v) => v.state.aiCards.prevFilters
  );
  // Deep-links (Zero/Ciel tours, shared links): ?panel=forge|satchel|
  // auction-house opens Twinkle Trade on that tab; ?mine=1 shows My cards.
  const { panel: satchelPanel, mine: mineRequested } = useMemo(
    () => parseAICardsTourQuery(search),
    [search]
  );

  useEffect(() => {
    // Signed out (or still signing in): leave ?mine=1 alone and show every card.
    if (saved || !mineRequested || !username) return;
    navigate(
      aiCardsQueryWithout(search, ['mine'], { 'search[owner]': username }),
      { replace: true }
    );
  }, [mineRequested, navigate, saved, search, username]);

  useEffect(() => {
    if (!saved && !loaded) init();
    async function init() {
      setLoading(true);
      const { cards, loadMoreShown, numCards } = await loadAICards();
      onLoadAICards({ cards, loadMoreShown, numCards });
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, saved]);

  useEffect(() => {
    const searchParams = new URLSearchParams(search);
    setPriceRange({
      min: searchParams.get('search[minPrice]') || '',
      max: searchParams.get('search[maxPrice]') || ''
    });
  }, [search]);

  const isFilterSet = useMemo(
    () => Object.keys(filters)?.length > 0,
    [filters]
  );
  const displayedNumCards = useMemo(
    () => (isFilterSet ? numFilteredCards : numCards),
    [isFilterSet, numCards, numFilteredCards]
  );
  const searchResultsStale = useMemo(
    () => isFilterSet && aiCardSearchFiltersDiffer(prevAICardFilters, filters),
    [isFilterSet, prevAICardFilters, filters]
  );
  const totalBvLabel = useMemo(
    () =>
      returnBurnValueLabel({
        totalBv: filteredCardsTotalBv,
        numHiddenCards: filteredCardsNumHiddenBv
      }),
    [filteredCardsTotalBv, filteredCardsNumHiddenBv]
  );

  const isSell = useMemo(() => {
    return Boolean(username && filters.owner === username);
  }, [filters?.owner, username]);

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    [search]
  );

  return (
    <ErrorBoundary componentPath="Explore/AICards">
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
        <CardSearchPanel
          filters={filters}
          priceRange={priceRange}
          onPriceRangeChange={handlePriceRangeChange}
          onBuyNowSwitchClick={handleBuyNowSwitchClick}
          onMysterySwitchClick={handleMysterySwitchClick}
          onTotalMysterySwitchClick={handleTotalMysterySwitchClick}
          onCardNumberSearch={handleCardNumberSearch}
        />

        {saved ? (
          <SavedView key={userId || 0} />
        ) : (
          <>
            {/* Row 4: Count flush-left, action flush-right, locked to CSS Grid edges */}
            <div
              className={countActionBarClass}
              data-testid="ai-cards-count-action-row"
            >
              <div className={countMetaClass}>
                {displayedNumCards > 0 && !searchResultsStale ? (
                  <span>
                    {addCommasToNumber(displayedNumCards)} card
                    {displayedNumCards === 1 ? '' : 's'}
                    {isFilterSet ? ' found' : ''}
                  </span>
                ) : null}
                {displayedNumCards > 0 &&
                !searchResultsStale &&
                !!totalBvLabel &&
                isFilterSet ? (
                  <span>
                    · Total BV{' '}
                    <b style={{ color: Color.orange() }}>{totalBvLabel} XP</b>
                  </span>
                ) : null}
              </div>

              <div className={countActionsClass}>
                {userId ? (
                  <span
                    className={launcherAnchorClass}
                    data-twinkle-guide={
                      satchelPanel ? undefined : 'satchel-entry'
                    }
                  >
                    <Button
                      color="forge"
                      variant="soft"
                      shape="rounded"
                      size="sm"
                      onClick={handleOpenSatchelPanel}
                    >
                      <Icon icon="hammer" />
                      <span>Satchel &amp; Forge</span>
                    </Button>
                  </span>
                ) : null}
                {isFilterSet && userId && isSell && !filters.isBuyNow ? (
                  <Button
                    color="theme"
                    variant="solid"
                    shape="rounded"
                    size="sm"
                    onClick={() => setSelectAICardModalShown(true)}
                  >
                    <Icon icon="money-bill-trend-up" />
                    <span>Sell</span>
                  </Button>
                ) : null}
              </div>
            </div>

            {/* Market Price Guide + Trend directly above card listings */}
            {!filters?.isTotalMystery ? (
              <AICardsMarketBanner
                quality={filters?.quality || null}
                color={filters?.color || null}
              />
            ) : null}

            {isFilterSet ? (
              <SearchView
                filters={filters}
                navigate={navigate}
                onSetNumCards={onSetNumFilteredCards}
                onSetTotalBv={onSetFilteredCardsTotalBv}
                search={search}
              />
            ) : (
              <DefaultView
                cards={cards}
                loading={loading}
                navigate={navigate}
                loadAICards={loadAICards}
                search={search}
              />
            )}
          </>
        )}
        {!saved && selectAICardModalShown && (
          <SelectAICardModal
            filters={filters}
            isBuy={!isSell}
            onDropdownShown={setDropdownShown}
            onConfirm={() => setSelectAICardModalShown(false)}
            onHide={() => {
              if (dropdownShown) {
                return setDropdownShown(false);
              }
              setSelectAICardModalShown(false);
            }}
          />
        )}
        {satchelPanel ? (
          <SatchelModal
            isOpen
            initialTab={satchelPanel}
            onClose={handleCloseSatchelPanel}
          />
        ) : null}
        {aiCardModalCardId && (
          <AICardModal
            cardId={aiCardModalCardId}
            onHide={handleCloseCard}
            onNavigate={(path) => {
              if (saved && path === savedAICardsPath) return handleCloseCard();
              navigate(path, {
                replace: true,
                state: path === savedAICardsPath
                  ? { fromMarket: !!state?.fromCardGrid }
                  : undefined
              });
            }}
          />
        )}
      </div>
    </ErrorBoundary>
  );

  function handleCloseCard() {
    if (state?.fromCardGrid) return navigate(-1);
    navigate(aiCardsQueryWithout(search, 'cardId'), { replace: true });
  }

  function handleOpenSatchelPanel() {
    // Already showing a panel: swap it in place rather than stacking another
    // history entry that Back would reopen.
    navigate(
      aiCardsQueryWithout(search, ['panel', 'cardId'], { panel: 'satchel' }),
      { replace: Boolean(satchelPanel) }
    );
  }

  function handleCloseSatchelPanel() {
    // Clearing ?panel keeps a refresh or a return visit from reopening it.
    navigate(aiCardsQueryWithout(search, ['panel']), { replace: true });
  }

  function handleCardNumberSearch(cardNumber: string | number) {
    navigate(
      aiCardsQueryWithout(search, 'cardId', { cardId: String(cardNumber) }),
      {
        state: { fromCardGrid: true }
      }
    );
  }

  function handleBuyNowSwitchClick() {
    const searchParams = new URLSearchParams(search);
    if (filters.isBuyNow) {
      searchParams.delete('search[isBuyNow]');
      searchParams.delete('search[minPrice]');
      searchParams.delete('search[maxPrice]');
      setPriceRange({ min: '', max: '' });
    } else {
      searchParams.set('search[isBuyNow]', 'true');
    }
    const decodedURL = decodeURIComponent(searchParams.toString());
    navigate(`../ai-cards${decodedURL ? '/?' : ''}${decodedURL}`);
  }

  function handleMysterySwitchClick() {
    const searchParams = new URLSearchParams(search);
    if (filters.isMystery) {
      searchParams.delete('search[isMystery]');
      searchParams.delete('search[isTotalMystery]');
    } else {
      searchParams.set('search[isMystery]', 'true');
      searchParams.delete('search[style]');
      searchParams.delete('search[engine]');
    }
    const decodedURL = decodeURIComponent(searchParams.toString());
    navigate(`../ai-cards${decodedURL ? '/?' : ''}${decodedURL}`);
  }

  function handleTotalMysterySwitchClick() {
    const searchParams = new URLSearchParams(search);
    if (filters.isTotalMystery) {
      searchParams.delete('search[isTotalMystery]');
    } else {
      searchParams.set('search[isTotalMystery]', 'true');
      searchParams.set('search[isMystery]', 'true');
      searchParams.delete('search[quality]');
      searchParams.delete('search[style]');
      searchParams.delete('search[engine]');
    }
    const decodedURL = decodeURIComponent(searchParams.toString());
    navigate(`../ai-cards${decodedURL ? '/?' : ''}${decodedURL}`);
  }

  function handlePriceRangeChange(newPriceRange: { min: string; max: string }) {
    setPriceRange(newPriceRange);
    const searchParams = new URLSearchParams(search);
    if (newPriceRange.min)
      searchParams.set('search[minPrice]', newPriceRange.min);
    else searchParams.delete('search[minPrice]');
    if (newPriceRange.max)
      searchParams.set('search[maxPrice]', newPriceRange.max);
    else searchParams.delete('search[maxPrice]');
    const decodedURL = decodeURIComponent(searchParams.toString());
    const newURL = `../ai-cards${decodedURL ? '/?' : ''}${decodedURL}`;

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(() => {
      navigate(newURL);
    }, 600);
  }
}
