import React from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import AICard from '~/components/AICard';
import { useChatContext } from '~/contexts';
import { aiCardsQueryWithout } from '~/helpers/guideTour';
import type { SavedAICard } from '~/contexts/Explore/savedAICards';

const aiCardGridClass = css`
  width: 100%;
  margin-top: 12px;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  container-type: inline-size;
  --card-gap: 16px;
  gap: var(--card-gap);
  /* Keep the market's 176px minimum width and full-row dimensions while
     centering short lists and the last partial row. */
  > div {
    --columns: 2;
    flex: 0 0 calc((100% + var(--card-gap)) / var(--columns) - var(--card-gap));
    min-width: 0;
    @container (min-width: 560px) {
      --columns: 3;
    }
    @container (min-width: 752px) {
      --columns: 4;
    }
    @container (min-width: 944px) {
      --columns: 5;
    }
    @container (min-width: 1136px) {
      --columns: 6;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    --card-gap: 12px;
    > div {
      --columns: 2;
    }
  }
`;

export default function CardGrid({
  cards,
  view,
  navigate,
  search,
  renderCaption
}: {
  cards: SavedAICard[];
  view: 'default' | 'filtered' | 'saved';
  navigate: (url: string, options?: { state: { fromCardGrid: true } }) => void;
  search: string;
  renderCaption?: (card: SavedAICard) => React.ReactNode;
}) {
  return (
    <div className={aiCardGridClass} data-testid="ai-cards-grid">
      {cards.map((entry) => (
        <div
          key={entry.id}
          data-scroll-anchor-id={`explore-ai-cards:${view}:${entry.id}`}
          data-scroll-anchor-secondary-id={String(entry.id)}
          data-scroll-anchor-content-key={`ai-card:${entry.id}`}
        >
          <CardTile
            entry={entry}
            onOpen={() =>
              navigate(
                aiCardsQueryWithout(search, 'cardId', {
                  cardId: String(entry.id)
                }),
                {
                  state: { fromCardGrid: true }
                }
              )
            }
            renderCaption={renderCaption}
          />
        </div>
      ))}
    </div>
  );
}

function CardTile({
  entry,
  onOpen,
  renderCaption
}: {
  entry: SavedAICard;
  onOpen: () => void;
  renderCaption?: (card: SavedAICard) => React.ReactNode;
}) {
  const current = useChatContext((v) => v.state.cardObj[entry.id]);
  if (
    'unavailable' in entry ||
    (renderCaption && (current?.isBurned || entry.isBurned))
  ) {
    return renderCaption?.({ id: entry.id, unavailable: true });
  }
  const card = current ? { ...entry, ...current } : entry;
  return (
    <>
      <AICard card={card} fluid onClick={onOpen} detailShown />
      {renderCaption?.(card)}
    </>
  );
}
