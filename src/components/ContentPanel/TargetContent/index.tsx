import useLiveComment from '~/helpers/hooks/useLiveComment';
import React, { useEffect, useMemo, useRef, useContext, useState } from 'react';
import {
  assistantVoiceForUserId,
  userAssistant
} from '~/helpers/assistantVoice';
import LocalContext from '../Context';
import UsernameText from '~/components/Texts/UsernameText';
import Button from '~/components/Button';
import LikeButton from '~/components/Buttons/LikeButton';
import Likers from '~/components/Likers';
import UserListModal from '~/components/Modals/UserListModal';
import InputForm from '~/components/Forms/InputForm';
import Comment from './Comment';
import RichText from '~/components/Texts/RichText';
import ContentLink from '~/components/ContentLink';
import RecommendationStatus from '~/components/RecommendationStatus';
import RecommendationInterface from '~/components/RecommendationInterface';
import RewardStatus from '~/components/RewardStatus';
import XPRewardInterface from '~/components/XPRewardInterface';
import ErrorBoundary from '~/components/ErrorBoundary';
import FileUploadStatusIndicator from '~/components/FileUploadStatusIndicator';
import ContentFileViewer from '~/components/ContentFileViewer';
import SecretComment from '~/components/SecretComment';
import Icon from '~/components/Icon';
import LoginToViewContent from '~/components/LoginToViewContent';
import AiEnergySponsorButton, {
  shouldRenderAiEnergySponsorNotice
} from '~/components/Comments/AiEnergySponsorButton';
import RewardButton from '~/components/Buttons/RewardButton';
import { borderRadius, Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { timeSince } from '~/helpers/timeStampHelpers';
import {
  determineUserCanRewardThis,
  determineXpButtonDisabled,
  isMobile
} from '~/helpers';
import {
  getFileInfoFromFileName,
  generateFileName
} from '~/helpers/stringHelpers';
import { useContentState, useMyLevel } from '~/helpers/hooks';
import {
  useAppContext,
  useContentContext,
  useInputContext,
  useKeyContext
} from '~/contexts';
import { useNavigate } from 'react-router-dom';
import { CIEL_TWINKLE_ID, ZERO_TWINKLE_ID } from '~/constants/defaultValues';
import { v1 as uuidv1 } from 'uuid';
import {
  Comment as CommentType,
  Subject,
  type UploadCompletionMeta
} from '~/types';
import ScopedTheme from '~/theme/ScopedTheme';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { resolveCommentRewardLevel } from '~/helpers/rewardLevel';
import { hasSubjectSecretSignal } from '~/helpers/subjectSecretHelpers';

const commentRemovedLabel = 'Comment removed / no longer available';
const replyLabel = 'Reply';
const deviceIsMobile = isMobile(navigator);

const targetContentCSS = css`
  font-size: 1.6rem;
  white-space: pre-wrap;
  overflow-wrap: break-word;
  word-break: break-word;
  /* Match ContentListItem: no rounding on top corners */
  border-radius: 0 0 ${borderRadius} ${borderRadius};
  border: 1px solid var(--ui-border);
  padding: 2rem 0 0.5rem 0;
  background: #fff;
  margin-top: -1rem;
  transition: background 0.5s;
  /* This wrapper already draws a border, so a profile embed inside the target
     must not draw its own or it reads as a double border. */
  .profile-embed-card.profile-embed-card--bordered {
    border: 0;
    border-radius: 0;
  }
  .left {
    margin-top: 2rem;
    display: flex;
    width: 100%;
    justify-content: space-between;
  }
  .detail-block {
    display: flex;
    justify-content: space-between;
  }
  .timestamp {
    color: ${Color.gray()};
    font-size: 1.2rem;
  }
  &:hover {
    background: #fff;
  }
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.45rem;
    border: none;
    border-radius: 0;
    margin-left: 0;
    margin-right: 0;
    padding: 1.2rem 1.4rem 1rem;
    margin-top: -0.4rem;
    .detail-block {
      flex-direction: column;
      align-items: flex-start;
      gap: 0.6rem;
    }
    .timestamp {
      font-size: 1.1rem;
    }
    .left {
      margin-top: 1.2rem;
      gap: 0.8rem;
      > div:first-of-type {
        display: flex;
        flex-wrap: wrap;
        gap: 0.6rem;
      }
      button {
        padding: 0.45rem 1rem;
        font-size: 1.15rem;
        min-height: 0;
      }
      span {
        font-size: 1.15rem;
      }
    }
    .right {
      button {
        padding: 0.5rem 1.1rem;
        font-size: 1.2rem;
      }
    }
    .left button svg,
    .right button svg {
      font-size: 1.2rem;
    }
  }
`;

export default function TargetContent({
  className,
  contentId,
  contentType,
  rootObj,
  rootType,
  onShowTCReplyInput,
  style,
  theme,
  targetObj: { comment, replyInputShown, subject, contentType: type }
}: {
  className?: string;
  contentId: number;
  contentType: string;
  rootObj: any;
  rootType: string;
  onShowTCReplyInput: (arg0: any) => void;
  style?: React.CSSProperties;
  theme: string;
  targetObj: {
    comment: CommentType;
    replyInputShown: boolean;
    subject: Subject;
    contentType: string;
  };
}) {
  comment = useLiveComment(comment);
  const comments = comment?.comments || [];
  const navigate = useNavigate();
  const uploadComment = useAppContext((v) => v.requestHelpers.uploadComment);
  const uploadFile = useAppContext((v) => v.requestHelpers.uploadFile);
  const saveFileData = useAppContext((v) => v.requestHelpers.saveFileData);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const level = useKeyContext((v) => v.myState.level);
  const profileTheme = useKeyContext((v) => v.myState.profileTheme);
  const userId = useKeyContext((v) => v.myState.userId);
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins);
  const { canReward } = useMyLevel();

  const linkRole = useRoleColor('link', {
    themeName: theme || profileTheme,
    fallback: 'blue'
  });
  const contentRole = useRoleColor('content', {
    themeName: linkRole.themeName,
    fallback: 'logoBlue'
  });
  const rewardRole = useRoleColor('reward', {
    themeName: linkRole.themeName,
    fallback: 'pink'
  });
  const themeName = linkRole.themeName;
  const linkColorValue = linkRole.color;
  const contentColorValue = contentRole.color;
  const rewardColor = rewardRole.colorKey || 'pink';
  const onSetXpRewardInterfaceShown = useContentContext(
    (v) => v.actions.onSetXpRewardInterfaceShown
  );
  const onClearCommentFileUploadProgress = useContentContext(
    (v) => v.actions.onClearCommentFileUploadProgress
  );
  const onUpdateCommentFileUploadProgress = useContentContext(
    (v) => v.actions.onUpdateCommentFileUploadProgress
  );

  const {
    onDeleteComment,
    onEditComment,
    onEditRewardComment,
    onUploadTargetComment
  } = useContext<{ [key: string]: any }>(LocalContext);
  const { xpRewardInterfaceShown, fileUploadProgress, uploadingFile } =
    useContentState({
      contentType: 'comment',
      contentId: comment.id
    });
  const subjectState = useContentState({
    contentType: 'subject',
    contentId: subject?.id
  });
  const attachment = useInputContext(
    (v) => v.state['comment' + comment.id]?.attachment
  );
  const onEnterComment = useInputContext((v) => v.actions.onEnterComment);
  const onSetCommentAttachment = useInputContext(
    (v) => v.actions.onSetCommentAttachment
  );
  const onSetUploadingFile = useContentContext(
    (v) => v.actions.onSetUploadingFile
  );
  const { fileType } = comment?.fileName
    ? getFileInfoFromFileName(comment?.fileName)
    : { fileType: '' };
  const [recommendationInterfaceShown, setRecommendationInterfaceShown] =
    useState(false);
  const [userListModalShown, setUserListModalShown] = useState(false);
  const InputFormRef: React.RefObject<any> = useRef(null);
  const RewardInterfaceRef = useRef(null);
  const userCanRewardThis = useMemo(() => {
    let canRewardThis;
    if (comment && !comment.notFound) {
      canRewardThis = determineUserCanRewardThis({
        canReward,
        userLevel: level,
        recommendations: comment.recommendations,
        uploader: comment.uploader,
        userId
      });
    }
    return canRewardThis;
  }, [level, canReward, comment, userId]);
  const subjectUploaderId = useMemo(
    () => subject?.uploader?.id || subject?.userId,
    [subject]
  );
  const targetSubject = subjectState?.id ? subjectState : subject;
  const finalRewardLevel = resolveCommentRewardLevel({
    parent: {
      contentId: rootObj?.id || rootObj?.contentId,
      contentType: rootType,
      rewardLevel: rootObj?.rewardLevel
    },
    rootContent: rootObj,
    subject: targetSubject
  });
  const subjectHasSecretMessage = hasSubjectSecretSignal(targetSubject);

  const isRecommendedByUser = useMemo(() => {
    return comment
      ? comment.recommendations?.filter(
          (recommendation: { userId: number }) =>
            recommendation.userId === userId
        ).length > 0
      : false;
  }, [comment, userId]);

  const isRewardedByUser = useMemo(() => {
    return comment
      ? comment.rewards?.filter(
          (reward: { rewarderId: number }) => reward.rewarderId === userId
        ).length > 0
      : false;
  }, [comment, userId]);

  const xpButtonDisabled = useMemo(
    () =>
      determineXpButtonDisabled({
        rewardLevel: finalRewardLevel,
        rewards: comment?.rewards || [],
        myId: userId,
        xpRewardInterfaceShown
      }),
    [comment, finalRewardLevel, userId, xpRewardInterfaceShown]
  );

  const DetailText = useMemo(() => {
    const commentLinkColor = contentColorValue;
    return <div>{renderEnglishText()}</div>;

    function renderEnglishText() {
      return (
        <>
          <UsernameText user={comment.uploader} color={linkColorValue} />{' '}
          <ContentLink
            content={{
              id: comment.id
            }}
            contentType="comment"
            style={{ color: commentLinkColor }}
            label={`${
              type === 'reply'
                ? 'replied'
                : type === 'comment'
                  ? rootType === 'user'
                    ? 'posted a profile message'
                    : 'commented'
                  : 'responded'
            }:`}
          />
        </>
      );
    }
  }, [
    comment.id,
    comment.uploader,
    contentColorValue,
    linkColorValue,
    rootType,
    type
  ]);

  useEffect(() => {
    onSetXpRewardInterfaceShown({
      contentType: 'comment',
      contentId: comment.id,
      shown: xpRewardInterfaceShown && userCanRewardThis
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const contentHidden = useMemo(() => {
    const secretShown =
      subjectState.secretShown || subjectUploaderId === userId;
    return Boolean(comment.secretHidden) || (subjectHasSecretMessage && !secretShown);
  }, [
    comment.secretHidden,
    subjectHasSecretMessage,
    subjectState.secretShown,
    subjectUploaderId,
    userId
  ]);

  const disableReason = useMemo(() => {
    const isClosedBy = rootObj?.isClosedBy || subjectState?.isClosedBy;
    if (!isClosedBy) return undefined;
    const closedTargetType = rootObj?.isClosedBy ? rootType : 'subject';
    return `${
      isClosedBy.id === userId ? 'You' : isClosedBy.username
    } disabled comments for this ${closedTargetType}`;
  }, [rootObj?.isClosedBy, rootType, subjectState?.isClosedBy, userId]);

  const timeSinceLabel = useMemo(() => {
    return timeSince(comment.timeStamp);
  }, [comment?.timeStamp]);

  return (
    <ErrorBoundary
      componentPath="ContentPanel/TargetContent"
      className={`${className} ${targetContentCSS}`}
      style={style}
    >
      <ScopedTheme theme={themeName} roles={['link', 'content', 'reward']}>
        <div>
          {comment &&
            (!!comment.notFound || !!comment.isDeleted ? (
              <div
                className={css`
                  text-align: center;
                  padding: 2rem 0;
                `}
              >
                <span>{commentRemovedLabel}</span>
              </div>
            ) : (
              <div
                className={css`
                  margin-top: 0;
                `}
              >
                <div
                  className={css`
                    padding: 0 1rem;
                  `}
                >
                  <div
                    className={css`
                      display: flex;
                      flex-direction: column;
                    `}
                  >
                    <div className="detail-block">
                      {DetailText}
                      <div>
                        <span
                          className={`timestamp ${css`
                            cursor: pointer;
                            &:hover {
                              text-decoration: underline;
                            }
                          `}`}
                          onClick={() => navigate(`/comments/${comment.id}`)}
                        >
                          ({timeSinceLabel})
                        </span>
                      </div>
                    </div>
                    <div
                      className={css`
                        margin-top: 1rem;
                      `}
                    >
                      {comment &&
                        comment.filePath &&
                        !contentHidden &&
                        (userId ? (
                          <ContentFileViewer
                            theme={theme}
                            contentId={comment.id}
                            contentType="comment"
                            fileName={comment.fileName}
                            filePath={comment.filePath}
                            fileSize={comment.fileSize}
                            thumbUrl={comment.thumbUrl}
                            videoHeight="100%"
                            style={{
                              display: 'flex',
                              justifyContent: 'center',
                              marginTop: '1rem',
                              marginBottom: comment.content ? '2.5rem' : 0,
                              ...(fileType === 'audio'
                                ? {
                                    padding: '1rem'
                                  }
                                : {})
                            }}
                          />
                        ) : (
                          <LoginToViewContent />
                        ))}
                      {contentHidden ? (
                        <SecretComment
                          style={{ marginBottom: '1rem' }}
                          onClick={() => navigate(`/subjects/${subject.id}`)}
                        />
                      ) : shouldRenderAiEnergySponsorNotice(comment) ? (
                        <AiEnergySponsorButton
                          key={comment.id}
                          comment={comment}
                          theme={theme}
                          style={{
                            margin: '0.5rem auto 1rem'
                          }}
                        />
                      ) : (
                        <RichText
                          theme={theme}
                          readAloud
                          isAIMessage={
                            comment.uploader.id === Number(ZERO_TWINKLE_ID) ||
                            comment.uploader.id === Number(CIEL_TWINKLE_ID)
                          }
                          voice={assistantVoiceForUserId(comment.uploader.id)}
                          contentId={contentId}
                          contentType={contentType}
                          section="target"
                        >
                          {comment.content}
                        </RichText>
                      )}
                    </div>
                  </div>
                  {!contentHidden && (
                    <ErrorBoundary
                      componentPath="ContentPanel/TargetContent/index/bottom-menu"
                      className={css`
                        display: flex;
                        justify-content: space-between;
                        margin-top: 1.5rem;
                        padding-top: 1rem;
                      `}
                    >
                      <div
                        className={`left ${css`
                          display: flex;
                          flex-direction: column;
                          padding-bottom: ${
                            comment.likes.length === 0 ? '1rem' : ''
                          };
                        `}`}
                      >
                        <div
                          className={css`
                            display: flex;
                          `}
                        >
                          <LikeButton
                            theme={theme}
                            contentType="comment"
                            contentId={comment.id}
                            onClick={handleLikeClick}
                            likes={comment.likes}
                          />
                          <Button
                            variant="ghost"
                            style={{ marginLeft: '1rem' }}
                            onClick={handleReplyClick}
                          >
                            <Icon icon="comment-alt" />
                            <span
                              className={css`
                                margin-left: 0.7rem;
                              `}
                            >
                              {replyLabel}
                            </span>
                          </Button>
                          {userCanRewardThis && (
                            <RewardButton
                              style={{ marginLeft: '1rem' }}
                              contentId={comment.id}
                              contentType="comment"
                              disableReason={xpButtonDisabled}
                              theme={theme}
                            />
                          )}
                        </div>
                        <Likers
                          theme={theme}
                          className={css`
                            font-weight: bold;
                            color: ${Color.darkerGray()};
                            font-size: 1.2rem;
                            line-height: 2;
                            @media (max-width: ${mobileMaxWidth}) {
                              font-size: 1.1rem;
                              line-height: 1.6;
                            }
                          `}
                          userId={userId}
                          likes={comment.likes}
                          onLinkClick={() => setUserListModalShown(true)}
                        />
                      </div>
                      <div
                        className={`right ${css`
                          display: flex;
                          align-items: center;
                        `}`}
                      >
                        <Button
                          color={rewardColor}
                          variant={isRecommendedByUser ? 'solid' : 'soft'}
                          tone="raised"
                          disabled={recommendationInterfaceShown}
                          onClick={() => setRecommendationInterfaceShown(true)}
                        >
                          <Icon icon="heart" />
                        </Button>
                      </div>
                    </ErrorBoundary>
                  )}
                </div>
                {comment && (
                  <RecommendationStatus
                    style={{
                      marginTop: 0,
                      marginBottom: '1rem',
                      marginLeft: '1rem',
                      marginRight: '1rem',
                      width: 'calc(100% - 2rem)'
                    }}
                    contentType="comment"
                    recommendations={comment.recommendations}
                    theme={theme}
                    compact={deviceIsMobile}
                  />
                )}
                {recommendationInterfaceShown && (
                  <RecommendationInterface
                    style={{
                      marginTop: '0.5rem'
                    }}
                    contentId={comment.id}
                    contentType="comment"
                    onHide={() => setRecommendationInterfaceShown(false)}
                    recommendations={comment.recommendations}
                    rewardLevel={finalRewardLevel}
                    content={comment.content}
                    theme={theme}
                    uploaderId={comment.uploader.id}
                  />
                )}
                {xpRewardInterfaceShown && (
                  <XPRewardInterface
                    innerRef={RewardInterfaceRef}
                    contentType={'comment'}
                    contentId={comment.id}
                    rewardLevel={finalRewardLevel}
                    uploaderLevel={comment.uploader.level || 1}
                    uploaderId={comment.uploader.id}
                    onReward={() =>
                      setRecommendationInterfaceShown(
                        !isRecommendedByUser && twinkleCoins > 0
                      )
                    }
                    rewards={comment.rewards}
                  />
                )}
                <RewardStatus
                  contentType="comment"
                  contentId={comment.id}
                  theme={theme}
                  compact={deviceIsMobile}
                  style={{
                    marginTop: 0,
                    marginLeft: '1rem',
                    marginRight: '1rem',
                    width: 'calc(100% - 2rem)'
                  }}
                  rewardLevel={finalRewardLevel}
                  onCommentEdit={onEditRewardComment}
                  rewards={comment.rewards}
                />
                {!contentHidden && !uploadingFile && (
                  <InputForm
                    innerRef={InputFormRef}
                    disableReason={disableReason}
                    enableOpenWand={!disableReason}
                    theme={theme}
                    style={{
                      padding: '0 1rem'
                    }}
                    onSubmit={handleSubmit}
                    parent={{ contentType: 'comment', contentId: comment.id }}
                    rows={1}
                    placeholder={`Write a reply...`}
                  />
                )}
                {uploadingFile && (
                  <FileUploadStatusIndicator
                    theme={theme}
                    style={{
                      fontSize: '1.7rem',
                      fontWeight: 'bold',
                      marginTop: 0,
                      marginLeft: '1rem',
                      marginRight: '1rem'
                    }}
                    fileName={attachment?.file?.name}
                    uploadProgress={fileUploadProgress}
                  />
                )}
                {comments.length > 0 && (
                  <div>
                    {comments
                      .filter(
                        (comment: { isDeleted: boolean }) => !comment.isDeleted
                      )
                      .map((comment: CommentType) => (
                        <Comment
                          key={comment.id}
                          comment={comment}
                          onDelete={onDeleteComment}
                          onEditDone={onEditComment}
                          theme={theme}
                        />
                      ))}
                  </div>
                )}
                {userListModalShown && (
                  <UserListModal
                    onHide={() => setUserListModalShown(false)}
                    title="People who liked this comment"
                    users={comment.likes}
                  />
                )}
              </div>
            ))}
        </div>
      </ScopedTheme>
    </ErrorBoundary>
  );

  function handleLikeClick({ isUnlike }: { isUnlike: boolean }) {
    if (!xpButtonDisabled && userCanRewardThis && !isRewardedByUser) {
      onSetXpRewardInterfaceShown({
        contentType: 'comment',
        contentId: comment.id,
        shown: !isUnlike
      });
    } else {
      if (!isRecommendedByUser && !canReward) {
        setRecommendationInterfaceShown(!isUnlike);
      }
    }
    if (comments.length === 0) {
      onShowTCReplyInput({ contentId, contentType });
    }
  }

  function handleReplyClick() {
    if (!replyInputShown) onShowTCReplyInput({ contentId, contentType });
    setTimeout(() => InputFormRef.current.focus(), 0);
  }

  async function handleSubmit(text: string) {
    try {
      if (attachment) {
        onSetUploadingFile({
          contentId: comment.id,
          contentType: 'comment',
          isUploading: true
        });
        const filePath = uuidv1();
        const appliedFileName = generateFileName(attachment.file.name);
        let uploadId = '';
        let uploadToken = '';
        await uploadFile({
          filePath,
          file: attachment.file,
          fileName: appliedFileName,
          onUploadCompletedMeta: (meta: UploadCompletionMeta) => {
            uploadId = meta.uploadId;
            uploadToken = meta.uploadToken;
          },
          onUploadProgress: handleUploadProgress
        });
        await saveFileData({
          fileName: appliedFileName,
          filePath,
          actualFileName: attachment.file.name,
          rootType: 'comment',
          uploadId,
          uploadToken
        });
        const userChanged = checkUserChange(userId);
        if (userChanged) {
          onClearCommentFileUploadProgress({
            contentType: 'comment',
            contentId: comment.id
          });
          onSetUploadingFile({
            contentId: comment.id,
            contentType: 'comment',
            isUploading: false
          });
          return;
        }
        const data = await uploadComment({
          aiAssistant: userAssistant(userId),
          content: text,
          parent: {
            contentType: rootType,
            contentId: rootObj.id
          },
          rootCommentId: comment.commentId || null,
          targetCommentId: comment.id || null,
          attachment,
          filePath,
          fileName: appliedFileName,
          fileSize: attachment.file.size
        });
        onSetUploadingFile({
          contentId: comment.id,
          contentType: 'comment',
          isUploading: false
        });
        onUploadTargetComment({ ...data.comment, contentId, contentType });
        onClearCommentFileUploadProgress({
          contentType: 'comment',
          contentId: comment.id
        });
        onEnterComment({
          contentType: 'comment',
          contentId: comment.id,
          text: ''
        });
        onSetCommentAttachment({
          attachment: undefined,
          contentType: 'comment',
          contentId: comment.id
        });
      } else {
        const data = await uploadComment({
          aiAssistant: userAssistant(userId),
          content: text,
          parent: {
            contentType: rootType,
            contentId: rootObj.id
          },
          rootCommentId: comment.commentId || null,
          targetCommentId: comment.id || null
        });
        onUploadTargetComment({ ...data.comment, contentId, contentType });
      }
    } catch (error) {
      console.error(error);
    } finally {
      if (attachment) {
        onSetUploadingFile({
          contentId: comment.id,
          contentType: 'comment',
          isUploading: false
        });
        onClearCommentFileUploadProgress({
          contentType: 'comment',
          contentId: comment.id
        });
      }
    }

    function handleUploadProgress({
      loaded,
      total
    }: {
      loaded: number;
      total: number;
    }) {
      const userChanged = checkUserChange(userId);
      if (userChanged) {
        return;
      }
      onUpdateCommentFileUploadProgress({
        contentType: 'comment',
        contentId: comment.id,
        progress: loaded / total
      });
    }
  }
}
