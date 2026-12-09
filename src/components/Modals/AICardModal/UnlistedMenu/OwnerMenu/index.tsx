import React from 'react';
import Menu from './Menu';
import type { CardCraftBadge } from '../../CraftedBadge';

export default function OwnerMenu({
  burnXP,
  cardIsBurning = false,
  cardLevel,
  cardQuality,
  craftBadge,
  distillationYield,
  onSetSellModalShown,
  onBurnConfirm,
  onDistillConfirm,
  onRefreshCard,
  twinkleCoins,
  xpNumberColor
}: {
  burnXP: number | string;
  cardIsBurning?: boolean;
  cardLevel: number;
  cardQuality: string;
  craftBadge: CardCraftBadge | null;
  distillationYield: unknown;
  onSetSellModalShown: (v: boolean) => void;
  onBurnConfirm: () => Promise<void> | void;
  onDistillConfirm: () => Promise<any>;
  onRefreshCard: () => Promise<boolean>;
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
        distillationYield={distillationYield}
        xpNumberColor={xpNumberColor}
        onBurnConfirm={onBurnConfirm}
        onDistillConfirm={onDistillConfirm}
        onRefreshCard={onRefreshCard}
        onSetSellModalShown={onSetSellModalShown}
        twinkleCoins={twinkleCoins}
      />
    </div>
  );
}
