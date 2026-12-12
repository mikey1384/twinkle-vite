import { canHover } from '~/styles/hover';
import React, { useEffect, useCallback, useRef, useState } from 'react';
import WritingProvenanceBadge from '~/components/WritingProvenanceBadge';
import UsernameText from '~/components/Texts/UsernameText';
import { Link } from 'react-router-dom';
import FullTextReveal from '~/components/Texts/FullTextRevealFromOuterLayer';
import ErrorBoundary from '~/components/ErrorBoundary';
import VideoThumbImage from '~/components/VideoThumbImage';
import Icon from '~/components/Icon';
import { borderRadius } from '~/constants/css';
import { css } from '@emotion/css';
import { mobileFullTextRevealShowDuration } from '~/constants/defaultValues';
import { textIsOverflown } from '~/helpers';
import { useContentState } from '~/helpers/hooks';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
const addedByLabel = 'Added by';

export default function VideoThumb({
  className,
  onClick,
  showMetadata = true,
  style,
  to,
  user,
  video
}: {
  className?: string;
  onClick?: (event: React.MouseEvent<HTMLDivElement>) => void;
  showMetadata?: boolean;
  style?: React.CSSProperties;
  to: string;
  user: any;
  video: any;
}) {
  const { getColor: getLinkColor } = useRoleColor('link', {
    fallback: 'blue'
  });
  const { getColor: getUserLinkColor } = useRoleColor('userLink', {
    fallback: 'logoBlue'
  });
  const likeCount = video.likeCount ?? video.likes?.length ?? 0;
  const linkColor = getLinkColor();
  const userLinkColor = getUserLinkColor();
  const current = useContentState({
    contentType: 'video',
    contentId: video.id
  });
  const { isDeleted } = current;
  const latest = Number(current.editedAt) >= Number(video.editedAt || 0) && current.editedAt
    ? current
    : video;
  const title = latest.title ?? video.title;
  const [titleContext, setTitleContext] = useState(null);
  const ThumbLabelRef: React.RefObject<any> = useRef(null);
  const ThumbLabelContainerRef: React.RefObject<any> = useRef(null);
  const showFullTitle = useCallback(() => {
    if (textIsOverflown(ThumbLabelRef.current)) {
      const parentElementDimensions =
        ThumbLabelContainerRef.current?.getBoundingClientRect?.() || {
          x: 0,
          y: 0,
          width: 0,
          height: 0
        };
      setTitleContext(parentElementDimensions);
    }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    if (titleContext && !canHover()) {
      timer = setTimeout(() => {
        setTitleContext(null);
      }, mobileFullTextRevealShowDuration);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [titleContext]);

  return (
    <ErrorBoundary componentPath="VideoThumb" style={style}>
      {!isDeleted ? (
        <div
          className={`${className || ''} ${css`
            display: flex;
            width: 100%;
            flex-direction: column;
            align-items: stretch;
            position: relative;
            font-size: 1.5rem;
            gap: 0.6rem;
            box-shadow: none;
            background: transparent;
            p {
              font-weight: 700;
            }
          `}`}
          data-feed-card-interactive={onClick ? 'true' : undefined}
          onClick={onClick}
        >
          <ErrorBoundary componentPath="VideoThumb/ImageContainer">
            <div
              style={{
                width: '100%',
                overflow: 'hidden',
                borderRadius
              }}
            >
              <Link to={`/${to}`}>
                <VideoThumbImage
                  videoId={video.id}
                  rewardLevel={video.rewardLevel}
                  src={`https://img.youtube.com/vi/${latest.content ?? video.content}/mqdefault.jpg`}
                />
              </Link>
            </div>
          </ErrorBoundary>
          <ErrorBoundary componentPath="VideoThumb.InfoContainer">
            <div
              style={{
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.4rem'
              }}
            >
              <ErrorBoundary componentPath="VideoThumb/TitleContainer">
                <div
                  onMouseOver={showFullTitle}
                  onClick={() => {
                    if (!canHover()) showFullTitle();
                  }}
                  onMouseLeave={() => setTitleContext(null)}
                  ref={ThumbLabelContainerRef}
                  style={{ width: '100%' }}
                >
                  <p
                    ref={ThumbLabelRef}
                    style={{
                      whiteSpace: 'nowrap',
                      textOverflow: 'ellipsis',
                      overflow: 'hidden',
                      lineHeight: 'normal'
                    }}
                  >
                    <Link
                      style={{
                        display: 'inline',
                        color: video.byUser ? userLinkColor : linkColor
                      }}
                      to={`/${to}`}
                    >
                      {title}
                    </Link>
                  </p>
                  {titleContext && (
                    <FullTextReveal
                      textContext={titleContext}
                      text={title}
                      style={{ fontSize: '1.3rem' }}
                    />
                  )}
                </div>
              </ErrorBoundary>
              {showMetadata ? (
                <ErrorBoundary componentPath="VideoThumb/MetadataContainer">
                  <div
                    style={{
                      width: '100%',
                      fontSize: '1.2rem',
                      overflowX: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    <div style={{ display: 'inline' }}>
                      {addedByLabel} <UsernameText user={user} />
                    </div>
                    <WritingProvenanceBadge
                      editedAt={latest.editedAt}
                      isAiPolished={latest.isAiPolished}
                    />
                    {likeCount > 0 && (
                      <div style={{ marginTop: '0.4rem' }}>
                        <Icon icon="thumbs-up" />
                        &nbsp;&times;&nbsp;
                        {likeCount}
                      </div>
                    )}
                  </div>
                </ErrorBoundary>
              ) : null}
            </div>
          </ErrorBoundary>
        </div>
      ) : null}
    </ErrorBoundary>
  );
}
