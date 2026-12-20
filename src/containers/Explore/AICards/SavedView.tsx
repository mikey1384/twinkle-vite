import React, { useEffect } from 'react';
import { css } from '@emotion/css';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  useAppContext,
  useChatContext,
  useExploreContext,
  useKeyContext
} from '~/contexts';
import type {
  SavedAICard,
  SavedAICards
} from '~/contexts/Explore/savedAICards';
import Loading from '~/components/Loading';
import EmptyStateMessage from '~/components/EmptyStateMessage';
import LoggedOutPrompt from '~/components/LoggedOutPrompt';
import Button from '~/components/Button';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import Icon from '~/components/Icon';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import CardGrid from './CardGrid';

const titleClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin: 1.6rem 0 0.6rem;
  h2 {
    margin: 0;
    color: var(--tw-ink, #0f172a);
    font-size: max(1.9rem, 18px);
  }
  p {
    margin: 0.25rem 0 0;
    font-size: max(1.3rem, 13px);
    color: var(--tw-muted, #475569);
  }
`;

const unavailableClass = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  padding: 1.2rem;
  box-sizing: border-box;
  aspect-ratio: 2 / 3;
  text-align: center;
  color: var(--tw-muted, #475569);
  background: var(--tw-well, #f8fafc);
  border: 1.5px dashed #94a3b8;
  border-radius: 1.4rem;
  font-size: max(1.35rem, 13px);
  button {
    min-width: 96px;
    @media (pointer: coarse) {
      min-height: 44px;
    }
  }
`;

export default function SavedView() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const userId = useKeyContext((v) => v.myState.userId);
  const store: SavedAICards = useExploreContext((v) => v.saved);
  const cards = useExploreContext((v) => v.savedCards.cards);
  const nextCursor = useExploreContext((v) => v.savedCards.nextCursor);
  const loading = useExploreContext((v) => v.savedCards.loading);
  const loadError = useExploreContext((v) => v.savedCards.loadError);
  const loadPage = useAppContext((v) => v.requestHelpers.loadSavedAICards);
  const hydrate = useChatContext((v) => v.actions.onHydrateSavedAICards);
  const cardObj = useChatContext((v) => v.state.cardObj);

  useEffect(() => {
    if (userId && store.userId === userId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, store]);

  if (!userId)
    return <LoggedOutPrompt title="Log in to see your saved cards" />;
  if (store.userId !== userId) return <Loading />;

  return (
    <>
      <div className={titleClass}>
        <div>
          <h2>Saved cards</h2>
          <p>Only you can see this list.</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate('/ai-cards')}
        >
          All cards
        </Button>
      </div>
      {!cards && !loadError ? <Loading /> : null}
      {cards?.length ? (
        <CardGrid
          view="saved"
          cards={cards}
          search={search}
          navigate={navigate}
          renderCaption={(card) => <SavedCardCaption card={card} />}
        />
      ) : cards && !nextCursor && !loadError ? (
        <EmptyStateMessage
          style={{ marginTop: '1.6rem' }}
          icon={<Icon icon={['far', 'bookmark']} />}
          caption="Open any AI Card and tap Save to find it here later."
        >
          No saved cards yet
        </EmptyStateMessage>
      ) : null}
      {loadError && (
        <div role="alert" style={{ textAlign: 'center', marginTop: '2rem' }}>
          <p>Couldn’t load saved cards.</p>
          <Button size="sm" onClick={() => load(loadError === 'more')}>
            Try again
          </Button>
        </div>
      )}
      {nextCursor && !loadError && (
        <LoadMoreButton
          style={{ marginTop: '3.2rem' }}
          loading={loading === 'more'}
          disabled={!!loading}
          onClick={() => load(true)}
        />
      )}
    </>
  );

  function load(more = false) {
    void store.load(
      loadPage,
      (cards) => hydrate({ cards, previous: cardObj }),
      more
    );
  }
}

function SavedCardCaption({ card }: { card: SavedAICard }) {
  const userId = useKeyContext((v) => v.myState.userId);
  const coins = useKeyContext((v) => v.myState.twinkleCoins);
  const store: SavedAICards = useExploreContext((v) => v.saved);
  const requestSave = useAppContext((v) => v.requestHelpers.requestAICardSave);
  const status = useExploreContext((v) => v.savedCards.status[card.id]);

  if ('unavailable' in card) {
    return (
      <div className={unavailableClass}>
        <b>Card #{card.id}</b>
        Unavailable
        <Button
          size="sm"
          variant="outline"
          loading={!!status?.pending}
          onClick={() => {
            if (userId === store.userId)
              void store.checkOrChange(requestSave, card, false);
          }}
        >
          Remove
        </Button>
        {status?.error && <span role="alert">Couldn’t remove. Try again.</span>}
      </div>
    );
  }

  const yours = Number(card.ownerId) === userId;
  const listed = !!Number(card.isListed) && Number(card.askPrice) > 0;
  const gap = Number(card.askPrice) - coins;
  const enough = listed && !yours && Number.isFinite(coins) && gap <= 0;

  return (
    <div
      className={css`
        margin-top: 0.8rem;
        text-align: center;
        font-size: max(1.35rem, 13px);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: ${enough ? '#047857' : 'var(--tw-muted, #475569)'};
      `}
    >
      {yours ? (
        'Yours'
      ) : !listed ? (
        'Not for sale'
      ) : enough ? (
        <>
          <Icon icon="check" /> You have enough
        </>
      ) : Number.isFinite(coins) ? (
        `${addCommasToNumber(gap)} ${gap === 1 ? 'Coin' : 'Coins'} to go`
      ) : null}
    </div>
  );
}
