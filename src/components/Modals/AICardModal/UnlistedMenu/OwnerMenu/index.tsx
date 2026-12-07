import React from 'react';
import Menu from './Menu';
import type { CardCraftBadge } from '../../CraftedBadge';

export default function OwnerMenu({
  burnXP,
  cardIsBurning = false,
  cardLevel,
  cardQuality,
  craftBadge,
  onSetSellModalShown,
  onBurnConfirm,
  onDistillConfirm,
  twinkleCoins,
  xpNumberColor
}: {
  burnXP: number | string;
  cardIsBurning?: boolean;
  cardLevel: number;
  cardQuality: string;
  craftBadge: CardCraftBadge | null;
  onSetSellModalShown: (v: boolean) => void;
  onBurnConfirm: () => Promise<void> | void;
  onDistillConfirm: (clientRequestId: string) => Promise<any>;
  twinkleCoins: number;
  xpNumberColor: string;
}) {
  return (
    <div style={{ width: '100%', marginTop: 0 }}>
      <Menu
        burnXP={burnXP}
        cardIsBurning={cardIsBurning}
        cardLevel={cardLevel}
        cardQuality={cardQuality}
        craftBadge={craftBadge}
        xpNumberColor={xpNumberColor}
        onBurnConfirm={onBurnConfirm}
        onDistillConfirm={onDistillConfirm}
        onSetSellModalShown={onSetSellModalShown}
        twinkleCoins={twinkleCoins}
      />
    </div>
  );
}
