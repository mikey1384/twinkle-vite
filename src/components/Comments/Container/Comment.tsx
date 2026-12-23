import WritingProvenanceBadge from '~/components/WritingProvenanceBadge';
import useLiveComment from '~/helpers/hooks/useLiveComment';
import React, {
  memo,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { assistantVoiceForUserId } from '~/helpers/assistantVoice';
import DropdownButton from '~/components/Buttons/DropdownButton';
import Likers from '~/components/Likers';
import UserListModal from '~/components/Modals/UserListModal';
import Replies from './Replies';
import ReplyInputArea from './Replies/ReplyInputArea';
import EditTextArea from '~/components/Texts/EditTextArea';
import UsernameText from '~/components/Texts/UsernameText';
import UpdateNoteTag from '~/components/Comments/UpdateNoteTag';
import ProfilePic from '~/components/ProfilePic';
import LikeButton from '~/components/Buttons/LikeButton';
import ShareButton from '~/components/Buttons/ShareButton';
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
  ReplyActionButton,
  useRecommendAction
} from '~/components/ContentActions';
import SecretComment from '~/components/SecretComment';
import SubjectLink from './SubjectLink';
import Icon from '~/components/Icon';
import LoginToViewContent from '~/components/LoginToViewContent';
import ContentFileViewer from '~/components/ContentFileViewer';
import Loading from '~/components/Loading';
import AskAgentButton from '~/components/Buttons/AskAgentButton';
import AiEnergySponsorButton, {
  shouldRenderAiEnergySponsorNotice
} from '~/components/Comments/AiEnergySponsorButton';
import { placeholderHeights } from '~/constants/state';
import {
  isMeasuredHeight,
  lazyContentShown,
  useLazyStandInReady
} from '~/helpers/lazyPlaceholder';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import { commentContainer } from './Styles';
import { timeSince } from '~/helpers/timeStampHelpers';
import {
  determineUserCanRewardThis,
  determineXpButtonDisabled,
  scrollElementToCenter,
  isTablet,
  isMobile
} from '~/helpers';
import { useContentState, useLazyLoad, useMyLevel } from '~/helpers/hooks';
import { saveScrollAnchorForElement } from '~/helpers/hooks/useScrollAnchorRestoration';
import { seedCommentContentPage } from '~/helpers/contentPageSeed';
import { borderRadius, Color } from '~/constants/css';
import {
  getFileInfoFromFileName,
  stringIsEmpty
} from '~/helpers/stringHelpers';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import { useInView } from 'react-intersection-observer';
import LocalContext from '../Context';
import { CIEL_TWINKLE_ID, ZERO_TWINKLE_ID } from '~/constants/defaultValues';
import { Content } from '~/types';
import { useThemeTokens } from '~/theme/hooks/useThemeTokens';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { resolveCommentRewardLevel } from '~/helpers/rewardLevel';
import ScopedTheme from '~/theme/ScopedTheme';
import { hasSubjectSecretSignal } from '~/helpers/subjectSecretHelpers';
import { getCommentActionPermissions } from '~/components/Comments/permissions';
import { resolveMaxRecommenderLevel } from '~/helpers/contentPermissions';
import useRecommenderProtection, {
  useViewerHierarchyLevel
} from '~/helpers/hooks/useRecommenderProtection';
import useSubjectSecretVisibility from '~/helpers/hooks/useSubjectSecretVisibility';
import { useLumineCommentMenuItem } from '../LumineCommentContext';
import { useSparkForumComment } from '~/components/SubjectSparkForum/SparkForumComment';
import { useFeatureOnProfileMenuItem } from '~/components/Comments/useFeatureOnProfileMenuItem';
import { CommentWandCard } from '~/components/SponsoredHelp/WandCard';
import { readCommentWandCardId } from '~/helpers/sponsoredHelp';

const commentWasDeletedLabel = 'this comment was deleted';
const editLabel = 'Edit';
const pinLabel = 'Pin';
const pinnedLabel = 'Pinned';
const peopleWhoLikeThisCommentLabel = 'People who like this comment';
const unpinLabel = 'Unpin';
const removeCommentLabel = 'Remove';

