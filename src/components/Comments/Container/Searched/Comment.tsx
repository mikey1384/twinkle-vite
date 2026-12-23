import type { RecommendationNoteSkipReason } from '~/types';
import WritingProvenanceBadge from '~/components/WritingProvenanceBadge';
import useLiveComment from '~/helpers/hooks/useLiveComment';
import React, { useContext, useEffect, useMemo, useState } from 'react';
import { assistantVoiceForUserId } from '~/helpers/assistantVoice';
import DropdownButton from '~/components/Buttons/DropdownButton';
import Likers from '~/components/Likers';
import UserListModal from '~/components/Modals/UserListModal';
import EditTextArea from '~/components/Texts/EditTextArea';
import UsernameText from '~/components/Texts/UsernameText';
import ProfilePic from '~/components/ProfilePic';
import LikeButton from '~/components/Buttons/LikeButton';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import RichText from '~/components/Texts/RichText';
import ReadAloudButton from '~/components/Texts/RichText/ReadAloudButton';
import RewardStatus from '~/components/RewardStatus';
import RecommendationStatus from '~/components/RecommendationStatus';
import {
  ContentActionBar,
  ContentActionGroup,
  RecommendActionButton,
  RecommendNotice,
  TactileActionButton,
  useRecommendAction
} from '~/components/ContentActions';
import SecretComment from '~/components/SecretComment';
import SubjectLink from '../SubjectLink';
import Icon from '~/components/Icon';
import LoginToViewContent from '~/components/LoginToViewContent';
import ContentFileViewer from '~/components/ContentFileViewer';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import { commentContainer } from '../Styles';
import { timeSince } from '~/helpers/timeStampHelpers';
import { useContentState, useMyLevel } from '~/helpers/hooks';
import { saveScrollAnchorForElement } from '~/helpers/hooks/useScrollAnchorRestoration';
import { seedCommentContentPage } from '~/helpers/contentPageSeed';
import {
  determineUserCanRewardThis,
  determineXpButtonDisabled,
  isTablet
} from '~/helpers';
import { borderRadius, Color } from '~/constants/css';
import {
  getFileInfoFromFileName,
  stringIsEmpty
} from '~/helpers/stringHelpers';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import LocalContext from '../../Context';
import ScopedTheme from '~/theme/ScopedTheme';
import { getCommentActionPermissions } from '~/components/Comments/permissions';
import {
  isProtectedByHigherRecommender,
  resolveMaxRecommenderLevel
} from '~/helpers/contentPermissions';
import { useViewerHierarchyLevel } from '~/helpers/hooks/useRecommenderProtection';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { CIEL_TWINKLE_ID, ZERO_TWINKLE_ID } from '~/constants/defaultValues';
import { resolveCommentRewardLevel } from '~/helpers/rewardLevel';
import { hasSubjectSecretSignal } from '~/helpers/subjectSecretHelpers';
import useSubjectSecretVisibility from '~/helpers/hooks/useSubjectSecretVisibility';
import { useLumineCommentMenuItem } from '../../LumineCommentContext';
import { useFeatureOnProfileMenuItem } from '~/components/Comments/useFeatureOnProfileMenuItem';

const pinLabel = 'Pin';
const unpinLabel = 'Unpin';

