import React, { useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import { TactileActionButton } from '~/components/ContentActions';
import ProfilePic from '~/components/ProfilePic';
import {
  embedMedia,
  embedMeta,
  embedRadius
} from '~/components/embedCardStyles';
import { Color } from '~/constants/css';
import { cloudFrontURL } from '~/constants/defaultValues';
import { useAppContext, useHomeContext, useKeyContext } from '~/contexts';
import { secondLookPostKey } from '~/contexts/Home/earnCache';
import { buildAttachmentUrl } from '~/helpers/attachmentHelpers';
import {
  getFileInfoFromFileName,
  getPlainPreviewText
} from '~/helpers/stringHelpers';
import {
  getMarkdownImageEmbedPreview,
  shouldAttemptMarkdownImagePreview
} from '../../Stories/FeedCard/helpers/sizing';
import { getHomeFeedContentPath } from '../../Stories/FeedCard/helpers/navigation';

export default function CommunityCard({
  section,
  loading,
  failed,
  retry,
  fullList = false,
  children
}: {
  section: 'subject' | 'secondLook';
  loading?: boolean;
  failed?: boolean;
  retry?: () => void;
  fullList?: boolean;
  children?: React.ReactNode;
}) {
  const viewerId = useKeyContext((v) => v.myState.userId);
  const signIn = useAppContext((v) => v.user.actions.onOpenSigninModal);
  const setSection = useHomeContext(
    (v) => v.actions.onSetTopMenuSectionSection
  );
  const subject = section === 'subject';
  const title = subject ? 'Answer Subjects' : 'Worth recommending?';
  return (
    <article className={cardClass} aria-label={title}>
      <header>
        <h3>{title}</h3>
        {viewerId && !fullList ? (
          <button
            type="button"
            className={linkClass}
            onClick={() => setSection(section)}
          >
            See all →
          </button>
        ) : null}
      </header>
      {!viewerId ? (
        <div className={stateClass}>
          <TactileActionButton onClick={() => signIn()}>
            {subject ? 'Sign in to reply' : 'Sign in to recommend'}
          </TactileActionButton>
        </div>
      ) : children ? (
        <div className={itemClass}>{children}</div>
      ) : failed ? null : loading ? (
        <div
          className={skeletonClass}
          role="status"
          aria-label={`Loading ${title}`}
        >
          <span />
          <span />
          <span />
        </div>
      ) : (
        <div className={stateClass}>
          <strong>All caught up</strong>
          <Link className={linkClass} to={subject ? '/subjects' : '/explore'}>
            {subject ? 'Browse Subjects' : 'Explore'} →
          </Link>
        </div>
      )}
      {failed && (
        <div role="alert" className={errorClass}>
          {children ? 'Couldn’t refresh.' : 'Couldn’t load this list.'}
          <button type="button" className={linkClass} onClick={retry}>
            Try again
          </button>
        </div>
      )}
    </article>
  );
}

export function CommunityItem({
  post,
  context,
  busy,
  fullList = false,
  children,
  section
}: {
  section: 'subject' | 'secondLook';
  post: any;
  context: string;
  busy?: boolean;
  fullList?: boolean;
  children?: React.ReactNode;
}) {
  const viewerId = useKeyContext((v) => v.myState.userId);
  const update = useHomeContext((v) => v.actions.onUpdateEarnCommunity);
  const saveSkip = useAppContext((v) => v.requestHelpers.skipEarnPreview);
  const [skipping, setSkipping] = useState(false);
  const [skipFailed, setSkipFailed] = useState(false);
  const [broken, setBroken] = useState('');
  const author = post.uploader;
  const title = getPlainPreviewText(post.title || post.topic || post.question);
  const source =
    [post.content, post.description, post.story].find(
      (value) => typeof value === 'string' && value.trim()
    ) || '';
  const body = getPlainPreviewText(source);
  const image = previewImage(post, source);
  const path = getHomeFeedContentPath({
    contentType: post.contentType,
    contentId: post.id,
    rootType: post.rootType
  });

  async function handleNext() {
    if (busy || skipping) return;
    setSkipping(true);
    setSkipFailed(false);
    try {
      const saved = await saveSkip({
        expectedUserId: viewerId,
        section,
        contentType: post.contentType,
        contentId: Number(post.id)
      });
      if (
        saved?.section !== section ||
        saved.contentType !== post.contentType ||
        saved.contentId !== Number(post.id)
      ) throw new Error('Unconfirmed skip');
      update({ viewerId, skip: { section, key: secondLookPostKey(post) } });
    } catch {
      setSkipFailed(true);
    } finally {
      setSkipping(false);
    }
  }

  return (
    <>
      <div className={authorClass}>
        <ProfilePic
          size={36}
          userId={author.id}
          profilePicUrl={author.profilePicUrl}
        />
        <div>
          <strong>
            <UsernameText plain user={author} />
          </strong>
          <span className={section === 'subject' ? chipClass : undefined}>
            {context}
          </span>
        </div>
        {!fullList && (
          <TactileActionButton
            variant="subtle"
            disabled={busy || skipping}
            onClick={handleNext}
          >
            Next →
          </TactileActionButton>
        )}
      </div>
      <Link className={postClass} to={path}>
        {title && <strong>{title}</strong>}
        <span>
          {image && broken !== image && (
            <img
              src={image}
              alt=""
              loading="lazy"
              onError={() => setBroken(image)}
            />
          )}
          {body && <span>{body}</span>}
          {!body && !title && <strong>{post.fileName || 'Open post'}</strong>}
        </span>
      </Link>
      {skipFailed && (
        <div role="alert" className={errorClass}>
          Couldn’t skip this post. Try Next again.
        </div>
      )}
      {children && (
        <div style={{ display: 'contents' }} inert={skipping}>
          {children}
        </div>
      )}
    </>
  );
}

function previewImage(post: any, source: string) {
  if (post.thumbUrl || post.thumbnailUrl)
    return post.thumbUrl || post.thumbnailUrl;
  if (post.picturePath) return `${cloudFrontURL}/${post.picturePath}`;
  if (
    post.filePath &&
    getFileInfoFromFileName(post.fileName).fileType === 'image'
  ) {
    return buildAttachmentUrl(post);
  }
  const embed = getMarkdownImageEmbedPreview(source);
  return shouldAttemptMarkdownImagePreview(embed) ? embed?.src : undefined;
}

const cardClass = css`
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 8px 14px 15px;
  gap: 12px;
  border-radius: 12px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, white);
  color: var(--tw-ink, ${Color.darkBlueGray()});
  box-shadow: 0 2px 0 ${Color.blueGray(0.08)};
  && .tw-tactile-btn {
    min-height: 36px;
  }
  > header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    padding-bottom: 6px;
    border-bottom: 1px solid var(--tw-line, #e2e8f0);
    h3 {
      margin: 0;
      font-size: max(1.6rem, 16px);
      line-height: 1.25;
      letter-spacing: -0.02em;
      font-weight: 800;
    }
  }
`;

const linkClass = css`
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--tw-accent-ink, ${Color.darkerOceanBlue()});
  font: inherit;
  font-weight: 650;
  font-size: max(1.25rem, 12.5px);
  white-space: nowrap;
  cursor: pointer;
  text-decoration: none;
  padding: 0 2px;
  &:hover {
    text-decoration: underline;
  }
`;

const itemClass = css`
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
  min-width: 0;
`;

const chipClass = css`
  background: ${Color.logoBlue(0.09)};
  padding: 2px 6px;
  width: fit-content;
  border-radius: 6px;
  &&& {
    color: ${Color.darkerOceanBlue()};
  }
`;

const authorClass = css`
  display: flex;
  gap: 8px;
  align-items: center;
  > div:nth-child(2) {
    flex: 1;
    min-width: 0;
    strong,
    span {
      display: block;
      overflow-wrap: anywhere;
    }
    strong {
      font-size: max(1.4rem, 14px);
    }
    span {
      ${embedMeta}
    }
  }
`;

const postClass = css`
  display: block;
  text-decoration: none;
  color: inherit;
  overflow-wrap: anywhere;
  margin-bottom: auto;
  &:focus-visible {
    border-radius: 4px;
  }
  > strong,
  > span > span {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    overflow: hidden;
  }
  > strong {
    font-size: max(1.6rem, 16px);
    line-height: 1.32;
    -webkit-line-clamp: 2;
  }
  > span {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    font-size: max(1.4rem, 14px);
    line-height: 1.45;
    color: ${Color.blueGray()};
    &:not(:first-child):not(:empty) {
      margin-top: 5px;
    }
  }
  img {
    ${embedMedia}
    width: 30%;
    height: 60px;
    flex-shrink: 0;
    order: 1;
    margin-left: auto;
  }
  &:hover,
  &:hover > span {
    color: var(--tw-accent-ink, ${Color.blue()});
  }
`;

export const errorClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  color: var(--tw-muted, ${Color.blueGray()});
  font-size: max(1.3rem, 13px);
`;

const stateClass = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 105px;
  flex: 1;
  font-size: max(1.5rem, 15px);
`;

const skeletonClass = css`
  display: grid;
  align-content: center;
  min-height: 162px;
  gap: 14px;
  span {
    background: var(--tw-well-hover, #f1f5f9);
    border-radius: ${embedRadius};
    height: 32px;
    &:first-child {
      width: 64%;
    }
    &:nth-child(2) {
      height: 54px;
    }
  }
`;
