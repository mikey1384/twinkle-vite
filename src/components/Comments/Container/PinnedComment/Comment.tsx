import WritingProvenanceBadge from '~/components/WritingProvenanceBadge';
import useLiveComment from '~/helpers/hooks/useLiveComment';
import React, {
  memo,
  useContext,
  useMemo,
  useState
} from 'react';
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
import { Content, Comment as CommentType } from '~/types';
import { useThemeTokens } from '~/theme/hooks/useThemeTokens';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { resolveCommentRewardLevel } from '~/helpers/rewardLevel';
import ScopedTheme from '~/theme/ScopedTheme';
import { getCommentActionPermissions } from '~/components/Comments/permissions';
import {
  isProtectedByHigherRecommender,
  resolveMaxRecommenderLevel
} from '~/helpers/contentPermissions';
import { useViewerHierarchyLevel } from '~/helpers/hooks/useRecommenderProtection';
import { CIEL_TWINKLE_ID, ZERO_TWINKLE_ID } from '~/constants/defaultValues';
import { hasSubjectSecretSignal } from '~/helpers/subjectSecretHelpers';
import { useFeatureOnProfileMenuItem } from '~/components/Comments/useFeatureOnProfileMenuItem';
import useSubjectSecretVisibility from '~/helpers/hooks/useSubjectSecretVisibility';

