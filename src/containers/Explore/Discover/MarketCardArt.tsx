import React, { lazy, Suspense } from 'react';
import { css } from '@emotion/css';
import type { AICardMarketHighlight } from '~/components/Satchel/types';
import { Color } from '~/constants/css';
import { cardLevelHash, qualityProps } from '~/constants/aiCardAppearance';
import type { Card } from '~/types';

// The feed's static preview uses sized CDN images and doesn't request the full
// card (or a live owner's details) for every item in the market snapshot.
const CompactPreview = lazy(
  () =>
    import('~/components/Texts/RichText/Markdown/EmbeddedComponent/InternalComponent/AICardComponent/CompactPreview')
);

export default function MarketCardArt({
  card,
  width
}: {
  card: AICardMarketHighlight;
  width?: number;
}) {
  const preview: Partial<Card> = {
    id: card.cardId,
    word: card.label,
    level: card.level,
    quality: (card.quality || '???') as Card['quality'],
    imagePath: card.quality ? card.imagePath || '' : '',
    edition: card.edition
  };
  return (
    <div
      style={{ width, aspectRatio: '2 / 3', flexShrink: 0 }}
      aria-hidden="true"
    >
      <Suspense fallback={null}>
        <CompactPreview card={preview} artOnly />
      </Suspense>
    </div>
  );
}

export function MarketCardQuality({ card }: { card: AICardMarketHighlight }) {
  const level = cardLevelHash[card.level];
  const quality = card.quality && qualityProps[card.quality];
  return (
    <span className={qualityClass}>
      <b
        style={
          quality
            ? {
                background: `color-mix(in srgb, ${quality.color} 12%, white)`,
                color: `color-mix(in srgb, ${quality.color} 51%, #0f172a)`
              }
            : undefined
        }
      >
        {card.quality || 'Mystery'}
      </b>
      {level && (
        <span>
          <i aria-hidden="true" style={{ background: Color[level.color]() }} />
          {level.label}
        </span>
      )}
    </span>
  );
}

const qualityClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 4px 6px;
  color: #475569;
  font-size: 11.5px;
  font-weight: 600;
  text-transform: capitalize;
  line-height: 1.25;

  b {
    padding: 2px 5px;
    border-radius: 6px;
    font-weight: 800;
  }

  span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  i {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.1);
  }
`;
