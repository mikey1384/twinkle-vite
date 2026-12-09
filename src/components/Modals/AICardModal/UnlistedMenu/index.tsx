import { trackEvent } from '~/helpers/analytics';
import React from 'react';
import OwnerMenu from './OwnerMenu';
import NonOwnerMenu from './NonOwnerMenu';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { css } from '@emotion/css';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { returnCardBurnXP } from '~/constants/defaultValues';
import { queueCanonicalAICardBurnTransition } from '~/helpers/aiCardBurnTransition';
import { runDistillGrant } from '~/helpers/aiCardDistillGrant';
import type { CardCraftBadge } from '../CraftedBadge';

export default function UnlistedMenu({
  burnXP,
  cardId,
  cardIsBurning = false,
  onSetSellModalShown,
  cardLevel,
  cardQuality,
  craftBadge = null,
  distillationYield = null,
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
  distillationYield?: unknown;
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
  const loadAICard = useAppContext((v) => v.requestHelpers.loadAICard);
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
          distillationYield={distillationYield}
          onSetSellModalShown={onSetSellModalShown}
          onBurnConfirm={handleBurn}
          onDistillConfirm={handleDistill}
          onRefreshCard={handleRefreshCard}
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

  // Settles the owner's confirmed v2 preview. The request ID lives in the
  // pending-grant store (keyed by member + card), not in this menu, so a
  // socket retirement that unmounts the menu cannot lose it.
  function handleDistill() {
    return runDistillGrant({
      userId,
      cardId,
      distillAICard,
      onUpdateAICard
    });
  }

  // A changed yield or card state: re-read the canonical card (its fresh
  // preview included). Resolves true only when a card was actually applied,
  // so the menu can keep a rejected preview disabled until then.
  async function handleRefreshCard() {
    try {
      const { card } = (await loadAICard(cardId)) || {};
      if (!card?.id) return false;
      onUpdateAICard({ cardId: card.id, newState: card });
      return true;
    } catch (error) {
      console.error(error);
      return false;
    }
  }
}
