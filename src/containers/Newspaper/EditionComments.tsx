import React, { useEffect, useMemo, useState } from 'react';
import { css } from '@emotion/css';
import Comments from '~/components/Comments';
import Icon from '~/components/Icon';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import { useContentState } from '~/helpers/hooks';
import type { NormalizedNewspaperEdition } from './helpers';

const sectionClass = css`
  border-radius: 14px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
  overflow: hidden;
  scroll-margin-top: 74px; /* clear of Explore's tab bar */
`;

const headerClass = css`
  padding: 16px 20px;
  border-bottom: 1px solid var(--tw-line, #e2e8f0);
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
`;

const bodyClass = css`
  padding: 12px 14px 16px;
`;

export default function EditionComments({
  edition,
  onCountChange
}: {
  edition: NormalizedNewspaperEdition;
  onCountChange?: (count: number) => void;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const loadComments = useAppContext((v) => v.requestHelpers.loadComments);

  const onLoadComments = useContentContext((v) => v.actions.onLoadComments);
  const onLoadMoreComments = useContentContext(
    (v) => v.actions.onLoadMoreComments
  );
  const onLoadMoreReplies = useContentContext(
    (v) => v.actions.onLoadMoreReplies
  );
  const onLoadRepliesOfReply = useContentContext(
    (v) => v.actions.onLoadRepliesOfReply
  );
  const onUploadComment = useContentContext((v) => v.actions.onUploadComment);
  const onUploadReply = useContentContext((v) => v.actions.onUploadReply);
  const onDeleteComment = useContentContext((v) => v.actions.onDeleteComment);
  const onEditComment = useContentContext((v) => v.actions.onEditComment);
  const onLikeContent = useContentContext((v) => v.actions.onLikeContent);
  const onEditRewardComment = useContentContext(
    (v) => v.actions.onEditRewardComment
  );

  const contentState = useContentState({
    contentType: 'newspaperEdition',
    contentId: edition.id
  });
  const comments = useMemo(
    () => (Array.isArray(contentState?.comments) ? contentState.comments : []),
    [contentState?.comments]
  );
  const loadedResponseCount = useMemo(
    () =>
      comments.reduce(
        (sum: number, c: any) =>
          sum +
          1 +
          (Array.isArray(c?.replies)
            ? c.replies.length
            : Number(c?.numReplies || 0)),
        0
      ),
    [comments]
  );
  const loadMoreButton = Boolean(contentState?.commentsLoadMoreButton);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [initialLoadedCount, setInitialLoadedCount] = useState(0);

  useEffect(() => {
    if (!edition.id) return;
    let cancelled = false;
    setLoading(true);
    setHasLoaded(false);
    loadComments({
      contentId: edition.id,
      contentType: 'newspaperEdition',
      limit: 12
    })
      .then((res: any) => {
        if (cancelled) return;
        const loadedComments = Array.isArray(res?.comments) ? res.comments : [];
        onLoadComments({
          comments: loadedComments,
          contentId: edition.id,
          contentType: 'newspaperEdition',
          isPreview: false,
          loadMoreButton: Boolean(res?.loadMoreButton)
        });
        const initialCount = loadedComments.reduce(
          (sum: number, c: any) =>
            sum +
            1 +
            (Array.isArray(c?.replies)
              ? c.replies.length
              : Number(c?.numReplies || 0)),
          0
        );
        setInitialLoadedCount(initialCount);
        setHasLoaded(true);
      })
      .catch((error: unknown) => {
        console.error('Failed to load newspaper edition comments:', error);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edition.id, userId]);

  const totalCount = !hasLoaded
    ? edition.commentCount || 0
    : loadMoreButton
      ? Math.max(
          loadedResponseCount,
          (edition.commentCount || 0) +
            (loadedResponseCount - initialLoadedCount)
        )
      : loadedResponseCount;

  useEffect(() => {
    onCountChange?.(totalCount);
  }, [onCountChange, totalCount]);

  const parentObj = useMemo(
    () => ({
      contentType: 'newspaperEdition',
      contentId: edition.id,
      id: edition.id,
      dayIndex: edition.dayIndex,
      dateKey: edition.dateKey,
      title: edition.masthead.headline,
      uploader: { id: 0, username: 'Twinkle Newspaper' }
    }),
    [edition.dateKey, edition.dayIndex, edition.id, edition.masthead.headline]
  );

  return (
    <section
      id="newspaper-comments"
      className={sectionClass}
      data-testid="newspaper-edition-comments"
    >
      <div className={headerClass}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Icon
            icon="comments"
            style={{ color: 'var(--tw-accent-ink, #1d4ed8)' }}
          />
          <strong style={{ fontSize: '16px', color: '#0f172a' }}>
            Readers’ Desk
          </strong>
          <span
            style={{
              fontSize: '12.5px',
              fontWeight: 700,
              color: 'var(--tw-accent-ink, #1d4ed8)',
              background: 'var(--tw-accent-tint, #eff6ff)',
              border: '1px solid var(--tw-accent-border, #bfdbfe)',
              borderRadius: '6px',
              padding: '2px 8px'
            }}
          >
            {totalCount} {totalCount === 1 ? 'response' : 'responses'}
          </span>
        </div>
        <span style={{ fontSize: '12.5px', color: '#64748b' }}>
          Share your thoughts on this edition with the community
        </span>
      </div>

      <div className={bodyClass}>
        <Comments
          alwaysShowInput
          commentsShown
          comments={comments}
          commentsLoadLimit={12}
          inputTypeLabel="reader response"
          isLoading={loading && comments.length === 0}
          loadMoreButton={loadMoreButton}
          onCommentSubmit={(params) => onUploadComment(params)}
          onDelete={onDeleteComment}
          onEditDone={onEditComment}
          onLikeClick={({ commentId, likes }) =>
            onLikeContent({
              likes,
              contentId: commentId,
              contentType: 'comment'
            })
          }
          onLoadMoreComments={onLoadMoreComments}
          onLoadMoreReplies={onLoadMoreReplies}
          onLoadRepliesOfReply={onLoadRepliesOfReply}
          onReplySubmit={onUploadReply}
          onRewardCommentEdit={onEditRewardComment}
          parent={parentObj}
          rootContent={parentObj}
          userId={userId}
        />
      </div>
    </section>
  );
}
