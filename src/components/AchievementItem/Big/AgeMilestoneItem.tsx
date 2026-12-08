import React, { useState } from 'react';
import ItemPanel from './ItemPanel';
import ErrorBoundary from '~/components/ErrorBoundary';
import FormModal from '../FormModal';
import { useKeyContext } from '~/contexts';

interface AgeMilestoneItemProps {
  badgeSrc: string;
  componentPath: string;
  hideAchievers?: boolean;
  isOwner?: boolean;
  isThumb?: boolean;
  isNotification?: boolean;
  data: {
    id: number;
    ap: number;
    title: string;
    description: string;
    unlockMessage: string;
    milestones?: { name: string; completed: boolean }[];
    isUnlocked?: boolean;
    unlockedAt?: number | null;
  };
  secondaryRequirement: string;
  style?: React.CSSProperties;
}

export default function AgeMilestoneItem({
  badgeSrc,
  componentPath,
  hideAchievers,
  isOwner = true,
  isThumb,
  isNotification,
  data: {
    id,
    ap,
    title,
    description,
    milestones,
    unlockMessage,
    isUnlocked,
    unlockedAt
  },
  secondaryRequirement,
  style
}: AgeMilestoneItemProps) {
  const userId = useKeyContext((v) => v.myState.userId);
  const unlockedAchievementIds = useKeyContext(
    (v) => v.myState.unlockedAchievementIds
  );
  const [formModalShown, setFormModalShown] = useState(false);
  const resolvedUnlocked =
    typeof isUnlocked === 'boolean'
      ? isUnlocked
      : unlockedAchievementIds.includes(id);

  return (
    <ErrorBoundary componentPath={componentPath}>
      <ItemPanel
        hideAchievers={hideAchievers}
        isOwner={isOwner}
        isThumb={isThumb}
        isNotification={isNotification}
        itemId={id}
        style={style}
        ap={ap}
        isUnlocked={resolvedUnlocked}
        unlockedAt={unlockedAt}
        itemName={title}
        milestones={milestones}
        description={description}
        unlockMessage={unlockMessage}
        requirements={[
          <>
            Submit{' '}
            {isOwner && userId ? (
              <a
                style={{ fontWeight: 'bold', cursor: 'pointer' }}
                onClick={() => setFormModalShown(true)}
              >
                additional profile details
              </a>
            ) : (
              <span>additional profile details</span>
            )}{' '}
            and get your birthdate verified
          </>,
          secondaryRequirement
        ]}
        badgeSrc={badgeSrc}
      />
      {isOwner && formModalShown ? (
        <FormModal type="dob" onHide={() => setFormModalShown(false)} />
      ) : null}
    </ErrorBoundary>
  );
}
