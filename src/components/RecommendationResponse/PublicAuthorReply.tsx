import React from 'react';
import { css } from '@emotion/css';
import EditedBadge from '~/components/EditedBadge';
import { getPublicAuthorResponse } from '~/helpers/recommendationAuthorResponses';

// The public line under a recommendation note on posts, comments, Home and
// the Recommenders list: "↳ <Author>: <reply>", else a quiet "♥ Thanked by
// <Author>". Reads only authorReply / authorThanked (never privateReason).
export default function PublicAuthorReply({
  row,
  authorName,
  isViewerAuthor = false,
  compact = false
}: {
  row: any;
  authorName?: string;
  // The content's author is looking at their own post: "You".
  isViewerAuthor?: boolean;
  compact?: boolean;
}) {
  const { reply, thanked } = getPublicAuthorResponse(row);
  if (!reply && !thanked) return null;
  const name = isViewerAuthor ? 'You' : authorName?.trim() || 'Author';
  if (reply) {
    return (
      <span
        className={compact ? `${replyCls} ${compactCls}` : replyCls}
        data-public-author-reply=""
      >
        <span aria-hidden="true" className={arrowCls}>
          ↳
        </span>
        <span className={textCls}>
          <b>{name}:</b> {reply}
          {row?.authorReplyEditedAt ? <> <EditedBadge editedAt={row.authorReplyEditedAt} /></> : null}
        </span>
      </span>
    );
  }
  return (
    <span className={thankedCls} data-public-author-thanked="">
      <span aria-hidden="true">♥</span> Thanked by {name}
    </span>
  );
}

const replyCls = css`
  display: flex;
  align-items: baseline;
  gap: 0.45em;
  min-width: 0;
  margin-top: 0.25em;
  font-size: 0.94em;
  font-style: normal;
  line-height: 1.4;
  color: #475569;
`;

const compactCls = css`
  display: inline-flex;
  margin-left: 0.35em;
`;

const arrowCls = css`
  flex: none;
  color: #e11d48;
  font-weight: 800;
`;

const textCls = css`
  min-width: 0;
  overflow-wrap: anywhere;
  b {
    color: #0f172a;
    font-weight: 800;
  }
`;

const thankedCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.3em;
  margin-top: 0.25em;
  padding: 0.1em 0.6em;
  border-radius: 999px;
  border: 1px solid #fecdd3;
  background: #fff1f2;
  color: #be123c;
  font-size: 0.86em;
  font-style: normal;
  font-weight: 700;
  white-space: nowrap;
`;
