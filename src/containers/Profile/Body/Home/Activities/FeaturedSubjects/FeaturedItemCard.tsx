import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import ProfilePic from '~/components/ProfilePic';
import SecretComment from '~/components/SecretComment';
import SubjectPrestigeBadge from '~/components/SubjectPrestigeBadge';
import UsernameText from '~/components/Texts/UsernameText';
import WritingProvenanceBadge from '~/components/WritingProvenanceBadge';
import { getCommentContextTitle } from '~/components/ContentListItem/CommentContent';
import { Color, mobileMaxWidth } from '~/constants/css';
import { cloudFrontURL } from '~/constants/defaultValues';
import { useKeyContext } from '~/contexts';
import { buildAttachmentUrl } from '~/helpers/attachmentHelpers';
import { useContentState } from '~/helpers/hooks';
import { timeSince } from '~/helpers/timeStampHelpers';
import { shouldSkipFeedCardNavigation } from '~/containers/Home/Stories/FeedCard/helpers/navigation';
import {
  getFeaturedAttachmentLabel,
  getFeaturedCommentPreview,
  getFeaturedSubjectCounts,
  getFeaturedSubjectExcerpt,
  getFeaturedThumbnail,
  mergeFeaturedContentState
} from './FeaturedItemHelpers';

const featuredCardClass = css`
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 12px;
  background: var(--tw-surface, #ffffff);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 10px;
  cursor: pointer;
  transition:
    border-color 150ms ease,
    box-shadow 150ms ease,
    transform 150ms ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      border-color: var(--tw-line-strong, #cbd5e1);
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.06);
      transform: translateY(-1px);
    }
  }
  &:focus-visible {
    outline: 2px solid var(--tw-focus, ${Color.logoBlue()});
    outline-offset: 2px;
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
    &:hover {
      transform: none;
    }
  }
`;

const bodyRowClass = css`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
`;

const bodyTextColClass = css`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const badgeRowClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
`;

const titleClass = css`
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.35;
  color: #0f172a;
  overflow-wrap: anywhere;
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const excerptClass = css`
  margin: 0;
  font-size: 13.5px;
  line-height: 1.48;
  color: #475569;
  overflow-wrap: anywhere;
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const thumbBoxClass = css`
  position: relative;
  width: 84px;
  height: 64px;
  flex-shrink: 0;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-well, #f8fafc);
  > img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  @media (max-width: ${mobileMaxWidth}) {
    width: 72px;
    height: 56px;
  }
`;

const thumbVideoBadgeClass = css`
  position: absolute;
  right: 6px;
  bottom: 6px;
  width: 22px;
  height: 22px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.76);
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  pointer-events: none;
`;

const attachmentChipClass = css`
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 5px;
  max-width: 100%;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--tw-well, #f1f5f9);
  color: #475569;
  font-size: 12px;
  line-height: 1.3;
  > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const metaRowClass = css`
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 12.5px;
  line-height: 1.35;
  color: #64748b;
`;

const metaAuthorClass = css`
  min-width: 0;
  overflow-wrap: anywhere;
`;

const metaCountsClass = css`
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
`;

const metaCountItemClass = css`
  display: inline-flex;
  align-items: center;
  gap: 4px;
`;

const commentHeaderClass = css`
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
`;

const commentHeaderLinesClass = css`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const commentAuthorLineClass = css`
  font-size: 13px;
  line-height: 1.3;
  color: #64748b;
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0 4px;
  min-width: 0;
`;

const commentContextClass = css`
  font-size: 12px;
  line-height: 1.35;
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  > strong {
    color: #334155;
    font-weight: 600;
  }
`;

const commentQuoteClass = css`
  margin: 0;
  padding-left: 10px;
  border-left: 2px solid var(--tw-line-strong, #cbd5e1);
  font-size: 13.5px;
  line-height: 1.5;
  color: #334155;
  overflow-wrap: anywhere;
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const thumbnailOptions = {
  buildAttachmentUrl,
  cloudFrontUrl: cloudFrontURL
};

const commentBodyPushClass = css`
  margin-top: auto;
