import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import CommentContent, { getCommentContextTitle } from './CommentContent';
import RootContent from './RootContent';
import { useContentState, useLazyLoad } from '~/helpers/hooks';
import { useNavigate } from 'react-router-dom';
import { useContentContext, useKeyContext } from '~/contexts';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { useInView } from 'react-intersection-observer';
import { placeholderHeights } from '~/constants/state';
import { Color } from '~/constants/css';
import {
  lazyContentShown,
  useLazyStandInReady
} from '~/helpers/lazyPlaceholder';
import { cloudFrontURL, returnMissionThumb } from '~/constants/defaultValues';
import { getDisplayedSubjectRewardLevel } from '~/helpers/rewardLevelRevision';
import { getSubjectDisplayDescription } from '~/helpers/bookEmbedHelpers';

function ContentListItem({
  onClick,
  onOpen,
  contentObj,
  contentObj: { id: contentId, contentType },
  embedMode,
  modalOverModal,
  onContentIsDeleted,
  selectable,
  selected,
  showCommentContext,
  style
}: {
  onClick?: () => void;
  // Called when the item opens its own page (not when onClick replaces that).
  onOpen?: () => void;
  contentObj: any;
  embedMode?: 'inline' | 'joined';
  modalOverModal?: boolean;
  onContentIsDeleted?: (contentId: number) => void;
  selectable?: boolean;
  selected?: boolean;
  // a comment card also names what it was posted on (profile Featured)
  showCommentContext?: boolean;
  style?: React.CSSProperties;
}) {
  const [ComponentRef, inView, inViewEntry] = useInView();
  const standInReady = useLazyStandInReady(inViewEntry);
  const navigate = useNavigate();
  const PanelRef = useRef(null);
  const userId = useKeyContext((v) => v.myState.userId);
  const getContentStateSnapshot = useContentContext(
    (v) => v.getContentStateSnapshot
  );
  const onInitContent = useContentContext((v) => v.actions.onInitContent);
  const itemSelectedRole = useRoleColor('itemSelected', {
    fallback: 'logoBlue'
  });
  const itemSelectedColor = itemSelectedRole.colorKey || 'logoBlue';
  const itemSelectedOpacity = itemSelectedRole.defaultOpacity ?? 0.8;
  // same selected outline the subject card draws (RootContent)
  const selectedBorder = useMemo(() => {
    const colorFn = (Color as any)[itemSelectedColor];
    return typeof colorFn === 'function'
      ? colorFn(Math.min(1, itemSelectedOpacity + 0.1))
      : itemSelectedColor;
  }, [itemSelectedColor, itemSelectedOpacity]);

  const contentState = useContentState({ contentId, contentType });
  // Joined cards can receive a fuller parent after the comment renders. Use
  // the latest fields, including edits and visibility changes, on that render.
  const currentContent = useMemo(
    () => contentState.loaded ? { ...contentObj, ...contentState } : contentObj,
    [contentObj, contentState]
  );
  const [rootContent, setRootContent] = useState<any>(
    contentObj?.rootObj || {}
  );
  const rootState = useContentState({
    contentId: currentContent?.rootObj?.id,
    contentType: currentContent?.rootObj?.contentType
  });

  useEffect(() => {
    if (currentContent.isDeleted) {
      onContentIsDeleted?.(contentId);
    }
  }, [contentId, currentContent.isDeleted, onContentIsDeleted]);

  const isCommentItem = useMemo(() => {
    return !!currentContent.notFound || !!currentContent.isDeleted
      ? null
      : contentType === 'comment';
  }, [contentType, currentContent.isDeleted, currentContent.notFound]);

  useEffect(() => {
    if (contentType !== 'build' || !contentId) return;
    const contentKey = `${contentType}${contentId}`;
    const currentState = getContentStateSnapshot?.()?.[contentKey];
    if (currentState?.loaded) return;
    onInitContent({
      ...contentObj,
      contentId,
      contentType
    });
    // onInitContent/getContentStateSnapshot are stable context helpers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentId, contentType]);

  useEffect(() => {
    if (currentContent?.rootObj?.id && rootState.loaded) {
      setRootContent(rootState);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentContent?.rootObj?.id, rootState?.loaded]);

  const {
    isListening,
    actualTitle,
    actualDescription,
    content,
    collaboratorCount,
    collaborationMode,
    createdAt,
    description,
    fileName,
    filePath,
    fileSize,
    forkCount,
    favoritedAt,
    isFavorited,
    isPublic,
    question,
    rewardLevel,
    siteUrl,
    story,
    topic,
    title,
    thumbUrl,
    thumbnailUrl,
    updatedAt,
    viewCount,
    publishedAt,
    sourceBuildId,
    contributionStatus,
    rootBuildSourceBuildId,
    missionType,
    picturePath,
    prestigeLevel,
    prestigeQualifiedCommenters,
    sparkPoints,
    sparkLevelMin,
    sparkNextLevelAt,
    userId: buildUserId,
    uploader = {}
  } = currentContent;
  const displayedRewardLevel =
    getDisplayedSubjectRewardLevel({
      contentType,
      snapshotRewardLevel: rewardLevel,
      canonicalRewardLevel: contentState.rewardLevel
    }) ?? rewardLevel;
  const resolvedPicturePath =
    contentType === 'dailyReflection' &&
    typeof contentState?.picturePath === 'string'
      ? contentState.picturePath
      : picturePath;
  const displayThumbUrl =
    thumbUrl ||
    thumbnailUrl ||
    (contentType === 'mission' && missionType
      ? returnMissionThumb(missionType)
      : contentType === 'dailyReflection' && resolvedPicturePath
        ? `${cloudFrontURL}/${resolvedPicturePath}`
        : undefined);
  const measured = contentType === 'build' || Boolean(embedMode);
  const placeholderHeightKey = `list-item-${embedMode || 'list'}-${contentType}-${contentId}`;
  const previousPlaceholderHeight = useMemo(
    () => placeholderHeights[placeholderHeightKey] || 0,
    [placeholderHeightKey]
  );
  const placeholderHeightRef = useRef(previousPlaceholderHeight);
  const [placeholderHeightState, setPlaceholderHeightState] = useState(() => ({
    height: previousPlaceholderHeight,
    key: placeholderHeightKey
  }));
  const placeholderHeight =
    placeholderHeightState.key === placeholderHeightKey
      ? placeholderHeightState.height
      : previousPlaceholderHeight;

  const isVisible = useLazyLoad({
    id: placeholderHeightKey,
    inView,
    PanelRef,
    onSetPlaceholderHeight: (height: number) => {
      if (!measured) return;
      const nextHeight = Math.ceil(Number(height) || 0);
      if (nextHeight <= 0) return;
      setPlaceholderHeightState((prev) =>
        prev.height === nextHeight && prev.key === placeholderHeightKey
          ? prev
          : {
              height: nextHeight,
              key: placeholderHeightKey
            }
      );
      placeholderHeightRef.current = nextHeight;
    }
  });

  // Regular list items use a fixed 17rem slot. Embeds and builds follow
  // their content, so their stand-in uses only a measured
  // height, and until it has one it renders the card.
  const contentShown = measured
    ? lazyContentShown({
        inView,
        isVisible,
        measuredHeight: placeholderHeight,
        standInReady,
        heightCachedAtMount: previousPlaceholderHeight
      })
    : isVisible || inView;

  useEffect(() => {
    placeholderHeightRef.current = previousPlaceholderHeight;
    setPlaceholderHeightState((prev) =>
      prev.height === previousPlaceholderHeight &&
      prev.key === placeholderHeightKey
        ? prev
        : {
            height: previousPlaceholderHeight,
            key: placeholderHeightKey
          }
    );
  }, [placeholderHeightKey, previousPlaceholderHeight]);

  useEffect(() => {
    return function cleanUp() {
      if (measured && placeholderHeightRef.current > 0) {
        placeholderHeights[placeholderHeightKey] = placeholderHeightRef.current;
      }
    };
  }, [measured, placeholderHeightKey]);

  if (
    embedMode === 'joined' &&
    // A deletion can arrive before the full parent has loaded.
    (contentState.isDeleted ||
      contentState.notFound ||
      contentState.secretHidden ||
      currentContent.isDeleted ||
      currentContent.notFound ||
      currentContent.secretHidden)
  ) return null;

  return (
    <div
      style={{
        width: style?.width || '100%',
        height: measured ? undefined : '17rem',
        overflow: measured ? 'visible' : 'hidden',
        ...style
      }}
      ref={ComponentRef}
    >
      {contentShown ? (
        <div
          ref={PanelRef}
          style={{ width: '100%', height: measured ? undefined : '100%' }}
        >
          {isCommentItem ? (
            <CommentContent
              embedded={Boolean(embedMode)}
              contentId={contentId}
              contentType={contentType}
              context={
                showCommentContext ? getCommentContextTitle(currentContent) : null
              }
              secretHidden={!!currentContent.secretHidden}
              onClick={onClick}
              selected={selected}
              selectedBorder={selectedBorder}
              uploader={uploader}
              content={content}
              fileName={fileName}
              filePath={filePath}
              fileSize={fileSize}
              thumbUrl={thumbUrl}
            />
          ) : (
            <RootContent
              actualTitle={actualTitle}
              actualDescription={actualDescription}
              content={content}
              contentId={contentId}
              contentType={contentType}
              collaboratorCount={collaboratorCount}
              collaborationMode={collaborationMode}
              createdAt={createdAt}
              description={
                embedMode === 'joined' && contentType === 'subject'
                  ? getSubjectDisplayDescription(currentContent)
                  : description
              }
              fileName={fileName}
              filePath={filePath}
              fileSize={fileSize}
              forkCount={forkCount}
              favoritedAt={favoritedAt}
              isFavorited={isFavorited}
              isPublic={isPublic}
              onClick={onClick}
              onOpen={onOpen}
              prestigeLevel={prestigeLevel}
              prestigeQualifiedCommenters={prestigeQualifiedCommenters}
              sparkPoints={sparkPoints}
              sparkLevelMin={sparkLevelMin}
              sparkNextLevelAt={sparkNextLevelAt}
              question={question}
              rootType={rootContent.contentType}
              selected={selected}
              embedMode={embedMode}
              itemSelectedColor={itemSelectedColor}
              itemSelectedOpacity={itemSelectedOpacity}
              isListening={isListening}
              modalOverModal={modalOverModal}
              navigate={navigate}
              rewardLevel={displayedRewardLevel}
              rootId={rootContent.id}
              rootContent={rootContent}
              rootRewardLevel={rootContent.rewardLevel}
              siteUrl={siteUrl}
              selectable={selectable}
              story={story}
              thumbUrl={displayThumbUrl}
              title={title}
              topic={topic}
              uploader={uploader}
              updatedAt={updatedAt}
              viewCount={viewCount}
              publishedAt={publishedAt}
              sourceBuildId={sourceBuildId}
              contributionStatus={contributionStatus}
              rootBuildSourceBuildId={rootBuildSourceBuildId}
              buildUserId={buildUserId}
              userId={userId}
            />
          )}
        </div>
      ) : (
        <div
          style={{
            width: '100%',
            height: measured ? placeholderHeight : undefined
          }}
        />
      )}
    </div>
  );
}

export default memo(ContentListItem);
