import React, { useMemo, useRef, useState } from 'react';
import { TactileActionButton } from '~/components/ContentActions';
import Icon from '~/components/Icon';
import DropdownList from '~/components/DropdownList';
import RewardLevelModal from '~/components/Modals/RewardLevelModal';
import ErrorBoundary from '~/components/ErrorBoundary';
import AlertModal from '~/components/Modals/AlertModal';
import { useAppContext, useKeyContext } from '~/contexts';
import { User } from '~/types';

const setRewardLevelLabel = 'Set Star Level';
const settingCannotBeChangedLabel = 'This setting cannot be changed';

export default function StarButton({
  byUser,
  contentId,
  contentType,
  rewardLevel,
  filled: _filled,
  onSetRewardLevel,
  onToggleByUser,
  uploader,
  locked = false,
  style = {}
}: {
  byUser?: boolean;
  contentId: number;
  contentType: string;
  rewardLevel?: number;
  filled?: boolean;
  onSetRewardLevel?: (v: any) => void;
  onToggleByUser: (v: any) => void;
  uploader: User;
  // a higher-level recommender protects the post: star level and
  // attribution are edits the API refuses, so the control is not offered
  locked?: boolean;
  style?: React.CSSProperties;
}) {
  const canReward = useKeyContext((v) => v.myState.canReward);
  const canEditRewardLevel = useKeyContext(
    (v) => v.myState.canEditRewardLevel
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const setByUser = useAppContext((v) => v.requestHelpers.setByUser);
  const [cannotChangeModalShown, setCannotChangeModalShown] = useState(false);
  const [moderatorName, setModeratorName] = useState('');
  const [rewardLevelModalShown, setRewardLevelModalShown] = useState(false);
  const [dropdownContext, setDropdownContext] = useState(null);

  const showsDropdownWhenClicked = !!uploader &&
    (contentType === 'video' || contentType === 'url');
  const actionLabel = contentType === 'video' ? 'Star level & attribution' : 'Attribution';
  const StarButtonRef: React.RefObject<any> = useRef(null);
  const byUserLabel = useMemo(() => {
    const makerLabel = uploader?.id === userId ? 'me' : uploader?.username;
    return byUser ? `This wasn't made by ${makerLabel}` : `This was made by ${makerLabel}`;
  }, [byUser, uploader?.id, uploader?.username, userId]);
  const moderatorHasDisabledChangeLabel = useMemo(() => {
    return (
      <span>
        <b>{moderatorName}</b> has disabled users from changing this setting for
        this post
      </span>
    );
  }, [moderatorName]);
  const buttonShown = useMemo(() => {
    if (locked) return false;
    return (
      canEditRewardLevel ||
      (showsDropdownWhenClicked && (uploader?.id === userId || canReward))
    );
  }, [
    canEditRewardLevel,
    canReward,
    locked,
    showsDropdownWhenClicked,
    uploader?.id,
    userId
  ]);

  const { marginLeft, ...otherStyles } = useMemo(() => style, [style]);

  return buttonShown ? (
    <ErrorBoundary componentPath="StarButton">
      <div
        style={{ position: 'relative', height: '100%', marginLeft }}
        ref={StarButtonRef}
      >
        <TactileActionButton
          variant="neutral"
          iconOnly
          style={otherStyles}
          title={actionLabel}
          aria-label={actionLabel}
          onClick={onClick}
        >
          <Icon
            icon="sliders-h"
            style={
              rewardLevel || byUser ? { color: '#334155' } : undefined
            }
          />
        </TactileActionButton>
        {!!dropdownContext && (
          <DropdownList
            dropdownContext={dropdownContext}
            triggerRef={StarButtonRef}
            onHideMenu={handleHideMenu}
            style={{ minWidth: '20rem' }}
          >
            {contentType === 'video' &&
              !!canEditRewardLevel && (
                <li onClick={handleShowRewardLevelModal}>
                  {setRewardLevelLabel}
                </li>
              )}
            <li onClick={toggleByUser}>{byUserLabel}</li>
          </DropdownList>
        )}
      </div>
      {rewardLevelModalShown && (
        <RewardLevelModal
          contentType={contentType}
          contentId={contentId}
          rewardLevel={rewardLevel}
          onSubmit={(data) => {
            onSetRewardLevel?.({ ...data, contentType, contentId });
            setRewardLevelModalShown(false);
          }}
          onHide={() => setRewardLevelModalShown(false)}
        />
      )}
      {cannotChangeModalShown && (
        <AlertModal
          title={settingCannotBeChangedLabel}
          content={moderatorHasDisabledChangeLabel}
          onHide={() => setCannotChangeModalShown(false)}
        />
      )}
    </ErrorBoundary>
  ) : null;

  function onClick() {
    if (showsDropdownWhenClicked) {
      const menuDisplayed = !!dropdownContext;
      const parentElementDimensions =
        StarButtonRef.current?.getBoundingClientRect?.() || {
          x: 0,
          y: 0,
          width: 0,
          height: 0
        };
      return setDropdownContext(menuDisplayed ? null : parentElementDimensions);
    }
    return setRewardLevelModalShown(true);
  }

  function handleHideMenu() {
    setDropdownContext(null);
  }

  function handleShowRewardLevelModal() {
    setRewardLevelModalShown(true);
    setDropdownContext(null);
  }

  async function toggleByUser() {
    const {
      byUser,
      cannotChange,
      moderatorName: modName
    } = await setByUser({
      contentType,
      contentId
    });
    if (cannotChange) {
      setModeratorName(modName);
      setDropdownContext(null);
      return setCannotChangeModalShown(true);
    }
    onToggleByUser(byUser);
    setDropdownContext(null);
  }
}