function Comment({
  comment,
  compactMode,
  disableReason,
  innerRef,
  inputFormClassName,
  isSubjectPannelComment,
  isPreview,
  parent,
  pinnedCommentId,
  rootContent = { contentType: '', contentId: 0 },
  submitButtonLabel,
  subject,
  theme,
  comment: {
    id: commentId,
    replies = [],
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
    isDeleteNotification,
    thumbUrl: originalThumbUrl
  }
}: {
  comment: any;
  compactMode?: boolean;
  disableReason?: string;
  innerRef?: (ref: any) => void;
  inputFormClassName?: string;
  isSubjectPannelComment?: boolean;
  isPreview?: boolean;
  parent?: any;
  pinnedCommentId?: number;
  rootContent?: Content;
  submitButtonLabel?: string;
  subject?: any;
  theme?: string;
}) {
  const previousPlaceholderHeight =
    placeholderHeights[
      `comment-${parent.contentType}-${parent.contentId}-${commentId}`
    ];
  const [ComponentRef, inView, inViewEntry] = useInView();
  const standInReady = useLazyStandInReady(inViewEntry);
  const PanelRef = useRef(null);
  subject = subject || comment.targetObj?.subject || {};
  const subjectUploaderId = subject.uploader?.id || subject.userId;
  const { fileType } = getFileInfoFromFileName(fileName);
  const navigate = useNavigate();
  const deviceIsTablet = isTablet(navigator);
  const deviceIsMobile = isMobile(navigator);
  const editContent = useAppContext((v) => v.requestHelpers.editContent);
  const loadReplies = useAppContext((v) => v.requestHelpers.loadReplies);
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
  const onLoadReplies = useContentContext((v) => v.actions.onLoadReplies);
  const onSetIsEditing = useContentContext((v) => v.actions.onSetIsEditing);
  const onSetXpRewardInterfaceShown = useContentContext(
    (v) => v.actions.onSetXpRewardInterfaceShown
  );
  const onUpdateCommentPinStatus = useContentContext(
    (v) => v.actions.onUpdateCommentPinStatus
  );
  const onSeedContentPage = useContentContext(
    (v) => v.actions.onSeedContentPage
  );

  const {
    isDeleted,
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
  const {
    onDelete,
    onEditDone,
    onLikeClick,
    onReplySubmit,
    onRewardCommentEdit,
    onSubmitWithAttachment
  } = useContext(LocalContext);

  const recommendAction = useRecommendAction({
    contentId: commentId,
    contentType: 'comment',
    uploaderId: uploader?.id,
    recommendations,
    noteEligibility: comment
  });

  const [placeholderHeight, setPlaceholderHeight] = useState(
    previousPlaceholderHeight
  );
  const placeholderHeightRef = useRef(previousPlaceholderHeight);

  const visible = useLazyLoad({
    id: `comment-${parent.contentType}-${parent.contentId}-${commentId}`,
    PanelRef,
    inView,
    onSetPlaceholderHeight: (height: number) => {
      if (!isMeasuredHeight(height)) return;
      setPlaceholderHeight(height);
      placeholderHeightRef.current = height;
    }
  });

  const [isPostingReply, setIsPostingReply] = useState(false);
  const [userListModalShown, setUserListModalShown] = useState(false);
  const [confirmModalShown, setConfirmModalShown] = useState(false);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [replying, setReplying] = useState(false);
  const prevReplies = useRef(replies);
  const ReplyInputAreaRef: React.RefObject<any> = useRef(null);
  const ReplyRefs: Record<string, HTMLDivElement | null> = {};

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
    isPreview,
    parent,
    rootContent,
    subject
  });

  useEffect(() => {
    if (!isPreview) {
      if (replying && replies?.length > prevReplies.current?.length) {
        setReplying(false);
        const lastReplyElement = ReplyRefs[replies[replies.length - 1].id];
        if (lastReplyElement) {
          scrollElementToCenter(lastReplyElement);
        }
      }
      prevReplies.current = replies;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replies]);

  const viewerHierarchyLevel = useViewerHierarchyLevel();
  // a higher-level recommender also locks Change Image on the attachment
  const isProtectedByRecommender = useRecommenderProtection({
    contentType: 'comment',
    maxRecommenderLevel,
    recommendations,
    ownerId: uploader?.id
  });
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
  const userIsParentUploader = useMemo(() => {
    if (!userId) {
      return false;
    }
    if (isSubjectPannelComment) {
      return subjectUploaderId === userId;
    }
    return parent.uploader?.id === userId && parent.contentType !== 'comment';
  }, [
    isSubjectPannelComment,
    parent.contentType,
    parent.uploader?.id,
    subjectUploaderId,
    userId
  ]);
  const userIsRootUploader = useMemo(
    () => userId && rootContent.uploader?.id === userId,
    [rootContent.uploader?.id, userId]
  );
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

  const commentRootType =
    parent.contentType === 'comment'
      ? rootContent?.contentType || parent.rootType
      : parent.contentType;
  const pinSupported = commentRootType !== 'aiCard';
  // Zero and Ciel never reply on a crew's public milestone card (children)
  const askZeroSupported = commentRootType !== 'meetupQuestStep';

  const lumineMenuItem = useLumineCommentMenuItem({
    comment: { ...comment, isDeleted: isDeleted || comment.isDeleted },
    rootContent: parent.contentType === 'build' ? parent : rootContent,
    style: compactDropdownMenuItemStyle
  });
  // Subject Spark forum chips, tuck and Keeper tools (Subject page only)
  const sparkComment = useSparkForumComment({
    comment,
    parent,
    userId,
    menuItemStyle: compactDropdownMenuItemStyle,
    labelMarginLeft: dropdownLabelMarginLeft
  });
  const sparkMenuItem = sparkComment?.menuItem || null;
  // A soft-tucked reply hides its text AND attachment until this viewer taps
  // the placeholder; revealing shows both.
  const sparkTuckHidden = !!sparkComment?.tuckedPlaceholder;
  const featureMenuItem = useFeatureOnProfileMenuItem({
    comment: { ...comment, isDeleted: isDeleted || comment.isDeleted },
    userIsUploader,
    labelMarginLeft: dropdownLabelMarginLeft,
    style: compactDropdownMenuItemStyle
  });
  const dropdownMenuItems = useMemo(() => {
    const items = [];
    if (lumineMenuItem) items.push(lumineMenuItem);
    if (sparkMenuItem) items.push(sparkMenuItem);
    if (
      userCanEditThis &&
      (!isCommentForASubjectWithSecretMessage ||
        (userIsUploader && userIsParentUploader))
    ) {
      items.push({
        label: (
          <>
            <Icon icon="pencil-alt" />
            <span style={{ marginLeft: dropdownLabelMarginLeft }}>
              {editLabel}
            </span>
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
      pinSupported &&
      (userIsParentUploader || userIsRootUploader || isAdmin) &&
      !banned?.posting
    ) {
      items.push({
        label: (
          <>
            <Icon icon={['fas', 'thumbtack']} />
            <span style={{ marginLeft: dropdownLabelMarginLeft }}>
              {pinnedCommentId === comment.id ? unpinLabel : pinLabel}
            </span>
          </>
        ),
        onClick: () =>
          handlePinComment(pinnedCommentId === comment.id ? null : comment.id),
        style: compactDropdownMenuItemStyle
      });
    }
    if (featureMenuItem) items.push(featureMenuItem);
    if (userCanDeleteThis) {
      items.push({
        label: (
          <>
            <Icon icon="trash-alt" />
            <span style={{ marginLeft: dropdownLabelMarginLeft }}>
              {removeCommentLabel}
            </span>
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
    lumineMenuItem,
    sparkMenuItem,
    pinSupported,
    banned?.posting,
    comment.id,
    compactDropdownMenuItemStyle,
    dropdownLabelMarginLeft,
    isCommentForASubjectWithSecretMessage,
    isAdmin,
    pinnedCommentId,
    userCanDeleteThis,
    userCanEditThis,
    userIsParentUploader,
    userIsRootUploader,
    userIsUploader
  ]);

  const dropdownButtonShown = useMemo(() => {
    if (isNotification || isDeleteNotification || isPreview) {
      return false;
    }
    return !!dropdownMenuItems?.length;
  }, [
    dropdownMenuItems?.length,
    isDeleteNotification,
    isNotification,
    isPreview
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

  const maxLines = useMemo(() => {
    if (isPreview) {
      if (filePath && (fileType === 'video' || fileType === 'image')) {
        return 3;
      }
      return 5;
    }
    return 10;
  }, [filePath, isPreview, fileType]);

  const commentIsEmpty = useMemo(
    () => stringIsEmpty(comment.content),
    [comment.content]
  );
  // a wand card this comment carries (server-written settings only)
  const wandCardId = useMemo(() => readCommentWandCardId(comment), [comment]);

  const timeSincePost = useMemo(
    () => timeSince(comment.timeStamp),
    [comment.timeStamp]
  );

  useEffect(() => {
    return function cleanUp() {
      placeholderHeights[
        `comment-${parent.contentType}-${parent.contentId}-${commentId}`
      ] = placeholderHeightRef.current;
    };
  }, [parent.contentId, parent.contentType, commentId]);

  const viewedTheSecretMessageLabel = useMemo(() => {
    return `${uploader?.username} viewed the secret message`;
  }, [uploader?.username]);

  const isDisplayed = useMemo(() => {
    if (
      isDeleteNotification &&
      !isPreview &&
      !isCommentForASubjectWithSecretMessage
    ) {
      if (numReplies === 0 && replies.length === 0) {
        return false;
      }
    }
    return !isDeleted && !comment.isDeleted;
  }, [
    comment.isDeleted,
    isDeleteNotification,
    isDeleted,
    isCommentForASubjectWithSecretMessage,
    isPreview,
    numReplies,
    replies.length
  ]);

  const innerContainerHeight = useMemo(() => {
    return isDeleteNotification && !isCommentForASubjectWithSecretMessage
      ? '0.3rem'
      : 'auto';
  }, [isCommentForASubjectWithSecretMessage, isDeleteNotification]);

  // The empty stand-in is only ever the comment's measured height.
  const contentShown = lazyContentShown({
    inView,
    isVisible: visible,
    measuredHeight: placeholderHeight,
    standInReady,
    heightCachedAtMount: previousPlaceholderHeight
  });

  return isDisplayed && !sparkComment?.filteredOut ? (
    <ScopedTheme theme={themeName} roles={['link', 'reward']}>
      <div
        ref={ComponentRef}
        className={sparkComment?.frameClassName}
        style={{ marginBottom: '1.25rem' }}
      >
        {sparkComment?.ribbon}
        <div
          data-scroll-anchor-id={`comment:${commentId}`}
          data-scroll-anchor-secondary-id={String(commentId)}
          data-scroll-anchor-content-key={`comment:${commentId}`}
          style={{
            marginBottom: 0,
            ...(isPreview ? { cursor: 'pointer' } : {})
          }}
          className={`${commentContainer} comment__container${
            compactMode ? ' comment__container--compact' : ''
          }`}
          ref={innerRef}
        >
          {contentShown ? (
            <div ref={PanelRef}>
              {pinnedCommentId === comment.id && (
                <div
                  className={css`
                    line-height: 1;
                    font-size: 1.3rem;
                    font-weight: bold;
                    color: ${Color.darkerGray()};
                    margin-bottom: 0.2rem;
                  `}
                >
                  <Icon icon={['fas', 'thumbtack']} />
                  <span
                    className={css`
                      margin-left: 0.7rem;
                    `}
                  >
                    {pinnedLabel}
                  </span>
                </div>
              )}
              <div className="content-wrapper">
                {(!isDeleteNotification ||
                  isCommentForASubjectWithSecretMessage) && (
                  <div className="comment__avatar-col">
                    <div className="comment__avatar-inner">
                      <ProfilePic
                        style={{ width: '100%' }}
                        userId={uploader?.id}
                        profilePicUrl={uploader?.profilePicUrl}
                      />
                    </div>
                  </div>
                )}
                <section>
                  <div
                    style={{
                      height: innerContainerHeight
                    }}
                  >
                    {(!isDeleteNotification ||
                      isCommentForASubjectWithSecretMessage) && (
                      <UsernameText className="username" user={uploader} />
                    )}{' '}
                    {(!isDeleteNotification ||
                      isCommentForASubjectWithSecretMessage) && (
                      <small className="timestamp">
                        <a
                          className={css`
                            &:hover {
                              text-decoration: ${
                                isNotification || isDeleteNotification
                                  ? 'none'
                                  : 'underline'
                              };
                            }
                          `}
                          style={{
                            cursor:
                              isNotification || isDeleteNotification
                                ? 'default'
                                : 'pointer'
                          }}
                          onClick={handleTimestampClick}
                        >
                          {timeSincePost}
                        </a>
                      </small>
                    )}
                    {!isDeleteNotification ? (
                      <UpdateNoteTag comment={comment} />
                    ) : null}
                    {sparkComment?.badges}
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
                    {isCommentForContentSubject && !isDeleteNotification && (
                      <SubjectLink theme={theme} subject={subject} />
                    )}
                    {sparkComment?.revealedBar}
                    {filePath &&
                      !isDeleteNotification &&
                      !sparkTuckHidden &&
                      (userId ? (
                        <div
                          className="comment__file"
                          style={{
                            width: '100%',
                            paddingTop: compactMode ? '0.75rem' : '2rem'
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
                            videoHeight="100%"
                            userIsUploader={userId === uploader?.id}
                            attachmentLocked={isProtectedByRecommender}
                            style={{
                              display: 'flex',
                              justifyContent: compactMode
                                ? 'flex-start'
                                : 'center',
                              marginBottom: commentIsEmpty
                                ? fileType === 'audio'
                                  ? compactMode
                                    ? '0.75rem'
                                    : '2rem'
                                  : compactMode
                                    ? '0.45rem'
                                    : '1rem'
                                : fileType === 'audio'
                                  ? compactMode
                                    ? '0.5rem'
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
                        ) : sparkComment?.tuckedPlaceholder ? (
                          sparkComment.tuckedPlaceholder
                        ) : isNotification || isDeleteNotification ? (
                          <div
                            className={css`
                              color: ${Color.gray()};
                              font-weight: bold;
                              margin: 1rem 0;
                              border-radius: ${borderRadius};
                              padding: 0.5rem 0;
                            `}
                          >
                            {isNotification
                              ? viewedTheSecretMessageLabel
                              : commentWasDeletedLabel}
                          </div>
                        ) : shouldRenderAiEnergySponsorNotice(comment) &&
                          !isHidden ? (
                          <AiEnergySponsorButton
                            comment={comment}
                            theme={theme}
                          />
                        ) : wandCardId ? (
                          <CommentWandCard
                            cardId={wandCardId}
                            commentId={commentId}
                            fallback={
                              <RichText
                                theme={theme}
                                contentId={commentId}
                                contentType="comment"
                                section="comment"
                                className="comment__content"
                              >
                                {(comment.content || '').trimEnd()}
                              </RichText>
                            }
                          />
                        ) : !commentIsEmpty ? (
                          <RichText
                            hideDictation
                            isAIMessage={
                              uploader?.id === Number(ZERO_TWINKLE_ID) ||
                              uploader?.id === Number(CIEL_TWINKLE_ID)
                            }
                            voice={assistantVoiceForUserId(uploader?.id)}
                            theme={theme}
                            contentId={commentId}
                            contentType="comment"
                            section="comment"
                            maxLines={maxLines}
                            className="comment__content"
                            compactEmbedPreview={compactMode}
                            isPreview={isPreview}
                          >
                            {(comment.content || '').trimEnd()}
                          </RichText>
                        ) : null}
                        {!isHidden &&
                          !isNotification &&
                          !isDeleteNotification &&
                          !sparkTuckHidden && (
                          <WritingProvenanceBadge {...comment} />
                        )}
                        <div
                          className="comment__content-spacer"
                          style={{ height: '0.6rem' }}
                        />
                        {!isPreview && !isHidden && !isNotification && (
                          <>
                            <ContentActionBar scrollable className="comment__actions">
                              <ContentActionGroup className="comment__buttons">
                                {isDeleteNotification ? null : (
                                  <LikeButton
                                    className="comment__like-btn"
                                    labelClassName="comment__btn-label"
                                    contentType="comment"
                                    contentId={comment.id}
                                    count={likes.length}
                                    showCount
                                    showZeroCount={false}
                                    responsiveLabel
                                    onClick={handleLikeClick}
                                    likes={likes}
                                    theme={theme}
                                    hideLabel={deviceIsTablet || deviceIsMobile}
                                  />
                                )}
                                {isDeleteNotification &&
                                (numReplies === 0 || replies.length > 0) ? (
                                  <div
                                    className={css`
                                      height: 1rem;
                                    `}
                                  />
                                ) : (
                                  <ReplyActionButton
                                    count={parent.contentType === 'comment' ? numReplies : 0}
                                    loading={loadingReplies}
                                    onClick={handleReplyButtonClick}
                                  />
                                )}
                                {!compactMode && !isDeleteNotification ? (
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
                                    {!!userId &&
                                      !commentIsEmpty &&
                                      !sparkTuckHidden &&
                                      askZeroSupported && (
                                        <AskAgentButton
                                          hideLabel
                                          context={{
                                            kind: 'comment',
                                            id: commentId,
                                            label: 'this comment'
                                          }}
                                        />
                                      )}
                                    {!commentIsEmpty &&
                                      !wandCardId &&
                                      !sparkTuckHidden && (
                                      <ReadAloudButton
                                        contentKey={`${commentId}-comment-comment`}
                                        text={(comment.content || '').trimEnd()}
                                        voice={assistantVoiceForUserId(
                                          uploader?.id
                                        )}
                                        alwaysShow={
                                          uploader?.id ===
                                            Number(ZERO_TWINKLE_ID) ||
                                          uploader?.id ===
                                            Number(CIEL_TWINKLE_ID)
                                        }
                                      />
                                    )}
                                    <ShareButton
                                      variant="compact"
                                      linkPath={`/comments/${commentId}`}
                                    />
                                  </>
                                ) : null}
                              </ContentActionGroup>
                            </ContentActionBar>
                            {isDeleteNotification ? null : (
                              <Likers
                                theme={theme}
                                className="comment__likes"
                                userId={userId}
                                likes={likes}
                                onLinkClick={() => setUserListModalShown(true)}
                              />
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  {!isPreview && !compactMode && !isDeleteNotification && (
                    <>
                      <RecommendNotice
                        message={recommendAction.notice}
                        onConfirm={recommendAction.confirmPaid}
                        onDismiss={recommendAction.dismissNotice}
                      />
                      <RecommendationStatus
                        style={{
                          marginTop: likes.length > 0 ? '0.5rem' : '0.8rem'
                        }}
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
                  {!isPreview && !compactMode && !isDeleteNotification && (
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
                      theme={theme}
                      rewards={rewards}
                    />
                  )}
                  {!isPreview && !isNotification && !isHidden && (
                    <div style={{ position: 'relative' }}>
                      {isDeleteNotification ? null : (
                        <ReplyInputArea
                          compactMode={compactMode}
                          disableReason={disableReason}
                          inputFormClassName={inputFormClassName}
                          innerRef={ReplyInputAreaRef}
                          onSubmit={handleSubmitReply}
                          onSubmitWithAttachment={handleSubmitWithAttachment}
                          parent={parent}
                          rootCommentId={comment.commentId}
                          style={{
                            marginTop: '0.5rem'
                          }}
                          submitButtonLabel={submitButtonLabel}
                          theme={theme}
                          targetCommentPoster={uploader}
                          targetCommentId={comment.id}
                        />
                      )}
                      {isPostingReply && (
                        <Loading
                          style={{
                            position: 'absolute',
                            top: '7rem',
                            height: 0
                          }}
                        />
                      )}
                      <Replies
                        compactMode={compactMode}
                        disableReason={disableReason}
                        inputFormClassName={inputFormClassName}
                        isSubjectPannelComment={isSubjectPannelComment}
                        pinnedCommentId={pinnedCommentId}
                        subject={subject || {}}
                        replies={replies}
                        comment={comment}
                        parent={parent}
                        rootContent={rootContent}
                        onPinReply={handlePinComment}
                        ReplyRefs={ReplyRefs}
                        submitButtonLabel={submitButtonLabel}
                        theme={theme}
                      />
                    </div>
                  )}
                </section>
              </div>
            </div>
          ) : (
            <div style={{ width: '100%', height: placeholderHeight }} />
          )}
          {userListModalShown && (
            <UserListModal
              onHide={() => setUserListModalShown(false)}
              title={peopleWhoLikeThisCommentLabel}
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
        {sparkComment?.modal}
        {confirmModalShown && (
          <ConfirmModal
            onHide={() => setConfirmModalShown(false)}
            title={removeCommentLabel}
            onConfirm={async () => {
              await onDelete(comment.id);
              setConfirmModalShown(false);
            }}
          />
        )}
      </div>
    </ScopedTheme>
  ) : null;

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
    if (isNotification || isDeleteNotification) return;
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

  async function handleReplyButtonClick() {
    if (numReplies > 0 && parent.contentType === 'comment') {
      try {
        setLoadingReplies(true);
        const { loadMoreButton, replies } = await loadReplies({
          commentId
        });
        onLoadReplies({
          commentId,
          loadMoreButton,
          replies,
          contentType: 'comment',
          contentId: parent.contentId
        });
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingReplies(false);
      }
    }
    if (!isDeleteNotification) ReplyInputAreaRef.current.focus();
  }

  async function handleSubmitWithAttachment(params: object) {
    setReplying(true);
    await onSubmitWithAttachment(params);
  }

  async function handleSubmitReply(reply: object) {
    try {
      setReplying(true);
      setIsPostingReply(true);
      await onReplySubmit(reply);
      setIsPostingReply(false);
    } catch (error) {
      console.error('Error submitting reply from comment:', error);
      throw error;
    } finally {
      setIsPostingReply(false);
      setReplying(false);
    }
  }
}

export default memo(function LiveComment(
  props: React.ComponentProps<typeof Comment>
) {
  const comment = useLiveComment(props.comment);
  return <Comment {...props} comment={comment} />;
});
