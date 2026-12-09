import { trackEvent } from '~/helpers/analytics';
import React from 'react';
import OwnerMenu from './OwnerMenu';
import NonOwnerMenu from './NonOwnerMenu';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { css } from '@emotion/css';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { returnCardBurnXP } from '~/constants/defaultValues';
import {
  clearAICardDistillInFlight,
  markAICardDistillInFlight,
  queueCanonicalAICardBurnTransition
} from '~/helpers/aiCardBurnTransition';
import {
  getAICardDistillationYield,
  isDistilledEssenceSlug
} from '~/helpers/aiCardDistillation';
import type { CardCraftBadge } from '../CraftedBadge';

export default function UnlistedMenu({
  burnXP,
  cardId,
  cardIsBurning = false,
  onSetSellModalShown,
  cardLevel,
  cardQuality,
  craftBadge = null,
  myId,
  myOffer,
  owner,
  userIsOwner,
  onSetWithdrawOfferModalShown,
  onSetOfferModalShown,
  onUserMenuShownChange
}: {
  burnXP: number | string;
  cardId: number;
  cardIsBurning?: boolean;
  cardLevel: number;
  cardQuality: string;
  craftBadge?: CardCraftBadge | null;
  myId: number;
  myOffer: any;
  onSetSellModalShown: (v: boolean) => void;
  onUserMenuShownChange: (v: boolean) => void;
  owner: any;
  userIsOwner: boolean;
  onSetWithdrawOfferModalShown: (v: boolean) => void;
  onSetOfferModalShown: (v: boolean) => void;
}) {
  const { colorKey: xpNumberColorKey } = useRoleColor('xpNumber', {
    fallback: 'logoGreen'
  });
  const xpNumberColor =
    xpNumberColorKey && xpNumberColorKey in Color
      ? xpNumberColorKey
      : 'logoGreen';
  const userId = useKeyContext((v) => v.myState.userId);
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const burnAICard = useAppContext((v) => v.requestHelpers.burnAICard);
  const distillAICard = useAppContext((v) => v.requestHelpers.distillAICard);
  const onUpdateAICard = useChatContext((v) => v.actions.onUpdateAICard);

  return (
    <div
      style={{
        width: '100%',
        minWidth: 0,
        maxWidth: '100%',
        boxSizing: 'border-box',
        overflowWrap: 'anywhere',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        flexDirection: 'column'
      }}
      className={css`
        font-size: 1.6rem;
        @media (max-width: ${mobileMaxWidth}) {
          font-size: 1.1rem;
        }
      `}
    >
      {userIsOwner ? (
        <OwnerMenu
          burnXP={burnXP}
          cardIsBurning={cardIsBurning}
          xpNumberColor={xpNumberColor}
          cardLevel={cardLevel}
          cardQuality={cardQuality}
          craftBadge={craftBadge}
          onSetSellModalShown={onSetSellModalShown}
          onBurnConfirm={handleBurn}
          onDistillConfirm={handleDistill}
          twinkleCoins={twinkleCoins}
        />
      ) : (
        <NonOwnerMenu
          owner={owner}
          burnXP={burnXP}
          xpNumberColor={xpNumberColor}
          myOffer={myOffer}
          myId={myId}
          onUserMenuShownChange={onUserMenuShownChange}
          onSetWithdrawOfferModalShown={onSetWithdrawOfferModalShown}
          onSetOfferModalShown={onSetOfferModalShown}
        />
      )}
    </div>
  );

  async function handleBurn() {
    const { card, newXp, newCoins } = await burnAICard(cardId);
    if (card) trackEvent('ai_card_action', {action:'burn'});
    onSetUserState({
      userId,
      newState: { twinkleXP: newXp, twinkleCoins: newCoins }
    });
    const canonicalXpAwarded =
      card?.level && card?.quality && card.quality !== '???'
        ? returnCardBurnXP({
            cardLevel: Number(card.level),
            cardQuality: card.quality
          })
        : burnXP;
    queueCanonicalAICardBurnTransition({
      cardId,
      card,
      onUpdateAICard,
      ritual: {
        kind: 'burn',
        xpAwarded: canonicalXpAwarded
      }
    });
    return Promise.resolve();
  }

  async function handleDistill(clientRequestId: string) {
    markAICardDistillInFlight(cardId);
    try {
      const data = await distillAICard({ cardId, clientRequestId });
      if (data?.card) {
        if (!data.idempotent) trackEvent('ai_card_action', {action:'distill'});
        const canonicalYield = data.yield;
        const fallbackYield = getAICardDistillationYield({
          level: Number(data.card.level ?? cardLevel),
          quality: String(data.card.quality ?? cardQuality)
        });
        const resolvedSlug = isDistilledEssenceSlug(canonicalYield?.itemSlug)
          ? canonicalYield.itemSlug
          : fallbackYield?.itemSlug || 'elite_prism';
        const resolvedIcon = isDistilledEssenceSlug(canonicalYield?.iconKey)
          ? canonicalYield.iconKey
          : resolvedSlug;
        const resolvedName =
          typeof canonicalYield?.itemName === 'string' &&
          canonicalYield.itemName.trim()
            ? canonicalYield.itemName.trim()
            : fallbackYield?.itemName || 'Satchel Essence';
        const resolvedQty = Math.max(
          1,
          Math.floor(
            Number(canonicalYield?.quantity ?? fallbackYield?.quantity ?? 1)
          )
        );
        queueCanonicalAICardBurnTransition({
          cardId,
          card: data.card,
          onUpdateAICard,
          ritual: {
            kind: 'distill',
            essenceSlug: resolvedSlug,
            essenceName: resolvedName,
            quantity: resolvedQty,
            iconKey: resolvedIcon
          }
        });
      }
      return data;
    } finally {
      clearAICardDistillInFlight(cardId);
    }
  }
}
