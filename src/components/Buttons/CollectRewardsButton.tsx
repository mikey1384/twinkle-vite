import React from 'react';
import { useNotiContext } from '~/contexts';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import useDailyRewardModalLauncher from '~/components/Modals/DailyRewardModal/useDailyRewardModalLauncher';

// A crisp tactile CTA (Mikey 12-09) on the shared GameCTAButton, so it lines
// up with the Home quick-action buttons and Today's Progress: the reward
// gradient with a sheen while there is something to collect, the success
// green once collected.
export default function CollectRewardsButton({
  isChecked,
  size = 'md',
  style
}: {
  isChecked: boolean;
  size?: 'sm' | 'md' | 'lg';
  style?: React.CSSProperties;
}) {
  const dailyRewardModalShown = useNotiContext(
    (v) => v.state.dailyRewardModalShown
  );
  const onSetDailyRewardModalShown = useNotiContext(
    (v) => v.actions.onSetDailyRewardModalShown
  );
  const { isOpening, openModal } = useDailyRewardModalLauncher(
    onSetDailyRewardModalShown
  );
  const isDisabled = dailyRewardModalShown || isOpening;

  return (
    <GameCTAButton
      icon={isOpening ? '' : isChecked ? 'check' : 'gift'}
      variant={isChecked ? 'success' : 'reward'}
      size={size}
      shiny={!isChecked && !isDisabled}
      disabled={isDisabled}
      loading={isOpening}
      style={style}
      onClick={openModal}
    >
      {isOpening ? 'Opening…' : isChecked ? 'Collected' : 'Collect Rewards'}
    </GameCTAButton>
  );
}
