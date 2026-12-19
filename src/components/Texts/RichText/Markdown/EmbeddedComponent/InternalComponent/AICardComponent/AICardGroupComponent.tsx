import React, { useState } from 'react';
import AICardModal from '~/components/Modals/AICardModal';
import ErrorBoundary from '~/components/ErrorBoundary';
import CardStrip from './CardStrip';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';

export default function AICardGroupComponent({
  cardIds,
  isPreview
}: {
  cardIds: number[];
  isPreview?: boolean;
}) {
  const [selectedCardId, setSelectedCardId] = useState<number | null>(null);

  if (!cardIds.length) {
    return null;
  }

  return (
    <ErrorBoundary componentPath="RichText/EmbeddedComponent/InternalComponent/AICardComponent/AICardGroupComponent">
      <div
        className={`${aiCardGroupClass}${
          isPreview ? ' ai-card-group--preview' : ''
        }`}
        role="group"
        aria-label={`${cardIds.length} AI cards`}
        onClick={handleContainerClick}
      >
        <CardStrip cardIds={cardIds} onSelect={setSelectedCardId} />
      </div>
      {selectedCardId !== null && (
        <AICardModal
          cardId={selectedCardId}
          onHide={() => setSelectedCardId(null)}
        />
      )}
    </ErrorBoundary>
  );

  function handleContainerClick(event: React.MouseEvent<HTMLDivElement>) {
    event.stopPropagation();
  }
}

const aiCardGroupClass = css`
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  border-radius: 0.9rem;
  border: 1px solid ${Color.borderGray(0.75)};
  background: rgba(255, 255, 255, 0.78);
  padding: 0.65rem 0.75rem 0.35rem;

  .compact-ai-card-multi__preview {
    --card-thumb-width: max(9rem, 84px);
    --card-thumb-height: max(13.5rem, 126px);
    --card-thumb-font-size: max(1.3rem, 13px);
    --card-strip-gap: 1.1rem;
  }

  &.ai-card-group--preview {
    background: #fff;
    padding: 0.5rem 0.6rem 0.25rem;
    .compact-ai-card-multi__preview {
      --card-thumb-width: max(8rem, 72px);
      --card-thumb-height: max(12rem, 108px);
      --card-strip-gap: 0.9rem;
    }
  }

  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.55rem 0.55rem 0.25rem;
    .compact-ai-card-multi__preview {
      --card-thumb-width: max(7.8rem, 74px);
      --card-thumb-height: max(11.7rem, 111px);
      --card-thumb-font-size: max(1.25rem, 12.5px);
      --card-strip-gap: 0.85rem;
    }
  }
`;
