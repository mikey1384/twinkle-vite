import { MIKEY_USER_ID } from '~/constants/defaultValues';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import InvalidPage from '~/components/InvalidPage';
import Comments from '~/components/Comments';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import request from 'axios';
import queryString from 'query-string';
import ErrorBoundary from '~/components/ErrorBoundary';
import Subjects from '~/components/Subjects';
import RewardStatus from '~/components/RewardStatus';
import Loading from '~/components/Loading';
import Details from './Details';
import NavMenu from './NavMenu';
import URL from '~/constants/URL';
import Content from './Content';
import PostVideoDiscoveryCard from './PostVideoDiscoveryCard';
import {
  clearPostVideoDiscoveryRouteState,
  getMatchingPostVideoDiscoveryRouteState,
  getValidNextVideos,
  isPostVideoDiscoveryDismissed,
  markPostVideoDiscoveryDismissed,
  resolvePostVideoEndAction,
  shouldTriggerPostVideoDiscoveryOnPause,
  type PostVideoDiscoveryState
} from './postVideoDiscoveryState';
import {
  Link as RouterLink,
  Routes,
  Route,
  useLocation,
  useParams,
  useNavigate
} from 'react-router-dom';
import { Color, tabletMaxWidth, borderRadius } from '~/constants/css';
import { css } from '@emotion/css';
import { useContentState } from '~/helpers/hooks';
import { useRecordContentPageView } from '~/helpers/hooks/useRecordContentPageView';
import { useScrollAnchorRestoration } from '~/helpers/hooks/useScrollAnchorRestoration';
import {
  clearHomeFeedActionIntentState,
  clearHomeFeedNavigationState,
  focusHomeFeedCommentIntentTarget,
  getMatchingHomeFeedActionIntent,
  getMatchingHomeFeedNavigationState,
  homeFeedNavigationKeyShouldClear
} from '~/helpers/homeFeedActionIntent';
import { scrollAnchorSavesAreSuppressed } from '~/helpers/scrollAnchorRestorationCoordinator';
import {
  useAppContext,
  useContentContext,
  useViewContext,
  useExploreContext,
  useKeyContext
} from '~/contexts';
const commentOnThisVideoLabel = 'Comment on this video';

