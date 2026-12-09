import React from 'react';
import Loading from '~/components/Loading';
import MysteryCardArt from '~/components/AICard/MysteryCardArt';
import useSizedImage from '~/helpers/hooks/useSizedImage';
import { isFreshAICardArt } from '~/helpers/sizedImages';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { cloudFrontURL, cardProps } from '~/constants/defaultValues';
import { Card } from '~/types';
import { getAICardDisplayWord } from '~/helpers/aiCardDisplay';
import {
  isTotalMysteryQuality,
  totalMysteryBorderClass
} from '~/components/AICard/totalMysteryGlow';
import DistilledFace, {
  DISTILLED_THUMB_BACKGROUND,
  DISTILLED_THUMB_BORDER,
  DISTILLED_WORD_COLOR
} from './DistilledFace';

export default function CardThumb({
  card,
  displayedBurnXP,
  isLoading,
  borderColor,
  cardColor,
  style,
  onClick,
  xpNumberColor = 'logoBlue'
}: {
  card: Card;
  displayedBurnXP: string | number;
  isLoading: boolean;
  borderColor?: string;
  cardColor?: string;
  style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent) => void;
  xpNumberColor: string;
}) {
  const isDistilled = Boolean(card?.isDistilled);
  // a distilled card is retired too, but it became essence, not ash
  const isRetired = Boolean(card?.isBurned || isDistilled);
  const isTotalMystery = isTotalMysteryQuality(card.quality) && !isRetired;
  // The thumb is a few dozen px wide: a small copy of the art, not the
  // 1024x1536 original (cropped to fill).
  const sizedArt = useSizedImage({
    src:
      card.imagePath && !isRetired
        ? `${cloudFrontURL}${card.imagePath}`
        : '',
    fit: 'cover',
    aspect: 2 / 3,
    enabled: !isFreshAICardArt(card)
  });
  const word = getAICardDisplayWord(card);

  return isLoading ? (
    <Loading />
  ) : (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        flexDirection: 'column',
        cursor: onClick ? 'pointer' : 'inherit',
        ...style
      }}
      onClick={onClick}
    >
      <div
        style={{
          fontFamily: "'Roboto', sans-serif",
          fontSize: 'var(--card-thumb-font-size, 1.3rem)'
        }}
      >
        #{card.id}
      </div>
      <div
        className={`${css`
          width: var(--card-thumb-width, 8rem);
          height: var(--card-thumb-height, 12rem);
          border-radius: 3px;
          @media (max-width: ${mobileMaxWidth}) {
            width: var(--card-thumb-width, 6rem);
            height: var(--card-thumb-height, 9.5rem);
            border-radius: 2px;
          }
        `}${isTotalMystery ? ` ${totalMysteryBorderClass}` : ''}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          backgroundColor: isDistilled ? undefined : cardColor,
          backgroundImage: isDistilled ? DISTILLED_THUMB_BACKGROUND : undefined,
          border: isDistilled
            ? DISTILLED_THUMB_BORDER
            : isTotalMystery
            ? '3px solid transparent'
            : cardProps[card.quality]?.includes('glowy') && !isRetired
              ? `3px solid ${borderColor}`
              : 'none',
          position: 'relative'
        }}
      >
        {card.imagePath && !isRetired ? (
          <img
            style={{
              width: '100%',
              height: '75%',
              objectFit: 'cover'
            }}
            loading="lazy"
            decoding="async"
            {...sizedArt}
          />
        ) : !isRetired ? (
          <MysteryCardArt level={card.level} style={{ height: '75%' }} />
        ) : null}
        {isDistilled ? (
          <DistilledFace level={card.level} quality={card.quality} size="detailed" />
        ) : null}
        {!!card.isBurned && !isDistilled && (
          <div
            className={css`
              display: flex;
              justify-content: center;
              align-items: center;
              padding: 0.5rem 0;
              font-size: 1.3rem;
            `}
          >
            <b style={{ color: xpNumberColor }}>{displayedBurnXP}</b>
            <b style={{ color: Color.gold(), marginLeft: '2px' }}>XP</b>
          </div>
        )}
      </div>
      {word ? (
        <div
          className={css`
            width: var(--card-thumb-width, 8rem);
            display: inline-block;
            margin-top: 0.5rem;
            text-align: center;
            text-overflow: ellipsis;
            overflow: hidden;
            white-space: nowrap;
            line-height: 1.2;
            @media (max-width: ${mobileMaxWidth}) {
              width: var(--card-thumb-width, 6rem);
            }
          `}
        >
          <b
            style={{
              color: isDistilled ? DISTILLED_WORD_COLOR : cardColor,
              fontSize: 'var(--card-thumb-font-size, 1.3rem)'
            }}
          >
            {word}
          </b>
        </div>
      ) : null}
    </div>
  );
}
