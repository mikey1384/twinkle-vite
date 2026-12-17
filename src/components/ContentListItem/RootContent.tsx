import {
  embedCard,
  embedMedia,
  embedMeta,
  embedTitle,
  joinedEmbedCard
} from '~/components/embedCardStyles';
import React, { useMemo } from 'react';
import VideoThumbImage from '~/components/VideoThumbImage';
import Embedly from '~/components/Embedly';
import { LINK_PREVIEW_FALLBACK_IMAGE } from '~/components/LinkPreviewImage';
import ContentFileViewer from '~/components/ContentFileViewer';
import Thumbnail from '../Thumbnail';
import VideoThumbnail from './VideoThumbnail';
import ContentDetails from './ContentDetails';
import { getFileInfoFromFileName } from '~/helpers/stringHelpers';
import { shouldSkipFeedCardNavigation } from '~/containers/Home/Stories/FeedCard/helpers/navigation';
import {
  Color,
  mobileMaxWidth,
  desktopMinWidth,
  borderRadius
} from '~/constants/css';
import { useThemedCardVars } from '~/theme/hooks/useThemedCardVars';
import { css } from '@emotion/css';

function setAlphaExact(rgba: string, a: number) {
  const m = rgba.match(
    /rgba\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/i
  );
  if (!m) return rgba;
  const [_, r, g, b] = m;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, a))})`;
}

const rootContentCSS = css`
  display: grid;
  height: 100%;
  background: #fff;
  grid-template-columns: minmax(0, 4fr) minmax(min-content, 1.5fr);
  grid-template-rows: 2fr 2fr 1fr;
  grid-template-areas:
    'title thumb'
    'description thumb'
    'description thumb';
  align-items: start;
  gap: 0.7rem;
  padding: 1rem;
  cursor: pointer;
  border-radius: ${borderRadius};

  > .title {
    grid-area: title;
    min-width: 0;
    font-weight: bold !important;
    margin-bottom: 0.5rem;
    > p {
      font-size: 2.2rem;
      margin: 0;
      overflow: hidden;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 1;
      display: -moz-box;
      -moz-box-orient: vertical;
      -moz-line-clamp: 1;
      display: box;
      box-orient: vertical;
      line-clamp: 1;
      text-overflow: ellipsis;
      word-wrap: break-word;
      overflow-wrap: break-word;
      word-break: break-word;
      line-height: 1.5;
      max-height: 3.3rem;
      @media (max-width: ${mobileMaxWidth}) {
        font-size: 1.8rem;
        max-height: 2.7rem;
      }
    }
    > small {
      font-size: 1.3rem;
      display: block;
      margin-top: 0;
      line-height: 1.3;
      @media (max-width: ${mobileMaxWidth}) {
        font-size: 1.1rem;
      }
    }

    @media (max-width: ${mobileMaxWidth}) {
      margin-bottom: 0.3rem;
    }
  }

  > .thumb {
    position: relative;
    height: 100%;
    min-width: 0;
    grid-area: thumb;
    display: flex;
    justify-content: end;
    align-items: center;
    > img {
      max-height: 100%;
      object-fit: contain;
    }
  }

  > .description {
    grid-area: description;
    min-width: 0;
    font-size: 1.1rem;
    color: ${Color.black()};
    transition: color 1s;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    display: -moz-box;
    -moz-box-orient: vertical;
    display: box;
    box-orient: vertical;
    -webkit-line-clamp: 5;
    -moz-line-clamp: 5;
    line-clamp: 5;
    word-wrap: break-word;
    overflow-wrap: anywhere;
    text-overflow: ellipsis;
    @media (max-width: ${mobileMaxWidth}) {
      font-size: 1.1rem;
    }
  }

  transition: border-color 0.18s ease;

  &.no-thumb {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      'title'
      'description'
      'description';
  }

  &.is-video {
    grid-template-columns: minmax(min-content, 1fr) repeat(5, minmax(0, 1fr));
    grid-template-areas:
      'thumb thumb title title title title'
      'thumb thumb description description description description'
      'thumb thumb description description description description';
    > .thumb {
      justify-content: start;
    }
  }

  &.is-build {
    position: relative;
    min-height: 17rem;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 1fr;
    grid-template-areas: 'buildDetails';
    align-items: stretch;
    align-content: start;
    gap: 0.9rem 1.5rem;
    padding: 1.25rem;
    overflow: hidden;
    border-color: var(--build-card-border, rgba(71, 126, 235, 0.32));
    background: var(--build-card-bg, #fff);
    box-shadow: none;
    .build-details {
      grid-area: buildDetails;
      position: relative;
      z-index: 1;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: flex-start;
      gap: 0.75rem;
      min-width: 0;
      width: 100%;
    }
    .title {
      position: relative;
      z-index: 1;
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
      margin-bottom: 0;
      > p {
        font-size: 2.45rem;
        line-height: 1.14;
        max-height: 5.7rem;
        -webkit-line-clamp: 2;
        -moz-line-clamp: 2;
        line-clamp: 2;
      }
      > small {
        color: ${Color.darkGray(0.68)};
        font-size: 1.25rem;
        font-weight: 700;
      }
    }
    .build-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      align-self: flex-start;
      padding: 0.45rem 0.8rem;
      border: 1px solid ${Color.logoBlue(0.2)};
      border-radius: 999px;
      background: ${Color.logoBlue(0.12)};
      color: ${Color.logoBlue()};
      font-size: 1.15rem;
      font-weight: 800;
      line-height: 1;
      text-transform: uppercase;
      letter-spacing: 0;
    }
    .build-collaborator-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.38rem 0.7rem;
      border: 1px solid rgba(34, 197, 94, 0.28);
      border-radius: 999px;
      background: rgba(34, 197, 94, 0.12);
      color: #15803d;
      font-size: 1.1rem;
      font-weight: 800;
      line-height: 1;
      white-space: nowrap;
    }
    .build-status-row {
      position: relative;
      z-index: 1;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.45rem;
      min-width: 0;
    }
    .build-open-source-badge {
      border-color: rgba(59, 130, 246, 0.32);
      background: rgba(59, 130, 246, 0.12);
      color: #1d4ed8;
    }
    .build-fork-badge {
      border-color: rgba(147, 51, 234, 0.36);
      background: rgba(147, 51, 234, 0.14);
      color: #6b21a8;
    }
    .build-fork-count-badge {
      border-color: rgba(192, 38, 211, 0.34);
      background: rgba(192, 38, 211, 0.12);
      color: #a21caf;
    }
    .build-visit-count-badge {
      border-color: rgba(100, 116, 139, 0.28);
      background: rgba(100, 116, 139, 0.12);
      color: #334155;
    }
    .description {
      position: relative;
      z-index: 1;
      align-self: start;
      color: ${Color.darkGray(0.88)};
      font-size: 1.22rem;
      line-height: 1.5;
      -webkit-line-clamp: 3;
      -moz-line-clamp: 3;
      line-clamp: 3;
    }
    .build-action-row {
      position: relative;
      z-index: 1;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.55rem;
      min-width: 0;
    }
    .build-action-error {
      position: relative;
      z-index: 1;
      color: #be123c;
      font-size: 1.1rem;
      font-weight: 800;
      line-height: 1.3;
    }
    .build-card-action {
      position: relative;
      z-index: 1;
      appearance: none;
      border: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.55rem;
      align-self: start;
      justify-self: start;
      min-height: 3.4rem;
      padding: 0.7rem 1rem;
      border-radius: 0.8rem;
      background: var(--build-card-accent, ${Color.logoBlue()});
      color: #fff;
      font-size: 1.25rem;
      font-weight: 800;
      font-family: inherit;
      line-height: 1;
      text-decoration: none;
      cursor: pointer;
      white-space: nowrap;
    }
    .build-card-action.open-app {
      background: var(--build-open-app-accent, var(--build-card-accent, ${Color.logoBlue()}));
    }
    .build-card-action.open-app:hover:not(:disabled) {
      background: var(
        --build-open-app-hover-accent,
        var(--build-open-app-accent, var(--build-card-accent, ${Color.logoBlue()}))
      );
    }
    .build-card-action:disabled {
      opacity: 0.68;
      cursor: default;
    }
    .build-card-action.fork {
      border: 1px solid rgba(147, 51, 234, 0.32);
      background: rgba(147, 51, 234, 0.14);
      color: #6b21a8;
    }
    .build-card-action.collaboration {
      border: 1px solid rgba(236, 72, 153, 0.34);
      background: rgba(236, 72, 153, 0.14);
      color: #be185d;
    }
    .build-card-action.workspace {
      border: 1px solid ${Color.logoBlue(0.3)};
      background: ${Color.logoBlue(0.12)};
      color: ${Color.logoBlue()};
    }
    .thumb.build-thumb {
      justify-content: stretch;
      align-items: stretch;
      min-height: 14rem;
      border: 1px solid var(--build-card-border, rgba(20, 35, 60, 0.14));
      border-radius: 0.9rem;
      overflow: hidden;
      background: #101828;
      > img {
        width: 100%;
        height: 100%;
        max-height: none;
        object-fit: cover;
      }
    }
    .build-thumb-toolbar {
      position: absolute;
      left: 0;
      right: 0;
      top: 0;
      z-index: 1;
      display: flex;
      align-items: center;
      gap: 0.36rem;
      height: 1.8rem;
      padding: 0 0.7rem;
      background: rgba(255, 255, 255, 0.88);
      span {
        width: 0.48rem;
        height: 0.48rem;
        border-radius: 50%;
        background: rgba(50, 65, 90, 0.42);
      }
    }
    .build-thumb-label {
      position: absolute;
      right: 0.75rem;
      bottom: 0.75rem;
      z-index: 1;
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.45rem 0.7rem;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.72);
      color: #fff;
      font-size: 1.1rem;
      font-weight: 800;
    }
    &.no-thumb {
      grid-template-columns: minmax(0, 1fr);
      grid-template-areas: 'buildDetails';
    }
    &.selected {
      box-shadow: none;
    }
  }

  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: minmax(0, 6fr) minmax(0, 3fr);
    &.is-video {
      grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
      grid-template-rows: 1fr 2fr;
      grid-template-areas:
        'thumb title'
        'thumb description'
        'thumb description';
    }
    &.is-build {
      min-height: 10.5rem;
      grid-template-columns: minmax(0, 1fr);
      grid-template-areas: 'buildDetails';
      gap: 0.75rem;
      padding: 0.9rem 1rem;
      .build-details {
        gap: 0.5rem;
        width: 100%;
      }
      .title > p {
        font-size: 1.55rem;
        line-height: 1.16;
        max-height: 3.6rem;
      }
      .title > small {
        font-size: 1.1rem;
      }
      .build-badge {
        gap: 0.35rem;
        padding: 0.32rem 0.55rem;
        font-size: 1.1rem;
      }
      .build-collaborator-badge {
        gap: 0.3rem;
        padding: 0.3rem 0.5rem;
        font-size: 1.1rem;
      }
      .build-status-row {
        gap: 0.35rem;
      }
      .description {
        font-size: 1.1rem;
        line-height: 1.35;
        -webkit-line-clamp: 2;
        -moz-line-clamp: 2;
        line-clamp: 2;
      }
      .build-action-row {
        gap: 0.4rem;
      }
      .build-action-error {
        font-size: 1.1rem;
      }
      .build-card-action {
        min-height: 2.35rem;
        padding: 0.45rem 0.7rem;
        border-radius: 0.65rem;
        font-size: 1.1rem;
      }
      .thumb.build-thumb {
        min-height: 8.5rem;
        border-radius: 0.7rem;
      }
      .build-thumb-toolbar {
        height: 1.35rem;
        padding: 0 0.5rem;
        gap: 0.25rem;
        span {
          width: 0.36rem;
          height: 0.36rem;
        }
      }
      .build-thumb-label {
        right: 0.5rem;
        bottom: 0.5rem;
        gap: 0.3rem;
        padding: 0.34rem 0.5rem;
        font-size: 1.1rem;
      }
      &.no-thumb {
        grid-template-areas: 'buildDetails';
      }
    }
  }
  @media (min-width: ${desktopMinWidth}) {
    &:hover {
      > .title {
        color: ${Color.black()};
      }
    }
  }
