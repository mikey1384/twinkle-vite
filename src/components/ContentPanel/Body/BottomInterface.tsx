import useRecommenderProtection from '~/helpers/hooks/useRecommenderProtection';
import useSubjectAttributionMenuItem from '~/components/Subjects/useSubjectAttributionMenuItem';
import React, { useMemo } from 'react';
import usePendingAction from '~/helpers/hooks/usePendingAction';
import LikeButton from '~/components/Buttons/LikeButton';
import StarButton from '~/components/Buttons/StarButton';
import Likers from '~/components/Likers';
import DropdownButton from '~/components/Buttons/DropdownButton';
import AskAgentButton from '~/components/Buttons/AskAgentButton';
import ShareButton from '~/components/Buttons/ShareButton';
import Icon from '~/components/Icon';
import {
  ContentActionBar,
  ContentActionGroup,
  ContentActionSpacer,
  RecommendActionButton,
  ReplyActionButton,
  ViewCountWell
} from '~/components/ContentActions';
import { css } from '@emotion/css';
import { ADMIN_USER_ID } from '~/constants/defaultValues';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import {
  determineXpButtonDisabled,
  scrollElementToCenter,
  isTablet
} from '~/helpers';
import {
  getContentPanelCommentActionLabel,
  isContentPanelRewardActionEnabled
} from '~/helpers/contentActionAvailability';
import { hasSubjectSecretSignal } from '~/helpers/subjectSecretHelpers';
import { normalizeViewCount } from '~/helpers/viewCount';

const editLabel = 'Edit';
const removeLabel = 'Remove';

const askableContentLabels: Record<string, string> = {
  comment: 'this comment',
  subject: 'this post',
  video: 'this video',
  url: 'this link',
  aiStory: 'this AI story',
  dailyReflection: 'this daily reflection',
  bounty: 'this bounty',
  picture: 'this picture',
  build: 'this app',
  sharedTopic: 'this shared prompt',
  xpChange: 'this daily reward',
  meetupQuestStep: 'this Bridge Builder step',
  arenaChallenge: 'this Arena challenge',
  domainLaunch: 'this live website launch',
  spotlightMoment: 'this Spotlight moment',
  newspaperEdition: 'this newspaper edition',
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
  'spotlightMoment',
  'newspaperEdition',
  'sharedTopic'
];

