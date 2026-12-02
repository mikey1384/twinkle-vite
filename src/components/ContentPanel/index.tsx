import useRefreshUnlockedComment from '~/helpers/hooks/useRefreshUnlockedComment';
import MeetupStepDisplay from './Body/MainContent/ContentDisplay/MeetupStepDisplay';
import ArenaChallengePanel from '~/components/ArenaChallengePanel';
import DomainLaunchCard, {
  DomainLaunchOwnerMenu,
  DomainLaunchSparkles,
  domainLaunchCardFrameClass
} from '~/components/DomainLaunchCard';
import ContentLink from '~/components/ContentLink';
import BountyContent from '~/components/BountyContent';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Context from './Context';
import ErrorBoundary from '~/components/ErrorBoundary';
import Heading from './Heading';
import Loading from '~/components/Loading';
import ContentListItem from '~/components/ContentListItem';
import AICardTarget from './AICardTarget';
import Body from './Body';
import TargetContent from './TargetContent';
import Embedly from '~/components/Embedly';
import Profile from './Profile';
import TargetPassContent from './TargetPassContent';
import TargetDailyGoalsContent from './TargetDailyGoalsContent';
import TargetSharedTopicContent from './TargetSharedTopicContent';
import TargetDailyReflectionContent from './TargetDailyReflectionContent';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth, borderRadius } from '~/constants/css';
import { placeholderHeights } from '~/constants/state';
import {
  isMeasuredHeight,
  lazyContentShown,
  useLazyStandInReady
} from '~/helpers/lazyPlaceholder';
import { useContentState, useLazyLoad } from '~/helpers/hooks';
import { useRecordContentPageView } from '~/helpers/hooks/useRecordContentPageView';
import { contentPageSeedCanRender } from '~/helpers/contentPageSeed';
import { subjectBookAvailabilityUnknown } from '~/helpers/bookEmbedHelpers';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import { useNavigate } from 'react-router-dom';
import { useInView } from 'react-intersection-observer';
import type { HomeFeedActionIntent } from '~/helpers/homeFeedActionIntent';
const urlCss = css`
  padding: 1rem;
  background: #fff;
  border: 1px solid var(--ui-border);
  border-radius: ${borderRadius};
  margin-top: 0.8rem;
  transition: border-color 0.18s ease;
  &:hover {
    border-color: var(--ui-border-strong);
  }
  @media (max-width: ${mobileMaxWidth}) {
    border: none;
    border-radius: 0;
    margin-left: 0;
    margin-right: 0;
    &:hover {
      border-color: var(--ui-border);
    }
  }
`;

const profileTargetCss = css`
  cursor: pointer;
  background: #fff;
  border: 1px solid var(--ui-border);
  border-radius: 0 0 ${borderRadius} ${borderRadius};
  /* No outer padding: inner Profile provides its own padding */
  @media (max-width: ${mobileMaxWidth}) {
    border: none;
    border-radius: 0;
    margin-left: 0;
    margin-right: 0;
  }
`;

// Wrapper removed: ContentListItem now renders its own themed border