`;

export default function RootContent({
  actualTitle,
  actualDescription,
  content,
  collaboratorCount,
  collaborationMode,
  contentType,
  contentId,
  createdAt,
  description,
  fileName,
  filePath,
  fileSize,
  forkCount,
  favoritedAt,
  embedMode,
  isListening,
  isFavorited,
  isPublic,
  navigate,
  onClick,
  onOpen,
  prestigeLevel,
  prestigeQualifiedCommenters,
  sparkPoints,
  sparkLevelMin,
  sparkNextLevelAt,
  question,
  rewardLevel,
  rootContent,
  rootRewardLevel,
  rootId,
  rootType,
  selected,
  selectable,
  siteUrl,
  story,
  thumbUrl,
  title,
  topic,
  updatedAt,
  uploader,
  viewCount,
  publishedAt,
  sourceBuildId,
  contributionStatus,
  rootBuildSourceBuildId,
  buildUserId,
  userId,
  itemSelectedColor,
  itemSelectedOpacity
}: {
  actualTitle?: string;
  actualDescription?: string;
  collaboratorCount?: number;
  collaborationMode?: 'private' | 'contribution' | 'open_source' | null;
  content: string;
  contentType: string;
  contentId: number;
  createdAt?: number | null;
  description: string;
  embedMode?: 'inline' | 'joined';
  fileName?: string;
  filePath?: string;
  fileSize?: number;
  forkCount?: number;
  favoritedAt?: number | null;
  innerStyle?: React.CSSProperties;
  isListening?: boolean;
  isFavorited?: boolean;
  isPublic?: number | boolean | null;
  modalOverModal?: boolean;
  navigate: (path: string) => void;
  onClick?: () => void;
  onOpen?: () => void;
  // a subject's earned Spark (Lv.1–100), shown beside its title
  prestigeLevel?: number;
  prestigeQualifiedCommenters?: number;
  sparkPoints?: number;
  sparkLevelMin?: number;
  sparkNextLevelAt?: number | null;
  question?: string;
  rewardLevel: number;
  rootContent?: any;
  rootRewardLevel?: number;
  rootId?: number;
  rootType?: string;
  selected?: boolean;
  selectable?: boolean;
  siteUrl?: string;
  story?: string;
  thumbUrl?: string;
  title: string;
  topic?: string;
  updatedAt?: number | null;
  uploader: { id: number; username: string; profileTheme?: string | null };
  viewCount?: number;
  publishedAt?: number | null;
  sourceBuildId?: number | null;
  contributionStatus?: string | null;
  rootBuildSourceBuildId?: number | null;
  buildUserId?: number | null;
  userId?: number;
  itemSelectedColor?: string;
  itemSelectedOpacity?: number;
}) {
  const { cardVars } = useThemedCardVars({ role: 'sectionPanel' });
  const {
    accentColor: buildAccentColor,
    borderColor: buildBorderColor
  } = useThemedCardVars({
    role: 'sectionPanel',
    themeName: uploader?.profileTheme || undefined
  });
  const buildOpenAppAccentColor =
    uploader?.profileTheme === 'gold' ? Color.logoBlue() : buildAccentColor;
  const buildOpenAppHoverAccentColor =
    uploader?.profileTheme === 'gold' ? Color.darkBlue() : buildAccentColor;

  const buildCardVars = useMemo(
    () =>
      ({
        ['--build-card-accent' as const]: buildAccentColor,
        ['--build-card-border' as const]: buildBorderColor,
        ['--build-card-tint' as const]: setAlphaExact(buildAccentColor, 0.1),
        ['--build-open-app-accent' as const]: buildOpenAppAccentColor,
        ['--build-open-app-hover-accent' as const]:
          buildOpenAppHoverAccentColor,
        ['--build-card-bg' as const]: '#fff'
      } as React.CSSProperties),
    [
      buildAccentColor,
      buildBorderColor,
      buildOpenAppAccentColor,
      buildOpenAppHoverAccentColor
    ]
  );

  const selectedBorder = useMemo(() => {
    if (!itemSelectedColor) return 'var(--ui-border-strong)';
    const colorFn = (Color as any)[itemSelectedColor];
    if (typeof colorFn === 'function') {
      const borderOpacity =
        itemSelectedOpacity !== undefined
          ? Math.min(1, itemSelectedOpacity + 0.1)
          : 0.32;
      return colorFn(borderOpacity);
    }
    return itemSelectedColor;
  }, [itemSelectedColor, itemSelectedOpacity]);

  const cardThemeCSS = css`
    border-radius: ${borderRadius};
    border: 1px solid var(--ui-border);
    background: #fff;
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
    @media (max-width: ${mobileMaxWidth}) {
      border: none;
      border-radius: 0;
      box-shadow: none;
      &.selected {
        /* Ensure selection is visible on mobile where border is otherwise removed */
        border: 2px solid ${selectedBorder};
        box-shadow: inset 0 0 0 2px ${selectedBorder};
      }
    }
    @media (min-width: ${desktopMinWidth}) {
      &:hover {
        border-color: var(--ui-border-strong);
      }
    }
    &.selected {
      border-color: ${selectedBorder};
      border-width: 2px;
      box-shadow: inset 0 0 0 2px ${selectedBorder};
    }
    &.is-build.selected {
      box-shadow: none;
    }
    &:not(.embedded) .title > .subject-author {
      font-size: 1.3rem;
    }
    &:not(.embedded) .title > :is(.subject-author, .video-author) {
      color: ${Color.gray()};
    }
    &.embedded {
      ${embedMode === 'joined' ? joinedEmbedCard : embedCard}
      height: auto;
      &.is-build {
        min-height: 0;
      }
      &:not(.is-build) {
        grid-template-rows: auto auto auto;
        align-content: center;
        row-gap: 0.4rem;
        > .title {
          min-width: 0;
          margin-bottom: 0;
        }
        > .title > p {
          ${embedTitle}
          max-height: none;
          -webkit-line-clamp: 2;
          line-clamp: 2;
        }
        > .title > small {
          ${embedMeta}
        }
        > .description,
        > .joined-description {
          font-size: max(1.4rem, 14px);
          line-height: 1.4;
          color: var(--tw-body, #334155);
        }
        > .joined-description {
          grid-area: description;
          min-width: 0;
        }
        > .thumb {
          ${embedMedia}
          overflow: hidden;
          min-height: 9rem;
          max-height: 18rem;
        }
      }
      &:not(.no-thumb):not(.is-build) {
        grid-template-columns: minmax(0, 1fr) minmax(8rem, 32%);
        &.is-video {
          grid-template-columns: minmax(8rem, 36%) minmax(0, 1fr);
          grid-template-areas:
            'thumb title'
            'thumb description'
            'thumb description';
        }
        /* A second card needs its own row, especially on a phone. Keep
           text-only descriptions beside the thumbnail as before. */
        &:has(> .joined-description .rich-text-embedded-component) {
          grid-template-rows: auto auto;
          grid-template-areas:
            'title thumb'
            'description description';
          > .title {
            align-self: center;
          }
          &.is-video {
            grid-template-areas:
              'thumb title'
              'description description';
          }
        }
      }
    }
  `;

  const { fileType } = useMemo(
    () => getFileInfoFromFileName(fileName || ''),
    [fileName]
  );

  const hasThumb = useMemo(() => {
    return (
      (contentType === 'subject' && rootId) ||
      (filePath && userId) ||
      contentType === 'video' ||
      ((contentType === 'mission' || contentType === 'dailyReflection') &&
        !!thumbUrl)
    );
  }, [contentType, filePath, rootId, thumbUrl, userId]);

  return (
    <div
      onClick={handleClick}
      className={`${rootContentCSS} ${cardThemeCSS} ${
        selected ? 'selected ' : ''
      }${contentType === 'video' ? 'is-video' : ''}${
        contentType === 'build' ? ' is-build' : ''
      }${hasThumb ? '' : ' no-thumb'}${
        embedMode ? ' embedded' : ''
      }`}
      style={{
        ...cardVars,
        ...(contentType === 'build' ? buildCardVars : null)
      }}
    >
      <ContentDetails
        joined={embedMode === 'joined'}
        collaboratorCount={collaboratorCount}
        collaborationMode={collaborationMode}
        createdAt={createdAt}
        isListening={isListening}
        contentType={contentType}
        description={description}
        prestigeLevel={prestigeLevel}
        prestigeQualifiedCommenters={prestigeQualifiedCommenters}
        sparkPoints={sparkPoints}
        sparkLevelMin={sparkLevelMin}
        sparkNextLevelAt={sparkNextLevelAt}
          forkCount={forkCount}
          favoritedAt={favoritedAt}
          isFavorited={isFavorited}
          isPublic={isPublic}
        question={question}
        story={story}
        topic={topic}
        title={title}
        uploader={uploader}
        updatedAt={updatedAt}
        viewCount={viewCount}
        publishedAt={publishedAt}
        sourceBuildId={sourceBuildId}
        contributionStatus={contributionStatus}
        rootBuildSourceBuildId={rootBuildSourceBuildId}
        buildUserId={buildUserId}
        buildCardEmbedded={contentType === 'build'}
        contentId={contentId}
        thumbUrl={thumbUrl}
        actualTitle={actualTitle}
        actualDescription={actualDescription}
        siteUrl={siteUrl}
      />
      {contentType === 'video' && (
        <VideoThumbnail
          className="thumb"
          content={content}
          contentId={contentId}
          rewardLevel={rewardLevel}
        />
      )}
      {(contentType === 'mission' || contentType === 'dailyReflection') &&
        thumbUrl && (
        <Thumbnail
          className="thumb"
          thumbUrl={thumbUrl}
          playButtonShown={false}
        />
      )}
      {contentType === 'subject' && rootId && (
        <>
          {rootType === 'video' && (
            <VideoThumbImage
              className="thumb"
              rewardLevel={rootRewardLevel}
              videoId={rootId}
              noPaddingBottom
              src={`https://img.youtube.com/vi/${rootContent?.content}/mqdefault.jpg`}
            />
          )}
          {rootType === 'url' && (
            <Embedly
              className="thumb"
              imageOnly
              noLink
              contentId={rootId}
              defaultThumbUrl={
                rootContent?.thumbUrl || LINK_PREVIEW_FALLBACK_IMAGE
              }
            />
          )}
        </>
      )}
      {filePath && userId && (
        <>
          {fileType === 'image' || (fileType === 'video' && thumbUrl) ? (
            <Thumbnail
              className="thumb"
              contentType={contentType}
              filePath={filePath}
              fileName={fileName}
              thumbUrl={thumbUrl}
            />
          ) : (
            <ContentFileViewer
              className="thumb"
              contentId={contentId}
              contentType={contentType}
              fileName={fileName}
              filePath={filePath}
              fileSize={fileSize}
              thumbUrl={thumbUrl}
              videoHeight="100%"
              isThumb
            />
          )}
        </>
      )}
    </div>
  );

  function handleClick(event: React.MouseEvent<HTMLDivElement>) {
    // Leave links, expand controls, portaled dialogs and nested cards to
    // their own handlers. The title, prose and card still open the parent.
    if (
      embedMode === 'joined' &&
      (shouldSkipFeedCardNavigation(event) ||
        (event.target instanceof Element &&
          event.target.closest('.joined-description .rich-text-embedded-component')))
    ) return;
    if (onClick) {
      return onClick();
    }
    if (selectable) return;
    onOpen?.();
    navigate(
      `/${
        contentType === 'url'
          ? 'link'
          : contentType === 'aiStory'
            ? 'ai-storie'
            : contentType === 'dailyReflection'
              ? 'daily-reflection'
              : contentType === 'build'
                ? 'app'
              : contentType
      }${contentType === 'build' ? '' : 's'}/${contentId}`
    );
  }
}
