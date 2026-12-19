import React, { useEffect, useMemo, useState } from 'react';
import { Color } from '~/constants/css';
import {
  cardLevelHash,
  returnCardBurnXP,
  qualityProps
} from '~/constants/defaultValues';
import { useAppContext, useChatContext } from '~/contexts';
import { isTotalMysteryQuality } from '~/components/AICard/totalMysteryGlow';
import Simple from './Simple';
import Detailed from './Detailed';
import { Card } from '~/types';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

export default function CardThumb({
  card,
  detailed,
  style,
  onClick
}: {
  card: Card;
  detailed?: boolean;
  style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent) => void;
}) {
  const cardId = Number(card?.id || 0);
  const cardState = useChatContext((v) => v.state.cardObj[cardId]);
  const loadAICard = useAppContext((v) => v.requestHelpers.loadAICard);
  const xpNumberRole = useRoleColor('xpNumber', { fallback: 'logoGreen' });
  const xpNumberColor = useMemo(
    () => xpNumberRole.getColor() || Color.logoGreen(),
    [xpNumberRole]
  );
  const onUpdateAICard = useChatContext((v) => v.actions.onUpdateAICard);
  const [loading, setLoading] = useState(false);
  const [cardNotFound, setCardNotFound] = useState(false);

  useEffect(() => {
    setCardNotFound(false);
    setLoading(false);
  }, [cardId]);

  useEffect(() => {
    let cancelled = false;
    if (card?.quality || cardState?.quality) {
      setLoading(false);
      return;
    }
    if (!cardNotFound) {
      initCard();
    }
    async function initCard() {
      if (!cardId) return;
      setLoading(true);
      try {
        const { card: loadedCard } = await loadAICard(cardId);
        if (cancelled) return;
        if (loadedCard) {
          onUpdateAICard({
            cardId,
            newState: loadedCard
          });
        } else {
          setCardNotFound(true);
        }
      } catch (error) {
        console.error(error);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.quality, cardId, cardNotFound, cardState?.quality]);

  const finalCard = useMemo(
    () => ({
      ...card,
      ...cardState
    }),
    [card, cardState]
  );

  const { displayedBurnXP, cardColor, borderColor } = useMemo(() => {
    const cardDetailObj = cardLevelHash[finalCard?.level];
    if (isTotalMysteryQuality(finalCard?.quality)) {
      return {
        displayedBurnXP: '???',
        cardColor:
          Color[finalCard?.isBurned ? 'black' : cardDetailObj?.color]?.(),
        borderColor: undefined
      };
    }
    const burnXP = returnCardBurnXP({
      cardLevel: finalCard?.level,
      cardQuality: finalCard?.quality
    });
    const displayedBurnXP =
      burnXP < 1000
        ? burnXP
        : burnXP < 1000000
        ? `${burnXP % 1000 === 0 ? burnXP / 1000 : (burnXP / 1000).toFixed(1)}K`
        : `${
            burnXP % 1000000 === 0
              ? burnXP / 1000000
              : (burnXP / 1000000).toFixed(1)
          }M`;
    const cardColor =
      Color[finalCard?.isBurned ? 'black' : cardDetailObj?.color]?.();
    const borderColor = qualityProps[finalCard?.quality]?.color;
    return {
      displayedBurnXP,
      cardColor,
      borderColor
    };
  }, [finalCard?.level, finalCard?.quality, finalCard?.isBurned]);

  return detailed ? (
    <Detailed
      isLoading={loading}
      card={finalCard}
      cardColor={cardColor}
      borderColor={borderColor}
      displayedBurnXP={displayedBurnXP}
      xpNumberColor={xpNumberColor}
      style={style}
      onClick={onClick}
    />
  ) : (
    <Simple
      isLoading={loading}
      card={finalCard}
      cardColor={cardColor}
      borderColor={borderColor}
      displayedBurnXP={displayedBurnXP}
      style={style}
      xpNumberColor={xpNumberColor}
    />
  );
}
