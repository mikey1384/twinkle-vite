import React, { useMemo } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import RichText from '~/components/Texts/RichText';
import { getMarkdownPreviewPlainText } from '~/helpers/markdownPreviewText';
import VideoDetails from './VideoDetails';
import SubjectDetails from './SubjectDetails';
import MissionDetails from './MissionDetails';
import UrlDetails from './UrlDetails';
import AIStoryDetails from './AIStoryDetails';
import DailyReflectionDetails from './DailyReflectionDetails';
import BuildDetails from './BuildDetails';
import { User } from '~/types';

export default function ContentDetails({
  collaboratorCount,
  collaborationMode,
  contentType,
  createdAt,
  description = '',
  joined,
  favoritedAt,
  forkCount,
  isFavorited,
  isPublic,
  isListening,
  prestigeLevel,
  prestigeQualifiedCommenters,
  sparkPoints,
  sparkLevelMin,
  sparkNextLevelAt,
  question,
  selectable,
  story,
  title = '',
  uploader,
  updatedAt,
  viewCount,
  publishedAt,
  contentId,
  topic,
  thumbUrl,
  actualTitle,
  actualDescription,
  sourceBuildId,
  contributionStatus,
  rootBuildSourceBuildId,
  buildUserId,
  buildCardClickable,
  buildCardEmbedded,
  buildCardTo,
  buildCardOnClick,
  siteUrl
}: {
  audioPath?: string;
  collaboratorCount?: number;
  collaborationMode?: 'private' | 'contribution' | 'open_source' | null;
  contentType: string;
  createdAt?: number | null;
  description?: string;
  joined?: boolean;
  favoritedAt?: number | null;
  forkCount?: number;
  isFavorited?: boolean;
  isPublic?: number | boolean | null;
  isListening?: boolean;
  prestigeLevel?: number;
  prestigeQualifiedCommenters?: number;
  sparkPoints?: number;
  sparkLevelMin?: number;
  sparkNextLevelAt?: number | null;
  question?: string;
  selectable?: boolean;
  story?: string;
  title?: string;
  uploader: User;
  updatedAt?: number | null;
  viewCount?: number;
  publishedAt?: number | null;
  contentId: number;
  topic?: string;
  thumbUrl?: string;
  actualTitle?: string;
  actualDescription?: string;
  sourceBuildId?: number | null;
  contributionStatus?: string | null;
  rootBuildSourceBuildId?: number | null;
  buildUserId?: number | null;
  buildCardClickable?: boolean;
  buildCardEmbedded?: boolean;
  buildCardTo?: string;
  buildCardOnClick?: () => void;
  siteUrl?: string;
}) {
  // a card in a picker is one big choice, so its name stays plain
  const uploaderName =
    selectable || !uploader.username ? (
      uploader.username
    ) : (
      <UsernameText plain user={uploader} />
    );
  return (
    <>
      {contentType === 'video' && (
        <VideoDetails title={title} uploaderName={uploaderName} />
      )}
      {contentType === 'subject' && (
        <SubjectDetails
          contentId={contentId}
          prestigeLevel={prestigeLevel}
          prestigeQualifiedCommenters={prestigeQualifiedCommenters}
          sparkPoints={sparkPoints}
          sparkLevelMin={sparkLevelMin}
          sparkNextLevelAt={sparkNextLevelAt}
          title={title}
          uploaderName={uploaderName}
        />
      )}
      {contentType === 'mission' && <MissionDetails title={title} />}
      {(contentType === 'subject' ||
        contentType === 'video' ||
        contentType === 'mission') && (
        <Description
          contentId={contentId}
          contentType={contentType}
          description={description}
          joined={joined}
        />
      )}
      {contentType === 'url' && (
        <UrlDetails
          contentId={contentId}
          title={title}
          thumbUrl={thumbUrl as string}
          actualTitle={actualTitle as string}
          actualDescription={actualDescription as string}
          siteUrl={siteUrl as string}
        />
      )}
      {contentType === 'aiStory' && story && topic && (
        <AIStoryDetails isListening={isListening} topic={topic} story={story} />
      )}
      {contentType === 'dailyReflection' && (
        <DailyReflectionDetails
          description={description}
          // a reflection's only thumb is its Picture Day picture
          isPictureDay={!!thumbUrl}
          question={question}
          uploaderName={uploaderName}
        />
      )}
      {contentType === 'build' && (
        <BuildDetails
          buildId={contentId}
          buildUserId={buildUserId}
          collaboratorCount={collaboratorCount}
          collaborationMode={collaborationMode}
          createdAt={createdAt}
          description={description}
          favoritedAt={favoritedAt}
          forkCount={forkCount}
          isFavorited={isFavorited}
          isPublic={isPublic}
          thumbUrl={thumbUrl}
          title={title}
          updatedAt={updatedAt}
          uploader={uploader}
          viewCount={viewCount}
          publishedAt={publishedAt}
          sourceBuildId={sourceBuildId}
          contributionStatus={contributionStatus}
          rootBuildSourceBuildId={rootBuildSourceBuildId}
          clickable={buildCardClickable}
          embedded={buildCardEmbedded}
          themeName={uploader?.profileTheme || null}
          to={buildCardTo}
          onCardClick={buildCardOnClick}
        />
      )}
    </>
  );
}

function Description({
  contentId,
  contentType,
  description,
  joined
}: {
  contentId: number;
  contentType: string;
  description: string;
  joined?: boolean;
}) {
  // The original post beneath a response is an expandable reading surface.
  // List slots and cards nested inside RichText stay compact. Rendering more
  // RichText in an inline subject would let subjects embed each other forever.
  const text = useMemo(
    () => joined ? description : getMarkdownPreviewPlainText(description),
    [description, joined]
  );
  if (!text?.trim()) return null;
  if (joined) {
    return (
      <div className="joined-description">
        <RichText
          contentId={contentId}
          contentType={contentType}
          section="joined-description"
          lineHeight={1.4}
        >
          {text}
        </RichText>
      </div>
    );
  }
  return (
    <div
      className="description"
      style={contentType === 'video' ? undefined : { lineHeight: 1.3 }}
    >
      {text}
    </div>
  );
}
