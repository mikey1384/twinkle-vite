import React, { memo, useContext, useEffect, useRef, useState } from 'react';
import LocalContext from '../../Context';
import Reply from './Reply';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import { scrollElementToCenter } from '~/helpers';
import { useAppContext } from '~/contexts';
import { Comment, Content, Subject } from '~/types';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

const repliesThreadClass = css`
  position: relative;
  border-left: 2px solid var(--tw-line, #e2e8f0);
  padding-left: calc(14 * var(--px));
  margin-left: calc(4 * var(--px));
  margin-top: calc(8 * var(--px));
  @media (max-width: ${mobileMaxWidth}) {
    padding-left: calc(10 * var(--px));
    margin-left: calc(2 * var(--px));
  }
`;

function Replies({
  compactMode,
  replies,
  comment,
  disableReason,
  inputFormClassName,
  isSubjectPannelComment,
  subject,
  onPinReply,
  parent,
  pinnedCommentId,
  rootContent,
  ReplyRefs = {},
  submitButtonLabel,
  theme
}: {
  comment: Comment;
  compactMode?: boolean;
  disableReason?: string;
  inputFormClassName?: string;
  isSubjectPannelComment?: boolean;
  subject?: Subject;
  onPinReply: (commentId: number | null) => Promise<any>;
  parent: Content;
  replies: Comment[];
  pinnedCommentId?: number;
  ReplyRefs?: Record<string, HTMLDivElement | null>;
  rootContent?: Content;
  submitButtonLabel?: string;
  theme?: string;
}) {
  const {
    onDelete,
    onLoadMoreReplies,
    onLoadRepliesOfReply,
    onReplySubmit,
    onSubmitWithAttachment
  } = useContext(LocalContext);
  const loadReplies = useAppContext((v) => v.requestHelpers.loadReplies);
  const [deleting, setDeleting] = useState(false);
  const [replying, setReplying] = useState(false);
  const [loadingMoreReplies, setLoadingMoreReplies] = useState(false);
  const [loadingMoreRepliesOfReply, setLoadingMoreRepliesOfReply] =
    useState(false);
  const prevReplies = useRef(replies);
  const ContainerRef = useRef(null);

  useEffect(() => {
    if (replies.length < prevReplies.current.length) {
      if (deleting) {
        setDeleting(false);
        if (replies.length === 0) {
          scrollElementToCenter(ContainerRef.current);
        } else if (
          replies[replies.length - 1].id !==
          prevReplies.current[prevReplies.current.length - 1].id
        ) {
          scrollElementToCenter(ReplyRefs[replies[replies.length - 1].id]);
        }
      }
    }
    if (replies.length > prevReplies.current.length) {
      if (replying) {
        setReplying(false);
        scrollElementToCenter(ReplyRefs[replies[replies.length - 1].id]);
      }
    }
    prevReplies.current = replies;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replies]);

  const hasReplies = Boolean(comment.loadMoreButton || replies.length > 0);

  return (
    <div
      ref={ContainerRef}
      className={hasReplies ? repliesThreadClass : undefined}
    >
      {comment.loadMoreButton && (
        <LoadMoreButton
          style={{
            marginTop: '0.5rem',
            width: '100%'
          }}
          filled
          theme={theme}
          loading={loadingMoreReplies}
          onClick={handleLoadMoreReplies}
        />
      )}
      {replies.map((reply: Comment) => {
        return reply.isLoadMoreButton ? (
          <LoadMoreButton
            key={reply.id}
            style={{
              marginTop: '0.5rem',
              width: '100%'
            }}
            filled
            theme={theme}
            loading={loadingMoreRepliesOfReply}
            onClick={() =>
              handleLoadMoreRepliesOfReply({
                lastReplyId: reply.lastReplyId,
                rootReplyId: reply.rootReplyId,
                commentId: reply.commentId,
                loadMoreButtonId: reply.id
              })
            }
          />
        ) : (
          <Reply
            compactMode={compactMode}
            innerRef={(ref) => {
              ReplyRefs[reply.id] = ref;
            }}
            disableReason={disableReason}
            inputFormClassName={inputFormClassName}
            isSubjectPannelComment={isSubjectPannelComment}
            key={reply.id}
            comment={comment}
            reply={reply}
            deleteReply={handleDeleteReply}
            onLoadRepliesOfReply={onLoadRepliesOfReply}
            onPinReply={onPinReply}
            onSubmitWithAttachment={handleSubmitWithAttachment}
            parent={parent}
            pinnedCommentId={pinnedCommentId}
            rootContent={rootContent}
            submitButtonLabel={submitButtonLabel}
            subject={subject}
            theme={theme}
            onSubmitReply={handleSubmitReply}
          />
        );
      })}
    </div>
  );

  async function handleLoadMoreReplies() {
    try {
      setLoadingMoreReplies(true);
      const lastReplyId = replies[0] ? replies[0].id : null;
      const data = await loadReplies({ lastReplyId, commentId: comment.id });
      onLoadMoreReplies({
        ...data,
        contentType: parent.contentType,
        contentId: parent.contentId
      });
      setLoadingMoreReplies(false);
    } catch (error: any) {
      console.error(error.response, error);
    }
  }

  async function handleLoadMoreRepliesOfReply({
    lastReplyId,
    rootReplyId,
    commentId,
    loadMoreButtonId
  }: {
    lastReplyId: number;
    rootReplyId: number;
    commentId: number | null;
    loadMoreButtonId: number;
  }) {
    setLoadingMoreRepliesOfReply(true);
    const { replies, loadMoreButton } = await loadReplies({
      lastReplyId,
      commentId: rootReplyId,
      isReverse: true
    });
    if (replies.length > 0) {
      onLoadRepliesOfReply({
        replies,
        commentId,
        replyId: lastReplyId,
        rootReplyId,
        contentId: parent.contentId,
        contentType: parent.contentType,
        loadMoreButton,
        loadMoreButtonId
      });
    }
    setLoadingMoreRepliesOfReply(false);
  }

  async function handleDeleteReply(replyId: number) {
    setDeleting(true);
    await onDelete(replyId);
  }

  async function handleSubmitReply(params: any) {
    setReplying(true);
    await onReplySubmit(params);
    return Promise.resolve();
  }

  async function handleSubmitWithAttachment(params: any) {
    setReplying(true);
    // this "await" here is very important!!
    await onSubmitWithAttachment(params);
  }
}

export default memo(Replies);
