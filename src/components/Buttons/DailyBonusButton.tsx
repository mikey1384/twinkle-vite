import React from 'react';
import { useNotiContext } from '~/contexts';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import useDailyRewardModalLauncher from '~/components/Modals/DailyRewardModal/useDailyRewardModalLauncher';

// Same tactile CTA as Collect Rewards (Mikey 12-09), in the bonus teal.
export default function DailyBonusButton({
  size = 'md',
  style
}: {
  size?: 'sm' | 'md' | 'lg';
  style?: React.CSSProperties;
}) {
  const dailyBonusModalShown = useNotiContext(
    (v) => v.state.dailyBonusModalShown
  );
  const onSetDailyBonusModalShown = useNotiContext(
    (v) => v.actions.onSetDailyBonusModalShown
  );
  const { isOpening, openModal } = useDailyRewardModalLauncher(
    onSetDailyBonusModalShown
  );
  const isDisabled = dailyBonusModalShown || isOpening;

  return (
    <GameCTAButton
      icon={isOpening ? '' : 'star'}
      variant="teal"
      size={size}
      shiny={!isDisabled}
      disabled={isDisabled}
      loading={isOpening}
      style={style}
      onClick={openModal}
    >
      {isOpening ? 'Opening…' : 'Bonus!'}
    </GameCTAButton>
  );
}