function Comment({
  comment,
  compactMode,
  innerRef,
  isPreview,
  parent,
  rootContent = {},
  subject,
  theme,
  comment: {
    id: commentId,
    likes = [],
    maxRecommenderLevel,
    recommendations = [],
    rewards = [],
    uploader,
    numReplies,
    filePath,
    fileName,
    fileSize,
    isNotification,
    thumbUrl: originalThumbUrl
  }
}: {
  comment: CommentType;
  compactMode?: boolean;
  innerRef?: React.RefObject<any>;
  isPreview?: boolean;
  parent: Content;
  rootContent?: {
    contentType?: string;
    rewardLevel?: number;
  };
  subject?: any;
  theme?: string;
}) {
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
  const { canDelete, canEdit, canReward } = useMyLevel();

  const { themeName } = useThemeTokens({ themeName: theme });
  const { color: linkRoleColor } = useRoleColor('link', {
    themeName,
    fallback: 'logoBlue'
  });
  const linkColorVar = `var(--role-link-color, ${linkRoleColor})`;
  const onSetIsEditing = useContentContext((v) => v.actions.onSetIsEditing);
  const onSetXpRewardInterfaceShown = useContentContext(
    (v) => v.actions.onSetXpRewardInterfaceShown
  );
  const onUpdateCommentPinStatus = useContentContext(
    (v) => v.actions.onUpdateCommentPinStatus
  );
  const {
    isEditing,
    thumbUrl: thumbUrlFromContext,
    xpRewardInterfaceShown
  } = useContentState({
    contentType: 'comment',
    contentId: comment.id
  });

  const thumbUrl = useMemo(
    () => thumbUrlFromContext || originalThumbUrl,
    [originalThumbUrl, thumbUrlFromContext]
  );
  const subjectState = useContentState({
    contentType: 'subject',
    contentId: subject.id
  });
  const { onDelete, onEditDone, onLikeClick, onRewardCommentEdit } =
    useContext<{ [key: string]: any }>(LocalContext);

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
  const isCommentForASubjectWithSecretMessage =
    hasSubjectSecretSignal(parent);

  const isRewardedByUser = useMemo(() => {
    return rewards.filter((reward) => reward.rewarderId === userId).length > 0;
  }, [rewards, userId]);

  const rewardLevel = resolveCommentRewardLevel({
    isPreview,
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
  const dropdownButtonShown = useMemo(() => {
    if (isNotification || isPreview) {
      return false;
    }
    return userCanDeleteThis || userCanEditThis || userIsParentUploader;
  }, [
    isNotification,
    isPreview,
    userCanDeleteThis,
    userCanEditThis,
    userIsParentUploader
  ]);
  const dropdownLabelMarginLeft = compactMode ? 0 : '1rem';
  const compactDropdownMenuItemStyle: React.CSSProperties | undefined =
    compactMode
      ? {
          borderRadius: 7,
          fontSize: '1.1rem',
          gap: '0.4rem',
          justifyContent: 'flex-start',
          padding: '0.48rem 0.6rem',
          textAlign: 'left'
        }
      : undefined;
  const compactDropdownListStyle: React.CSSProperties | undefined = compactMode
    ? {
        borderRadius: 10,
        gap: '0.2rem',
        minWidth: '8.5rem',
        padding: '0.35rem'
      }
    : undefined;

  const featureMenuItem = useFeatureOnProfileMenuItem({
    comment,
    userIsUploader,
    labelMarginLeft: dropdownLabelMarginLeft,
    style: compactDropdownMenuItemStyle
  });
  const dropdownMenuItems = useMemo(() => {
    const items = [];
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
            <span style={{ marginLeft: dropdownLabelMarginLeft }}>Edit</span>
          </>
        ),
        onClick: () =>
          onSetIsEditing({
            contentId: comment.id,
            contentType: 'comment',
            isEditing: true
          }),
        style: compactDropdownMenuItemStyle
      });
    }
    if (
      (userIsParentUploader || isAdmin) &&
      !isNotification &&
      !banned?.posting
    ) {
      items.push({
        label: (
          <>
            <Icon icon={['fas', 'thumbtack']} />
            <span style={{ marginLeft: dropdownLabelMarginLeft }}>Unpin</span>
          </>
        ),
        onClick: () => handleUnPinComment(),
        style: compactDropdownMenuItemStyle
      });
    }
    if (featureMenuItem) items.push(featureMenuItem);
    if (userCanDeleteThis) {
      items.push({
        label: (
          <>
            <Icon icon="trash-alt" />
            <span style={{ marginLeft: dropdownLabelMarginLeft }}>Remove</span>
          </>
        ),
        onClick: () => setConfirmModalShown(true),
        style: compactDropdownMenuItemStyle
      });
    }
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    featureMenuItem,
    banned?.posting,
    compactDropdownMenuItemStyle,
    comment.id,
    dropdownLabelMarginLeft,
    isCommentForASubjectWithSecretMessage,
    isAdmin,
    isNotification,
    userCanDeleteThis,
    userCanEditThis,
    userIsParentUploader,
    userIsUploader
  ]);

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
    if (isPreview) return true;
    return determineXpButtonDisabled({
      rewardLevel,
      myId: userId,
      xpRewardInterfaceShown,
      rewards
    });
  }, [isPreview, rewardLevel, rewards, userId, xpRewardInterfaceShown]);

  return (
    <ScopedTheme theme={themeName} roles={['link', 'reward']}>
      <div
        data-scroll-anchor-id={`pinned-comment:${comment.id}`}
        data-scroll-anchor-secondary-id={`pinned-comment:${comment.id}`}
        data-scroll-anchor-content-key={`pinned-comment:${comment.id}`}
        style={isPreview ? { cursor: 'pointer' } : {}}
        className={`${commentContainer} comment__container${
          compactMode ? ' comment__container--compact' : ''
        }`}
        ref={innerRef}
      >
        <div className="content-wrapper">
          <div className="comment__avatar-col">
            <div className="comment__avatar-inner">
              <ProfilePic
                style={{ width: '100%' }}
                userId={uploader?.id}
                profilePicUrl={uploader?.profilePicUrl || ''}
              />
            </div>
          </div>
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
                        username: comment.targetUserName,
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
                  <div
                    style={{
                      width: '100%',
                      paddingTop: compactMode ? '0.75rem' : '3rem'
                    }}
                  >
                    <ContentFileViewer
                      compactMode={compactMode}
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
                        justifyContent: compactMode ? 'flex-start' : 'center',
                        marginBottom: stringIsEmpty(comment.content)
                          ? fileType === 'audio'
                            ? compactMode
                              ? '0.75rem'
                              : '2rem'
                            : compactMode
                              ? '0.45rem'
                              : '1rem'
                          : compactMode
                            ? '0.35rem'
                            : 0
                      }}
                    />
                  </div>
                ) : (
                  <LoginToViewContent />
                ))}
              {isEditing ? (
                <EditTextArea
                  isPinned
                  allowEmptyText={!!filePath}
                  compactMode={compactMode}
                  style={{ marginBottom: '1rem' }}
                  contentType="comment"
                  contentId={comment.id}
                  text={comment.content}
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
                    !stringIsEmpty(comment.content) && (
                      <RichText
                        hideDictation
                        isAIMessage={
                          uploader?.id === Number(ZERO_TWINKLE_ID) ||
                          uploader?.id === Number(CIEL_TWINKLE_ID)
                        }
                        voice={
                          assistantVoiceForUserId(uploader?.id)
                        }
                        contentType="comment"
                        contentId={commentId}
                        section="pinned"
                        className="comment__content"
                        compactEmbedPreview={compactMode}
                      >
                        {(comment.content || '').trimEnd()}
                      </RichText>
                    )
                  )}
                  {!isHidden && !isNotification && !comment.isDeleted && !comment.isDeleteNotification && (
                    <WritingProvenanceBadge {...comment} />
                  )}
                  <div
                    className="comment__content-spacer"
                    style={{ height: '0.6rem' }}
                  />
                  {!isPreview && !isHidden && !isNotification && (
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
                          {!compactMode && (
                            <>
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
                              {!stringIsEmpty(comment.content) && (
                                <ReadAloudButton
                                  contentKey={`${commentId}-comment-pinned`}
                                  text={(comment.content || '').trimEnd()}
                                  voice={assistantVoiceForUserId(uploader?.id)}
                                  alwaysShow={
                                    uploader?.id === Number(ZERO_TWINKLE_ID) ||
                                    uploader?.id === Number(CIEL_TWINKLE_ID)
                                  }
                                />
                              )}
                            </>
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
            {!isPreview && !compactMode && (
              <>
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
              </>
            )}
            {!isPreview && !compactMode && (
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
            )}
          </section>
        </div>
        {userListModalShown && (
          <UserListModal
            onHide={() => setUserListModalShown(false)}
            title="People who liked this comment"
            users={likes}
          />
        )}
        {dropdownButtonShown && !isEditing && (
          <div className="dropdown-wrapper">
            <DropdownButton
              variant="solid"
              tone="raised"
              icon="chevron-down"
              color="darkerGray"
              listStyle={compactDropdownListStyle}
              menuProps={dropdownMenuItems}
              xAdjustment={compactMode ? -6 : undefined}
            />
          </div>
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
    navigate(`/comments/${comment.id}`);
  }

  function handleLikeClick({
    likes,
    isUnlike
  }: {
    likes: any[];
    isUnlike: boolean;
  }) {
    if (compactMode) {
      onLikeClick({ commentId: comment.id, likes });
      return;
    }
    if (!xpButtonDisabled && userCanRewardThis && !isRewardedByUser) {
      onSetXpRewardInterfaceShown({
        contentId: comment.id,
        contentType: 'comment',
        shown: !isUnlike
      });
    }
    onLikeClick({ commentId: comment.id, likes });
  }

  async function handleUnPinComment() {
    await updateCommentPinStatus({
      contentId: parent.contentId,
      contentType: parent.contentType,
      commentId: null
    });
    onUpdateCommentPinStatus({
      contentId: parent.contentId,
      contentType: parent.contentType,
      commentId: null
    });
  }
}

export default memo(function LiveComment(
  props: React.ComponentProps<typeof Comment>
) {
  const comment = useLiveComment(props.comment);
  return <Comment {...props} comment={comment} />;
});