export default function VideoPage() {
  const location = useLocation();
  const { pathname, search } = location;
  const { videoId: initialVideoId } = useParams();
  const videoId = Number(initialVideoId);
  const [changingPage, setChangingPage] = useState(false);
  const [loadingComments, setLoadingComments] = useState(false);
  const [confirmModalShown, setConfirmModalShown] = useState(false);
  const [isNotFound, setIsNotFound] = useState(false);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [isCinemaMode, setIsCinemaMode] = useState(false);
  const [postVideoDiscovery, setPostVideoDiscovery] =
    useState<PostVideoDiscoveryState | null>(null);
  const [discoveryDismissed, setDiscoveryDismissed] = useState(false);
  const CommentInputAreaRef = useRef<any>(null);
  const creditsPauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const navVideosLoadedKeyRef = useRef('');
  const consumedHomeFeedActionIntentRef = useRef<string | null>(null);
  const contentLoadKeyRef = useRef('');
  const commentsLoadKeyRef = useRef('');
  const subjectsLoadKeyRef = useRef('');
  const tagsLoadKeyRef = useRef('');
  const tagsHydratedKeyRef = useRef('');
  const isMounted = useRef(true);
  const navigate = useNavigate();

  const deleteContent = useAppContext((v) => v.requestHelpers.deleteContent);
  const editContent = useAppContext((v) => v.requestHelpers.editContent);
  const fetchPlaylistsContaining = useAppContext(
    (v) => v.requestHelpers.fetchPlaylistsContaining
  );
  const loadComments = useAppContext((v) => v.requestHelpers.loadComments);
  const loadSubjects = useAppContext((v) => v.requestHelpers.loadSubjects);
  const userId = useKeyContext((v) => v.myState.userId);
  const prevUserIdRef = useRef(userId);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const onChangeVideoByUserStatus = useExploreContext(
    (v) => v.actions.onChangeVideoByUserStatus
  );
  const onEditVideoThumbs = useExploreContext(
    (v) => v.actions.onEditVideoThumbs
  );
  const onSetThumbRewardLevel = useExploreContext(
    (v) => v.actions.onSetThumbRewardLevel
  );
  const onAddTags = useContentContext((v) => v.actions.onAddTags);
  const onDeleteComment = useContentContext((v) => v.actions.onDeleteComment);
  const onDeleteContent = useContentContext((v) => v.actions.onDeleteContent);
  const onEditComment = useContentContext((v) => v.actions.onEditComment);
  const onEditContent = useContentContext((v) => v.actions.onEditContent);
  const onEditRewardComment = useContentContext(
    (v) => v.actions.onEditRewardComment
  );
  const onEditSubject = useContentContext((v) => v.actions.onEditSubject);
  const onInitContent = useContentContext((v) => v.actions.onInitContent);
  const onLikeComment = useContentContext((v) => v.actions.onLikeComment);
  const onLoadComments = useContentContext((v) => v.actions.onLoadComments);
  const onLoadMoreComments = useContentContext(
    (v) => v.actions.onLoadMoreComments
  );
  const onLoadMoreReplies = useContentContext(
    (v) => v.actions.onLoadMoreReplies
  );
  const onLoadMoreSubjectComments = useContentContext(
    (v) => v.actions.onLoadMoreSubjectComments
  );
  const onLoadMoreSubjectReplies = useContentContext(
    (v) => v.actions.onLoadMoreSubjectReplies
  );
  const onLoadMoreSubjects = useContentContext(
    (v) => v.actions.onLoadMoreSubjects
  );
  const onLoadRepliesOfReply = useContentContext(
    (v) => v.actions.onLoadRepliesOfReply
  );
  const onLoadSubjectRepliesOfReply = useContentContext(
    (v) => v.actions.onLoadSubjectRepliesOfReply
  );
  const onLoadSubjects = useContentContext((v) => v.actions.onLoadSubjects);
  const onLoadSubjectComments = useContentContext(
    (v) => v.actions.onLoadSubjectComments
  );
  const onLoadTags = useContentContext((v) => v.actions.onLoadTags);
  const onSetByUserStatus = useContentContext(
    (v) => v.actions.onSetByUserStatus
  );
  const navVideos = useExploreContext((v) => v.state.videos.navVideos);
  const { nextVideos } = navVideos;
  const nextVideosRef = useRef(nextVideos);
  const onSetPageTitle = useViewContext((v) => v.actions.onSetPageTitle);
  const onSetRewardLevel = useContentContext((v) => v.actions.onSetRewardLevel);
  const onUploadComment = useContentContext((v) => v.actions.onUploadComment);
  const onUploadReply = useContentContext((v) => v.actions.onUploadReply);
  const onUploadSubject = useContentContext((v) => v.actions.onUploadSubject);

  const {
    byUser,
    comments,
    commentsLoaded,
    commentsLoadMoreButton,
    content,
    isDeleted,
    description,
    rewardLevel,
    likes,
    loaded,
    notFound,
    pinnedCommentId,
    questions,
    recommendations,
    rewards,
    subjects,
    subjectsLoaded,
    subjectsLoadMoreButton,
    tags,
    timeStamp,
    title,
    uploader,
    viewCount,
    views
  } = useContentState({ contentType: 'video', contentId: videoId });
  const isVideoUnavailable = useMemo(
    () => !!notFound || !!isNotFound || !!isDeleted,
    [isDeleted, isNotFound, notFound]
  );
  const videoPageRef = useRef<HTMLDivElement | null>(null);
  const videoAnchorKey = useMemo(
    () => `video:${videoId}:${pathname.endsWith('/questions') ? 'questions' : 'watch'}`,
    [pathname, videoId]
  );
  const homeFeedActionIntent = useMemo(
    () =>
      getMatchingHomeFeedActionIntent({
        contentId: videoId,
        contentType: 'video',
        state: location.state
      }),
    [location.state, videoId]
  );
  const homeFeedNavigationState = useMemo(
    () =>
      getMatchingHomeFeedNavigationState({
        contentId: videoId,
        contentType: 'video',
        state: location.state
      }),
    [location.state, videoId]
  );
  const pageReady = loaded && !isVideoUnavailable;

  useRecordContentPageView({
    contentId: videoId,
    contentType: 'video',
    enabled: pageReady
  });

  useScrollAnchorRestoration({
    anchorKey: videoAnchorKey,
    containerRef: videoPageRef,
    ignoreSavedAnchor: Boolean(homeFeedNavigationState),
    initialScroll: { type: 'top' },
    itemsReady: pageReady
  });

  useEffect(() => {
    if (
      !pageReady ||
      !homeFeedNavigationState ||
      homeFeedNavigationState.action ||
      homeFeedActionIntent
    ) {
      return;
    }
    handleConsumeHomeFeedNavigationState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homeFeedActionIntent?.nonce, homeFeedNavigationState?.nonce, pageReady]);

  useEffect(() => {
    if (
      !pageReady ||
      !homeFeedNavigationState?.action ||
      homeFeedActionIntent
    ) {
      return;
    }

    addHomeFeedNavigationClearListeners();
    return removeHomeFeedNavigationClearListeners;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    homeFeedActionIntent?.nonce,
    homeFeedNavigationState?.action,
    homeFeedNavigationState?.nonce,
    pageReady
  ]);

  useEffect(() => {
    isMounted.current = true;
    return function cleanUp() {
      isMounted.current = false;
      clearCreditsPauseTimer();
    };
  }, []);

  useEffect(() => {
    clearCreditsPauseTimer();
    const userSwitched = prevUserIdRef.current !== userId;
    prevUserIdRef.current = userId;
    const dismissed = isPostVideoDiscoveryDismissed(userId);
    setDiscoveryDismissed(dismissed);
    if (!userId || dismissed || userSwitched) {
      setPostVideoDiscovery(null);
    }
  }, [userId]);

  useEffect(() => {
    clearCreditsPauseTimer();
    setIsVideoPlaying(false);
    setIsCinemaMode(false);
    setPostVideoDiscovery((prev) =>
      prev && prev.targetVideoId === videoId ? prev : null
    );
  }, [videoId]);

  useEffect(() => {
    const routeDiscovery = getMatchingPostVideoDiscoveryRouteState({
      videoId,
      state: location.state
    });
    if (!routeDiscovery) {
      return;
    }
    clearCreditsPauseTimer();
    setIsVideoPlaying(false);
    if (userId && !isPostVideoDiscoveryDismissed(userId)) {
      setPostVideoDiscovery(routeDiscovery);
    }
    navigate(
      {
        pathname: location.pathname,
        search: location.search,
        hash: location.hash
      },
      {
        replace: true,
        state: clearPostVideoDiscoveryRouteState(location.state)
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state, userId, videoId]);

  useEffect(() => {
    if (title) {
      onSetPageTitle(title);
    }
    return () => onSetPageTitle('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title]);

  useEffect(() => {
    const requestUserId = userId;
    const pageLoadKey = `${videoId}:${requestUserId || 0}`;
    setIsNotFound(false);
    if (!loaded && contentLoadKeyRef.current !== pageLoadKey) {
      contentLoadKeyRef.current = pageLoadKey;
      handleLoadVideoPage(pageLoadKey, requestUserId);
    }
    if (
      tags.length === 0 &&
      tagsHydratedKeyRef.current !== pageLoadKey &&
      tagsLoadKeyRef.current !== pageLoadKey
    ) {
      tagsLoadKeyRef.current = pageLoadKey;
      handleLoadTags(pageLoadKey, requestUserId);
    }
    if (!commentsLoaded && commentsLoadKeyRef.current !== pageLoadKey) {
      commentsLoadKeyRef.current = pageLoadKey;
      handleLoadComments(pageLoadKey, requestUserId);
    }
    if (!subjectsLoaded && subjectsLoadKeyRef.current !== pageLoadKey) {
      subjectsLoadKeyRef.current = pageLoadKey;
      handleLoadSubjects(pageLoadKey, requestUserId);
    }
    async function handleLoadVideoPage(loadKey: string, requestUserId: number) {
      try {
        setChangingPage(true);
        const { data } = await request.get(
          `${URL}/video/page?videoId=${videoId}`
        );
        if (
          checkUserChange(requestUserId) ||
          contentLoadKeyRef.current !== loadKey
        ) {
          return;
        }
        if (data.notFound) {
          return setIsNotFound(true);
        }
        if (isMounted.current) {
          onInitContent({
            ...data,
            contentId: videoId,
            contentType: 'video'
          });
        }
      } catch (error: any) {
        console.error(error.response || error);
      } finally {
        if (contentLoadKeyRef.current === loadKey) {
          contentLoadKeyRef.current = '';
          setChangingPage(false);
        }
      }
    }
    async function handleLoadComments(loadKey: string, requestUserId: number) {
      setLoadingComments(true);
      try {
        const { comments: loadedComments, loadMoreButton } =
          await loadComments({
            contentType: 'video',
            contentId: videoId
          });
        if (
          checkUserChange(requestUserId) ||
          commentsLoadKeyRef.current !== loadKey
        ) {
          return;
        }
        onLoadComments({
          comments: loadedComments,
          contentId: videoId,
          contentType: 'video',
          loadMoreButton
        });
      } finally {
        if (commentsLoadKeyRef.current === loadKey) {
          commentsLoadKeyRef.current = '';
          setLoadingComments(false);
        }
      }
    }
    async function handleLoadSubjects(loadKey: string, requestUserId: number) {
      try {
        const { results, loadMoreButton } = await loadSubjects({
          contentType: 'video',
          contentId: videoId
        });
        if (
          checkUserChange(requestUserId) ||
          subjectsLoadKeyRef.current !== loadKey
        ) {
          return;
        }
        onLoadSubjects({
          contentId: videoId,
          contentType: 'video',
          subjects: results,
          loadMoreButton
        });
      } finally {
        if (subjectsLoadKeyRef.current === loadKey) {
          subjectsLoadKeyRef.current = '';
        }
      }
    }
    async function handleLoadTags(loadKey: string, requestUserId: number) {
      try {
        const tags = await fetchPlaylistsContaining({ videoId });
        if (
          checkUserChange(requestUserId) ||
          tagsLoadKeyRef.current !== loadKey
        ) {
          return;
        }
        tagsHydratedKeyRef.current = loadKey;
        onLoadTags({ tags, contentId: videoId, contentType: 'video' });
      } finally {
        if (tagsLoadKeyRef.current === loadKey) {
          tagsLoadKeyRef.current = '';
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, loaded, commentsLoaded, subjectsLoaded, tags.length, userId]);

  useEffect(() => {
    nextVideosRef.current = nextVideos;
  }, [nextVideos]);

  useEffect(() => {
    const intent = homeFeedActionIntent;
    if (!intent || intent.action !== 'comment') return;
    if (consumedHomeFeedActionIntentRef.current === intent.nonce) return;
    if (!loaded || isVideoUnavailable) return;

    consumedHomeFeedActionIntentRef.current = intent.nonce;
    focusCommentInputFromHomeFeedIntent();
    handleConsumeHomeFeedActionIntent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    homeFeedActionIntent?.action,
    homeFeedActionIntent?.nonce,
    isVideoUnavailable,
    loaded
  ]);

  const { playlist: playlistId, continue: isContinuing } =
    queryString.parse(search);
  const normalizedPlaylistId = Number(playlistId) || 0;
  const currentNavKey = `${videoId}:${normalizedPlaylistId}:${isContinuing ? 1 : 0}:${userId || 0}`;
  const isQuestionsRoute = /\/questions\/?$/.test(pathname);
  const postVideoDiscoveryShown =
    !isQuestionsRoute &&
    !isVideoPlaying &&
    !isCinemaMode &&
    Boolean(userId) &&
    !discoveryDismissed &&
    postVideoDiscovery?.targetVideoId === videoId;

  return (
    <ErrorBoundary
      componentPath="VideoPage/index"
      className={css`
        width: CALC(100% - 2rem);
        height: 100%;
        margin-top: 1rem;
        margin-bottom: 1rem;
        @media (max-width: ${tabletMaxWidth}) {
          margin-top: 0;
          width: 100%;
        }
      `}
    >
      {(!loaded || isVideoUnavailable) && (
        <div
          style={{
            width: '100%',
            position: 'absolute'
          }}
        >
          {isVideoUnavailable ? (
            <InvalidPage text="Video does not exist" />
          ) : (
            <Loading style={{ height: '50vh' }} text="Loading Video..." />
          )}
        </div>
      )}
      <div
        ref={videoPageRef}
        className={css`
          width: 100%;
          height: 100%;
          margin-left: 1rem;
          display: grid;
          grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
          column-gap: 1.5rem;
          row-gap: 1.5rem;
          align-items: start;
          @media (max-width: ${tabletMaxWidth}) {
            grid-template-columns: minmax(0, 1fr);
            width: 100%;
            margin: 0;
            row-gap: 1rem;
          }
        `}
      >
        {loaded && !isVideoUnavailable && (
          <div
            data-scroll-anchor-id={`video:${videoId}:main`}
            data-scroll-anchor-secondary-id={String(videoId)}
            data-scroll-anchor-content-key={`video:${videoId}`}
            className={css`
              grid-column: 1;
              min-width: 0;
            `}
          >
            {userId === MIKEY_USER_ID && (
              <RouterLink
                to="/?home=teacher"
                className={css`
                  display: inline-flex;
                  align-items: center;
                  padding: 0.6rem 1rem;
                  margin-bottom: 0.7rem;
                  background: #edf5ff;
                  color: #2164ac;
                  font-weight: 700;
                  border-radius: 0.8rem;
                `}
              >
                ← Teacher Home
              </RouterLink>
            )}
            <Routes>
              <Route
                path="/*"
                element={
                  <Content
                    byUser={!!byUser}
                    content={content}
                    isContinuing={!!isContinuing}
                    questions={questions}
                    rewardLevel={rewardLevel}
                    title={title}
                    watchTabActive
                    uploader={uploader}
                    videoId={videoId}
                    onCinemaModeChange={setIsCinemaMode}
                    onVideoPlay={handleVideoPlay}
                    onVideoPause={handleVideoPause}
                    onVideoEnd={handleVideoEnd}
                    playlistId={normalizedPlaylistId}
                  />
                }
              />
              <Route
                path="/questions"
                element={
                  <Content
                    byUser={!!byUser}
                    content={content}
                    isContinuing={!!isContinuing}
                    questions={questions}
                    rewardLevel={rewardLevel}
                    title={title}
                    uploader={uploader}
                    videoId={videoId}
                    onVideoPlay={handleVideoPlay}
                    playlistId={normalizedPlaylistId}
                  />
                }
              />
            </Routes>
            {postVideoDiscoveryShown && postVideoDiscovery && (
              <PostVideoDiscoveryCard
                key={userId}
                completedVideoId={postVideoDiscovery.completedVideoId}
                trigger={postVideoDiscovery.trigger}
                userId={userId}
                onDismiss={handleDismissPostVideoDiscovery}
              />
            )}
            <div
              data-scroll-anchor-id={`video:${videoId}:details`}
              data-scroll-anchor-content-key={`video:${videoId}:details`}
              className={css`
                display: flex;
                flex-direction: column;
                margin-top: 1rem;
                width: 100%;
              `}
            >
              <Details
                addTags={onAddTags}
                byUser={!!byUser}
                changingPage={changingPage}
                rewardLevel={rewardLevel}
                likes={likes}
                content={content}
                description={description}
                changeByUserStatus={handleChangeByUserStatus}
                onEditFinish={handleEditVideoPage}
                onDelete={() => setConfirmModalShown(true)}
                onSetRewardLevel={handleSetRewardLevel}
                homeFeedActionIntent={homeFeedActionIntent}
                onConsumeHomeFeedActionIntent={
                  handleConsumeHomeFeedActionIntent
                }
                recommendations={recommendations}
                rewards={rewards}
                tags={tags}
                title={title}
                timeStamp={timeStamp}
                uploader={uploader}
                userId={userId}
                videoId={videoId}
                viewCount={viewCount}
                videoViews={views}
              />
              {rewards?.length > 0 && (
                <div
                  data-scroll-anchor-id={`video:${videoId}:rewards`}
                  data-scroll-anchor-content-key={`video:${videoId}:rewards`}
                  className={css`
                    background: #fff;
                    border-radius: ${borderRadius};
                    padding: 1.25rem;
                    margin-top: 1rem;
                    @media (max-width: ${tabletMaxWidth}) {
                      padding: 1rem;
                      border-radius: 0;
                    }
                  `}
                >
                  <RewardStatus
                    contentType="video"
                    contentId={videoId}
                    rewardLevel={byUser ? 5 : 0}
                    onCommentEdit={onEditRewardComment}
                    style={{ fontSize: '1.4rem' }}
                    rewards={rewards}
                  />
                </div>
              )}
            </div>
            <div
              data-scroll-anchor-id={`video:${videoId}:subjects`}
              data-scroll-anchor-content-key={`video:${videoId}:subjects`}
              className={css`
                background: #fff;
                border-radius: ${borderRadius};
                padding: 1.25rem;
                margin-top: 1rem;
                @media (max-width: ${tabletMaxWidth}) {
                  padding: 1rem;
                  border-radius: 0;
                }
              `}
            >
              <Subjects
                loadMoreButton={subjectsLoadMoreButton}
                subjects={subjects}
                onLoadMoreSubjects={onLoadMoreSubjects}
                onLoadSubjectComments={onLoadSubjectComments}
                onSubjectEditDone={onEditSubject}
                onSubjectDelete={(subjectId: number) =>
                  onDeleteContent({
                    contentType: 'subject',
                    contentId: subjectId
                  })
                }
                uploadSubject={onUploadSubject}
                contentId={videoId}
                contentType="video"
                rootRewardLevel={rewardLevel}
                commentActions={{
                  editRewardComment: onEditRewardComment,
                  onDelete: onDeleteComment,
                  onEditDone: onEditComment,
                  onLikeClick: onLikeComment,
                  onLoadMoreComments: onLoadMoreSubjectComments,
                  onLoadMoreReplies: onLoadMoreSubjectReplies,
                  onLoadRepliesOfReply: onLoadSubjectRepliesOfReply,
                  onUploadComment,
                  onUploadReply
                }}
              />
            </div>
            <div
              data-scroll-anchor-id={`video:${videoId}:comments`}
              data-scroll-anchor-content-key={`video:${videoId}:comments`}
              className={css`
                background: #fff;
                border-radius: ${borderRadius};
                padding: 1.25rem;
                margin-top: 1rem;
                @media (max-width: ${tabletMaxWidth}) {
                  padding: 1rem;
                  border-radius: 0;
                }
              `}
            >
              <p
                style={{
                  fontWeight: 'bold',
                  fontSize: '2.2rem',
                  color: Color.darkGray(),
                  margin: 0
                }}
              >
                {commentOnThisVideoLabel}
              </p>
              <Comments
                autoExpand
                comments={comments}
                inputAreaInnerRef={CommentInputAreaRef}
                inputTypeLabel={'comment'}
                isLoading={loadingComments}
                loadMoreButton={commentsLoadMoreButton}
                onCommentSubmit={onUploadComment}
                onDelete={onDeleteComment}
                onEditDone={onEditComment}
                onLikeClick={onLikeComment}
                onLoadMoreComments={onLoadMoreComments}
                onLoadMoreReplies={onLoadMoreReplies}
                onLoadRepliesOfReply={onLoadRepliesOfReply}
                onReplySubmit={onUploadReply}
                onRewardCommentEdit={onEditRewardComment}
                parent={{
                  contentType: 'video',
                  contentId: videoId,
                  pinnedCommentId,
                  rewardLevel,
                  uploader
                }}
                style={{ paddingTop: '0.75rem' }}
                userId={userId}
              />
            </div>
            <div
              className={css`
                height: 10rem;
                @media (max-width: ${tabletMaxWidth}) {
                  height: 1rem;
                }
              `}
            />
            {confirmModalShown && (
              <ConfirmModal
                title="Remove Video"
                onHide={() => setConfirmModalShown(false)}
                onConfirm={handleDeleteVideo}
              />
            )}
          </div>
        )}
        {loaded && !isVideoUnavailable && (
          <div
            data-scroll-anchor-id={`video:${videoId}:nav`}
            data-scroll-anchor-content-key={`video:${videoId}:nav`}
            className={css`
              grid-column: 2;
              @media (max-width: ${tabletMaxWidth}) {
                grid-column: 1;
              }
            `}
          >
            <NavMenu
              videoId={videoId}
              playlistId={playlistId ? Number(playlistId) : null}
              isContinuing={!!isContinuing}
              onNavVideosLoaded={handleNavVideosLoaded}
            />
          </div>
        )}
      </div>
    </ErrorBoundary>
  );

  function handleNavVideosLoaded({
    videoId: loadedVideoId,
    playlistId: loadedPlaylistId,
    isContinuing: loadedContinuing,
    userId: loadedUserId
  }: {
    videoId: number;
    playlistId: number;
    isContinuing: boolean;
    userId: number;
  }) {
    navVideosLoadedKeyRef.current = `${loadedVideoId}:${loadedPlaylistId}:${loadedContinuing ? 1 : 0}:${loadedUserId}`;
  }

  function clearCreditsPauseTimer() {
    if (creditsPauseTimerRef.current) {
      clearTimeout(creditsPauseTimerRef.current);
      creditsPauseTimerRef.current = null;
    }
  }

  function handleVideoPlay() {
    clearCreditsPauseTimer();
    setIsVideoPlaying(true);
    setPostVideoDiscovery(null);
  }

  function handleVideoPause({
    currentTime,
    duration,
    reachedMaxWatchDuration,
    hasPlayed,
    isStillPaused
  }: {
    currentTime: number;
    duration: number;
    reachedMaxWatchDuration: boolean;
    hasPlayed: boolean;
    isStillPaused: () => boolean;
  }) {
    setIsVideoPlaying(false);
    clearCreditsPauseTimer();
    const navVideosReady = navVideosLoadedKeyRef.current === currentNavKey;
    const hasNextVideos =
      navVideosReady &&
      getValidNextVideos(nextVideosRef.current, videoId).length > 0;
    const dismissed =
      discoveryDismissed || isPostVideoDiscoveryDismissed(userId);
    if (
      !shouldTriggerPostVideoDiscoveryOnPause({
        userId,
        hasPlayed,
        playlistId: normalizedPlaylistId,
        isContinuing: !!isContinuing,
        hasNextVideos,
        navVideosReady,
        currentTime,
        duration,
        reachedMaxWatchDuration,
        dismissed
      })
    ) {
      return;
    }
    const targetVideoId = videoId;
    const targetUserId = userId;
    creditsPauseTimerRef.current = setTimeout(() => {
      creditsPauseTimerRef.current = null;
      if (
        !isMounted.current ||
        !isStillPaused() ||
        prevUserIdRef.current !== targetUserId ||
        isPostVideoDiscoveryDismissed(targetUserId)
      ) {
        return;
      }
      setPostVideoDiscovery({
        targetVideoId,
        completedVideoId: targetVideoId,
        trigger: 'credits_pause'
      });
    }, 350);
  }

  function handleVideoEnd() {
    clearCreditsPauseTimer();
    setIsVideoPlaying(false);
    const navVideosReady = navVideosLoadedKeyRef.current === currentNavKey;
    const dismissed =
      discoveryDismissed || isPostVideoDiscoveryDismissed(userId);
    const action = resolvePostVideoEndAction({
      videoId,
      playlistId: normalizedPlaylistId,
      isContinuing: !!isContinuing,
      nextVideos: nextVideosRef.current,
      navVideosReady,
      userId,
      dismissed
    });
    if (action.navigateTo) {
      navigate(
        action.navigateTo,
        action.routeDiscoveryState
          ? { state: { postVideoDiscovery: action.routeDiscoveryState } }
          : undefined
      );
      return;
    }
    if (action.inlineDiscoveryState) {
      setPostVideoDiscovery(action.inlineDiscoveryState);
    }
  }

  function handleDismissPostVideoDiscovery() {
    clearCreditsPauseTimer();
    markPostVideoDiscoveryDismissed(userId);
    setDiscoveryDismissed(true);
    setPostVideoDiscovery(null);
  }

  async function handleDeleteVideo() {
    await deleteContent({ id: videoId, contentType: 'video' });
    onDeleteContent({ contentType: 'video', contentId: videoId });
  }

  async function handleEditVideoPage(params: any) {
    const data = await editContent(params);
    onEditContent({ data, contentType: 'video', contentId: videoId });
    onEditVideoThumbs({
      videoId,
      title: data.title,
      editedAt: data.editedAt,
      isAiPolished: data.isAiPolished,
      url: data.content
    });
  }

  function handleChangeByUserStatus({
    contentId,
    contentType,
    byUser
  }: {
    contentId: number;
    contentType: string;
    byUser: boolean;
  }) {
    onSetByUserStatus({ contentId, contentType, byUser });
    onChangeVideoByUserStatus({ videoId, byUser });
  }

  function handleSetRewardLevel({
    contentId,
    contentType,
    rewardLevel,
    rewardLevelRevision
  }: {
    contentId: number;
    contentType: string;
    rewardLevel: number;
    rewardLevelRevision?: number;
  }) {
    const rewardLevelApplied = onSetRewardLevel({
      contentType,
      contentId,
      rewardLevel,
      rewardLevelRevision
    });
    if (rewardLevelApplied !== false) {
      onSetThumbRewardLevel({ videoId, rewardLevel });
    }
  }

  function handleConsumeHomeFeedActionIntent() {
    navigate(
      {
        pathname: location.pathname,
        search: location.search,
        hash: location.hash
      },
      {
        replace: true,
        state: clearHomeFeedActionIntentState(location.state)
      }
    );
  }

  function handleConsumeHomeFeedNavigationState() {
    navigate(
      {
        pathname: location.pathname,
        search: location.search,
        hash: location.hash
      },
      {
        replace: true,
        state: clearHomeFeedNavigationState(location.state)
      }
    );
  }

  function focusCommentInputFromHomeFeedIntent() {
    focusHomeFeedCommentIntentTarget(CommentInputAreaRef);
  }

  function addHomeFeedNavigationClearListeners() {
    const appScroller = document.getElementById('App');
    appScroller?.addEventListener('scroll', handleHomeFeedNavigationScroll, {
      passive: true
    });
    window.addEventListener('wheel', handleHomeFeedNavigationUserScroll, {
      capture: true,
      passive: true
    });
    window.addEventListener('touchmove', handleHomeFeedNavigationUserScroll, {
      capture: true,
      passive: true
    });
    window.addEventListener('keydown', handleHomeFeedNavigationKeyDown, {
      capture: true
    });
  }

  function removeHomeFeedNavigationClearListeners() {
    const appScroller = document.getElementById('App');
    appScroller?.removeEventListener('scroll', handleHomeFeedNavigationScroll);
    window.removeEventListener('wheel', handleHomeFeedNavigationUserScroll, {
      capture: true
    });
    window.removeEventListener('touchmove', handleHomeFeedNavigationUserScroll, {
      capture: true
    });
    window.removeEventListener('keydown', handleHomeFeedNavigationKeyDown, {
      capture: true
    });
  }

  function handleHomeFeedNavigationUserScroll() {
    handleConsumeHomeFeedNavigationState();
  }

  function handleHomeFeedNavigationScroll() {
    if (scrollAnchorSavesAreSuppressed()) return;
    handleConsumeHomeFeedNavigationState();
  }

  function handleHomeFeedNavigationKeyDown(event: KeyboardEvent) {
    if (!homeFeedNavigationKeyShouldClear(event)) return;
    handleConsumeHomeFeedNavigationState();
  }
}
