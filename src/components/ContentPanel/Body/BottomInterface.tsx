import React, { useMemo } from 'react';
import usePendingAction from '~/helpers/hooks/usePendingAction';
import LikeButton from '~/components/Buttons/LikeButton';
import StarButton from '~/components/Buttons/StarButton';
import Button from '~/components/Button';
import Likers from '~/components/Likers';
import DropdownButton from '~/components/Buttons/DropdownButton';
import RewardButton from '~/components/Buttons/RewardButton';
import AskAgentButton from '~/components/Buttons/AskAgentButton';
import ShareButton from '~/components/Buttons/ShareButton';
import Icon from '~/components/Icon';
import ViewCount from '~/components/ViewCount';
import { css } from '@emotion/css';
import {
  mobileMaxWidth,
  tabletMaxWidth,
  desktopMinWidth
} from '~/constants/css';
import { ADMIN_USER_ID } from '~/constants/defaultValues';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import {
  determineXpButtonDisabled,
  scrollElementToCenter,
  isTablet
} from '~/helpers';
import {
  getContentPanelCommentActionLabel,
  getContentPanelRewardActionBlockedReason,
  isContentPanelRewardActionEnabled,
  isContentPanelRewardActionSupported
} from '~/helpers/contentActionAvailability';
import { hasSubjectSecretSignal } from '~/helpers/subjectSecretHelpers';
import { normalizeViewCount } from '~/helpers/viewCount';
const editLabel = 'Edit';
const removeLabel = 'Remove';
// what the Ask button calls each kind of content (the server re-reads it as the
// member; websiteAgent/askedContent.ts). AI cards keep their own controls and
// get their Ask button in a separate block below.
const askableContentLabels: Record<string, string> = {
  comment: 'this comment',
  subject: 'this post',
  video: 'this video',
  url: 'this link',
  aiStory: 'this AI story',
  dailyReflection: 'this daily reflection',
  bounty: 'this bounty',
  build: 'this app',
  sharedTopic: 'this shared prompt',
  xpChange: 'this daily reward',
  meetupQuestStep: 'this Bridge Builder step',
  arenaChallenge: 'this Arena challenge',
  domainLaunch: 'this live website launch',
  pass: 'this pass'
};

const nonEditableContentTypes = [
  'aiCard',
  'build',
  'pass',
  'xpChange',
  'meetupQuestStep',
  'arenaChallenge',
  'domainLaunch',
  'sharedTopic'
];

const bottomInterfaceCSS = css`
  display: flex;
  justify-content: space-between;
  align-items: center;
  .left {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    button,
    span {
      font-size: 1.4rem;
    }
    @media (max-width: ${mobileMaxWidth}) {
      gap: 0.5rem;
      button,
      span {
        font-size: 1.1rem;
      }
    }
  }
  .right {
    flex-grow: 1;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 1rem;
    @media (max-width: ${mobileMaxWidth}) {
      gap: 0.4rem;
      button {
        font-size: 1.1rem;
      }
    }
  }
  /* Hide Like/Comment labels on tablet and smaller */
  @media (max-width: ${tabletMaxWidth}) {
    .left .button-label {
      display: none;
    }
  }
  /* Hide Reward label on tablet (both orientations) */
  @media (min-width: ${desktopMinWidth}) and (max-width: ${tabletMaxWidth}) {
    .left .reward-button-label {
      display: none;
    }
  }
`;