function SearchedComment({
  comment,
  isSubjectPannelComment,
  parent,
  pinnedCommentId,
  rootContent = {},
  subject,
  theme,
  comment: {
    id: commentId,
    uploader,
    numReplies,
    filePath,
    fileName,
    fileSize,
    isNotification,
    thumbUrl: originalThumbUrl
  }
}: {
  comment: {
    secretHidden?: boolean;
    commentId?: number;
    content: string;
    id: number;
    likes?: any[];
    numReplies: number;
    profilePicUrl?: string;
    recommendationInterfaceShown?: boolean;
    recommendations?: [];
    maxRecommenderLevel?: number;
    isBotAuthor?: boolean;
    noteRewardEligible?: boolean;
    noteRewardSkipReason?: RecommendationNoteSkipReason | null;
    replies?: any[];
    replyId?: number;
    rewards?: any[];
    targetObj?: any;
    targetUserName?: string;
    targetUserId?: number;
    timeStamp: number | string;
    uploader?: any;
    filePath?: string;
    fileName: string;
    fileSize?: number | string;
    thumbUrl?: string;
    isNotification?: number | boolean;
  };
  isSubjectPannelComment?: boolean;
  pinnedCommentId?: number;
  parent: any;
  rootContent?: {
    rewardLevel?: number;
    contentType?: string;
  };
  subject: any;
  theme?: string;
}) {
  const loadContent = useAppContext((v) => v.requestHelpers.loadContent);
  const onInitContent = useContentContext((v) => v.actions.onInitContent);
  const {
    editedAt,
    typingDurationSec,
    isAiPolished,
    isCopyPasted,
    originalContent,
    isDeleted,
    isEditing,
    likes = comment?.likes || [],
    maxRecommenderLevel = comment?.maxRecommenderLevel,
    recommendations = comment?.recommendations || [],
    rewards = comment?.rewards || [],
    loaded,
    thumbUrl: thumbUrlFromContext,
    xpRewardInterfaceShown,
    content
  } = useContentState({
    contentType: 'comment',
    contentId: comment.id
  });
  useEffect(() => {
    if (!loaded) {
      init();
    }
    async function init() {
      const data = await loadContent({
        contentId: comment?.id,
        contentType: 'comment',
        isPinnedComment: true
      });
      onInitContent({
        contentId: comment?.id,
        contentType: 'comment',
        ...data
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comment?.id]);

  subject = subject || comment.targetObj?.subject || {};
  const subjectUploaderId = useMemo(
    () => subject.uploader?.id || subject?.userId,
    [subject]
  );
  const { fileType } = getFileInfoFromFileName(fileName);
  const navigate = useNavigate();
  const editContent = useAppContext((v) => v.requestHelpers.editContent);
  const updateCommentPinStatus = useAppContext(
    (v) => v.requestHelpers.updateCommentPinStatus
  );

  const banned = useKeyContext((v) => v.myState.banned);
  const isAdmin = useKeyContext((v) => v.myState.isAdmin);
  const level = useKeyContext((v) => v.myState.level);
  const userId = useKeyContext((v) => v.myState.userId);
  const profileTheme = useKeyContext((v) => v.myState.profileTheme);
  const { canDelete, canEdit, canReward } = useMyLevel();

  const { color: linkColorFallback, themeName } = useRoleColor('link', {
    themeName: theme || profileTheme,
    fallback: 'blue'
  });
  const linkColorVar = useMemo(
    () => `var(--role-link-color, ${linkColorFallback})`,
    [linkColorFallback]
  );
  const onSetIsEditing = useContentContext((v) => v.actions.onSetIsEditing);
  const onSeedContentPage = useContentContext(
    (v) => v.actions.onSeedContentPage
  );
  const onSetXpRewardInterfaceShown = useContentContext(
    (v) => v.actions.onSetXpRewardInterfaceShown
  );
  const onUpdateCommentPinStatus = useContentContext(
    (v) => v.actions.onUpdateCommentPinStatus
  );

  const thumbUrl = useMemo(
    () => thumbUrlFromContext || originalThumbUrl,
    [originalThumbUrl, thumbUrlFromContext]
  );
  const subjectState = useContentState({
    contentType: 'subject',
    contentId: subject.id
  });
  const { onDelete, onEditDone, onLikeClick, onRewardCommentEdit } =
    useContext(LocalContext);

  const recommendAction = useRecommendAction({
    contentId: commentId,
    contentType: 'comment',
    uploaderId: uploader?.id,
    recommendations,
    noteEligibility: comment
  });
  const [userListModalShown, setUserListModalShown] = useState(false);
  const [confirmModalShown, setConfirmModalShown] = useState(false);

  const subjectId = useMemo(
    () => subjectState?.id || subject?.id,
    [subject?.id, subjectState?.id]
  );
  const subjectHasSecretMessage =
    hasSubjectSecretSignal(subjectState) || hasSubjectSecretSignal(subject);
  useSubjectSecretVisibility({
    subjectHasSecretMessage,
    subjectId
  });
  const isCommentForASubjectWithSecretMessage = hasSubjectSecretSignal(parent);

  const isRewardedByUser = useMemo(() => {
    return (
      rewards.filter(
        (reward: { rewarderId: number }) => reward.rewarderId === userId
      ).length > 0
    );
  }, [rewards, userId]);

  const rewardLevel = resolveCommentRewardLevel({
    parent,
    rootContent,
    subject
  });

  const viewerHierarchyLevel = useViewerHierarchyLevel();
  const { userCanDeleteThis, userCanEditThis, userIsUploader } = useMemo(
    () =>
      getCommentActionPermissions({
        canDelete,
        canEdit,
        maxRecommenderLevel: resolveMaxRecommenderLevel({
          maxRecommenderLevel,
          recommendations
        }),
        uploaderId: uploader?.id,
        uploaderLevel: uploader?.level,
        userId,
        userLevel: level,
        viewerHierarchyLevel
      }),
    [
      canDelete,
      canEdit,
      level,
      maxRecommenderLevel,
      recommendations,
      uploader?.id,
      uploader?.level,
      userId,
      viewerHierarchyLevel
    ]
  );
  // a higher-level recommender locks Change Image for a lower-level
  // moderator only; the comment's own author always keeps it (12-09)
  const attachmentLocked = useMemo(
    () =>
      isProtectedByHigherRecommender({
        maxRecommenderLevel: resolveMaxRecommenderLevel({
          maxRecommenderLevel,
          recommendations
        }),
        viewerHierarchyLevel,
        viewerId: userId,
        ownerId: uploader?.id
      }),
    [maxRecommenderLevel, recommendations, uploader?.id, userId, viewerHierarchyLevel]
  );
  const userIsParentUploader = useMemo(
    () =>
      userId &&
      parent.contentType !== 'comment' &&
      parent.uploader?.id === userId,
    [parent.contentType, parent.uploader?.id, userId]
  );
  const pinSupported =
    (parent.contentType === 'comment'
      ? rootContent?.contentType || parent.rootType
      : parent.contentType) !== 'aiCard';

  const lumineMenuItem = useLumineCommentMenuItem({
    comment: {
      ...comment,
      content: loaded ? content : comment.content,
      isDeleted
    },
    parentComment: comment.targetObj?.comment,
    rootContent: parent.contentType === 'build' ? parent : rootContent
  });
  const featureMenuItem = useFeatureOnProfileMenuItem({
    comment: { ...comment, isDeleted },
    userIsUploader
  });
  const dropdownMenuItems = useMemo(() => {
    const items = [];
    if (lumineMenuItem) items.push(lumineMenuItem);
    if (
      userCanEditThis &&
      !isNotification &&
      (!isCommentForASubjectWithSecretMessage ||
        (userIsUploader && userIsParentUploader))
    ) {
      items.push({
        label: (
          <>
            <Icon icon="pencil-alt" />
            <span style={{ marginLeft: '1rem' }}>Edit</span>
          </>
        ),
        onClick: () =>
          onSetIsEditing({
            contentId: comment.id,
            contentType: 'comment',
            isEditing: true
          })
      });
    }
    if (
      pinSupported &&
      (userIsParentUploader || isAdmin) &&
      !isNotification &&
      !banned?.posting
    ) {
      items.push({
        label: (
          <>
            <Icon icon={['fas', 'thumbtack']} />
            <span style={{ marginLeft: '1rem' }}>
              {pinnedCommentId === comment.id ? unpinLabel : pinLabel}
            </span>
          </>
        ),
        onClick: () =>
          handlePinComment(pinnedCommentId === comment.id ? null : comment.id)
      });
    }
    if (featureMenuItem) items.push(featureMenuItem);
    if (userCanDeleteThis) {
      items.push({
        label: (
          <>
            <Icon icon="trash-alt" />
            <span style={{ marginLeft: '1rem' }}>Remove</span>
          </>
        ),
        onClick: () => setConfirmModalShown(true)
      });
    }
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    featureMenuItem,
    lumineMenuItem,
    pinSupported,
    banned?.posting,
    comment.id,
    isCommentForASubjectWithSecretMessage,
    isAdmin,
    isNotification,
    pinnedCommentId,
    userCanDeleteThis,
    userCanEditThis,
    userIsParentUploader,
    userIsUploader
  ]);
  const dropdownButtonShown = !isNotification && dropdownMenuItems.length > 0;

  const userCanRewardThis = useMemo(
    () =>
      determineUserCanRewardThis({
        canReward,
        userLevel: level,
        uploader,
        userId,
        recommendations
      }),
    [level, canReward, recommendations, uploader, userId]
  );

  const isCommentForContentSubject = useMemo(
    () => parent.contentType !== 'subject' && !parent.subjectId && subject,
    [parent.contentType, parent.subjectId, subject]
  );

  const isHidden = useMemo(() => {
    const secretShown =
      subjectState.secretShown || subjectUploaderId === userId;
    return Boolean(comment.secretHidden) || (subjectHasSecretMessage && !secretShown);
  }, [
    comment.secretHidden,
    subjectUploaderId,
    subjectHasSecretMessage,
    subjectState.secretShown,
    userId
  ]);

  const xpButtonDisabled = useMemo(() => {
    return determineXpButtonDisabled({
      rewardLevel,
      myId: userId,
      xpRewardInterfaceShown,
      rewards
    });
  }, [rewardLevel, rewards, userId, xpRewardInterfaceShown]);

  return isDeleted ? null : (
    <ScopedTheme theme={themeName} roles={['link', 'reward']}>
      <div
        className={commentContainer}
        data-scroll-anchor-id={`comment:${comment.id}`}
        data-scroll-anchor-secondary-id={String(comment.id)}
        data-scroll-anchor-content-key={`comment:${comment.id}`}
      >
        {pinnedCommentId === comment.id && (
          <div
            style={{
              lineHeight: 1,
              fontSize: '1.3rem',
              fontWeight: 'bold',
              color: Color.darkerGray(),
              marginBottom: '0.2rem'
            }}
          >
            <Icon icon={['fas', 'thumbtack']} />
            <span style={{ marginLeft: '0.7rem' }}>Pinned</span>
          </div>
        )}
        <div className="content-wrapper">
          <div className="comment__avatar-col">
            <div className="comment__avatar-inner">
              <ProfilePic
                style={{ width: '100%' }}
                userId={uploader?.id}
                profilePicUrl={uploader?.profilePicUrl}
              />
            </div>
          </div>
          {dropdownButtonShown && !isEditing && (
            <div className="dropdown-wrapper">
              <DropdownButton
                variant="solid"
                tone="raised"
                icon="chevron-down"
                color="darkerGray"
                menuProps={dropdownMenuItems}
              />
            </div>
          )}
          <section>
            <div>
              <UsernameText className="username" user={uploader} />{' '}
              <small className="timestamp">
                <a
                  className={css`
                    &:hover {
                      text-decoration: ${isNotification ? 'none' : 'underline'};
                    }
                  `}
                  style={{ cursor: isNotification ? 'default' : 'pointer' }}
                  onClick={handleTimestampClick}
                >
                  {timeSince(comment.timeStamp)}
                </a>
              </small>
            </div>
            <div style={{ width: '100%' }}>
              {comment.targetUserId &&
                !!comment.replyId &&
                comment.replyId !== parent.contentId && (
                  <span className="to" style={{ color: linkColorVar }}>
                    to:{' '}
                    <UsernameText
                      user={{
                        username: comment.targetUserName || '',
                        id: comment.targetUserId
                      }}
                    />
                  </span>
                )}
              {isCommentForContentSubject && (
                <SubjectLink theme={theme} subject={subject} />
              )}
              {filePath &&
                (userId ? (
                  <div style={{ width: '100%', paddingTop: '3rem' }}>
                    <ContentFileViewer
                      theme={theme}
                      contentId={comment.id}
                      contentType="comment"
                      fileName={fileName}
                      filePath={filePath}
                      fileSize={Number(fileSize)}
                      thumbUrl={thumbUrl}
                      userIsUploader={userIsUploader}
                      attachmentLocked={attachmentLocked}
                      videoHeight="100%"
                      style={{
                        display: 'flex',
                        justifyContent: 'center',
                        marginBottom: stringIsEmpty(content)
                          ? fileType === 'audio'
                            ? '2rem'
                            : '1rem'
                          : 0
                      }}
                    />
                  </div>
                ) : (
                  <LoginToViewContent />
                ))}
              {isEditing ? (
                <EditTextArea
                  allowEmptyText={!!filePath}
                  style={{ marginBottom: '1rem' }}
                  contentType="comment"
                  contentId={comment.id}
                  text={content}
                  onCancel={() =>
                    onSetIsEditing({
                      contentId: comment.id,
                      contentType: 'comment',
                      isEditing: false
                    })
                  }
                  onEditDone={handleEditDone}
                />
              ) : (
                <div style={{ width: '100%' }}>
                  {isHidden ? (
                    <SecretComment
                      onClick={() => navigate(`/subjects/${subject?.id}`)}
                    />
                  ) : isNotification ? (
                    <div
                      style={{
                        color: Color.gray(),
                        fontWeight: 'bold',
                        margin: '1rem 0',
                        borderRadius
                      }}
                    >
                      {uploader.username} viewed the secret message
                    </div>
                  ) : (
                    !stringIsEmpty(content) && (
                      <RichText
                        hideDictation
                        isAIMessage={
                          uploader?.id === Number(ZERO_TWINKLE_ID) ||
                          uploader?.id === Number(CIEL_TWINKLE_ID)
                        }
                        voice={assistantVoiceForUserId(uploader?.id)}
                        contentType="comment"
                        contentId={commentId}
                        section="pinned"
                        className="comment__content"
                      >
                        {(content || '').trim()}
                      </RichText>
                    )
                  )}
                  {!isHidden && !isNotification && !isDeleted && (
                    <WritingProvenanceBadge
                      editedAt={editedAt}
                      typingDurationSec={typingDurationSec}
                      isCopyPasted={isCopyPasted}
                      isAiPolished={isAiPolished}
                      originalContent={originalContent}
                    />
                  )}
                  <div
                    className="comment__content-spacer"
                    style={{ height: '0.6rem' }}
                  />
                  {!isHidden && !isNotification && (
                    <>
                      <ContentActionBar scrollable className="comment__action-row">
                        <ContentActionGroup className="comment__buttons">
                          <LikeButton
                            className="comment__like-btn"
                            labelClassName="comment__btn-label"
                            theme={theme}
                            contentType="comment"
                            contentId={comment.id}
                            count={likes.length}
                            showCount
                            showZeroCount={false}
                            responsiveLabel
                            onClick={handleLikeClick}
                            likes={likes}
                            hideLabel={isTablet(navigator)}
                          />
                          <TactileActionButton
                            variant="neutral"
                            iconOnly={isTablet(navigator) && !(numReplies > 0)}
                            iconOnlyOnMobile={!(numReplies > 0)}
                            onClick={handleCommentDetailClick}
                          >
                            <Icon icon="comment-alt" />
                            {!isTablet(navigator) && (
                              <span className="tw-action-label--responsive comment__btn-label">
                                {numReplies > 1 &&
                                parent.contentType === 'comment'
                                  ? 'Replies'
                                  : 'Reply'}
                              </span>
                            )}
                            {numReplies > 0 ? (
                              <span className="tw-action-count">
                                {numReplies}
                              </span>
                            ) : null}
                          </TactileActionButton>
                          <RecommendActionButton
                            isRecommendedByUser={
                              recommendAction.isRecommendedByUser
                            }
                            count={recommendAction.recommendationsCount}
                            showLabel={false}
                            showCount
                            loading={recommendAction.loading}
                            burstNonce={recommendAction.burstNonce}
                            onClick={recommendAction.toggleRecommend}
                          />
                          {!stringIsEmpty(content) && (
                            <ReadAloudButton
                              contentKey={`${commentId}-comment-pinned`}
                              text={(content || '').trim()}
                              voice={assistantVoiceForUserId(uploader?.id)}
                              alwaysShow={
                                uploader?.id === Number(ZERO_TWINKLE_ID) ||
                                uploader?.id === Number(CIEL_TWINKLE_ID)
                              }
                            />
                          )}
                        </ContentActionGroup>
                      </ContentActionBar>
                      <Likers
                        theme={theme}
                        className="comment__likes"
                        userId={userId}
                        likes={likes}
                        onLinkClick={() => setUserListModalShown(true)}
                      />
                    </>
                  )}
                </div>
              )}
            </div>
            <RecommendNotice
              message={recommendAction.notice}
              onConfirm={recommendAction.confirmPaid}
              onDismiss={recommendAction.dismissNotice}
            />
            <RecommendationStatus
              style={{ marginTop: likes.length > 0 ? '0.5rem' : '0.8rem' }}
              contentId={commentId}
              contentType="comment"
              uploaderId={uploader?.id}
              uploaderName={uploader?.username}
              recommendations={recommendAction.recommendations}
              {...recommendAction.noteEligibility}
              theme={theme}
              allowNoteEdit
              justRecommended={recommendAction.justRecommended}
              welcomeKarma={recommendAction.welcomeKarma}
              waitForRecommendation={recommendAction.waitForRecommendation}
              onNoteSaved={recommendAction.handleNoteSaved}
              onDismissNote={recommendAction.dismissNote}
            />
            <RewardStatus
              contentType="comment"
              contentId={comment.id}
              rewardLevel={rewardLevel}
              noMarginForEditButton
              onCommentEdit={onRewardCommentEdit}
              style={{
                fontSize: '1.5rem',
                marginTop: likes?.length > 0 ? '0.5rem' : '1rem'
              }}
              rewards={rewards}
              theme={theme}
            />
          </section>
        </div>
        {userListModalShown && (
          <UserListModal
            onHide={() => setUserListModalShown(false)}
            title="People who liked this comment"
            users={likes}
          />
        )}
      </div>
      {confirmModalShown && (
        <ConfirmModal
          onHide={() => setConfirmModalShown(false)}
          title="Remove Comment"
          onConfirm={() => onDelete(comment.id)}
        />
      )}
    </ScopedTheme>
  );

  async function handleEditDone(editedComment: string, polishOriginal?: string) {
    try {
      const data = await editContent({
        polishOriginal,
        editedComment,
        contentId: comment.id,
        contentType: 'comment'
      });
      onEditDone({ data, commentId: comment.id });
      onSetIsEditing({
        contentId: comment.id,
        contentType: 'comment',
        isEditing: false
      });
    } catch (error) {
      throw error;
    }
  }

  function handleTimestampClick(event: React.MouseEvent<HTMLElement>) {
    if (isNotification) return;
    handleCommentDetailClick(event);
  }

  function handleCommentDetailClick(event: React.MouseEvent<HTMLElement>) {
    saveScrollAnchorForElement(event.currentTarget);
    seedCommentContentPage({ comment, onSeedContentPage });
    navigate(`/comments/${comment.id}`);
  }

  function handleLikeClick({
    likes,
    isUnlike
  }: {
    likes: any[];
    isUnlike: boolean;
  }) {
    if (!xpButtonDisabled && userCanRewardThis && !isRewardedByUser) {
      onSetXpRewardInterfaceShown({
        contentId: comment.id,
        contentType: 'comment',
        shown: !isUnlike
      });
    }
    onLikeClick({ commentId: comment.id, likes });
  }

  async function handlePinComment(commentId: number | null) {
    const root = parent.contentType === 'comment' ? rootContent : parent;
    const contentId = isSubjectPannelComment
      ? subject.id
      : root.contentId || root.id;
    const contentType = isSubjectPannelComment ? 'subject' : root.contentType;
    await updateCommentPinStatus({
      commentId,
      contentId,
      contentType
    });
    onUpdateCommentPinStatus({
      contentId,
      contentType,
      commentId
    });
  }
}

export default function LiveSearchedComment(
  props: React.ComponentProps<typeof SearchedComment>
) {
  const comment = useLiveComment(props.comment);
  return <SearchedComment {...props} comment={comment} />;
}