export default function BottomInterface({
  userLevel,
  autoExpand,
  canDelete,
  canEdit,
  canReward: _canReward,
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
  onRecommendClick,
  recommendLoading,
  recommendBurstNonce = 0,
  recommendationsCount = 0,
  onSetUserListModalShown,
  onSetXpRewardInterfaceShown,
  rewardColor: _rewardColor,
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
  onRecommendClick: (event?: React.MouseEvent<HTMLButtonElement>) => void;
  recommendLoading?: boolean;
  recommendBurstNonce?: number;
  recommendationsCount?: number;
  onSetRewardLevel: (level: number) => void;
  onSetUserListModalShown: (arg: boolean) => void;
  onSetXpRewardInterfaceShown: (state: object) => void;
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
    isNotification,
    likes = [],
    maxRecommenderLevel,
    numComments,
    numReplies,
    recommendations = [],
    rewards = [],
    rewardLevel,
    targetObj,
    uploader = {},
    viewCount,
    views
  } = contentObj;

  const sharePath = useMemo(() => {
    if (contentType === 'bounty') return `/bounties/${contentId}`;
    if (contentType === 'aiCard') return `/ai-card-summons/${contentId}`;
    if (contentType === 'spotlightMoment') return `/moments/${contentId}`;
    if (contentType === 'newspaperEdition') {
      return `/newspaper/${contentObj?.dayIndex ?? contentId}`;
    }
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
  }, [contentObj?.dayIndex, contentType, contentId]);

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
  const protectedByRecommender = useRecommenderProtection({
    contentType,
    maxRecommenderLevel,
    recommendations,
    ownerId: uploader?.id
  });

  const userCanDeleteThis = useMemo(() => {
    if (contentType === 'aiCard') return false;
    if (contentType === 'aiStory') return false;
    if (contentType === 'build') return false;
    if (protectedByRecommender) return false;
    if (userId === uploader.id) return true;
    if (contentType === 'picture') return false;
    if (contentType === 'dailyReflection') {
      return userId === ADMIN_USER_ID;
    }
    return (canDelete || canEdit) && userLevel > uploader.level;
  }, [
    contentType,
    protectedByRecommender,
    userId,
    uploader.id,
    uploader.level,
    canDelete,
    canEdit,
    userLevel
  ]);

  const userCanCloseThis = useMemo(() => {
    if (contentType !== 'subject') return false;
    // closing writes the post too; the API applies the same protection
    if (protectedByRecommender) return false;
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
    protectedByRecommender,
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
    if (contentType === 'bounty' || contentType === 'picture') return false;
    if (protectedByRecommender) return false;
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
    protectedByRecommender,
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

  const attributionItem = useSubjectAttributionMenuItem({
    subjectId: contentType === 'subject' && !secretHidden ? contentId : undefined,
    byUser: contentObj.byUser,
    description: contentObj.description,
    filePath: contentObj.filePath,
    uploaderId: uploader.id,
    username: uploader.username,
    locked: protectedByRecommender
  });
  const editButtonShown = editMenuItems.length > 0 || !!attributionItem;
  const displayViewCount = useMemo(
    () => normalizeViewCount(viewCount, views),
    [viewCount, views]
  );
  const commentCount = Number(numComments || numReplies || 0);
  const numCommentsShown = useMemo(() => {
    if (commentsShown || autoExpand) return false;
    return commentCount > 0;
  }, [autoExpand, commentCount, commentsShown]);

  if (isEditing || isNotification) {
    return null;
  }

  const deviceIsTablet = isTablet(navigator);
  const commentActionLabel = getContentPanelCommentActionLabel(contentType);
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
        marginBottom: '1.2rem'
      }}
    >
      <ContentActionBar
        wrap
        style={{
          marginTop: secretHidden ? '0.5rem' : '1.2rem',
          paddingTop: 'calc(10 * var(--px))',
          borderTop: '1px solid var(--tw-line, #e2e8f0)'
        }}
      >
        <ContentActionGroup wrap>
          {!secretHidden && contentType !== 'aiCard' && (
            <LikeButton
              contentType={contentType}
              contentId={contentId}
              likes={likes}
              count={likes.length}
              showCount
              showZeroCount={false}
              responsiveLabel
              rootType={contentObj.rootType}
              key="likeButton"
              onClick={handleLikeClick}
              theme={theme}
              hideLabel={deviceIsTablet}
            />
          )}
          {!secretHidden && (
            <ReplyActionButton
              label={commentActionLabel}
              count={numCommentsShown ? commentCount : 0}
              loading={pendingAction === 'handleCommentButtonClick'}
              onClick={handleCommentButtonClick}
            />
          )}
          {!secretHidden &&
            contentType !== 'aiCard' &&
            contentType !== 'domainLaunch' && (
              <RecommendActionButton
                isRecommendedByUser={isRecommendedByUser}
                count={recommendationsCount}
                showLabel={!deviceIsTablet}
                showCount
                loading={recommendLoading}
                burstNonce={recommendBurstNonce}
                onClick={onRecommendClick}
              />
            )}
          {!secretHidden &&
            !!userId &&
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
          {!secretHidden &&
            contentType === 'aiCard' &&
            !!userId && (
              <AskAgentButton
                context={{
                  kind: contentType,
                  id: contentId,
                  label: 'this AI card'
                }}
              />
            )}
        </ContentActionGroup>
        <ContentActionSpacer />
        <ContentActionGroup>
          <ViewCountWell count={displayViewCount} minimumCount={10} />
          {!secretHidden &&
            contentType !== 'pass' &&
            contentType !== 'xpChange' &&
            contentType !== 'meetupQuestStep' &&
            contentType !== 'arenaChallenge' &&
            contentType !== 'domainLaunch' &&
            contentType !== 'sharedTopic' && (
              <ShareButton
                variant="compact"
                linkPath={sharePath}
                appBuildId={
                  contentType === 'build' ? Number(contentId) || 0 : undefined
                }
              />
            )}
          {!secretHidden &&
            (contentType === 'video' || contentType === 'url') && (
              <StarButton
                byUser={!!contentObj.byUser}
                contentId={contentObj.id}
                rewardLevel={rewardLevel}
                onSetRewardLevel={onSetRewardLevel}
                onToggleByUser={handleToggleByUser}
                contentType={contentType}
                uploader={uploader}
                locked={protectedByRecommender}
              />
            )}
          {editButtonShown &&
          !isNotification &&
          !nonEditableContentTypes.includes(contentType) ? (
            <DropdownButton
              icon="ellipsis-h"
              style={{ display: 'inline-flex' }}
              menuProps={attributionItem ? [attributionItem, ...editMenuItems] : editMenuItems}
            />
          ) : null}
        </ContentActionGroup>
      </ContentActionBar>
      {likes.length > 0 && (
        <div
          className={css`
            display: flex;
            align-items: center;
            margin-top: calc(7 * var(--px));
          `}
        >
          <Likers
            className="content-panel__likes"
            userId={userId}
            likes={likes}
            onLinkClick={() => onSetUserListModalShown(true)}
            theme={theme}
          />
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
    }
    if (!isUnlike && !commentsShown) {
      onExpandComments();
    }
  }

  function handleToggleByUser(byUser: boolean) {
    onByUserStatusChange({ byUser, contentId, contentType });
  }
}