`;

function handleCardKeyDown(
  event: React.KeyboardEvent<HTMLElement>,
  onNavigate: () => void
) {
  if (event.target !== event.currentTarget) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    onNavigate();
  }
}

export function FeaturedSubjectCard({ item }: { item: any }) {
  const navigate = useNavigate();
  const viewerUserId = useKeyContext((v) => v.myState.userId);
  const contentState = useContentState({
    contentId: item.id,
    contentType: 'subject'
  });
  const subject = useMemo(
    () => mergeFeaturedContentState(item, contentState),
    [contentState, item]
  );
  const rootState = useContentState({
    contentId: subject?.rootObj?.id,
    contentType: subject?.rootObj?.contentType
  });
  const mergedSubject = useMemo(() => {
    if (subject?.rootObj?.id && rootState.loaded) {
      return {
        ...subject,
        rootObj: { ...subject.rootObj, ...rootState }
      };
    }
    return subject;
  }, [rootState, subject]);

  const excerpt = useMemo(
    () =>
      mergedSubject?.secretHidden
        ? ''
        : getFeaturedSubjectExcerpt(mergedSubject?.description),
    [mergedSubject?.description, mergedSubject?.secretHidden]
  );
  const thumbnail = useMemo(
    () => getFeaturedThumbnail(mergedSubject, viewerUserId, thumbnailOptions),
    [mergedSubject, viewerUserId]
  );
  const attachmentLabel = useMemo(
    () =>
      getFeaturedAttachmentLabel(mergedSubject, viewerUserId, thumbnailOptions),
    [mergedSubject, viewerUserId]
  );
  const { likeCount, replyCount } = useMemo(
    () => getFeaturedSubjectCounts(mergedSubject),
    [mergedSubject]
  );
  const [thumbFailed, setThumbFailed] = useState(false);
  useEffect(() => {
    setThumbFailed(false);
  }, [thumbnail?.src]);

  if (
    contentState.isDeleted ||
    contentState.notFound ||
    mergedSubject?.isDeleted ||
    mergedSubject?.notFound
  ) {
    return null;
  }

  const openSubject = () => navigate(`/subjects/${mergedSubject.id}`);

  return (
    <article
      className={featuredCardClass}
      data-testid="profile-featured-subject-card"
      tabIndex={0}
      onClick={(event) => {
        if (shouldSkipFeedCardNavigation(event)) return;
        openSubject();
      }}
      onKeyDown={(event) => handleCardKeyDown(event, openSubject)}
    >
      <div className={bodyRowClass}>
        <div className={bodyTextColClass}>
          {Number(mergedSubject.prestigeLevel) >= 1 ? (
            <span className={badgeRowClass}>
              <SubjectPrestigeBadge
                level={mergedSubject.prestigeLevel}
                sparkPoints={mergedSubject.sparkPoints}
                sparkLevelMin={mergedSubject.sparkLevelMin}
                sparkNextLevelAt={mergedSubject.sparkNextLevelAt}
                qualifiedCommenters={mergedSubject.prestigeQualifiedCommenters}
              />
            </span>
          ) : null}
          <h3 className={titleClass}>{mergedSubject.title}</h3>
          {!mergedSubject.secretHidden && excerpt ? (
            <p className={excerptClass}>{excerpt}</p>
          ) : null}
          {!mergedSubject.secretHidden ? (
            <WritingProvenanceBadge
              {...mergedSubject}
              contentType="subject"
              contentId={mergedSubject.id}
            />
          ) : null}
          {attachmentLabel ? (
            <span className={attachmentChipClass}>
              <Icon icon="paperclip" />
              <span>{attachmentLabel}</span>
            </span>
          ) : null}
        </div>
        {thumbnail && !thumbFailed ? (
          <div className={thumbBoxClass}>
            <img
              src={thumbnail.src}
              alt={thumbnail.alt}
              loading="lazy"
              onError={() => setThumbFailed(true)}
            />
            {thumbnail.kind === 'video' ? (
              <span className={thumbVideoBadgeClass} aria-hidden="true">
                <Icon icon="play" />
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className={metaRowClass}>
        <span className={metaAuthorClass}>
          {mergedSubject.uploader?.username ? (
            <UsernameText user={mergedSubject.uploader} color="#475569" />
          ) : (
            'Community'
          )}
          {mergedSubject.timeStamp
            ? ` · ${timeSince(mergedSubject.timeStamp)}`
            : ''}
        </span>
        <span className={metaCountsClass}>
          {likeCount > 0 ? (
            <span className={metaCountItemClass}>
              <Icon icon="thumbs-up" /> {likeCount}
            </span>
          ) : null}
          <span className={metaCountItemClass}>
            <Icon icon="comment" /> {replyCount}
          </span>
        </span>
      </div>
    </article>
  );
}

export function FeaturedCommentCard({ item }: { item: any }) {
  const navigate = useNavigate();
  const viewerUserId = useKeyContext((v) => v.myState.userId);
  const contentState = useContentState({
    contentId: item.id,
    contentType: 'comment'
  });
  const comment = useMemo(
    () => mergeFeaturedContentState(item, contentState),
    [contentState, item]
  );

  const context = useMemo(() => getCommentContextTitle(comment), [comment]);
  const preview = useMemo(() => getFeaturedCommentPreview(comment), [comment]);
  const thumbnail = useMemo(
    () => getFeaturedThumbnail(comment, viewerUserId, thumbnailOptions),
    [comment, viewerUserId]
  );
  const attachmentLabel = useMemo(
    () => getFeaturedAttachmentLabel(comment, viewerUserId, thumbnailOptions),
    [comment, viewerUserId]
  );
  const [thumbFailed, setThumbFailed] = useState(false);
  useEffect(() => {
    setThumbFailed(false);
  }, [thumbnail?.src]);

  if (
    contentState.isDeleted ||
    contentState.notFound ||
    comment?.isDeleted ||
    comment?.notFound
  ) {
    return null;
  }

  const uploader = comment.uploader || {};
  const openComment = () => navigate(`/comments/${comment.id}`);

  return (
    <article
      className={featuredCardClass}
      data-testid="profile-featured-comment-card"
      tabIndex={0}
      onClick={(event) => {
        if (shouldSkipFeedCardNavigation(event)) return;
        openComment();
      }}
      onKeyDown={(event) => handleCardKeyDown(event, openComment)}
    >
      <div className={commentHeaderClass}>
        <ProfilePic
          style={{ width: '3.2rem', height: '3.2rem', flexShrink: 0 }}
          userId={uploader.id}
          profilePicUrl={uploader.profilePicUrl}
        />
        <div className={commentHeaderLinesClass}>
          <div className={commentAuthorLineClass}>
            {uploader.username ? (
              <UsernameText user={uploader} color="#0f172a" />
            ) : (
              <span>Member</span>
            )}
            {comment.timeStamp ? (
              <span>· {timeSince(comment.timeStamp)}</span>
            ) : null}
          </div>
          {context ? (
            <div className={commentContextClass} title={`Reply on ${context}`}>
              Reply on <strong>{context}</strong>
            </div>
          ) : null}
        </div>
      </div>

      {comment.secretHidden ? (
        <div className={commentBodyPushClass}>
          <SecretComment
            style={{
              width: '100%',
              fontSize: '13px',
              padding: '10px 12px',
              borderRadius: '8px',
              borderColor: '#cbd5e1',
              background: '#f8fafc',
              color: '#475569'
            }}
          />
        </div>
      ) : preview || attachmentLabel || (thumbnail && !thumbFailed) ? (
        <div className={`${bodyRowClass} ${commentBodyPushClass}`}>
          <div className={bodyTextColClass}>
            {preview ? <p className={commentQuoteClass}>{preview}</p> : null}
            {attachmentLabel ? (
              <span className={attachmentChipClass}>
                <Icon icon="paperclip" />
                <span>{attachmentLabel}</span>
              </span>
            ) : null}
          </div>
          {thumbnail && !thumbFailed ? (
            <div className={thumbBoxClass}>
              <img
                src={thumbnail.src}
                alt={thumbnail.alt}
                loading="lazy"
                onError={() => setThumbFailed(true)}
              />
              {thumbnail.kind === 'video' ? (
                <span className={thumbVideoBadgeClass} aria-hidden="true">
                  <Icon icon="play" />
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export default function FeaturedItemCard({ item }: { item: any }) {
  if (item?.contentType === 'comment') {
    return <FeaturedCommentCard item={item} />;
  }
  return <FeaturedSubjectCard item={item} />;
}
