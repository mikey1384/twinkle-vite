import React, { useMemo } from 'react';
import { css } from '@emotion/css';
import AICardDetails from '~/components/AICardDetails';
import AICardMarketDetails from '~/components/AICardMarketDetails';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useChatContext } from '~/contexts';
import { Card } from '~/types';

export default function AICardPreview({
  card,
  artwork,
  density = 'preview',
  brief = false,
  framed = true,
  style,
  onClick,
  artOnly = false
}: {
  card: Partial<Card>;
  artwork: React.ReactNode;
  density?: 'preview' | 'target';
  // name, quality and value only (trades): the prompt, style and summon
  // date belong to the card's own page
  brief?: boolean;
  framed?: boolean;
  style?: React.CSSProperties;
  onClick?: () => void;
  // Galleries supply their own caption below the full-width artwork.
  artOnly?: boolean;
}) {
  // Callers can pass a partial card (a trade sends only { id } past its
  // first five cards). The artwork loads the full card into cardObj, so the
  // details and burn value read that live copy too instead of the stub.
  const liveCard = useChatContext((v) =>
    !artOnly && card.id ? v.state.cardObj[card.id] : undefined
  );
  const displayedCard = useMemo(
    () => (liveCard ? { ...card, ...liveCard } : card),
    [card, liveCard]
  );
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={onClick ? `View card #${card.id}` : undefined}
      className={`${compactPreviewClass} compact-ai-card-preview${density === 'target' ? ' compact-ai-card-preview--target' : ''}${brief ? ' compact-ai-card-preview--brief' : ''}${artOnly ? ' compact-ai-card-preview--art-only' : ''}`}
      style={{
        ...style,
        border: framed ? undefined : 0,
        cursor: onClick ? 'pointer' : undefined
      }}
      onClick={onClick ? handleClick : undefined}
      onKeyDown={onClick ? handleKeyDown : undefined}
    >
      <div className="compact-ai-card-preview__card-stage">{artwork}</div>
      {!artOnly && (
        <>
          <AICardDetails
            className="compact-ai-card-preview__details"
            card={displayedCard}
            density={density}
            brief={brief}
            showIdentity
          />
          <AICardMarketDetails card={displayedCard} />
        </>
      )}
    </div>
  );

  function handleClick(event: React.MouseEvent<HTMLDivElement>) {
    // Owner menus render in a portal, outside this preview's DOM subtree.
    if (!event.currentTarget.contains(event.target as Node)) return;
    event.stopPropagation();
    onClick?.();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (
      event.target === event.currentTarget &&
      (event.key === 'Enter' || event.key === ' ')
    ) {
      event.preventDefault();
      event.stopPropagation();
      onClick?.();
    }
  }
}

const compactPreviewClass = css`
  appearance: none;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(10rem, 0.82fr) minmax(0, 1.42fr) minmax(
      8.8rem,
      0.58fr
    );
  align-items: stretch;
  gap: 1.35rem;
  width: 100%;
  height: 100%;
  min-height: 16.5rem;
  padding: 1.15rem 1.35rem;
  --ai-card-preview-art-width: clamp(9rem, 12vw, 10.6rem);
  --ai-card-preview-art-height: clamp(12.8rem, 16.9vw, 14.8rem);
  overflow: hidden;
  border: 1px solid ${Color.borderGray()};
  border-radius: 0.9rem;
  background: #fff;
  color: ${Color.darkerGray()};
  font: inherit;
  text-align: left;
  cursor: inherit;

  .compact-ai-card-thumb--static {
    cursor: pointer;
  }

  .compact-ai-card-preview__card-stage {
    display: flex;
    min-width: 0;
    align-items: center;
    justify-content: center;
    align-self: stretch;
    border-radius: 0.7rem;
    background: #fff;
  }

  .compact-ai-card-preview__card-stage .compact-ai-card-thumb--static {
    width: var(--ai-card-preview-art-width);
    height: var(--ai-card-preview-art-height);
    box-shadow:
      0 0 0.55rem var(--compact-ai-card-quality),
      0 0.75rem 1.15rem -0.75rem rgba(15, 23, 42, 0.5);
  }

  .compact-ai-card-preview__card-stage
    .compact-ai-card-thumb--static
    .compact-ai-card-thumb__art {
    border-radius: 0.22rem;
    background: transparent;
  }
  .compact-ai-card-preview__card-stage
    .compact-ai-card-thumb--static.compact-ai-card-thumb--burned
    .compact-ai-card-thumb__art {
    background: transparent;
  }

  .compact-ai-card-preview__card-stage .compact-ai-card-thumb--static img {
    width: 100%;
    height: 58.5%;
    object-fit: cover;
  }

  .compact-ai-card-preview__card-stage
    .compact-ai-card-thumb--static
    .compact-ai-card-thumb__footer {
    display: none;
  }

  .compact-ai-card-preview__market {
    height: 100%;
    padding-inline: 1rem;
    border-left: 1px solid ${Color.borderGray()};
  }

  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: minmax(9.4rem, 0.78fr) minmax(0, 1.28fr) minmax(
        6.3rem,
        0.54fr
      );
    gap: 0.36rem;
    min-height: 0;
    padding: 0.45rem;
    --ai-card-preview-art-width: clamp(9.2rem, 22vw, 13rem);
    --ai-card-preview-art-height: clamp(12.6rem, 30.2vw, 17.8rem);

    .compact-ai-card-preview__card-stage .compact-ai-card-thumb--static {
      width: var(--ai-card-preview-art-width) !important;
      height: var(--ai-card-preview-art-height) !important;
      max-width: 100%;
      max-height: 100%;
    }

    .compact-ai-card-preview__market {
      gap: 0.36rem;
      padding-inline: 0.38rem;
    }
  }

  &.compact-ai-card-preview--target {
    height: auto;
    min-height: calc(max(14rem, 140px) - 2px);
    padding-block: 0.5rem;
    --ai-card-preview-art-width: 7.5rem;
    --ai-card-preview-art-height: 10.5rem;
    --ai-card-market-gap: 0.5rem;
    --ai-card-value-gap: 0.2rem;

    @media (max-width: ${mobileMaxWidth}) {
      min-height: calc(max(12rem, 120px) - 2px);
    }
  }

  &.compact-ai-card-preview--brief {
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 1.2rem;
    min-height: 0;
    padding: 0.8rem 1.2rem;
    --ai-card-preview-art-width: 6rem;
    --ai-card-preview-art-height: 8.4rem;
    --ai-card-market-gap: 0.6rem;

    .compact-ai-card-preview__market {
      min-width: 9rem;
      padding-inline: 1.2rem 0;
    }

    @media (max-width: ${mobileMaxWidth}) {
      gap: 0.8rem;
      padding: 0.6rem 0.8rem;
      --ai-card-preview-art-width: 5.4rem;
      --ai-card-preview-art-height: 7.6rem;

      .compact-ai-card-preview__market {
        min-width: 7.5rem;
        padding-inline: 0.8rem 0;
      }
    }
  }

  &.compact-ai-card-preview--art-only {
    display: block;
    min-height: 0;
    padding: 0;
    overflow: visible;
    background: transparent;
    --ai-card-preview-art-width: 100%;
    --ai-card-preview-art-height: 100%;

    .compact-ai-card-preview__card-stage {
      aspect-ratio: 2 / 3;
      background: transparent;
    }

    .compact-ai-card-thumb--static {
      cursor: inherit;
      img {
        height: 70%;
      }
    }
  }
`;
