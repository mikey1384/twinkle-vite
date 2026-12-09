import React from 'react';
import Loading from '~/components/Loading';
import MysteryCardArt from '~/components/AICard/MysteryCardArt';
import useSizedImage from '~/helpers/hooks/useSizedImage';
import { isFreshAICardArt } from '~/helpers/sizedImages';
import { Color, mobileMaxWidth } from '~/constants/css';
import { cloudFrontURL, cardProps } from '~/constants/defaultValues';
import { css } from '@emotion/css';
import {
  isTotalMysteryQuality,
  totalMysteryBorderClass
} from '~/components/AICard/totalMysteryGlow';
import DistilledFace, {
  DISTILLED_THUMB_BACKGROUND,
  DISTILLED_THUMB_BORDER
} from './DistilledFace';

export default function Simple({
  card,
  isLoading,
  borderColor,
  cardColor,
  displayedBurnXP,
  style,
  xpNumberColor = 'logoBlue'
}: {
  card: any;
  isLoading: boolean;
  borderColor?: string;
  cardColor?: string;
  displayedBurnXP: number | string;
  style?: React.CSSProperties;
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

  return isLoading ? (
    <Loading />
  ) : (
    <div
      className={`${css`
        width: 5rem;
        height: 7rem;
        border-radius: 3px;
        @media (max-width: ${mobileMaxWidth}) {
          width: 3.5rem;
          height: 5.5rem;
          border-radius: 2px;
        }
      `}${isTotalMystery ? ` ${totalMysteryBorderClass}` : ''}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        backgroundColor: isDistilled ? undefined : cardColor,
        backgroundImage: isDistilled ? DISTILLED_THUMB_BACKGROUND : undefined,
        position: 'relative',
        border: isDistilled
          ? DISTILLED_THUMB_BORDER
          : isTotalMystery
          ? '3px solid transparent'
          : cardProps[card.quality]?.includes('glowy') && !isRetired
          ? `3px solid ${borderColor}`
          : 'none',
        ...style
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
        <DistilledFace level={card.level} quality={card.quality} size="simple" />
      ) : null}
      {!!card.isBurned && !isDistilled && (
        <div
          className={css`
            display: flex;
            justify-content: center;
            align-items: center;
            padding: 0.5rem 0;
            font-size: 1.1rem;
          `}
        >
          <b style={{ color: xpNumberColor }}>{displayedBurnXP}</b>
          <b style={{ color: Color.gold(), marginLeft: '2px' }}>XP</b>
        </div>
      )}
    </div>
  );
}
