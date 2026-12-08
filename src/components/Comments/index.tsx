import type { WritingProvenance } from '~/helpers/hooks/useWritingProvenance';
import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import Context from './Context';
import ErrorBoundary from '~/components/ErrorBoundary';
import Container from './Container';
import { v1 as uuidv1 } from 'uuid';
import { returnImageFileFromUrl, scrollElementToCenter } from '~/helpers';
import { css } from '@emotion/css';
import { borderRadius, mobileMaxWidth, getThemeStyles } from '~/constants/css';
import { generateFileName } from '~/helpers/stringHelpers';
import {
  useAppContext,
  useContentContext,
  useHomeContext,
  useInputContext,
  useKeyContext
} from '~/contexts';
import { Comment, Content, Subject, type UploadCompletionMeta } from '~/types';
import ScopedTheme from '~/theme/ScopedTheme';
import { userAssistant } from '~/helpers/assistantVoice';
import { ThemeName } from '~/theme';

function Comments({
  alwaysShowInput,
  autoFocus,
  autoExpand,
  comments = [],
  commentsHidden,
  commentsLoadLimit,
  commentsShown,
  compactMode,
  className,
  disableReason,
  inputFormClassName,
  inputAreaInnerRef,
  inputAtBottom,
  inputTypeLabel,
  isSubjectPannelComments,
  isLoading,
  loadMoreButton,
  noInput,
  numInputRows,
  numPreviews = 0,
  onCommentSubmit,
  onDelete,
  onEditDone,
  onLikeClick,
  onLoadRepliesOfReply,
  onLoadMoreComments,
  onLoadMoreReplies,
  onPreviewClick = () => null,
  onReplySubmit,
  onRewardCommentEdit,
  parent,
  rootContent,
  showSecretButtonAvailable,
  submitButtonLabel,
  subject,
  style,
  theme,
  userId
}: {
  alwaysShowInput?: boolean;
  autoFocus?: boolean;
  autoExpand?: boolean;
  comments?: Comment[];
  commentsHidden?: boolean;
  commentsLoadLimit?: number;
  commentsShown?: boolean;
  compactMode?: boolean;
  className?: string;
  disableReason?: string;
  inputFormClassName?: string;
  inputAreaInnerRef?: any;
  inputAtBottom?: boolean;
  inputTypeLabel: string;
  isSubjectPannelComments?: boolean;
  isLoading?: boolean;
  loadMoreButton?: boolean;
  noInput?: boolean;
  numInputRows?: number;
  numPreviews?: number;
  onCommentSubmit: (v: any) => void;
  onDelete: (v: any) => void;
  onEditDone?: (v: any) => void;
  onLikeClick?: (v: any) => void;
  onLoadRepliesOfReply?: (v: any) => void;
  onLoadMoreComments: (v: any) => void;
  onLoadMoreReplies?: (v: any) => void;
  onPreviewClick?: (v: any) => void;
  onReplySubmit: (v: any) => void;
  onRewardCommentEdit?: (v: any) => void;
  parent: Content;
  rootContent?: Content;
  showSecretButtonAvailable?: boolean;
  submitButtonLabel?: string;
  subject?: Subject;
  style?: React.CSSProperties;
  theme?: string;
  userId?: number;
}) {
  const banned = useKeyContext((v) => v.myState.banned);
  const profileTheme = useKeyContext((v) => v.myState.profileTheme);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const themeName = useMemo<ThemeName>(
    () => (theme || profileTheme || 'logoBlue') as ThemeName,
    [profileTheme, theme]
  );
  const previewHoverBg = useMemo(
    () => getThemeStyles(themeName, 0.06).bg,
    [themeName]
  );
  const previewHoverBgMobile = useMemo(
    () => getThemeStyles(themeName, 0.03).bg,
    [themeName]
  );
  const uploadThumb = useAppContext((v) => v.requestHelpers.uploadThumb);
  const deleteContent = useAppContext((v) => v.requestHelpers.deleteContent);
  const uploadCommentRequest = useAppContext(
    (v) => v.requestHelpers.uploadComment
  );
  const myId = useKeyContext((v) => v.myState.userId);
  // Every comment carries the commenter's own Zero or Ciel, read at send
  // time: under an AI Prompt post that assistant answers in the prompt's
  // character (the server ignores it everywhere else).
  const uploadComment = useCallback(
    (params: any) =>
      uploadCommentRequest({ ...params, aiAssistant: userAssistant(myId) }),
    [myId, uploadCommentRequest]
  );
  const uploadFile = useAppContext((v) => v.requestHelpers.uploadFile);
  const saveFileData = useAppContext((v) => v.requestHelpers.saveFileData);
  const onEnterComment = useInputContext((v) => v.actions.onEnterComment);
  const onClearCommentFileUploadProgress = useContentContext(
    (v) => v.actions.onClearCommentFileUploadProgress
  );
  const onUpdateCommentFileUploadProgress = useContentContext(
    (v) => v.actions.onUpdateCommentFileUploadProgress
  );
  const onDeleteHomeFeedComment = useHomeContext(
    (v) => v.actions.onDeleteComment
  );
  const [deleting, setDeleting] = useState(false);
  const [commentSubmitted, setCommentSubmitted] = useState(false);
  const [prevComments, setPrevComments] = useState(comments);
  const ContainerRef = useRef(null);
  const CommentInputAreaRef = useRef(null);
  const CommentRefs: Record<string, React.RefObject<any>> = {};
  const subjectId = useMemo(
    () => (parent.contentType === 'subject' ? parent.contentId : subject?.id),
    [parent.contentId, parent.contentType, subject?.id]
  );

  const handleFileUpload = useCallback(
    async ({
      attachment,
      commentContent,
      writingProvenance,
      contentType,
      contentId,
      filePath,
      file,
      rootCommentId,
      subjectId,
      targetCommentId,
      isReply
    }: {
      attachment: any;
      commentContent: string;
      writingProvenance: WritingProvenance;
      contentType: string;
      contentId: number;
      filePath: string;
      file: any;
      rootCommentId: number;
      subjectId: number;
      targetCommentId: number | null;
      isReply: boolean;
    }) => {
      if (banned?.posting) {
        return;
      }
      const finalContentType = targetCommentId
        ? 'comment'
        : subjectId
          ? 'subject'
          : contentType;
      const finalContentId = targetCommentId || subjectId || contentId;
      const appliedFileName = generateFileName(file.name);
      try {
        setCommentSubmitted(true);
        let uploadId = '';
        let uploadToken = '';
        await uploadFile({
          filePath,
          file,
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
          actualFileName: file.name,
          rootType: 'comment',
          uploadId,
          uploadToken
        });
        let thumbUrl = '';
        if (attachment.thumbnail) {
          const file = returnImageFileFromUrl({
            imageUrl: attachment.thumbnail
          });
          thumbUrl = await uploadThumb({
            file,
            path: uuidv1()
          });
        }
        const userChanged = checkUserChange(userId);
        if (userChanged) {
          return;
        }
        const { comment } = await uploadComment({
          content: commentContent,
          writingProvenance,
          parent,
          rootCommentId,
          subjectId,
          targetCommentId,
          attachment,
          filePath,
          fileName: appliedFileName,
          fileSize: file.size,
          thumbUrl
        });
        if (isReply) {
          onReplySubmit({
            ...comment,
            contentId: parent.contentId,
            contentType: parent.contentType
          });
        } else {
          onCommentSubmit({
            ...comment,
            contentId: targetCommentId || parent.contentId,
            contentType: targetCommentId ? 'comment' : parent.contentType
          });
        }
        onClearCommentFileUploadProgress({
          contentType: finalContentType,
          contentId: finalContentId
        });
        onEnterComment({
          contentType: finalContentType,
          contentId: finalContentId,
          text: ''
        });
        return Promise.resolve();
      } catch (error) {
        console.error(error);
        throw error;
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
          contentType: finalContentType,
          contentId: finalContentId,
          progress: loaded / total
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [banned?.posting, onCommentSubmit, onReplySubmit, parent]
  );

  const handleSubmitReply = useCallback(
    async ({
      content,
      writingProvenance,
      rootCommentId,
      targetCommentId
    }: {
      content: string;
      writingProvenance: WritingProvenance;
      rootCommentId: number | null;
      targetCommentId: number | null;
    }) => {
      if (banned?.posting) {
        return;
      }
      setCommentSubmitted(true);
      try {
        const { comment } = await uploadComment({
          content,
          writingProvenance,
          parent,
          rootCommentId,
          targetCommentId
        });
        onReplySubmit({
          ...comment,
          contentId: parent.contentId,
          contentType: parent.contentType
        });
        setCommentSubmitted(false);
      } catch (error) {
        console.error('Error submitting reply:', error);
        setCommentSubmitted(false);
        return Promise.reject(error);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [banned?.posting, onReplySubmit, parent]
  );

  const handleDeleteComment = useCallback(
    async (commentId: number) => {
      setDeleting(true);
      await deleteContent({ id: commentId, contentType: 'comment' });
      onDelete(commentId);
      onDeleteHomeFeedComment(commentId);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onDelete]
  );

  useEffect(() => {
    if (comments.length < prevComments.length && deleting) {
      setDeleting(false);
      if (comments.length === 0) {
        scrollElementToCenter(ContainerRef.current);
      } else if (
        comments[comments.length - 1].id !==
        prevComments[prevComments.length - 1].id
      ) {
        scrollElementToCenter(CommentRefs[comments[comments.length - 1].id]);
      }
    }
    if (
      inputAtBottom &&
      commentSubmitted &&
      comments.length > prevComments.length &&
      (prevComments.length === 0 ||
        comments[comments.length - 1].id >
          prevComments[prevComments.length - 1].id)
    ) {
      setCommentSubmitted(false);
      scrollElementToCenter(CommentRefs[comments[comments.length - 1].id]);
    }
    if (
      !inputAtBottom &&
      commentSubmitted &&
      comments.length > prevComments.length &&
      (prevComments.length === 0 || comments[0].id > prevComments[0].id)
    ) {
      setCommentSubmitted(false);
      scrollElementToCenter(CommentRefs[comments[0].id]);
    }
    setPrevComments(comments);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comments]);

  useEffect(() => {
    if (!autoExpand && !commentSubmitted && autoFocus && commentsShown) {
      scrollElementToCenter(CommentInputAreaRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commentsShown]);
  const previewComments = useMemo(
    () =>
      numPreviews > 0 && !commentsShown
        ? comments.filter((comment, index) => index < numPreviews)
        : [],
    [comments, commentsShown, numPreviews]
  );
  const isPreview = useMemo(
    () => previewComments.length > 0,
    [previewComments.length]
  );

  return (
    <ErrorBoundary componentPath="Comments">
      <Context.Provider
        value={{
          onDelete: handleDeleteComment,
          onEditDone,
          onLikeClick,
          onLoadMoreReplies,
          onRewardCommentEdit,
          onReplySubmit: handleSubmitReply,
          onLoadRepliesOfReply,
          onSubmitWithAttachment: handleFileUpload,
          // a wand card the server already posted as a comment
          // (components/SponsoredHelp/CommentWandButton.tsx)
          onWandCommentPosted: handleWandCommentPosted
        }}
      >
        <ScopedTheme theme={themeName} roles={['loadMoreButton']}>
          <div
            className={`${
              isPreview && !(commentsShown || autoExpand)
                ? css`
                    border-bottom-left-radius: ${borderRadius};
                    border-bottom-right-radius: ${borderRadius};
                    &:hover {
                      background: ${previewHoverBg};
                    }
                    @media (max-width: ${mobileMaxWidth}) {
                      &:hover {
                        background: ${previewHoverBgMobile};
                      }
                    }
                  `
                : ''
            } ${className || ''}`}
            style={style}
            ref={ContainerRef}
            onClick={isPreview ? onPreviewClick : () => null}
          >
            <Container
              alwaysShowInput={alwaysShowInput}
              autoFocus={autoFocus}
              autoExpand={autoExpand}
              banned={banned}
              comments={comments}
              commentsShown={commentsShown}
              commentsHidden={commentsHidden}
              commentsLoadLimit={commentsLoadLimit}
              compactMode={compactMode}
              CommentRefs={CommentRefs}
              CommentInputAreaRef={CommentInputAreaRef}
              disableReason={disableReason}
              inputFormClassName={inputFormClassName}
              inputAreaInnerRef={inputAreaInnerRef}
              inputAtBottom={inputAtBottom}
              inputTypeLabel={inputTypeLabel}
              isLoading={isLoading}
              isPreview={isPreview}
              isSubjectPannelComments={isSubjectPannelComments}
              loadMoreShown={loadMoreButton}
              noInput={noInput}
              numInputRows={numInputRows}
              numPreviews={numPreviews}
              onCommentSubmit={onCommentSubmit}
              onLoadMoreComments={onLoadMoreComments}
              onSetCommentSubmitted={setCommentSubmitted}
              parent={parent}
              previewComments={previewComments}
              showSecretButtonAvailable={showSecretButtonAvailable}
              submitButtonLabel={submitButtonLabel}
              subject={subject}
              subjectId={subjectId}
              theme={theme}
              uploadComment={uploadComment}
              rootContent={rootContent}
            />
          </div>
        </ScopedTheme>
      </Context.Provider>
    </ErrorBoundary>
  );

  function handleWandCommentPosted({
    comment,
    isReply,
    targetCommentId
  }: {
    comment: any;
    isReply: boolean;
    targetCommentId?: number | null;
  }) {
    if (!comment?.id) return;
    if (isReply) {
      onReplySubmit({
        ...comment,
        contentId: parent.contentId,
        contentType: parent.contentType
      });
    } else {
      onCommentSubmit({
        ...comment,
        contentId: targetCommentId || parent.contentId,
        contentType: targetCommentId ? 'comment' : parent.contentType
      });
    }
  }
}

export default memo(Comments);
