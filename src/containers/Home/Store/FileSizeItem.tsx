import React from 'react';
import ItemPanel from './ItemPanel';
import Icon from '~/components/Icon';
import MaxLevelItemInfo from './MaxLevelItemInfo';
import { useAppContext, useKeyContext } from '~/contexts';
import { translateMBToGB } from '~/helpers/stringHelpers';
import { KARMA_APP_STORAGE_MB, maxSizes } from '~/constants/defaultValues';
const expandMaximumUploadSizeLabel = 'Expand maximum upload file size';
const maximumUploadSizeLabel = 'Maximum Upload File Size';

const maxLvl = maxSizes.length - 1;

function storageDescription(level: number) {
  const mb = KARMA_APP_STORAGE_MB[level];
  if (!mb) return ' At 10,000 KP, upload upgrades begin unlocking storage per Lumine app.';
  const size = mb === 1024 ? '1 GB' : `${mb} MB`;
  return ` Includes ${size} of automatic storage per Lumine app.`;
}

export default function FileSizeItem({
  loading,
  style
}: {
  loading?: boolean;
  style?: React.CSSProperties;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const fileUploadLvl = useKeyContext((v) => v.myState.fileUploadLvl) || 0;
  const karmaPoints = useKeyContext((v) => v.myState.karmaPoints) || 0;
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const upgradeFileUploadSize = useAppContext(
    (v) => v.requestHelpers.upgradeFileUploadSize
  );
  return (
    <ItemPanel
      isLeveled
      currentLvl={fileUploadLvl}
      maxLvl={maxLvl}
      karmaPoints={karmaPoints}
      locked={!fileUploadLvl}
      loading={loading}
      onUnlock={handleUpgrade}
      itemKey="file"
      hideHeaderWhenUnlocked
      itemName={expandMaximumUploadSizeLabel}
      itemDescription={
        fileUploadLvl < maxLvl &&
        `Upload files up to ${translateMBToGB(maxSizes[fileUploadLvl + 1])} (currently ${translateMBToGB(maxSizes[fileUploadLvl])}).${storageDescription(fileUploadLvl + 1)}`
      }
      style={style}
      upgradeIcon={<Icon size="3x" icon="upload" />}
    >
      <MaxLevelItemInfo
        icon="upload"
        itemKey="file"
        levelBadge={`Lv.${maxLvl}`}
        title={`${maximumUploadSizeLabel} - Level ${maxLvl}`}
        description={`Upload files up to ${translateMBToGB(maxSizes[maxLvl])}.${storageDescription(maxLvl)}`}
      />
    </ItemPanel>
  );

  async function handleUpgrade() {
    const unlocked = await upgradeFileUploadSize(fileUploadLvl + 1);
    if (unlocked > 0) {
      onSetUserState({
        userId,
        newState: { fileUploadLvl: unlocked }
      });
    }
  }
}