export default function ContentPanel({
  alwaysShow,
  autoExpand,
  className,
  commentsLoadLimit,
  feedId,
  feedActivityType,
  feedTimeStamp,
  feedUploader,
  homeFeedActionIntent,
  contentId,
  contentPageExistsConfirmed,
  contentType,
  rootType,
  numPreviewComments = 0,
  style = {},
  showActualDate,
  theme,
  zIndex = 1,
  isContentPage,
  onConsumeHomeFeedActionIntent
}: {
  alwaysShow?: boolean;
  autoExpand?: boolean;
  className?: string;
  commentsLoadLimit?: number;
  feedId?: number;
  feedActivityType?: string | null;
  feedTimeStamp?: number | string | null;
  feedUploader?: any;
  homeFeedActionIntent?: HomeFeedActionIntent | null;
  contentId: number;
  contentPageExistsConfirmed?: boolean;
  contentType: string;
  rootType?: string;
  numPreviewComments?: number;
  style?: React.CSSProperties;
  showActualDate?: boolean;
  theme?: string;
  zIndex?: number;
  isContentPage?: boolean;
  onConsumeHomeFeedActionIntent?: () => void;
}) {
  const previousPlaceholderHeight = useMemo(
    () => placeholderHeights[`${contentType}-${contentId}`],
    [contentId, contentType]
  );
  const [ComponentRef, inView, inViewEntry] = useInView();
  const standInReady = useLazyStandInReady(inViewEntry);
  const profileTheme = useKeyContext((v) => v.myState.profileTheme);
  const userId = useKeyContext((v) => v.myState.userId);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const PanelRef = useRef(null);
  const navigate = useNavigate();
  const loadContent = useAppContext((v) => v.requestHelpers.loadContent);
  const deleteContent = useAppContext((v) => v.requestHelpers.deleteContent);
  const onAddTags = useContentContext((v) => v.actions.onAddTags);
  const onAddTagToContents = useContentContext(
    (v) => v.actions.onAddTagToContents
  );
  const onChangeSpoilerStatus = useContentContext(
    (v) => v.actions.onChangeSpoilerStatus
  );
  const onDeleteComment = useContentContext((v) => v.actions.onDeleteComment);
  const onDeleteContent = useContentContext((v) => v.actions.onDeleteContent);
  const onEditComment = useContentContext((v) => v.actions.onEditComment);
  const onEditContent = useContentContext((v) => v.actions.onEditContent);
  const onEditRewardComment = useContentContext(
    (v) => v.actions.onEditRewardComment
  );
  const onInitContent = useContentContext((v) => v.actions.onInitContent);
  const onLikeContent = useContentContext((v) => v.actions.onLikeContent);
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
  const onLoadTags = useContentContext((v) => v.actions.onLoadTags);
  const onSetByUserStatus = useContentContext(
    (v) => v.actions.onSetByUserStatus
  );
  const onSetCommentsShown = useContentContext(
    (v) => v.actions.onSetCommentsShown
  );
  const onSetRewardLevel = useContentContext((v) => v.actions.onSetRewardLevel);
  const onShowTCReplyInput = useContentContext(
    (v) => v.actions.onShowTCReplyInput
  );
  const onUploadTargetComment = useContentContext(
    (v) => v.actions.onUploadTargetComment
  );
  const onUploadComment = useContentContext((v) => v.actions.onUploadComment);
  const onUploadReply = useContentContext((v) => v.actions.onUploadReply);
  const contentState = useContentState({ contentType, contentId });
  useRefreshUnlockedComment(contentType === 'comment' ? contentState : null);
  const {
    commentId,
    commentsShown,
    isDeleted,
    isDeleteNotification,
    loaded,
    notFound,
    rootType: rootTypeFromState,
    started,
    targetObj,
    rootId
  } = contentState;

  const appliedRootType = useMemo(
    () => rootTypeFromState || rootType,
    [rootType, rootTypeFromState]
  );
  const normalizedRootType = useMemo(
    () =>
      appliedRootType === 'missionPass' || appliedRootType === 'achievementPass'
        ? 'pass'
        : appliedRootType,
    [appliedRootType]
  );
  const rootObj = useContentState({
    contentType: normalizedRootType,
    contentId: rootId
  });
  const [mountedAt] = useState(() => Date.now());
  const seededPreviewShown = contentPageSeedCanRender({
    contentState,
    contentType,
    isContentPage,
    mountedAt,
    rootObj
  });
  const bodyShown = loaded || seededPreviewShown;
  const placeholderHeightRef = useRef(previousPlaceholderHeight);
  const [placeholderHeight, setPlaceholderHeight] = useState(
    previousPlaceholderHeight
  );
  const isVisible = useLazyLoad({
    id: `content-${contentType}-${contentId}`,
    inView,
    PanelRef,
    onSetPlaceholderHeight: (height: number) => {
      if (!isMeasuredHeight(height)) return;
      setPlaceholderHeight(height);
      placeholderHeightRef.current = height;
    }
  });
  const hydrationRequestKeyRef = useRef('');
  const fieldHydrationKeyRef = useRef('');
  const inputAtBottom = contentType === 'comment';
  const { started: rootStarted } = useContentState({
    contentType: normalizedRootType,
    contentId: rootId
  });
  // A copy seeded from another query (a list row, a comment's root) can be
  // `loaded` without the fields this page needs; fetch the full copy once.
  const needsFieldHydration =
    (contentType === 'build' &&
      loaded &&
      !contentState.notFound &&
      (typeof contentState.collaborationMode !== 'string' ||
        typeof contentState.isPublic === 'undefined')) ||
    (contentType === 'domainLaunch' &&
      loaded &&
      !contentState.notFound &&
      typeof (contentState as any).canHide !== 'boolean') ||
    subjectBookAvailabilityUnknown(contentType, contentState);

  useEffect(() => {
    return function cleanUp() {
      placeholderHeights[`${contentType}-${contentId}`] =
        placeholderHeightRef.current;
    };
  }, [contentId, contentType]);

  useEffect(() => {
    const requestUserId = userId;
    const hydrationKey = `${contentType}-${contentId}-${
      appliedRootType || ''
    }-${requestUserId || 0}`;
    const shouldHydrateFields =
      needsFieldHydration && fieldHydrationKeyRef.current !== hydrationKey;
    if (
      (!loaded || shouldHydrateFields) &&
      hydrationRequestKeyRef.current !== hydrationKey &&
      contentId
    ) {
      if (shouldHydrateFields) {
        fieldHydrationKeyRef.current = hydrationKey;
      }
      onMount(hydrationKey, requestUserId);
    }
    async function onMount(hydrationKey: string, requestUserId: number) {
      hydrationRequestKeyRef.current = hydrationKey;
      try {
        const data = await loadContent({
          contentId,
          contentType,
          rootType: appliedRootType
        });
        if (
          checkUserChange(requestUserId) ||
          hydrationRequestKeyRef.current !== hydrationKey
        ) {
          return;
        }
        onInitContent({
          ...(feedId ? { ...data, feedId } : data)
        });
        if (data.rootObj) {
          const seededRootObj =
            data.rootType === 'domainLaunch'
              ? (() => {
                  const { canHide: _omitted, ...rest } = data.rootObj;
                  return rest;
                })()
              : data.rootObj;
          onInitContent({
            contentId: data.rootId,
            contentType: data.rootType,
            ...seededRootObj
          });
        }
      } finally {
        if (hydrationRequestKeyRef.current === hydrationKey) {
          hydrationRequestKeyRef.current = '';
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    appliedRootType,
    contentId,
    contentType,
    loaded,
    needsFieldHydration,
    userId
  ]);

  useRecordContentPageView({
    contentId,
    contentType,
    enabled:
      Boolean(isContentPage) &&
      Boolean(contentPageExistsConfirmed) &&
      loaded &&
      !notFound &&
      !isDeleted &&
      !isDeleteNotification,
    rootType: appliedRootType
  });

  // A content page's panel is the page itself, always at the top of it: it
  // must not wait for the intersection observer (which reports only after the
  // first paint) or the page paints empty on mount. In a list, the empty
  // stand-in is only ever the panel's measured height.
  const contentShown = useMemo(
    () =>
      alwaysShow ||
      isContentPage ||
      started ||
      rootStarted ||
      lazyContentShown({
        inView,
        isVisible,
        measuredHeight: placeholderHeight,
        standInReady,
        heightCachedAtMount: previousPlaceholderHeight
      }),
    [
      alwaysShow,
      inView,
      isContentPage,
      isVisible,
      placeholderHeight,
      previousPlaceholderHeight,
      rootStarted,
      standInReady,
      started
    ]
  );

  const contentHeight = useMemo(() => {
    return !bodyShown ? '15rem' : '';
  }, [bodyShown]);

  const targetTuckMargin = 'calc(-1rem - 1px)';
  const alignTopWithTarget = targetObj?.comment ? targetTuckMargin : undefined;

  const container = useMemo(
    () => css`
      position: relative;
      width: 100%;
      background: #fff;
      border: 1px solid var(--ui-border);
      border-radius: ${borderRadius};
      padding: 0.8rem 1rem 0.8rem 1.2rem;
      &:last-child {
        margin-bottom: 0;
      }

      .heading {
        display: flex;
        align-items: center;
        gap: 0.9rem;
        padding: 0.2rem 0.2rem 0.6rem 0.2rem;
        width: 100%;
        border-bottom: none;
      }
      .body {
        width: 100%;
        font-size: 1.65rem;
        padding: 0;
        z-index: 10;
        .bottom-interface {
          padding: 0.6rem 0 0 0;
          display: flex;
          flex-direction: column;
        }
      }
      /* container spacing only; separators handled by outer wrapper */
      padding: 1rem 1rem 1rem 1.2rem;
      .content-panel__likes {
        font-weight: 600;
        color: ${Color.darkerGray()};
        font-size: 1.2rem;
        line-height: 1;
      }
      .subject {
        font-size: 1.9rem;
        font-weight: 700;
        white-space: pre-wrap;
        overflow-wrap: break-word;
        word-break: break-word;
        margin: 0 0 1rem 0;
      }
      .title {
        font-size: 1.6rem;
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: pre-wrap;
        overflow-wrap: break-word;
        word-break: break-word;
      }
      .timestamp {
        display: inline-block;
        margin-top: 0.2rem;
        font-size: 1.1rem;
        color: ${Color.gray()};
      }
      @media (max-width: ${mobileMaxWidth}) {
        border-radius: 0;
        border: none;
        width: 100%;
        .body {
          font-size: 1.75rem;
        }
      }
    `,
    []
  );

  if (
    contentState.notFound ||
    contentState.isDeleted ||
    contentState.isDeleteNotification
  ) {
    return null;
  }

  return (
    <ErrorBoundary componentPath="ContentPanel/index">
      <Context.Provider
        value={{
          commentsLoadLimit,
          onAddTags,
          onAddTagToContents,
          onByUserStatusChange: onSetByUserStatus,
          onCommentSubmit: onUploadComment,
          onDeleteComment,
          onDeleteContent,
          onEditComment,
          onEditContent,
          onEditRewardComment,
          onLoadComments,
          onLikeContent,
          onLoadMoreComments,
          onLoadMoreReplies,
          onLoadTags,
          onLoadRepliesOfReply,
          onReplySubmit: onUploadReply,
          onSetCommentsShown,
          onSetRewardLevel,
          onUploadTargetComment
        }}
      >
        <div
          style={style}
          className={className}
          ref={ComponentRef}
          data-content-page={isContentPage ? 'true' : undefined}
        >
          <div
            className={css`
              width: 100%;
              &:not(:first-of-type) {
                border-top: 1px solid var(--ui-border-strong);
              }
            `}
          >
            {contentShown ? (
              <div
                ref={PanelRef}
                className={css`
                  height: ${contentHeight};
                  margin: 0;
                  padding: 0.6rem 0 0.8rem 0;
                  position: relative;
                  z-index: ${zIndex};
                  ${
                    isContentPage
                      ? `
                    @media (max-width: ${mobileMaxWidth}) {
                      padding-top: 0;
                    }
                  `
                      : ''
                  }
                `}
              >
                <div
                  className={`${container} ${
                    contentType === 'domainLaunch'
                      ? domainLaunchCardFrameClass
                      : ''
                  } ${css`
                    position: relative;
                    z-index: 3;
                  `}`}
                >
                  {contentType === 'domainLaunch' && bodyShown ? (
                    <DomainLaunchSparkles />
                  ) : null}
                  {contentType === 'domainLaunch' &&
                  bodyShown &&
                  (contentState as any)?.canHide &&
                  (contentState as any)?.hostname ? (
                    <DomainLaunchOwnerMenu
                      hostname={String((contentState as any).hostname)}
                      liveUrl={
                        String((contentState as any).liveUrl || '') ||
                        `https://${String((contentState as any).hostname)}`
                      }
                      onConfirmHide={async () => {
                        const result = await deleteContent({
                          id: contentId,
                          contentType: 'domainLaunch'
                        });
                        if (!result?.success) {
                          throw new Error('Hide failed');
                        }
                        onDeleteContent({
                          contentType: 'domainLaunch',
                          contentId
                        });
                        if (isContentPage) {
                          navigate('/');
                        }
                      }}
                    />
                  ) : null}
                  {!bodyShown && <Loading theme={theme || profileTheme} />}
                  {bodyShown && (
                    <>
                      <Heading
                        feedActivityType={feedActivityType}
                        feedTimeStamp={feedTimeStamp}
                        feedUploader={feedUploader}
                        showActualDate={showActualDate}
                        theme={theme || profileTheme}
                        contentObj={contentState}
                        action={
                          commentId
                            ? targetObj?.comment?.notFound
                              ? `replied${
                                  appliedRootType && appliedRootType !== 'user'
                                    ? ' on'
                                    : ''
                                }`
                              : 'replied to'
                            : appliedRootType === 'subject'
                              ? 'responded to'
                              : appliedRootType === 'user'
                                ? 'posted a profile message'
                                : 'commented on'
                        }
                      />
                      <div className="body">
                        <Body
                          autoExpand={autoExpand}
                          commentsShown={commentsShown}
                          contentObj={contentState}
                          homeFeedActionIntent={homeFeedActionIntent}
                          inputAtBottom={inputAtBottom}
                          numPreviewComments={numPreviewComments}
                          onConsumeHomeFeedActionIntent={
                            onConsumeHomeFeedActionIntent
                          }
                          onChangeSpoilerStatus={onChangeSpoilerStatus}
                          theme={theme || profileTheme}
                        />
                      </div>
                    </>
                  )}
                </div>
                {loaded && targetObj?.comment && (
                  <TargetContent
                    style={{
                      position: 'relative',
                      zIndex: 2
                    }}
                    theme={theme || profileTheme}
                    targetObj={targetObj}
                    rootObj={rootObj}
                    rootType={appliedRootType}
                    contentId={contentId}
                    contentType={contentType}
                    onShowTCReplyInput={onShowTCReplyInput}
                  />
                )}
                {contentState.loaded && targetObj?.subject?.id && (
                  <ContentListItem
                    hideSideBordersOnMobile
                    noTopBorderRadius
                    style={{
                      zIndex: 1,
                      position: 'relative',
                      marginTop: alignTopWithTarget ?? targetTuckMargin
                    }}
                    expandable
                    contentObj={{
                      ...targetObj.subject,
                      contentType: 'subject'
                    }}
                  />
                )}
                {contentType === 'comment' &&
                  appliedRootType === 'aiCard' &&
                  rootObj?.card && (
                    <AICardTarget
                      card={rootObj.card}
                      summonId={rootObj.id}
                      style={{
                        marginTop: alignTopWithTarget ?? targetTuckMargin
                      }}
                    />
                  )}
                {contentType === 'comment' &&
                  ['aiStory', 'build', 'video'].includes(appliedRootType) && (
                    <ContentListItem
                      hideSideBordersOnMobile
                      noTopBorderRadius
                      style={{
                        position: 'relative',
                        marginTop: alignTopWithTarget ?? targetTuckMargin
                      }}
                      expandable
                      contentObj={rootObj}
                    />
                  )}
                {contentType === 'comment' &&
                  appliedRootType === 'mission' &&
                  rootObj?.missionType && (
                    <ContentListItem
                      hideSideBordersOnMobile
                      noTopBorderRadius
                      style={{
                        position: 'relative',
                        marginTop: alignTopWithTarget ?? targetTuckMargin
                      }}
                      expandable
                      contentObj={rootObj}
                      onClick={() =>
                        navigate(
                          rootObj.rootMission?.missionType
                            ? `/missions/${rootObj.rootMission.missionType}/${rootObj.missionType}`
                            : `/missions/${rootObj.missionType}`
                        )
                      }
                    />
                  )}
                {(contentType === 'comment' || contentType === 'subject') &&
                  appliedRootType === 'url' &&
                  !contentState.rootObj?.notFound &&
                  !rootObj.notFound && (
                    <div
                      className={urlCss}
                      style={{
                        marginTop: alignTopWithTarget ?? targetTuckMargin,
                        borderTopLeftRadius: 0,
                        borderTopRightRadius: 0
                      }}
                    >
                      {rootObj.loaded ? (
                        <Embedly small contentId={contentState.rootId} />
                      ) : (
                        <Loading theme={theme || profileTheme} />
                      )}
                    </div>
                  )}
                {contentType === 'comment' &&
                  (appliedRootType === 'pass' ||
                    appliedRootType === 'missionPass' ||
                    appliedRootType === 'achievementPass') &&
                  rootObj?.id && (
                    <TargetPassContent
                      passContent={rootObj}
                      style={{
                        position: 'relative',
                        zIndex: 1,
                        marginTop: alignTopWithTarget ?? targetTuckMargin
                      }}
                    />
                  )}
                {contentType === 'comment' &&
                  appliedRootType === 'bounty' &&
                  rootObj?.id &&
                  !rootObj.notFound && (
                    <div
                      className={css`
                        background: #fff;
                        border: 1px solid var(--ui-border);
                        border-radius: 0 0 ${borderRadius} ${borderRadius};
                        padding: 1.5rem;
                        @media (max-width: ${mobileMaxWidth}) {
                          border: none;
                          border-radius: 0;
                        }
                      `}
                      style={{
                        position: 'relative',
                        zIndex: 1,
                        marginTop: alignTopWithTarget ?? targetTuckMargin
                      }}
                    >
                      <BountyContent
                        bounty={rootObj}
                        theme={theme || profileTheme}
                      />
                      <ContentLink
                        content={rootObj}
                        contentType="bounty"
                        label="Open bounty"
                        theme={theme || profileTheme}
                      />
                    </div>
                  )}
                {contentType === 'comment' &&
                  appliedRootType === 'meetupQuestStep' &&
                  rootObj?.id && (
                    <MeetupStepDisplay
                      content={rootObj}
                      style={{
                        position: 'relative',
                        zIndex: 1,
                        marginTop: alignTopWithTarget ?? targetTuckMargin
                      }}
                    />
                  )}
                {contentType === 'comment' &&
                  appliedRootType === 'arenaChallenge' &&
                  rootObj?.id && (
                    <div
                      style={{
                        position: 'relative',
                        zIndex: 1,
                        marginTop: alignTopWithTarget ?? targetTuckMargin
                      }}
                    >
                      <ArenaChallengePanel challenge={rootObj} />
                    </div>
                  )}
                {contentType === 'comment' &&
                  appliedRootType === 'domainLaunch' &&
                  rootObj?.id && (
                    <div
                      style={{
                        position: 'relative',
                        zIndex: 1,
                        marginTop: alignTopWithTarget ?? targetTuckMargin,
                        padding: '1.8rem 1rem 0.9rem 1rem',
                        background: '#fff',
                        border: '1px solid var(--ui-border)',
                        borderTop: 0,
                        borderRadius: '0 0 12px 12px',
                        cursor: 'pointer'
                      }}
                      onClick={() => navigate(`/domain-launches/${rootObj.id}`)}
                    >
                      <DomainLaunchCard content={rootObj as any} compact />
                    </div>
                  )}
                {contentType === 'comment' &&
                  appliedRootType === 'xpChange' &&
                  rootObj?.id && (
                    <TargetDailyGoalsContent
                      dailyGoalsContent={rootObj}
                      style={{
                        position: 'relative',
                        zIndex: 1,
                        marginTop: alignTopWithTarget ?? targetTuckMargin
                      }}
                    />
                  )}
                {contentType === 'comment' &&
                  appliedRootType === 'sharedTopic' &&
                  rootObj?.id && (
                    <TargetSharedTopicContent
                      sharedTopicContent={rootObj}
                      style={{
                        position: 'relative',
                        zIndex: 1,
                        marginTop: alignTopWithTarget ?? targetTuckMargin
                      }}
                    />
                  )}
                {contentType === 'comment' &&
                  appliedRootType === 'dailyReflection' &&
                  rootObj?.id && (
                    <TargetDailyReflectionContent
                      dailyReflectionContent={rootObj}
                      style={{
                        position: 'relative',
                        zIndex: 1,
                        marginTop: alignTopWithTarget ?? targetTuckMargin
                      }}
                    />
                  )}
                {contentType === 'comment' && appliedRootType === 'user' ? (
                  <div
                    className={profileTargetCss}
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      marginTop: alignTopWithTarget ?? targetTuckMargin
                    }}
                    onClick={() => navigate(`/users/${rootObj.username}`)}
                  >
                    {rootObj.id ? (
                      <Profile profile={rootObj} />
                    ) : (
                      <Loading theme={theme || profileTheme} />
                    )}
                  </div>
                ) : null}
              </div>
            ) : (
              <div
                style={{
                  width: '100%',
                  height: placeholderHeight
                }}
              />
            )}
          </div>
        </div>
      </Context.Provider>
    </ErrorBoundary>
  );
}