export default function BottomInterface({
  userLevel,
  autoExpand,
  canDelete,
  canEdit,
  canReward,
  commentsShown,
  CommentInputAreaRef,
  contentObj,
  finalRewardLevel,
  onExpandComments,
  isEditing,
  isRecommendedByUser,
  onByUserStatusChange,
  onSetCloseConfirmModalShown,
  onSetDeleteConfirmModalShown,
  onSetIsEditing,
  onSetRewardLevel,
  onSetRecommendationInterfaceShown,
  onSetUserListModalShown,
  onSetXpRewardInterfaceShown,
  recommendationInterfaceShown,
  rewardColor,
  secretHidden,
  subjectUploaderId,
  theme,
  userCanRewardThis,
  userId,
  xpRewardInterfaceShown
}: {
  userLevel: number;
  autoExpand: boolean;
  canDelete: boolean;
  canEdit: boolean;
  canReward: boolean;
  commentsShown: boolean;
  CommentInputAreaRef: any;
  contentObj: any;
  finalRewardLevel: number;
  isEditing: boolean;
  isRecommendedByUser: boolean;
  onByUserStatusChange: (state: object) => void;
  onExpandComments: () => void;
  onSetCloseConfirmModalShown: (status: boolean) => void;
  onSetDeleteConfirmModalShown: (status: boolean) => void;
  onSetIsEditing: (state: object) => void;
  onSetRecommendationInterfaceShown: (status: boolean) => void;
  onSetRewardLevel: (level: number) => void;
  onSetUserListModalShown: (arg: boolean) => void;
  onSetXpRewardInterfaceShown: (state: object) => void;
  recommendationInterfaceShown: boolean;
  rewardColor: string;
  secretHidden: boolean;
  subjectUploaderId: number;
  theme: string;
  userCanRewardThis: boolean;
  userId: number;
  xpRewardInterfaceShown: boolean;
}) {
  const { pendingAction, runAction } = usePendingAction();
  const {
    contentId,
    contentType,
    filePath,
    isNotification,
    likes,
    numComments,
    numReplies,
    rewards,
    rewardLevel,
    targetObj,
    uploader = {},
    viewCount,
    views
  } = contentObj;
  const sharePath = useMemo(() => {
    if (contentType === 'bounty') return `/bounties/${contentId}`;
    if (contentType === 'aiCard') return `/ai-card-summons/${contentId}`;
    const contentPath =
      contentType === 'build'
        ? `app/${contentId}`
        : `${
            contentType === 'aiStory'
              ? 'ai-storie'
              : contentType === 'url'
                ? 'link'
                : contentType === 'sharedTopic'
                  ? 'shared-prompt'
                  : contentType === 'dailyReflection'
                    ? 'daily-reflection'
                    : contentType
          }s/${contentId}`;
    return `/${contentPath}`;
  }, [contentType, contentId]);
  const isRewardedByUser = useMemo(() => {
    return (
      rewards.filter(
        (reward: { rewarderId: number }) => reward.rewarderId === userId
      ).length > 0
    );
  }, [rewards, userId]);
  const xpButtonDisabled = useMemo(
    () =>
      determineXpButtonDisabled({
        rewards,
        rewardLevel: finalRewardLevel,
        myId: userId,
        xpRewardInterfaceShown
      }),
    [finalRewardLevel, rewards, userId, xpRewardInterfaceShown]
  );

  const isCommentForSecretSubject =
    !targetObj?.comment && hasSubjectSecretSignal(targetObj?.subject);

  const userCanDeleteThis = useMemo(() => {
    if (contentType === 'aiCard') return false;
    if (contentType === 'aiStory') return false;
    if (contentType === 'build') return false;
    if (userId === uploader.id) return true;
    // dailyReflection can only be deleted by the uploader or admin
    if (contentType === 'dailyReflection') {
      return userId === ADMIN_USER_ID;
    }
    return (canDelete || canEdit) && userLevel > uploader.level;
  }, [
    contentType,
    userId,
    uploader.id,
    uploader.level,
    canDelete,
    canEdit,
    userLevel
  ]);

  const userCanCloseThis = useMemo(() => {
    if (contentType !== 'subject') return false;
    if (
      contentObj?.isClosedBy &&
      ((contentObj?.isClosedBy.id === uploader.id &&
        contentObj?.isClosedBy.id !== userId) ||
        contentObj?.isClosedBy.level > userLevel)
    ) {
      return false;
    }
    if (userId === uploader.id) return true;
    if (!canDelete) return false;
    return userLevel > uploader.level;
  }, [
    contentType,
    contentObj?.isClosedBy,
    uploader.id,
    userId,
    userLevel,
    canDelete,
    uploader.level
  ]);

  const userCanEditThis = useMemo(() => {
    if (contentType === 'aiCard') return false;
    if (contentType === 'aiStory') return false;
    if (contentType === 'build') return false;
    if (contentType === 'bounty') return false;
    // Only the author edits their own shared reflection (never moderators):
    // the edit replaces the shown text and is labelled "Edited".
    if (contentType === 'dailyReflection') {
      return !!userId && userId === uploader.id;
    }
    if (userId === uploader.id || (canEdit && userLevel > uploader.level)) {
      return (
        !isCommentForSecretSubject ||
        (subjectUploaderId &&
          subjectUploaderId === userId &&
          userId === uploader.id)
      );
    }
    return false;
  }, [
    contentType,
    userId,
    uploader.id,
    uploader.level,
    canEdit,
    userLevel,
    isCommentForSecretSubject,
    subjectUploaderId
  ]);

  const editMenuItems = useMemo(() => {
    const items = [];
    if (userCanEditThis) {
      items.push({
        label: (
          <>
            <Icon icon="pencil-alt" />
            <span style={{ marginLeft: '1rem' }}>{editLabel}</span>
          </>
        ),
        onClick: () =>
          onSetIsEditing({ contentId, contentType, isEditing: true })
      });
    }
    if (userCanDeleteThis) {
      items.push({
        label: (
          <>
            <Icon icon="trash-alt" />
            <span style={{ marginLeft: '1rem' }}>{removeLabel}</span>
          </>
        ),
        onClick: () => onSetDeleteConfirmModalShown(true)
      });
    }
    if (userCanCloseThis) {
      items.push({
        label: (
          <>
            <Icon icon={contentObj?.isClosedBy ? 'check' : 'ban'} />
            <span style={{ marginLeft: '1rem' }}>
              {contentObj?.isClosedBy ? 'Reopen' : 'Close'}
            </span>
          </>
        ),
        onClick: () => onSetCloseConfirmModalShown(true)
      });
    }
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    contentId,
    contentObj?.isClosedBy,
    contentType,
    isCommentForSecretSubject,
    subjectUploaderId,
    uploader.id,
    userCanCloseThis,
    userCanDeleteThis,
    userCanEditThis,
    userId
  ]);

  const editButtonShown = useMemo(() => {
    return !!editMenuItems?.length;
  }, [editMenuItems?.length]);
  const displayViewCount = useMemo(() => {
    return normalizeViewCount(viewCount, views);
  }, [viewCount, views]);
  const viewCountShown = displayViewCount > 10;

  const numCommentsShown = useMemo(() => {
    if (commentsShown || autoExpand) {
      return false;
    }
    return Number(numComments) > 0 || Number(numReplies) > 0;
  }, [autoExpand, commentsShown, numComments, numReplies]);

  if (isEditing || isNotification) {
    return null;
  }

  const deviceIsTablet = isTablet(navigator);
  // The likers/view-count strip renders only when it has something to say.
  // It used to render unconditionally, and its empty margins created a
  // phantom gap under the action row that per-content-type hacks (like the
  // shared-prompt likers-under-the-Like-button column) then fought over.
  const bottomStatsRowShown = likes.length > 0 || viewCountShown;
  const commentActionLabel = getContentPanelCommentActionLabel(contentType);
  const rewardActionSupported =
    isContentPanelRewardActionSupported(contentType);
  const rewardActionBlockedReason = getContentPanelRewardActionBlockedReason({
    contentType,
    secretHidden,
    userCanRewardThis,
    userId,
    uploaderId: uploader.id,
    xpButtonDisabled
  });
  const rewardActionEnabled = isContentPanelRewardActionEnabled({
    contentType,
    secretHidden,
    userCanRewardThis,
    xpButtonDisabled
  });

  return (
    <div
      className="bottom-interface"
      style={{
        // The gap below the action row is owned here, unconditionally. It used
        // to be whatever content happened to render underneath (the likers
        // strip, a recommendation banner), so the comment input sat flush
        // against the Like button whenever that content was absent.
        marginBottom: '1.5rem'
      }}
    >
      <div
        style={{ marginTop: secretHidden ? '0.5rem' : '1.5rem' }}
        className={`${bottomInterfaceCSS}`}
      >
        <div className="left">
          {!secretHidden && contentType !== 'aiCard' && (
            <LikeButton
              contentType={contentType}
              contentId={contentId}
              likes={likes}
              rootType={contentObj.rootType}
              key="likeButton"
              onClick={handleLikeClick}
              theme={theme}
              labelClassName="button-label"
              hideLabel={deviceIsTablet}
            />
          )}
          {!secretHidden && (
            <Button
              loading={pendingAction === 'handleCommentButtonClick'}
              key="commentButton"
              variant="ghost"
              onClick={handleCommentButtonClick}
            >
              <Icon icon="comment-alt" />
              {!deviceIsTablet && (
                <span className="button-label" style={{ marginLeft: '0.7rem' }}>
                  {commentActionLabel}
                </span>
              )}
              {numCommentsShown ? (
                <span
                  className={css`
                    margin-left: 0.5rem;
                  `}
                >
                  ({numComments || numReplies})
                </span>
              ) : null}
            </Button>
          )}
          {rewardActionSupported && !secretHidden && (
            <RewardButton
              labelClassName="reward-button-label"
              hideLabel={deviceIsTablet}
              contentId={contentId}
              contentType={contentType}
              disableReason={rewardActionBlockedReason}
              theme={theme}
            />
          )}
          {!secretHidden &&
            contentType !== 'pass' &&
            contentType !== 'xpChange' &&
            contentType !== 'meetupQuestStep' &&
            contentType !== 'arenaChallenge' &&
            contentType !== 'domainLaunch' &&
            contentType !== 'sharedTopic' && (
              <ShareButton
                variant="compact"
                buttonVariant="solid"
                buttonTone="raised"
                color="darkerGray"
                linkPath={sharePath}
                // an app's own address is offered first, like on its page
                appBuildId={
                  contentType === 'build' ? Number(contentId) || 0 : undefined
                }
              />
            )}
          {editButtonShown &&
          !isNotification &&
          !nonEditableContentTypes.includes(contentType) ? (
            <DropdownButton
              variant="solid"
              tone="raised"
              color="darkerGray"
              style={{ display: 'inline-block' }}
              menuProps={editMenuItems}
            />
          ) : null}
        </div>
        {!secretHidden &&
          contentType !== 'aiCard' &&
          contentType !== 'domainLaunch' && (
          <div
            className={`right ${css`
              position: relative;
              margin-right: 0;
            `}`}
          >
            <Button
              color={rewardColor}
              variant={isRecommendedByUser ? 'solid' : 'soft'}
              tone="raised"
              disabled={recommendationInterfaceShown}
              onClick={() => onSetRecommendationInterfaceShown(true)}
            >
              <Icon icon="heart" />
            </Button>
            {(contentType === 'subject' ||
              contentType === 'video' ||
              contentType === 'url') && (
              <StarButton
                byUser={!!contentObj.byUser}
                contentId={contentObj.id}
                filePath={filePath}
                rewardLevel={rewardLevel}
                onSetRewardLevel={onSetRewardLevel}
                onToggleByUser={handleToggleByUser}
                contentType={contentType}
                uploader={uploader}
              />
            )}
            {!!userId &&
              askableContentLabels[contentType] &&
              (contentType !== 'comment' ||
                !stringIsEmpty(contentObj.content)) && (
                <AskAgentButton
                  context={{
                    kind: contentType,
                    id: contentId,
                    ...(contentType === 'pass' && contentObj.rootType
                      ? { rootType: String(contentObj.rootType) }
                      : {}),
                    label: askableContentLabels[contentType]
                  }}
                />
              )}
          </div>
        )}
        {!secretHidden &&
          (contentType === 'aiCard' || contentType === 'domainLaunch') &&
          !!userId && (
            // AI card and domain launch pages keep their own controls without
            // Recommend/Star; only Ask joins them
            <div className="right">
              <AskAgentButton
                context={{
                  kind: contentType,
                  id: contentId,
                  label:
                    contentType === 'aiCard'
                      ? 'this AI card'
                      : askableContentLabels[contentType]
                }}
              />
            </div>
          )}
      </div>
      {bottomStatsRowShown && (
        <div
          className={css`
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-top: 0.7rem;
          `}
        >
          <Likers
            className="content-panel__likes"
            userId={userId}
            likes={likes}
            onLinkClick={() => onSetUserListModalShown(true)}
            theme={theme}
          />
          {viewCountShown && (
            <ViewCount
              count={displayViewCount}
              minimumCount={10}
              showIcon={false}
              className={css`
                font-weight: bold;
                font-size: 1.7rem;
              `}
            />
          )}
        </div>
      )}
    </div>
  );

  function handleCommentButtonClick(

    ...args: Parameters<typeof handleCommentButtonClickRequest>

  ) {
    return runAction('handleCommentButtonClick', () =>
      handleCommentButtonClickRequest(...args)
    );
  }

  async function handleCommentButtonClickRequest() {
    if (!commentsShown && !(autoExpand && !secretHidden)) {
      await onExpandComments();
    }
    CommentInputAreaRef.current?.focus?.();
    scrollElementToCenter(CommentInputAreaRef.current);
  }

  async function handleLikeClick({ isUnlike }: { isUnlike: boolean }) {
    if (rewardActionEnabled && !isRewardedByUser) {
      onSetXpRewardInterfaceShown({
        contentType,
        contentId,
        shown: !isUnlike
      });
    } else {
      if (!isRecommendedByUser && !canReward) {
        onSetRecommendationInterfaceShown(!isUnlike);
      }
    }
    if (!isUnlike && !commentsShown) {
      onExpandComments();
    }
  }

  function handleToggleByUser(byUser: boolean) {
    onByUserStatusChange({ byUser, contentId, contentType });
  }
}
