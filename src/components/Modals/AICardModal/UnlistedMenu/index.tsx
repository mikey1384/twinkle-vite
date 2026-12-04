import React from 'react';
import OwnerMenu from './OwnerMenu';
import NonOwnerMenu from './NonOwnerMenu';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { css } from '@emotion/css';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { queueCanonicalAICardBurnTransition } from '~/helpers/aiCardBurnTransition';
import type { CardCraftBadge } from '../CraftedBadge';

export default function UnlistedMenu({
  burnXP,
  cardId,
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
    onSetUserState({
      userId,
      newState: { twinkleXP: newXp, twinkleCoins: newCoins }
    });
    queueCanonicalAICardBurnTransition({
      cardId,
      card,
      onUpdateAICard
    });
    return Promise.resolve();
  }

  async function handleDistill(clientRequestId: string) {
    const data = await distillAICard({ cardId, clientRequestId });
    if (data?.card) {
      queueCanonicalAICardBurnTransition({
        cardId,
        card: data.card,
        onUpdateAICard
      });
    }
    return data;
  }
}
