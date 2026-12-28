import { embedCard } from '~/components/embedCardStyles';
import UsernameText from '~/components/Texts/UsernameText';
import React, { useCallback, useMemo } from 'react';
import { assistantVoiceForUserId } from '~/helpers/assistantVoice';
import { BuildMiniCard } from '~/components/Build/Cards';
import ReflectionLead from '~/components/ReflectionLead';
import DailyReflectionPicture from '~/components/DailyReflectionPicture';
import ProfilePic from '~/components/ProfilePic';
import LoginToViewContent from '~/components/LoginToViewContent';
import ContentFileViewer from '~/components/ContentFileViewer';
import Icon from '~/components/Icon';
import RichText from '~/components/Texts/RichText';
import { useNavigate } from 'react-router-dom';
import { useContentContext, useKeyContext } from '~/contexts';
import { truncateTopic } from '~/helpers/stringHelpers';
import { Color, mobileMaxWidth, borderRadius } from '~/constants/css';
import {
  cardLevelHash,
  CIEL_TWINKLE_ID,
  ZERO_TWINKLE_ID
} from '~/constants/defaultValues';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { useThemedCardVars } from '~/theme/hooks/useThemedCardVars';
import { css } from '@emotion/css';

export default function ContentPreview({
  contentObj,
  style,
  hideUploader,
  disableImageModal = false,
  embedded = false,
  headerTrailing
}: {
  contentObj: {
    id: number;
    isListening?: boolean;
    contentType: string;
    uploader: {
      id: number;
      username: string;
      profilePicUrl: string;
    };
    content?: string;
    description?: string;
    story?: string;
    question?: string;
    reflectionKind?: string;
    trainingStat?: string;
    fileName?: string;
    filePath?: string;
    fileSize?: number;
    topic?: string;
    thumbUrl?: string;
    thumbnailUrl?: string;
    title?: string;
    difficulty?: number;
  } & Record<string, any>;
  style?: React.CSSProperties;
  hideUploader?: boolean;
  disableImageModal?: boolean;
  embedded?: boolean;
  headerTrailing?: React.ReactNode;
}) {
  const {
    id: contentId,
    isListening = false,
    contentType,
    uploader,
    content = '',
    description = '',
    story,
    fileName = '',
    filePath,
    fileSize,
    topic,
    thumbUrl,
    thumbnailUrl,
    title,
    difficulty,
    picturePath,
    pictureStyle
  } = contentObj;
  const userId = useKeyContext((v) => v.myState.userId);
  const storedReflection = useContentContext((v) =>
    contentType === 'dailyReflection'
      ? v.state[`dailyReflection${contentId}`]
      : undefined
  );
  const resolvedPicturePath =
    typeof storedReflection?.picturePath === 'string'
      ? storedReflection.picturePath
      : picturePath;
  const resolvedPictureStyle =
    typeof storedReflection?.pictureStyle === 'string'
      ? storedReflection.pictureStyle
      : pictureStyle;
  // the author may have changed the topic or the words since this snapshot
  const reflection =
    typeof storedReflection?.reflectionKind === 'string'
      ? storedReflection
      : contentObj;
  const navigate = useNavigate();
  const { cardVars } = useThemedCardVars({ role: 'sectionPanel' });
  const filterRole = useRoleColor('filter', { fallback: 'logoBlue' });
  const isAIMessage =
    uploader?.id === Number(ZERO_TWINKLE_ID) ||
    uploader?.id === Number(CIEL_TWINKLE_ID);
  const aiVoice = assistantVoiceForUserId(uploader?.id);
  const formattedStoryTitle = useMemo(() => {
    const raw = title || topic || '';
    if (!raw) return '';
    const uppercaseSet = new Set(['AI', 'USA', 'UK', 'NASA', 'SAT', 'GRE']);
    const produced = raw
      .split(/\s+/)
      .map((word) => {
        if (!word) return word;
        const candidate = word.toUpperCase();
        if (uppercaseSet.has(candidate)) return candidate;
        const lower = word.toLowerCase();
        const match = lower.match(/[a-z]/i);
        if (!match || match.index === undefined) return word;
        const idx = match.index;
        return (
          lower.slice(0, idx) +
          lower.charAt(idx).toUpperCase() +
          lower.slice(idx + 1)
        );
      })
      .join(' ');
    return truncateTopic(produced);
  }, [title, topic]);

  const difficultyColor = useMemo(() => {
    const level =
      typeof difficulty === 'number' && difficulty > 0 ? difficulty : 1;
    const colorKey = cardLevelHash[level]?.color || 'logoBlue';
    const colorFn = Color[colorKey] || Color.logoBlue;
    return colorFn();
  }, [difficulty]);

  const listeningBadgeBg = useMemo(() => {
    if (filterRole.getColor) {
      const opacity = Math.min(
        (filterRole.defaultOpacity ?? 0.18) * 0.8 + 0.08,
        0.25
      );
      return filterRole.getColor(opacity);
    }
    return Color.logoBlue(0.12);
  }, [filterRole]);

  const listeningBadgeTextColor = useMemo(() => {
    return filterRole.color || Color.darkGray();
  }, [filterRole.color]);

  const containerClass = useMemo(
    () => css`
      display: flex;
      flex-direction: column;
      gap: ${embedded ? '0.9rem' : '1.2rem'};
      cursor: pointer;
      ${embedded
        ? embedCard
        : `
          border: 1px solid var(--ui-border);
          border-radius: ${borderRadius};
          background: #fff;
          padding: 1.6rem;
          transition: border-color 0.18s ease;
          @media (hover: hover) and (pointer: fine) {
            &:hover {
              border-color: var(--ui-border-strong);
            }
          }
          @media (max-width: ${mobileMaxWidth}) {
            border-left: 0;
            border-right: 0;
            border-radius: 0;
          }
        `}
    `,
    [embedded]
  );

  const headerClass = css`
    display: flex;
    align-items: center;
    gap: 1rem;
  `;

  const metaClass = css`
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    /* meta holds two rows: uploader row and optional topic row */
  `;

  const uploaderLabelClass = css`
    color: ${Color.darkGray()};
    font-size: 1.3rem;
    font-weight: 600;
  `;

  const uploaderRowClass = css`
    min-height: 3.8rem;
    display: flex;
    align-items: center;
  `;

  const storyTitleClass = css`
    font-size: 1.6rem;
    font-weight: 700;
    color: ${Color.darkGray()};
    line-height: 1.4;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  `;

  const topicLabelClass = css`
    color: ${Color.darkerGray()};
    font-size: 1.5rem;
  `;

  const listeningBadgeClass = css`
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.6rem 1.2rem;
    border-radius: 999px;
    font-size: 1.3rem;
    font-weight: 600;
    background: ${listeningBadgeBg};
    color: ${listeningBadgeTextColor};
  `;

  const difficultyChipClass = useMemo(
    () => css`
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.4rem 0.9rem;
      border-radius: 999px;
      font-size: 1.2rem;
      font-weight: 600;
      color: #fff;
      background: ${difficultyColor};
      box-shadow: 0 6px 18px -14px ${difficultyColor};
    `,
    [difficultyColor]
  );

  const attachmentWrapperClass = css`
    width: 100%;
    max-height: 28rem;
    display: flex;
    justify-content: center;
    align-items: center;
    overflow: hidden;
  `;

  const previewContentClass = css`
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
  `;

  const getContentPath = useCallback(() => {
    if (contentType === 'aiStory') return 'ai-storie';
    if (contentType === 'dailyReflection') return 'daily-reflection';
    return contentType;
  }, [contentType]);

  const contentPath = useMemo(() => {
    if (contentType === 'build') {
      return `/app/${contentId}`;
    }
    return `/${getContentPath()}s/${contentId}`;
  }, [contentId, contentType, getContentPath]);

  const handleNavigate = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement;
      if (target.closest('a, button, video, audio')) return;
      navigate(contentPath);
    },
    [contentPath, navigate]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        navigate(contentPath);
      }
    },
    [contentPath, navigate]
  );

  const renderStoryContent = () => {
    if (!isListening) {
      return (
        <RichText
          isPreview
          disableImageModal={disableImageModal}
          maxLines={6}
          contentId={contentId}
          contentType={contentType}
          section="preview"
          subjectPreviewVariant="fullWidth"
          style={{ color: Color.black() }}
        >
          {story || ''}
        </RichText>
      );
    }
    return (
      <div
        className={css`
          display: flex;
          align-items: center;
          justify-content: flex-start;
          gap: 0.8rem;
          color: ${Color.darkGray()};
          font-size: 1.4rem;
        `}
      >
        <Icon icon="volume" />
        <span>Listen to this story</span>
      </div>
    );
  };

  const renderContent = () => {
    if (contentType === 'aiStory') {
      return (
        <div className={previewContentClass}>
          {formattedStoryTitle && (
            <div className={storyTitleClass}>{formattedStoryTitle}</div>
          )}
          <div
            className={css`
              display: flex;
              align-items: center;
              gap: 0.6rem;
              flex-wrap: wrap;
            `}
          >
            {typeof difficulty === 'number' && difficulty > 0 && (
              <div className={difficultyChipClass}>
                <Icon icon="layer-group" />
                <span>Level {difficulty}</span>
              </div>
            )}
            {!!isListening && (
              <div className={listeningBadgeClass}>Listening Mode</div>
            )}
          </div>
          {renderStoryContent()}
        </div>
      );
    }

    if (contentType === 'dailyReflection') {
      return (
        <div className={previewContentClass}>
          {resolvedPicturePath ? (
            // Picture Day: the picture stands in for the stock question
            <DailyReflectionPicture
              alt={description}
              maxWidth="48rem"
              picturePath={resolvedPicturePath}
              pictureStyle={resolvedPictureStyle}
              topic={reflection.question}
              responseId={contentType === 'dailyReflection' ? contentId : null}
              ownerId={uploader?.id}
              viewable={!disableImageModal}
            />
          ) : (
            <ReflectionLead
              kind={reflection.reflectionKind}
              maxLines={3}
              topic={reflection.question}
              trainingStat={reflection.trainingStat}
            />
          )}
          <RichText
            isPreview
            disableImageModal={disableImageModal}
            maxLines={8}
            contentId={contentId}
            contentType={contentType}
            section="preview"
            subjectPreviewVariant="fullWidth"
            style={{ color: Color.black() }}
          >
            {reflection.description || description || content || ''}
          </RichText>
        </div>
      );
    }

    if (contentType === 'subject') {
      // Subjects (e.g. Earn "Gems waiting for a second look"): title first,
      // then the description.
      return (
        <div className={previewContentClass}>
          {title && <div className={storyTitleClass}>{title}</div>}
          {description ? (
            <RichText
              isPreview
              disableImageModal={disableImageModal}
              maxLines={4}
              contentId={contentId}
              contentType={contentType}
              section="preview"
              style={{ color: Color.black() }}
            >
              {description}
            </RichText>
          ) : null}
        </div>
      );
    }

    if (contentType === 'build') {
      return (
        <BuildMiniCard
          build={{
            ...contentObj,
            contentId,
            contentType: 'build',
            id: contentId,
            thumbnailUrl: thumbnailUrl || thumbUrl
          }}
          interactiveBadges={false}
        />
      );
    }

    return (
      <RichText
        isPreview
        disableImageModal={disableImageModal}
        maxLines={10}
        contentId={contentId}
        contentType={contentType}
        section="preview"
        subjectPreviewVariant="fullWidth"
        isAIMessage={isAIMessage}
        voice={aiVoice}
        style={{ color: Color.black() }}
      >
        {content || story || ''}
      </RichText>
    );
  };

  return (
    <div
      style={embedded ? style : { ...cardVars, ...style }}
      className={containerClass}
      onClick={handleNavigate}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
    >
      {!hideUploader && (
        <div className={headerClass}>
          <div
            style={{ width: '3.8rem', display: 'flex', alignItems: 'center', flexShrink: 0 }}
          >
            <ProfilePic
              style={{ width: '100%' }}
              userId={uploader.id}
              profilePicUrl={uploader.profilePicUrl}
            />
          </div>
          <div className={metaClass} style={{ flex: 1, minWidth: 0 }}>
            {uploader.username && (
              <div className={uploaderRowClass}>
                <span className={uploaderLabelClass}>
                  by <UsernameText plain user={uploader} />
                </span>
              </div>
            )}
          </div>
          {headerTrailing ? (
            <div
              style={{ flexShrink: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              {headerTrailing}
            </div>
          ) : null}
        </div>
      )}
      {contentType !== 'aiStory' &&
        contentType !== 'dailyReflection' &&
        topic && (
          <strong className={topicLabelClass}>{truncateTopic(topic)}</strong>
        )}
      {renderContent()}
      {filePath && (
        <div
          className={attachmentWrapperClass}
          onClick={
            disableImageModal ? undefined : (event) => event.stopPropagation()
          }
        >
          {userId ? (
            <ContentFileViewer
              isThumb
              disableImageModal={disableImageModal}
              contentId={contentId}
              contentType={contentType}
              fileName={fileName}
              filePath={filePath}
              fileSize={Number(fileSize)}
              thumbUrl={thumbUrl}
              videoHeight="100%"
              thumbHeight="100%"
            />
          ) : (
            <LoginToViewContent />
          )}
        </div>
      )}
    </div>
  );
}
