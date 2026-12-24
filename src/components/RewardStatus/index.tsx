import React, { memo, useCallback, useMemo, useState } from 'react';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useKeyContext } from '~/contexts';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import Comment from './Comment';

const INITIAL_LOAD_COUNT = 3;
const LOAD_MORE_COUNT = 3;

export function rewardsWithNotes(rewards: any) {
  if (!Array.isArray(rewards)) return [];
  return rewards.filter((reward) => !stringIsEmpty(reward?.rewardComment));
}

// Members can no longer reward posts with Twinkles. What stays on a post is
// what people wrote when they did; the amounts are in each member's history.
function RewardStatus({
  contentType,
  contentId,
  className,
  noMarginForEditButton,
  onCommentEdit,
  rewards = [],
  style,
  theme
}: {
  contentType: string;
  contentId: number;
  className?: string;
  noMarginForEditButton?: boolean;
  onCommentEdit?: () => void;
  rewards?: any[];
  style?: React.CSSProperties;
  theme?: any;
}) {
  const profileTheme = useKeyContext((v) => v.myState.profileTheme);
  const infoRole = useRoleColor('info', {
    themeName: theme || profileTheme,
    fallback: 'logoBlue'
  });
  const [numLoaded, setNumLoaded] = useState(INITIAL_LOAD_COUNT);
  const notes = useMemo(() => rewardsWithNotes(rewards), [rewards]);
  const handleLoadMore = useCallback(() => {
    setNumLoaded((prev) => prev + LOAD_MORE_COUNT);
  }, []);

  if (notes.length === 0) return null;
  const numHidden = notes.length - numLoaded;

  return (
    <ErrorBoundary componentPath="RewardStatus/index">
      <div style={style} className={className}>
        {numHidden > 0 && (
          <LoadMoreButton
            color={infoRole.colorKey || 'logoBlue'}
            label={numHidden === 1 ? 'Show more' : `Show more (${numHidden})`}
            filled
            style={{ fontSize: '1.3rem', marginBottom: '1rem' }}
            onClick={handleLoadMore}
          />
        )}
        {notes.slice(-numLoaded).map((reward) => (
          <Comment
            key={reward.id}
            contentType={contentType}
            contentId={contentId}
            noMarginForEditButton={noMarginForEditButton}
            reward={reward}
            onEditDone={onCommentEdit}
          />
        ))}
      </div>
    </ErrorBoundary>
  );
}

export default memo(RewardStatus);
