import React, { useState } from 'react';
import ItemPanel from './ItemPanel';
import MaxLevelItemInfo from './MaxLevelItemInfo';
import { useAppContext } from '~/contexts';

export default function AICardItem({
  loading,
  canGenerateAICard,
  karmaPoints,
  style,
  userId
}: {
  loading?: boolean;
  canGenerateAICard: boolean;
  karmaPoints: number;
  style?: React.CSSProperties;
  userId: number;
}) {
  const [unlocking, setUnlocking] = useState(false);
  const unlockAICardGeneration = useAppContext(
    (v) => v.requestHelpers.unlockAICardGeneration
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);

  return (
    <ItemPanel
      karmaPoints={karmaPoints}
      locked={!canGenerateAICard}
      hideHeaderWhenUnlocked
      loading={loading}
      itemKey="aiCard"
      itemName="AI Card Summoner License"
      itemDescription="Become one of the special users who can summon AI Cards"
      onUnlock={handleUnlock}
      unlocking={unlocking}
      style={style}
    >
      <MaxLevelItemInfo
        icon="cards-blank"
        itemKey="aiCard"
        title="AI Card Summoner License"
        statusLabel="Unlocked"
        description="You can now summon AI Cards anytime in AI Card Collector."
        actionTo="/chat/ai-cards"
        actionLabel="Open AI Card Collector"
      />
    </ItemPanel>
  );

  async function handleUnlock() {
    setUnlocking(true);
    const success = await unlockAICardGeneration();
    if (success) {
      onSetUserState({ userId, newState: { canGenerateAICard: true } });
    }
    setUnlocking(false);
  }
}
