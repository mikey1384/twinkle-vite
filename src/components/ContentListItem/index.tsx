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

function ContentListItem({
  onClick,
  onOpen,
  contentObj,
  contentObj: { id: contentId, contentType },
  expandable,
  modalOverModal,
  onContentIsDeleted,
  selectable,
  selected,
  showCommentContext,
  style,
  hideSideBordersOnMobile,
  noTopBorderRadius
}: {
  onClick?: () => void;
  // Called when the item opens its own page (not when onClick replaces that).
  onOpen?: () => void;
  contentObj: any;
  expandable?: boolean;
  modalOverModal?: boolean;
  onContentIsDeleted?: (contentId: number) => void;
  selectable?: boolean;
  selected?: boolean;
  // a comment card also names what it was posted on (profile Featured)
  showCommentContext?: boolean;
  style?: React.CSSProperties;
  hideSideBordersOnMobile?: boolean;
  noTopBorderRadius?: boolean;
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

  const [currentContent, setCurrentContent] = useState<any>(contentObj || {});
  const [rootContent, setRootContent] = useState<any>(
    contentObj?.rootObj || {}
  );
  const contentState = useContentState({ contentId, contentType });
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
    if (contentState.loaded) {
      setCurrentContent((current: any) => ({
        ...current,
        ...contentState
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    contentState?.favoritedAt,
    contentState?.isFavorited,
    contentState?.loaded
  ]);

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
  const isBuildItem = contentType === 'build';
  const placeholderHeightKey = `list-item-${contentType}-${contentId}`;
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
      if (!isBuildItem) return;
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

  // Non-build items are a fixed 17rem box, so their stand-in is exact. A build
  // card is as tall as its content: its stand-in is only ever its measured
  // height, and until it has one it renders the card.
  const contentShown = isBuildItem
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
      if (isBuildItem && placeholderHeightRef.current > 0) {
        placeholderHeights[placeholderHeightKey] = placeholderHeightRef.current;
      }
    };
  }, [isBuildItem, placeholderHeightKey]);

  return (
    <div
      style={{
        width: style?.width || '100%',
        height: isBuildItem ? undefined : '17rem',
        overflow: isBuildItem ? 'visible' : 'hidden',
        ...(expandable ? { marginTop: 'CALC(-1rem - 1px)' } : {}),
        ...style
      }}
      ref={ComponentRef}
    >
      {contentShown ? (
        <div
          ref={PanelRef}
          style={{ width: '100%', height: isBuildItem ? undefined : '100%' }}
        >
          {isCommentItem ? (
            <CommentContent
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
              description={description}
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
              expandable={expandable}
              selected={selected}
              hideSideBordersOnMobile={hideSideBordersOnMobile}
              noTopBorderRadius={noTopBorderRadius}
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
            height: isBuildItem ? placeholderHeight : undefined
          }}
        />
      )}
    </div>
  );
}

export default memo(ContentListItem);
