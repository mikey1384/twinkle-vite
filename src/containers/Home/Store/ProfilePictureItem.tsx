import { PROFILE_PICTURE_SLOTS } from '~/constants/defaultValues';
import React, { useState } from 'react';
import ItemPanel from './ItemPanel';
import Icon from '~/components/Icon';
import MaxLevelItemInfo from './MaxLevelItemInfo';
import { useAppContext, useKeyContext } from '~/contexts';

const profilePicturesLabel = 'Profile Pictures';
const postPicturesOnYourProfilePageLabel = 'Post pictures on your profile page';

export default function ProfilePictureItem({
  loading,
  style
}: {
  loading?: boolean;
  style?: React.CSSProperties;
}) {
  const [unlocking, setUnlocking] = useState(false);
  const karmaPoints = useKeyContext((v) => v.myState.karmaPoints);
  const numPics = useKeyContext((v) => v.myState.numPics) || 0;
  const userId = useKeyContext((v) => v.myState.userId);
  const upgradeNumPics = useAppContext((v) => v.requestHelpers.upgradeNumPics);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const nextLevel = PROFILE_PICTURE_SLOTS.findIndex((slots) => slots > numPics);
  const maxLvl = PROFILE_PICTURE_SLOTS.length;
  const currentLvl = nextLevel < 0 ? maxLvl : nextLevel;
  const nextSlots = PROFILE_PICTURE_SLOTS[currentLvl];

  return (
    <ItemPanel
      isLeveled
      currentLvl={currentLvl}
      maxLvl={maxLvl}
      karmaPoints={karmaPoints}
      locked={!numPics}
      loading={loading}
      onUnlock={handleUpgrade}
      unlocking={unlocking}
      itemKey="profilePicture"
      hideHeaderWhenUnlocked
      itemName={postPicturesOnYourProfilePageLabel}
      itemDescription={
        nextSlots &&
        `Show up to ${nextSlots} profile picture${nextSlots === 1 ? '' : 's'}.`
      }
      style={style}
      upgradeIcon={<Icon size="3x" icon="image" />}
    >
      <MaxLevelItemInfo
        icon="image"
        itemKey="profilePicture"
        levelBadge={`Lv.${maxLvl}`}
        title={`${profilePicturesLabel} - Level ${maxLvl}`}
        description={`You can now post up to ${numPics} pictures on your profile page`}
      />
    </ItemPanel>
  );

  async function handleUpgrade() {
    setUnlocking(true);
    try {
      const unlocked = await upgradeNumPics(nextSlots);
      if (unlocked > 0) {
        onSetUserState({ userId, newState: { numPics: unlocked } });
      }
    } catch (error) {
      console.error(error);
    } finally {
      setUnlocking(false);
    }
  }
}
