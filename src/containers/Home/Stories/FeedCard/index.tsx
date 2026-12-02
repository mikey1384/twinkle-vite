import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import Heading from '~/components/ContentPanel/Heading';
import AskAgentButton from '~/components/Buttons/AskAgentButton';
import {
  DomainLaunchOwnerMenu,
  DomainLaunchSparkles,
  DomainLaunchUndoToast,
  domainLaunchCardFrameClass
} from '~/components/DomainLaunchCard';
import Body, {
  HomeFeedCommentPreview,
  getRenderableHomeFeedPreviewComments
} from './Body';
import Actions from './Actions';
import ErrorBoundary from '~/components/ErrorBoundary';
import { css } from '@emotion/css';
import {
  Color,
  borderRadius,
  desktopMinWidth,
  mobileMaxWidth,
  tabletMaxWidth
} from '~/constants/css';
import { useCardWindow } from '../hooks/useCardWindow';
import {
  RouteNavigateBridge,
  useStableNavigate
} from '~/helpers/hooks/useStableNavigate';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import {
  useContentState,
  useLiveComment,
  useMyLevel
} from '~/helpers/hooks';
import {
  determineUserCanRewardThis,
  determineXpButtonDisabled
} from '~/helpers';
import { getFeedRowObservedAt } from '~/helpers/liveComments';
import {
  getContentPanelCommentActionLabel,
  getContentPanelRewardActionBlockedReason,
  isContentPanelCommentActionEnabled,
  isContentPanelLikeActionEnabled,
  isContentPanelRecommendActionEnabled,
  isContentPanelRewardActionEnabled,
  isContentPanelRewardActionSupported,
  isHomeFeedRecommendActionSupported
} from '~/helpers/contentActionAvailability';
import {
  getHomeFeedContentPath,
  normalizeRootType,
  shouldUseExplicitFeedCardNavigation,
  shouldSkipFeedCardNavigation
} from './helpers/navigation';
import {
  consumePopupDismissNavigationSuppression,
  popupDismissNavigationFeedCardTargetProps,
  shouldSuppressPopupDismissNavigation
} from '~/helpers/popupDismissNavigation';
import { getFeedCardSizing, type FeedCardSizing } from './helpers/sizing';
import { latestArenaResult } from './helpers/arenaResult';
import { chooseHomeFeedPreviewComment } from './helpers/previewComments';
import { suppressGhostTapAfterNavigation } from './helpers/ghostTap';
import {
  getHomeFeedFinalRewardLevel,
  type HomeFeedActionType
} from './helpers/actionState';
import {
  createHomeFeedActionIntent,
  createHomeFeedNavigationState
} from '~/helpers/homeFeedActionIntent';
import { saveScrollAnchorForElement } from '~/helpers/hooks/useScrollAnchorRestoration';
import { useOwnerFeedCardFrameCount } from '~/helpers/hooks/useOwnerTrace';
import { normalizeViewCount } from '~/helpers/viewCount';
import { trackEvent } from '~/helpers/analytics';
import {
  isOwnerTraceActive,
  measureOwnerFeedText,
  noteOwnerTraceTap,
  recordOwnerTrace,
  takeOwnerTraceTap
} from '~/helpers/ownerTrace';
import { homeFeedHydrationPacer } from './hydrationPacer';

const SHOWCASE_CARD_CLASS = 'home-feed-card--showcase';
const HOME_FEED_CARD_LAYOUT_CACHE_LIMIT = 600;
const HOME_FEED_CARD_LAYOUT_VERSION = 'subject-mobile-media-v2';
const HOME_FEED_PRIMARY_TEXT_SELECTOR = '.home-feed-card__primary-preview-text';
const HOME_FEED_CARD_TAP_MOVEMENT_THRESHOLD_PX = 10;
const HOME_FEED_CARD_TAP_SCROLL_THRESHOLD_PX = 2;
const homeFeedCardSizingCache = new Map<string, FeedCardSizing>();
const homeFeedContentHydrationRequests = new Set<string>();
const EMPTY_PREVIEW_CONTENT = {};
const EMPTY_PREVIEW_COMMENTS: any[] = [];

const askCornerClass = css`
  position: absolute;
  top: 1.2rem;
  right: 1.2rem;
  z-index: 2;
  display: inline-flex;
  @media (max-width: ${mobileMaxWidth}) {
    top: 1rem;
    right: 1rem;
  }
`;

// Home feed kinds the agent can read (twinkle-api websiteAgent/askedContent.ts)
const ASK_NOUNS: Record<string, string> = {
  subject: 'post',
  comment: 'comment',
  video: 'video',
  url: 'link',
  aiStory: 'AI story',
  dailyReflection: 'daily reflection',
  bounty: 'bounty',
  build: 'app',
  sharedTopic: 'shared prompt',
  xpChange: 'daily reward',
  meetupQuestStep: 'Bridge Builder step',
  arenaChallenge: 'Arena challenge',
  aiCard: 'AI card'
};

// Memoized: Stories re-renders for its own state (loading flags, banners) and
// with parent updates. The props are the feed row and primitives, so an
// unchanged card skips those passes instead of re-rendering every row.
export default memo(HomeFeedCard);

function HomeFeedCard({
  feed,
  feedAnchorId,
  homeFeedAnchorKey,
  index,
  showcase = false,
  totalCount,
  theme
}: {
  feed: any;
  feedAnchorId?: string;
  homeFeedAnchorKey?: string;
  index: number;
  // Showcase mode (profile Notable Activities) hides the uploader heading,
  // actions footer, and comment preview — leaving a read-only rich preview.
  showcase?: boolean;
  totalCount: number;
  theme?: string;
}) {
  const contentId = Number(feed?.contentId || 0);
  const contentType = String(feed?.contentType || '');
  // what the Ask Zero/Ciel button attaches; the server re-reads it as the member
  const askContext = useMemo(() => {
    const noun =
      contentType === 'pass'
        ? feed?.rootType === 'achievement'
          ? 'achievement unlock'
          : 'mission pass'
        : ASK_NOUNS[contentType];
    if (!noun || !contentId) return null;
    return {
      kind: contentType,
      id: contentId,
      ...(contentType === 'pass' && feed?.rootType ? { rootType: String(feed.rootType) } : {}),
      label: `this ${noun}`
    };
  }, [contentId, contentType, feed?.rootType]);
  // Not the router hook useNavigate: it re-renders every card whenever
  // <Routes> re-renders (see useStableNavigate).
  const { navigate, routeNavigateRef } = useStableNavigate();
  const profileTheme = useKeyContext((v) => v.myState.profileTheme);
  const level = useKeyContext((v) => v.myState.level);
  const userId = useKeyContext((v) => v.myState.userId);
  const { canReward } = useMyLevel();
  const likeContent = useAppContext((v) => v.requestHelpers.likeContent);
  const deleteContent = useAppContext((v) => v.requestHelpers.deleteContent);
  const loadFeedContent = useAppContext(
    (v) => v.requestHelpers.loadFeedContent
  );
  const loadComments = useAppContext((v) => v.requestHelpers.loadComments);
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const onDeleteContent = useContentContext((v) => v.actions.onDeleteContent);
  const onEditContent = useContentContext((v) => v.actions.onEditContent);
  const onInitContent = useContentContext((v) => v.actions.onInitContent);
  const onLikeContent = useContentContext((v) => v.actions.onLikeContent);
  const onLoadComments = useContentContext((v) => v.actions.onLoadComments);
  const onSyncServerComments = useContentContext(
    (v) => v.actions.onSyncServerComments
  );
  const contentState = useContentState({ contentId, contentType });
  const [likeLoading, setLikeLoading] = useState(false);
  const [likeBurstNonce, setLikeBurstNonce] = useState(0);
  const [primaryTextTruncated, setPrimaryTextTruncated] = useState(false);
  const [domainLaunchUndoShown, setDomainLaunchUndoShown] = useState(false);
  const [domainLaunchUndoing, setDomainLaunchUndoing] = useState(false);
  const [domainLaunchUndoError, setDomainLaunchUndoError] = useState('');
  const domainLaunchUndoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  useEffect(() => {
    return () => {
      if (domainLaunchUndoTimerRef.current) {
        clearTimeout(domainLaunchUndoTimerRef.current);
      }
    };
  }, []);
  const loadingRef = useRef<string | null>(null);
  const previewCommentLoadingRef = useRef<string | null>(null);
  const tapNavigationRef = useRef<{
    moved: boolean;
    pointerId: number;
    scrollLeft: number;
    scrollTop: number;
    startX: number;
    startY: number;
  } | null>(null);
  const feedPreviewContent = feed?.previewContent || EMPTY_PREVIEW_CONTENT;
  const feedPreviewComments = Array.isArray(feed?.comments)
    ? feed.comments
    : EMPTY_PREVIEW_COMMENTS;
  const feedRowObservedAt = getFeedRowObservedAt(feed);
  // A feed response is canonical server state, so its comments update the
  // content entry every surface reads instead of staying a second copy that
  // render-time logic has to arbitrate. The row carries when its request was
  // issued, so a broadcast this client received later still wins.
  useEffect(() => {
    if (!feedRowObservedAt) return;
    onSyncServerComments({
      comments: [
        ...(Array.isArray(feed?.comments) ? feed.comments : []),
        // a comment card's own payload is a copy of that comment too
        ...(contentType === 'comment' && contentId
          ? [{ ...(feed?.previewContent || {}), ...feed, id: contentId }]
          : [])
      ],
      observedAt: feedRowObservedAt
    });
    // onSyncServerComments is a stable context helper.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedRowObservedAt, feed, contentId, contentType]);
  const contentComments = Array.isArray(contentState.comments)
    ? contentState.comments
    : EMPTY_PREVIEW_COMMENTS;
  const selectedPreviewComments = useMemo(
    () => getHomeFeedCardPreviewComments({ contentComments, feedPreviewComments }),
    [contentComments, feedPreviewComments]
  );
  // The shown preview comment can still be a feed payload snapshot, which is
  // never refetched. Overlay the canonical copy so an AI Energy reply that has
  // since been sponsored and generated shows its answer here instead of the
  // "needs AI Energy" placeholder, and so this card sizes on what it renders.
  const livePreviewComment = useLiveComment(selectedPreviewComments[0]);
  const previewComments = useMemo(
    () => livePreviewComment === selectedPreviewComments[0]
      ? selectedPreviewComments
      : [livePreviewComment, ...selectedPreviewComments.slice(1)],
    [livePreviewComment, selectedPreviewComments]
  );
  const renderablePreviewComments = useMemo(
    () => getRenderableHomeFeedPreviewComments(previewComments),
    [previewComments]
  );
  const feedIdentity =
    feedAnchorId ||
    feed?.feedId ||
    feed?.id ||
    feed?.timeStamp ||
    feed?.lastInteraction ||
    index;
  const previewContentForSecretState = useMemo(() => ({
    ...feed,
    ...feedPreviewContent,
    id: contentId,
    contentId,
    contentType,
    rootType: feedPreviewContent.rootType || feed?.rootType
  }), [feed, feedPreviewContent, contentId, contentType]);
  const preliminaryRootType = contentState.loaded
    ? contentState.rootType || previewContentForSecretState.rootType
    : previewContentForSecretState.rootType;
  const normalizedRootType = useMemo(
    () => normalizeRootType(preliminaryRootType),
    [preliminaryRootType]
  );
  const rootContentState = useContentState({
    contentType: normalizedRootType || '',
    contentId:
      (contentState.loaded
        ? contentState.rootId || previewContentForSecretState.rootId
        : previewContentForSecretState.rootId) || 0
  });
  const previewRootObjForSecretState = useMemo(
    () => mergePreviewSubjectSecretState(
      previewContentForSecretState.rootObj,
      contentState.rootObj
    ),
    [previewContentForSecretState.rootObj, contentState.rootObj]
  );
  const rootObj = useMemo(() => {
    const previewRootObj = previewRootObjForSecretState || EMPTY_PREVIEW_CONTENT;
    if (!(rootContentState?.id || rootContentState?.notFound)) {
      return previewRootObj;
    }
    return {
      ...previewRootObj,
      ...rootContentState,
      secretShown: Boolean(
        previewRootObj.secretShown || rootContentState.secretShown
      )
    };
  }, [previewRootObjForSecretState, rootContentState]);
  const preliminaryTargetObj = useMemo(
    () => mergePreviewTargetSecretState(
      previewContentForSecretState.targetObj,
      contentState.targetObj,
      preliminaryRootType
    ),
    [previewContentForSecretState.targetObj, contentState.targetObj, preliminaryRootType]
  );
  const preliminaryContentForSecretState = contentState.loaded
    ? {
        ...previewContentForSecretState,
        ...contentState,
        targetObj: preliminaryTargetObj
      }
    : {
        ...previewContentForSecretState,
        comments: previewComments,
        loaded: false
      };
  const secretHiddenForPreview = getHomeFeedSecretHidden({
    content: preliminaryContentForSecretState,
    rootObj,
    targetObj: preliminaryTargetObj,
    userId
  });
  const hasPreviewCommentSlot =
    !showcase &&
    !secretHiddenForPreview &&
    renderablePreviewComments.length > 0;
  const baseFeedContent = useMemo(() => ({
    ...previewContentForSecretState,
    __homeFeedHasCommentPreview: hasPreviewCommentSlot
  }), [previewContentForSecretState, hasPreviewCommentSlot]);
  const appliedContent = useMemo(() => contentState.loaded
    ? mergeLoadedFeedContentWithPreviewState({
        contentState,
        previewComments,
        previewContent: baseFeedContent
      })
    : {
        ...baseFeedContent,
        comments: previewComments,
        loaded: false,
        previewLoaded: Boolean(
          contentState.previewLoaded || previewComments.length
        )
      }, [contentState, previewComments, baseFeedContent]);
  const calculatedSizing = useMemo(
    () => getFeedCardSizing({ content: appliedContent, rootObj, showcase, userId }),
    [appliedContent, rootObj, showcase, userId]
  );
  const sizingKey = `${HOME_FEED_CARD_LAYOUT_VERSION}:${
    showcase ? 'showcase' : 'feed'
  }:${contentType}:${contentId}:${feedIdentity}:${
    userId || 0
  }:${hasPreviewCommentSlot ? 'comment-preview' : 'no-comment-preview'}:${
    calculatedSizing.flags.secretHidden ? 'secret-hidden' : 'secret-open'
  }`;
  const placeholderHeightKey = `home-feed-${sizingKey}`;
  const sizing = useMemo(
    () => getStableHomeFeedCardSizing(sizingKey, calculatedSizing),
    [sizingKey, calculatedSizing]
  );
  const tabletMediaAttachmentClassName =
    sizing.main.size === 'media-attachment-with-text'
      ? 'home-feed-card--tablet-media-attachment'
      : '';
  const {
    visibilityRef: VisibilityRef,
    panelRef: measurePanel,
    panelElementRef: PanelRef,
    nearViewportRef,
    contentShown,
    placeholderHeight
  } = useCardWindow({ cacheKey: placeholderHeightKey, alwaysShow: showcase });
  const sizingStyle = useMemo(() => ({
    '--home-feed-card-body-height': sizing.card.bodyHeight,
    '--home-feed-card-comment-embed-panel-height':
      sizing.card.commentEmbedPanelHeight,
    '--home-feed-card-comment-embed-mobile-panel-height':
      sizing.card.mobileCommentEmbedPanelHeight,
    '--home-feed-card-comment-preview-height': sizing.card.commentPreviewHeight,
    '--home-feed-card-heading-height': sizing.card.headingHeight,
    '--home-feed-card-height': sizing.card.desktopHeight,
    '--home-feed-card-mobile-body-height': sizing.card.mobileBodyHeight,
    '--home-feed-card-mobile-comment-preview-height':
      sizing.card.mobileCommentPreviewHeight,
    '--home-feed-card-mobile-heading-height': sizing.card.mobileHeadingHeight,
    '--home-feed-card-mobile-height': sizing.card.mobileHeight,
    '--home-feed-card-subject-secret-panel-height':
      sizing.card.subjectSecretPanelHeight,
    '--home-feed-card-subject-secret-mobile-panel-height':
      sizing.card.mobileSubjectSecretPanelHeight,
    '--home-feed-card-text-fit-panel-height': sizing.card.textFitPanelHeight,
    '--home-feed-card-text-fit-mobile-panel-height':
      sizing.card.mobileTextFitPanelHeight
  }) as React.CSSProperties & Record<string, string>, [sizing]);
  const placeholderStyle: React.CSSProperties = placeholderHeight
    ? { ...sizingStyle, height: placeholderHeight }
    : sizingStyle;
  useOwnerFeedCardFrameCount(contentType, isOwnerTraceActive() ? {
    feed, visibility: nearViewportRef.current, content: contentState, preview: livePreviewComment,
    shown: contentShown, theme: theme || profileTheme, level,
    likeLoading, truncated: primaryTextTruncated, placeholderHeight
  } : undefined);
  const shouldHydrate =
    contentId > 0 &&
    Boolean(contentType) &&
    (!contentState.loaded ||
      (contentType === 'domainLaunch' &&
        !contentState.notFound &&
        typeof (contentState as any).canHide !== 'boolean'));
  const hydrationRequestKey = getHomeFeedContentHydrationKey(
    contentType,
    contentId,
    userId
  );
  const commentsCount = getHomeFeedPreviewCommentCount(appliedContent);
  const shouldLoadPreviewComment =
    !showcase &&
    contentShown &&
    !secretHiddenForPreview &&
    contentId > 0 &&
    Boolean(contentType) &&
    commentsCount > 0 &&
    (!contentState.commentsLoaded || contentComments.length === 0) &&
    !contentState.previewLoaded &&
    renderablePreviewComments.length === 0;

  useEffect(() => {
    if (!shouldHydrate || loadingRef.current === hydrationRequestKey) return;
    if (homeFeedContentHydrationRequests.has(hydrationRequestKey)) return;
    const requestUserId = userId;
    loadingRef.current = hydrationRequestKey;
    homeFeedContentHydrationRequests.add(hydrationRequestKey);
    hydrateContent();

    async function hydrateContent() {
      let data: any = null;
      try {
        data = await loadFeedContent({
          contentId,
          contentType,
          rootType: feed?.rootType
        });
      } catch (error) {
        if (!checkUserChange(requestUserId)) console.error(error);
      }
      if (!data || checkUserChange(requestUserId)) {
        releaseHydration();
        return;
      }
      // Replies that land together are applied a few per frame, nearby
      // cards first (hydrationPacer.ts). The request stays marked in flight
      // until it is applied, so a remount in between cannot refetch it.
      homeFeedHydrationPacer.enqueue(() => {
        releaseHydration();
        if (checkUserChange(requestUserId)) return;
        onInitContent({
          ...(feed?.feedId ? { ...data, feedId: feed.feedId } : data)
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
      }, () => nearViewportRef.current);
    }

    function releaseHydration() {
      if (loadingRef.current === hydrationRequestKey) {
        loadingRef.current = null;
      }
      homeFeedContentHydrationRequests.delete(hydrationRequestKey);
    }
    // checkUserChange/loadFeedContent/onInitContent are stable context helpers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    shouldHydrate,
    hydrationRequestKey,
    contentId,
    contentType,
    userId,
    feed?.rootType,
    feed?.feedId
  ]);

  useEffect(() => {
    setLikeLoading(false);
  }, [userId]);

  useEffect(() => {
    const requestKey = `${userId || 0}:${contentType}:${contentId}:preview-comments`;
    if (
      !shouldLoadPreviewComment ||
      previewCommentLoadingRef.current === requestKey
    ) {
      return;
    }
    const requestUserId = userId;
    previewCommentLoadingRef.current = requestKey;
    loadPreviewComment();

    async function loadPreviewComment() {
      try {
        const data = await loadComments({
          contentId,
          contentType,
          limit: 5,
          isPreview: true
        });
        if (!data) return;
        if (checkUserChange(requestUserId)) return;
        onLoadComments({
          comments: Array.isArray(data.comments) ? data.comments : [],
          contentId,
          contentType,
          isPreview: true,
          loadMoreButton: Boolean(data.loadMoreButton)
        });
      } catch (error) {
        if (checkUserChange(requestUserId)) return;
        console.error(error);
      } finally {
        if (previewCommentLoadingRef.current === requestKey) {
          previewCommentLoadingRef.current = null;
        }
      }
    }
    // checkUserChange/loadComments/onLoadComments are stable context helpers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldLoadPreviewComment, contentId, contentType, userId]);

  useEffect(() => {
    if (!contentShown) {
      setPrimaryTextTruncated(false);
      return;
    }

    const panel = PanelRef.current;
    if (!panel) return;
    const mainPreview = panel.querySelector<HTMLElement>('.home-feed-card__panel-preview');
    const textElements = mainPreview?.querySelectorAll<HTMLElement>(
      HOME_FEED_PRIMARY_TEXT_SELECTOR
    );
    // Arena/reward/book-only previews have no truncated primary text. Avoid
    // observing their entire heading, avatars, controls and reward subtree.
    if (!mainPreview || !textElements?.length) {
      setPrimaryTextTruncated(false);
      return;
    }
    const measuredPanel = panel;

    let animationFrame = 0;
    let destroyed = false;
    const resizeObserver =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(schedulePrimaryTextTruncationMeasure)
        : null;
    const mutationObserver =
      typeof MutationObserver === 'function'
        ? new MutationObserver(schedulePrimaryTextTruncationMeasure)
        : null;

    resizeObserver?.observe(mainPreview);
    textElements.forEach((element) => resizeObserver?.observe(element));
    mutationObserver?.observe(mainPreview, {
      attributes: true,
      attributeFilter: ['class', 'style'],
      characterData: true,
      childList: true,
      subtree: true
    });
    window.addEventListener('resize', schedulePrimaryTextTruncationMeasure);
    document.fonts?.ready
      .then(() => {
        if (!destroyed) schedulePrimaryTextTruncationMeasure();
      })
      .catch(() => undefined);
    schedulePrimaryTextTruncationMeasure();

    return function cleanUpPrimaryTextTruncationMeasure() {
      destroyed = true;
      if (animationFrame) cancelAnimationFrame(animationFrame);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      window.removeEventListener(
        'resize',
        schedulePrimaryTextTruncationMeasure
      );
    };

    function schedulePrimaryTextTruncationMeasure() {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(() => {
        if (destroyed) return;
        const nextTruncated = measureOwnerFeedText(() =>
          hasHomeFeedPrimaryTextTruncation(measuredPanel)
        );
        setPrimaryTextTruncated((current) =>
          current === nextTruncated ? current : nextTruncated
        );
      });
    }
  }, [contentShown, sizingKey, appliedContent, PanelRef]);

  const headingAction = useMemo(() => {
    if (appliedContent.commentId) {
      if (appliedContent.targetObj?.comment?.notFound) {
        return `replied${
          appliedContent.rootType && appliedContent.rootType !== 'user'
            ? ' on'
            : ''
        }`;
      }
      return 'replied to';
    }
    if (appliedContent.rootType === 'subject') return 'responded to';
    if (appliedContent.rootType === 'user') return 'posted a profile message';
    return 'commented on';
  }, [
    appliedContent.commentId,
    appliedContent.rootType,
    appliedContent.targetObj?.comment?.notFound
  ]);

  const contentPath = useMemo(
    () =>
      getHomeFeedContentPath({
        contentId,
        contentType,
        rootType: appliedContent.rootType
      }),
    [appliedContent.rootType, contentId, contentType]
  );
  const likes = Array.isArray(appliedContent.likes) ? appliedContent.likes : [];
  const rewards = Array.isArray(appliedContent.rewards)
    ? appliedContent.rewards
    : [];
  const recommendations = Array.isArray(appliedContent.recommendations)
    ? appliedContent.recommendations
    : [];
  const likesCount = Number(
    appliedContent.likes?.length || appliedContent.numLikes || 0
  );
  const rewardsCount = getHomeFeedRewardsCount({
    fallbackCount: appliedContent.numRewards,
    rewards
  });
  const recommendationsCount = Number(
    recommendations.length || appliedContent.numRecommendations || 0
  );
  const viewCount =
    contentType === 'build'
      ? undefined
      : normalizeViewCount(appliedContent.viewCount);
  const likedByUser = likes.some(
    (like: any) => Number(like.id) === Number(userId)
  );
  const rewardedByUser = rewards.some(
    (reward: any) => Number(reward.rewarderId) === Number(userId)
  );
  const recommendedByUser = recommendations.some(
    (recommendation: any) => Number(recommendation.userId) === Number(userId)
  );
  const finalRewardLevel = getHomeFeedFinalRewardLevel({
    content: appliedContent,
    rootObj
  });
  const userCanRewardThis = determineUserCanRewardThis({
    userLevel: level,
    canReward,
    recommendations,
    uploader: appliedContent.uploader,
    userId
  });
  const xpButtonDisabled = determineXpButtonDisabled({
    rewardLevel: finalRewardLevel,
    rewards,
    myId: userId,
    xpRewardInterfaceShown: false
  });
  const signInRequired = !userId;
  const actionsReady = Boolean(appliedContent.loaded);
  const secretHidden = sizing.flags.secretHidden;
  const likeDisabled =
    likeLoading ||
    !isContentPanelLikeActionEnabled({
      actionsReady,
      contentType,
      secretHidden
    });
  const commentDisabled = !isContentPanelCommentActionEnabled({
    actionsReady,
    contentType,
    secretHidden
  });
  const rewardShown =
    isContentPanelRewardActionSupported(contentType) && !secretHidden;
  const recommendShown =
    isHomeFeedRecommendActionSupported(contentType) && !secretHidden;
  const rewardDisableReason = getContentPanelRewardActionBlockedReason({
    actionsReady,
    contentType,
    secretHidden,
    userCanRewardThis,
    userId,
    uploaderId: appliedContent.uploader?.id,
    xpButtonDisabled
  });
  const rewardDisabled =
    rewardShown &&
    !isContentPanelRewardActionEnabled({
      actionsReady,
      contentType,
      secretHidden,
      userCanRewardThis,
      xpButtonDisabled
    });
  const recommendDisabled =
    recommendShown &&
    !isContentPanelRecommendActionEnabled({
      actionsReady,
      contentType,
      secretHidden
    });
  const commentLabel = getContentPanelCommentActionLabel(contentType);
  const appliedTheme = theme || profileTheme;

  const isDomainLaunchCard = contentType === 'domainLaunch';

  async function handleConfirmHideDomainLaunch() {
    const requestUserId = userId;
    const result = await deleteContent({
      id: contentId,
      contentType: 'domainLaunch'
    });
    if (checkUserChange(requestUserId)) return;
    if (!result?.success) {
      throw new Error('Hide failed');
    }
    onDeleteContent({ contentType: 'domainLaunch', contentId });
    setDomainLaunchUndoError('');
    setDomainLaunchUndoShown(true);
    if (domainLaunchUndoTimerRef.current) {
      clearTimeout(domainLaunchUndoTimerRef.current);
    }
    domainLaunchUndoTimerRef.current = setTimeout(() => {
      setDomainLaunchUndoShown(false);
    }, 6000);
  }

  async function handleUndoHideDomainLaunch() {
    if (domainLaunchUndoing) return;
    if (domainLaunchUndoTimerRef.current) {
      clearTimeout(domainLaunchUndoTimerRef.current);
      domainLaunchUndoTimerRef.current = null;
    }
    const requestUserId = userId;
    setDomainLaunchUndoing(true);
    setDomainLaunchUndoError('');
    try {
      const result = await deleteContent({
        id: contentId,
        contentType: 'domainLaunch',
        undo: true
      });
      if (checkUserChange(requestUserId)) return;
      if (result?.success) {
        onEditContent({
          contentType: 'domainLaunch',
          contentId,
          data: { isDeleted: false }
        });
        setDomainLaunchUndoShown(false);
      } else {
        setDomainLaunchUndoError('Could not restore post. Try again.');
      }
    } catch (error) {
      console.error(error);
      if (!checkUserChange(requestUserId)) {
        setDomainLaunchUndoError('Could not restore post. Try again.');
      }
    } finally {
      if (!checkUserChange(requestUserId)) {
        setDomainLaunchUndoing(false);
      }
    }
  }

  if (
    !contentId ||
    !contentType ||
    appliedContent.notFound ||
    appliedContent.isDeleted ||
    appliedContent.isDeleteNotification
  ) {
    if (isDomainLaunchCard && domainLaunchUndoShown) {
      return (
        <DomainLaunchUndoToast
          error={domainLaunchUndoError}
          undoing={domainLaunchUndoing}
          onUndo={handleUndoHideDomainLaunch}
        />
      );
    }
    return null;
  }

  return (
    <ErrorBoundary componentPath="Home/Stories/FeedCard">
      <div
        ref={VisibilityRef}
        style={{ position: 'relative', zIndex: totalCount - index }}
      >
        <RouteNavigateBridge navigateRef={routeNavigateRef} />
        {contentShown ? (
          <div
            ref={measurePanel}
            className={`${visiblePanelClass} ${tabletMediaAttachmentClassName} ${
              showcase ? SHOWCASE_CARD_CLASS : ''
            }`}
            style={sizingStyle}
          >
            <article
              {...popupDismissNavigationFeedCardTargetProps}
              className={`${cardClass} ${sizing.card.className} ${tabletMediaAttachmentClassName} ${
                showcase ? SHOWCASE_CARD_CLASS : ''
              } ${
                isDomainLaunchCard
                  ? `home-feed-card--domain-launch ${domainLaunchCardFrameClass}`
                  : ''
              }`}
              style={sizingStyle}
              tabIndex={0}
              onClick={handleCardClick}
              onKeyDown={handleCardKeyDown}
              onPointerCancel={handleCardPointerCancel}
              onPointerDown={handleCardPointerDown}
              onPointerMove={handleCardPointerMove}
              onPointerUp={handleCardPointerUp}
            >
              {isDomainLaunchCard ? <DomainLaunchSparkles /> : null}
              {isDomainLaunchCard &&
              !showcase &&
              appliedContent.loaded &&
              Boolean(appliedContent.canHide ?? feedPreviewContent.canHide) &&
              appliedContent.hostname ? (
                <DomainLaunchOwnerMenu
                  hostname={String(appliedContent.hostname)}
                  liveUrl={
                    String(appliedContent.liveUrl || '') ||
                    `https://${String(appliedContent.hostname)}`
                  }
                  onConfirmHide={handleConfirmHideDomainLaunch}
                />
              ) : null}
              {!showcase && appliedContent.loaded && askContext && !signInRequired ? (
                // the card's top-right corner, beside the author line: the
                // actions row below is already full
                <span
                  className={`${askCornerClass} home-feed-card__ask`}
                  data-feed-card-interactive="true"
                  onClick={(event) => event.stopPropagation()}
                >
                  <AskAgentButton
                    context={askContext}
                    style={{ padding: '0.45rem 0.9rem', fontSize: '1.3rem' }}
                  />
                </span>
              ) : null}
              {showcase ? null : appliedContent.loaded ? (
                <Heading
                  compactFeed
                  feedActivityType={feed?.feedActivityType}
                  feedTimeStamp={feed?.timeStamp}
                  feedUploader={feed?.feedUploader}
                  showActualDate={false}
                  theme={appliedTheme}
                  contentObj={appliedContent}
                  action={headingAction}
                />
              ) : (
                <div className="heading home-feed-card__heading-skeleton">
                  <div className="home-feed-card__avatar-skeleton" />
                  <div className="home-feed-card__heading-lines">
                    <div />
                    <span />
                  </div>
                </div>
              )}
              <Body
                content={appliedContent}
                loading={!appliedContent.loaded}
                onNavigate={handleNestedNavigate}
                rootObj={rootObj}
                showcase={showcase}
                sizing={sizing}
                theme={appliedTheme}
                userId={userId}
              />
              {showcase ? null : (
                <Actions
                  likeBurstNonce={isDomainLaunchCard ? likeBurstNonce : 0}
                  commentDisabled={commentDisabled}
                  commentLabel={commentLabel}
                  commentsCount={commentsCount}
                  likedByUser={likedByUser}
                  likeDisabled={likeDisabled}
                  likeLoading={likeLoading}
                  likesCount={likesCount}
                  onComment={handleCommentActionClick}
                  onLike={handleLikeActionClick}
                  onOpen={handleOpenButtonClick}
                  openProminent={primaryTextTruncated}
                  onRecommend={handleRecommendActionClick}
                  onReward={handleRewardActionClick}
                  recommendedByUser={recommendedByUser}
                  recommendDisabled={recommendDisabled}
                  recommendShown={recommendShown}
                  recommendationsCount={recommendationsCount}
                  rewardedByUser={rewardedByUser}
                  rewardDisableReason={rewardDisableReason}
                  rewardDisabled={rewardDisabled}
                  rewardShown={rewardShown}
                  rewardsCount={rewardsCount}
                  signInRequired={signInRequired}
                  viewCount={viewCount}
                />
              )}
              {!showcase &&
              appliedContent.loaded &&
              sizing.card.hasCommentPreview ? (
                <HomeFeedCommentPreview
                  comments={appliedContent.comments}
                  contentType={contentType}
                  onNavigate={handleNestedNavigate}
                />
              ) : null}
            </article>
          </div>
        ) : (
          <div
            className={`${placeholderClass} ${tabletMediaAttachmentClassName}`}
            style={placeholderStyle}
          />
        )}
      </div>
    </ErrorBoundary>
  );

  function handleCardClick(event: React.MouseEvent<HTMLElement>) {
    if (shouldSuppressPopupDismissNavigation(event.nativeEvent)) return;
    if (
      shouldSkipFeedCardNavigation({
        currentTarget: event.currentTarget,
        defaultPrevented: event.defaultPrevented,
        target: event.target
      })
    ) {
      return;
    }
    if (shouldUseExplicitFeedCardNavigation()) return;
    noteOwnerTraceTap('click', event.target);
    navigateToContentPageFromHomeFeed(event.currentTarget);
  }

  function handleOpenButtonClick(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (shouldSuppressPopupDismissNavigation(event.nativeEvent)) return;
    noteOwnerTraceTap('open-button', event.target);
    navigateToContentPageFromHomeFeed(event.currentTarget);
  }

  function handleCardPointerDown(event: React.PointerEvent<HTMLElement>) {
    tapNavigationRef.current = null;
    if (!shouldUseExplicitFeedCardNavigation()) return;
    if (event.pointerType === 'mouse' || event.button !== 0) return;
    if (
      shouldSkipFeedCardNavigation({
        currentTarget: event.currentTarget,
        defaultPrevented: event.defaultPrevented,
        target: event.target
      })
    ) {
      return;
    }

    tapNavigationRef.current = {
      moved: false,
      pointerId: event.pointerId,
      ...getHomeFeedScrollPosition(),
      startX: event.clientX,
      startY: event.clientY
    };
  }

  function handleCardPointerMove(event: React.PointerEvent<HTMLElement>) {
    const tapNavigation = tapNavigationRef.current;
    if (!tapNavigation || tapNavigation.pointerId !== event.pointerId) return;

    const xDelta = event.clientX - tapNavigation.startX;
    const yDelta = event.clientY - tapNavigation.startY;
    const scrollDelta = getHomeFeedScrollDelta(tapNavigation);
    if (
      xDelta * xDelta + yDelta * yDelta >
        HOME_FEED_CARD_TAP_MOVEMENT_THRESHOLD_PX *
          HOME_FEED_CARD_TAP_MOVEMENT_THRESHOLD_PX ||
      scrollDelta >
        HOME_FEED_CARD_TAP_SCROLL_THRESHOLD_PX *
          HOME_FEED_CARD_TAP_SCROLL_THRESHOLD_PX
    ) {
      tapNavigation.moved = true;
    }
  }

  function handleCardPointerCancel(event: React.PointerEvent<HTMLElement>) {
    if (tapNavigationRef.current?.pointerId !== event.pointerId) return;
    tapNavigationRef.current = null;
  }

  function handleCardPointerUp(event: React.PointerEvent<HTMLElement>) {
    const tapNavigation = tapNavigationRef.current;
    tapNavigationRef.current = null;
    if (consumePopupDismissNavigationSuppression(event.nativeEvent)) return;
    if (!tapNavigation || tapNavigation.pointerId !== event.pointerId) return;
    if (
      getHomeFeedScrollDelta(tapNavigation) >
      HOME_FEED_CARD_TAP_SCROLL_THRESHOLD_PX *
        HOME_FEED_CARD_TAP_SCROLL_THRESHOLD_PX
    ) {
      return;
    }
    if (tapNavigation.moved) return;
    if (
      shouldSkipFeedCardNavigation({
        currentTarget: event.currentTarget,
        defaultPrevented: event.defaultPrevented,
        target: event.target
      })
    ) {
      return;
    }

    noteOwnerTraceTap('tap', event.target);
    // the browser's own click for this tap arrives after the content page
    // has replaced the feed; keep it from pressing whatever is under the finger
    suppressGhostTapAfterNavigation({ x: event.clientX, y: event.clientY });
    navigateToContentPageFromHomeFeed(event.currentTarget);
  }

  async function handleLikeActionClick(
    event: React.MouseEvent<HTMLButtonElement>
  ) {
    event.preventDefault();
    event.stopPropagation();
    if (shouldSuppressPopupDismissNavigation(event.nativeEvent)) return;
    if (signInRequired) {
      onOpenSigninModal();
      return;
    }
    if (likeDisabled) return;

    const requestUserId = userId;
    const wasLiked = likedByUser;
    try {
      setLikeLoading(true);
      const newLikes = await likeContent({
        id: contentId,
        contentType,
        rootType: appliedContent.rootType || feed?.rootType
      });
      if (checkUserChange(requestUserId)) return;
      onLikeContent({ likes: newLikes, contentId, contentType });
      if (
        isDomainLaunchCard &&
        !wasLiked &&
        Array.isArray(newLikes) &&
        newLikes.some((like: any) => Number(like?.id) === Number(requestUserId))
      ) {
        setLikeBurstNonce((prev) => prev + 1);
      }
    } catch (error) {
      if (checkUserChange(requestUserId)) return;
      console.error(error);
    } finally {
      if (!checkUserChange(requestUserId)) {
        setLikeLoading(false);
      }
    }
  }

  function handleCommentActionClick(
    event: React.MouseEvent<HTMLButtonElement>
  ) {
    handleNavigationActionClick(event, 'comment');
  }

  function handleRewardActionClick(event: React.MouseEvent<HTMLButtonElement>) {
    handleNavigationActionClick(event, 'reward');
  }

  function handleRecommendActionClick(
    event: React.MouseEvent<HTMLButtonElement>
  ) {
    handleNavigationActionClick(event, 'recommend');
  }

  function handleNavigationActionClick(
    event: React.MouseEvent<HTMLButtonElement>,
    action: HomeFeedActionType
  ) {
    event.preventDefault();
    event.stopPropagation();
    if (shouldSuppressPopupDismissNavigation(event.nativeEvent)) return;
    if (signInRequired) {
      onOpenSigninModal();
      return;
    }
    if (action === 'comment' && commentDisabled) return;
    if (action === 'reward' && (!rewardShown || rewardDisabled)) return;
    if (action === 'recommend' && (!recommendShown || recommendDisabled)) {
      return;
    }
    noteOwnerTraceTap('action-button', event.target);
    navigateToContentPageFromHomeFeed(event.currentTarget, action);
  }

  function handleCardKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key !== 'Enter') return;
    if (
      shouldSkipFeedCardNavigation({
        currentTarget: event.currentTarget,
        defaultPrevented: event.defaultPrevented,
        target: event.target
      })
    ) {
      return;
    }
    if (shouldUseExplicitFeedCardNavigation()) return;
    noteOwnerTraceTap('enter', event.target);
    navigateToContentPageFromHomeFeed(event.currentTarget);
  }

  function navigateToContentPageFromHomeFeed(
    sourceElement: HTMLElement | null,
    action?: HomeFeedActionType
  ) {
    saveScrollAnchorForElement(sourceElement, homeFeedAnchorKey);
    trackEvent('feed_item_open', {
      content_type: contentType,
      position: index + 1,
      action: action || 'open',
      surface: showcase ? 'profile' : 'home'
    });
    if (isOwnerTraceActive()) {
      recordOwnerTrace('feed-open', {
        ct: contentType,
        id: contentId,
        action: action || 'open',
        pos: index + 1,
        surface: showcase ? 'profile' : 'home',
        ...takeOwnerTraceTap()
      });
    }
    navigate(contentPath, {
      state: {
        homeFeedNavigation: createHomeFeedNavigationState({
          action,
          contentId,
          contentType
        }),
        ...(action
          ? {
              homeFeedActionIntent: createHomeFeedActionIntent({
                action,
                contentId,
                contentType
              })
            }
          : {})
      }
    });
  }

  function handleNestedNavigate(
    path: string,
    sourceElement: HTMLElement | null
  ) {
    if (shouldSuppressPopupDismissNavigation(null)) return;
    saveScrollAnchorForElement(sourceElement, homeFeedAnchorKey);
    if (isOwnerTraceActive()) {
      recordOwnerTrace('feed-open', {
        ct: contentType,
        id: contentId,
        action: 'nested',
        to: path.slice(0, 120),
        pos: index + 1,
        el: sourceElement?.tagName.toLowerCase() || ''
      });
    }
    navigate(path);
  }
}

// Keeps the state object when nothing changed: this runs for every card on
// mount (and on every resize report), and a fresh object re-rendered all of
// them for no visual change.
export function getNextPlaceholderHeightState(
  prev: { height: number; key: string },
  height: number,
  key: string
) {
  if (prev.height === height && prev.key === key) return prev;
  return { height, key };
}

function mergeLoadedFeedContentWithPreviewState({
  contentState,
  previewComments,
  previewContent
}: {
  contentState: any;
  previewComments: any[];
  previewContent: any;
}) {
  const loadedContent = {
    ...previewContent,
    ...contentState,
    comments: previewComments
  };
  return {
    ...loadedContent,
    ...latestArenaResult(contentState, previewContent),
    secretShown: Boolean(
      previewContent?.secretShown || contentState?.secretShown
    ),
    rootObj: mergePreviewSubjectSecretState(
      previewContent?.rootObj,
      contentState?.rootObj
    ),
    targetObj: mergePreviewTargetSecretState(
      previewContent?.targetObj,
      contentState?.targetObj,
      contentState?.rootType || previewContent?.rootType
    )
  };
}

function getHomeFeedCardPreviewComments({
  contentComments,
  feedPreviewComments
}: {
  contentComments: any[];
  feedPreviewComments: any[];
}) {
  const flattenedContentComments =
    flattenHomeFeedPreviewComments(contentComments);
  const renderableFeedPreviewComments =
    getRenderableHomeFeedPreviewComments(feedPreviewComments);
  const renderableContentComments = getRenderableHomeFeedPreviewComments(
    flattenedContentComments
  );
  const contentCommentsById = getHomeFeedPreviewCommentsById(
    flattenedContentComments
  );
  const keyedCandidates = new Map<number, any>();
  const unkeyedCandidates = [];

  for (const comment of renderableContentComments) {
    const commentId = getHomeFeedPreviewCommentId(comment);
    if (commentId) {
      keyedCandidates.set(commentId, comment);
    } else {
      unkeyedCandidates.push(comment);
    }
  }

  for (const feedComment of renderableFeedPreviewComments) {
    const commentId = getHomeFeedPreviewCommentId(feedComment);
    if (!commentId) {
      unkeyedCandidates.push(feedComment);
      continue;
    }

    const contentComment = contentCommentsById.get(commentId);
    if (contentComment && !isRenderableHomeFeedPreviewComment(contentComment)) {
      keyedCandidates.delete(commentId);
      continue;
    }

    keyedCandidates.set(
      commentId,
      chooseHomeFeedPreviewComment(keyedCandidates.get(commentId), feedComment)
    );
  }

  const candidates = [...unkeyedCandidates, ...keyedCandidates.values()];
  if (!candidates.length) {
    return contentComments.length ? contentComments : feedPreviewComments;
  }

  return [candidates.reduce(getMostRecentHomeFeedPreviewComment)];
}

function getHomeFeedPreviewCommentsById(comments: any[]) {
  const commentsById = new Map<number, any>();
  for (const comment of comments) {
    const commentId = getHomeFeedPreviewCommentId(comment);
    if (commentId) {
      commentsById.set(commentId, comment);
    }
  }
  return commentsById;
}

function isRenderableHomeFeedPreviewComment(comment: any) {
  return getRenderableHomeFeedPreviewComments([comment]).length > 0;
}

function flattenHomeFeedPreviewComments(comments: any[] | undefined): any[] {
  if (!Array.isArray(comments)) return [];

  const flattenedComments: any[] = [];
  for (const comment of comments) {
    flattenedComments.push(comment);
    flattenedComments.push(...flattenHomeFeedPreviewComments(comment?.replies));
  }
  return flattenedComments;
}

function getMostRecentHomeFeedPreviewComment(current: any, candidate: any) {
  const comparison = compareHomeFeedPreviewComments(candidate, current);
  return comparison > 0 ? candidate : current;
}

function compareHomeFeedPreviewComments(a: any, b: any) {
  const aTimeStamp = Number(a?.timeStamp || 0);
  const bTimeStamp = Number(b?.timeStamp || 0);
  if (aTimeStamp !== bTimeStamp) {
    return aTimeStamp - bTimeStamp;
  }

  return Number(a?.id || 0) - Number(b?.id || 0);
}

function getHomeFeedPreviewCommentId(comment: any) {
  return Number(comment?.id || 0);
}

function getHomeFeedContentHydrationKey(
  contentType: string,
  contentId: number,
  userId?: number | string
) {
  return `${userId || 0}:${contentType}:${contentId}`;
}

function mergePreviewTargetSecretState(
  previewTargetObj: any,
  loadedTargetObj: any,
  rootType?: string
) {
  if (normalizeRootType(rootType) === 'user') {
    if (
      isProfileCommentTargetObj(previewTargetObj) ||
      isProfileCommentTargetObj(loadedTargetObj)
    ) {
      return mergeCommentTargetObj(previewTargetObj, loadedTargetObj);
    }
    return mergeProfileTargetObj(previewTargetObj, loadedTargetObj);
  }

  if (!previewTargetObj && !loadedTargetObj) return loadedTargetObj;
  return {
    ...(previewTargetObj || {}),
    ...(loadedTargetObj || {}),
    subject: mergePreviewSubjectSecretState(
      previewTargetObj?.subject,
      loadedTargetObj?.subject
    )
  };
}

function mergeCommentTargetObj(previewTargetObj: any, loadedTargetObj: any) {
  const previewComment = previewTargetObj?.comment;
  const loadedComment = loadedTargetObj?.comment;
  const mergedUploader = mergeCommentTargetUploader({
    loadedComment,
    previewComment
  });
  const mergedComment =
    previewComment || loadedComment
      ? {
          ...(previewComment || {}),
          ...(loadedComment || {}),
          ...(mergedUploader ? { uploader: mergedUploader } : {})
        }
      : undefined;

  return {
    ...(previewTargetObj || {}),
    ...(loadedTargetObj || {}),
    contentType:
      getCommentTargetContentType(loadedTargetObj) ||
      getCommentTargetContentType(previewTargetObj) ||
      'comment',
    ...(mergedComment ? { comment: mergedComment } : {})
  };
}

function mergeCommentTargetUploader({
  loadedComment,
  previewComment
}: {
  loadedComment: any;
  previewComment: any;
}) {
  const previewUploader = previewComment?.uploader || {};
  const loadedUploader = loadedComment?.uploader || {};
  const id = Number(
    loadedUploader.id ||
      loadedComment?.userId ||
      loadedComment?.uploaderId ||
      previewUploader.id ||
      previewComment?.userId ||
      previewComment?.uploaderId ||
      0
  );
  const username =
    getFirstPresentCommentUploaderField([
      [loadedUploader, 'username'],
      [loadedComment, 'username'],
      [previewUploader, 'username'],
      [previewComment, 'username']
    ]) || '';

  if (!id && !username) return null;

  return {
    ...previewUploader,
    ...loadedUploader,
    id,
    profilePicUrl: getFirstPresentCommentUploaderField([
      [loadedUploader, 'profilePicUrl'],
      [loadedComment, 'profilePicUrl'],
      [previewUploader, 'profilePicUrl'],
      [previewComment, 'profilePicUrl']
    ]),
    profileTheme: getFirstPresentCommentUploaderField([
      [loadedUploader, 'profileTheme'],
      [loadedComment, 'profileTheme'],
      [previewUploader, 'profileTheme'],
      [previewComment, 'profileTheme']
    ]),
    realName: getFirstPresentCommentUploaderField([
      [loadedUploader, 'realName'],
      [loadedComment, 'realName'],
      [previewUploader, 'realName'],
      [previewComment, 'realName']
    ]),
    username
  };
}

function getFirstPresentCommentUploaderField(
  candidates: Array<[Record<string, any> | null | undefined, string]>
) {
  for (const [source, field] of candidates) {
    if (source && Object.prototype.hasOwnProperty.call(source, field)) {
      return source[field];
    }
  }
  return undefined;
}

function isProfileCommentTargetObj(targetObj: any) {
  return Boolean(targetObj?.comment && targetObj?.contentType !== 'user');
}

function getCommentTargetContentType(targetObj: any) {
  const contentType = String(targetObj?.contentType || '');
  return contentType === 'comment' || contentType === 'reply'
    ? contentType
    : '';
}

function mergeProfileTargetObj(previewTargetObj: any, loadedTargetObj: any) {
  const previewProfile = getProfileTargetObj(previewTargetObj);
  const loadedProfile = getProfileTargetObj(loadedTargetObj);
  const profile = {
    ...(previewProfile || {}),
    ...(loadedProfile || {})
  };
  const id =
    Number(profile.id || profile.contentId || 0) ||
    Number(previewTargetObj?.id || loadedTargetObj?.id || 0);
  const username =
    profile.username ||
    previewTargetObj?.username ||
    loadedTargetObj?.username ||
    previewTargetObj?.content ||
    loadedTargetObj?.content ||
    '';

  if (!id && !username) {
    return previewTargetObj?.contentType === 'user' ||
      loadedTargetObj?.contentType === 'user'
      ? { contentType: 'user' }
      : undefined;
  }

  const mergedProfile = {
    ...profile,
    content: username,
    contentId: id || profile.contentId,
    contentType: 'user',
    id: id || profile.id,
    username
  };

  return {
    ...mergedProfile,
    user: mergedProfile
  };
}

function getProfileTargetObj(targetObj: any) {
  if (!targetObj) return null;
  if (targetObj.user) return targetObj.user;
  if (targetObj.contentType === 'user') return targetObj;
  return null;
}

function mergePreviewSubjectSecretState(
  previewSubject: any,
  loadedSubject: any
) {
  if (!previewSubject && !loadedSubject) return loadedSubject;
  const mergedSubject = {
    ...(previewSubject || {}),
    ...(loadedSubject || {})
  };
  if (
    previewSubject?.secretShown !== undefined ||
    loadedSubject?.secretShown !== undefined
  ) {
    mergedSubject.secretShown = Boolean(
      previewSubject?.secretShown || loadedSubject?.secretShown
    );
  }
  return mergedSubject;
}

function getStableHomeFeedCardSizing(
  key: string,
  calculatedSizing: FeedCardSizing
) {
  const cachedSizing = homeFeedCardSizingCache.get(key);
  if (cachedSizing) {
    if (shouldReplaceHomeFeedCardSizing(cachedSizing, calculatedSizing)) {
      rememberHomeFeedLayoutCacheEntry(
        homeFeedCardSizingCache,
        key,
        calculatedSizing
      );
      return calculatedSizing;
    }
    rememberHomeFeedLayoutCacheEntry(
      homeFeedCardSizingCache,
      key,
      cachedSizing
    );
    return cachedSizing;
  }
  rememberHomeFeedLayoutCacheEntry(
    homeFeedCardSizingCache,
    key,
    calculatedSizing
  );
  return calculatedSizing;
}

function shouldReplaceHomeFeedCardSizing(
  cachedSizing: FeedCardSizing,
  calculatedSizing: FeedCardSizing
) {
  if (
    getHomeFeedCardSizingSignature(cachedSizing) !==
    getHomeFeedCardSizingSignature(calculatedSizing)
  ) {
    return true;
  }

  const cachedDesktopHeight = getFixedRemValue(cachedSizing.card.desktopHeight);
  const calculatedDesktopHeight = getFixedRemValue(
    calculatedSizing.card.desktopHeight
  );
  const cachedMobileHeight = getFixedRemValue(cachedSizing.card.mobileHeight);
  const calculatedMobileHeight = getFixedRemValue(
    calculatedSizing.card.mobileHeight
  );

  return (
    calculatedDesktopHeight > cachedDesktopHeight + 0.01 ||
    calculatedMobileHeight > cachedMobileHeight + 0.01
  );
}

function getHomeFeedCardSizingSignature(sizing: FeedCardSizing) {
  return [
    sizing.main.kind,
    sizing.main.size,
    sizing.target?.size || 'no-target',
    // a short comment above a target hugs its text once the text is known
    sizing.card.textFitPanelHeight,
    sizing.card.hasCommentPreview ? 'comment-preview' : 'no-comment-preview',
    sizing.flags.hasAttachment ? 'attachment' : 'no-attachment',
    sizing.flags.hasRichTextEmbed ? 'rich-embed' : 'no-rich-embed',
    sizing.flags.secretHidden ? 'secret-hidden' : 'secret-open'
  ].join(':');
}

function getFixedRemValue(cssValue: string) {
  const match = cssValue.match(/max\(([\d.]+)rem/);
  return match ? Number(match[1]) || 0 : 0;
}

function rememberHomeFeedLayoutCacheEntry<T>(
  cache: Map<string, T>,
  key: string,
  value: T
) {
  if (cache.has(key)) cache.delete(key);
  cache.set(key, value);
  if (cache.size <= HOME_FEED_CARD_LAYOUT_CACHE_LIMIT) return;

  const oldestKey = cache.keys().next().value;
  if (typeof oldestKey === 'string') cache.delete(oldestKey);
}

function getHomeFeedPreviewCommentCount(content: any) {
  const count = Number(
    content?.numComments ??
      content?.commentCount ??
      content?.numReplies ??
      content?.replyCount ??
      content?.numAnswers ??
      content?.answerCount ??
      0
  );
  if (count > 0) return count;

  return Array.isArray(content?.comments) ? content.comments.length : 0;
}

function getHomeFeedRewardsCount({
  fallbackCount,
  rewards
}: {
  fallbackCount?: number | string | null;
  rewards: any[];
}) {
  if (!Array.isArray(rewards) || rewards.length === 0) {
    return Number(fallbackCount || 0);
  }

  const totalRewardAmount = rewards.reduce((total, reward) => {
    const rewardAmount = Number(reward?.rewardAmount);
    return total + (Number.isFinite(rewardAmount) ? rewardAmount : 0);
  }, 0);

  return Number(totalRewardAmount || fallbackCount || rewards.length || 0);
}

function getHomeFeedSecretHidden({
  content,
  rootObj,
  targetObj,
  userId
}: {
  content: any;
  rootObj: any;
  targetObj: any;
  userId?: number | string;
}) {
  const contentUploaderId =
    content?.uploader?.id || content?.userId || content?.uploaderId || 0;
  const contentSecretHidden =
    content?.contentType === 'subject' &&
    hasHomeFeedSubjectSecret(content) &&
    !content?.secretShown &&
    String(contentUploaderId) !== String(userId || '');
  const subjectUploaderId =
    targetObj?.subject?.uploader?.id || targetObj?.subject?.userId || 0;
  const targetSecretHidden =
    content?.contentType === 'comment' &&
    hasHomeFeedSubjectSecret(targetObj?.subject) &&
    !targetObj?.subject?.secretShown &&
    String(subjectUploaderId) !== String(userId || '');
  const rootSecretHidden =
    content?.contentType === 'comment' &&
    hasHomeFeedSubjectSecret(rootObj) &&
    !rootObj?.secretShown &&
    String(
      rootObj?.uploader?.id || rootObj?.userId || rootObj?.uploaderId || 0
    ) !== String(userId || '');

  return Boolean(contentSecretHidden || targetSecretHidden || rootSecretHidden);
}

function hasHomeFeedSubjectSecret(subject: any) {
  return Boolean(
    subject?.hasSecretAnswer ||
    subject?.hasSecretAttachment ||
    subject?.secretAnswer ||
    subject?.secretAttachment
  );
}

function getHomeFeedScrollPosition() {
  if (typeof document === 'undefined') {
    return { scrollLeft: 0, scrollTop: 0 };
  }
  const scrollingElement =
    document.scrollingElement || document.documentElement;
  const appElement = document.getElementById('App');
  return {
    scrollLeft:
      Number(scrollingElement?.scrollLeft || 0) +
      Number(appElement?.scrollLeft || 0),
    scrollTop:
      Number(scrollingElement?.scrollTop || 0) +
      Number(appElement?.scrollTop || 0)
  };
}

function getHomeFeedScrollDelta({
  scrollLeft,
  scrollTop
}: {
  scrollLeft: number;
  scrollTop: number;
}) {
  const current = getHomeFeedScrollPosition();
  const xDelta = current.scrollLeft - scrollLeft;
  const yDelta = current.scrollTop - scrollTop;
  return xDelta * xDelta + yDelta * yDelta;
}

function hasHomeFeedPrimaryTextTruncation(panel: HTMLElement) {
  const mainPreview = panel.querySelector<HTMLElement>(
    '.home-feed-card__panel-preview'
  );
  if (!mainPreview) return false;

  const primaryTextElements = Array.from(
    mainPreview.querySelectorAll<HTMLElement>(HOME_FEED_PRIMARY_TEXT_SELECTOR)
  );

  return primaryTextElements.some((element) =>
    isHomeFeedPrimaryTextElementTruncated(element, mainPreview)
  );
}

function isHomeFeedPrimaryTextElementTruncated(
  element: HTMLElement,
  mainPreview: HTMLElement
) {
  if (!element.textContent?.trim()) return false;

  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;

  if (element.scrollHeight > element.clientHeight + 1) {
    return true;
  }

  const clipRect = getHomeFeedPrimaryTextClipRect(element, mainPreview);
  return rect.bottom > clipRect.bottom + 1 || rect.top < clipRect.top - 1;
}

function getHomeFeedPrimaryTextClipRect(
  element: HTMLElement,
  mainPreview: HTMLElement
) {
  const rootRect = mainPreview.getBoundingClientRect();
  const clipRect = {
    bottom: rootRect.bottom,
    left: rootRect.left,
    right: rootRect.right,
    top: rootRect.top
  };
  let current: HTMLElement | null = element.parentElement;

  while (current) {
    if (doesElementClipContent(current)) {
      const currentRect = current.getBoundingClientRect();
      clipRect.bottom = Math.min(clipRect.bottom, currentRect.bottom);
      clipRect.left = Math.max(clipRect.left, currentRect.left);
      clipRect.right = Math.min(clipRect.right, currentRect.right);
      clipRect.top = Math.max(clipRect.top, currentRect.top);
    }

    if (current === mainPreview) break;
    current = current.parentElement;
  }

  return clipRect;
}

function doesElementClipContent(element: HTMLElement) {
  const style = window.getComputedStyle(element);
  return [style.overflow, style.overflowX, style.overflowY].some(
    (overflow) =>
      overflow === 'hidden' || overflow === 'clip' || overflow === 'auto'
  );
}

const placeholderClass = css`
  box-sizing: border-box;
  width: 100%;
  height: var(--home-feed-card-height);
  @media (min-width: ${desktopMinWidth}) and (max-width: ${tabletMaxWidth}) {
    &.home-feed-card--tablet-media-attachment {
      height: var(--home-feed-card-mobile-height);
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    height: var(--home-feed-card-mobile-height);
  }
`;

// The wrapper must follow the rendered card so useCardWindow records wrapped
// action rows in its measured placeholder height.
const visiblePanelClass = css`
  box-sizing: border-box;
  width: 100%;
`;

const cardClass = css`
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  width: 100%;
  /* Preview slots keep their budgets; the frame can grow with its footer. */
  height: auto;
  min-height: var(--home-feed-card-height);
  padding: 1rem 1rem 0.85rem 1.2rem;
  border: 1px solid var(--ui-border);
  border-radius: ${borderRadius};
  background: #fff;
  cursor: pointer;
  overflow: hidden;
  /* useCardWindow replaces far-off-screen cards with measured placeholders.
     Keep mounted cards laid out: Safari can otherwise report the intrinsic
     estimate on re-entry and overwrite a taller attachment card's measurement. */
  transition: border-color 0.18s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      border-color: var(--ui-border-strong);
    }
  }
  @media (hover: none), (pointer: coarse), (max-width: ${mobileMaxWidth}) {
    cursor: default;
  }
  &:focus-visible {
    outline: 2px solid ${Color.logoBlue(0.45)};
    outline-offset: 2px;
  }
  /* Earned bounty summaries use their natural height, including wrapped titles. */
  &:has(.home-feed-card__panel-preview--size-bounty) {
    min-height: 0;
  }
  /* Custom-domain launch celebration cards use natural height so the browser-framed
     showcase and domain bar never clip on desktop or mobile, and overflow: visible
     so the celebratory top ribbon and owner menu never clip. */
  &.home-feed-card--domain-launch {
    height: auto;
    min-height: 0;
    max-height: none;
    overflow: visible;
  }
  &.home-feed-card--domain-launch .heading {
    flex: 0 0 auto;
    height: auto;
    min-height: var(--home-feed-card-heading-height);
    padding-right: 4rem;
    overflow: visible;
  }
  &.home-feed-card--domain-launch .home-feed-card__body {
    flex: 0 0 auto;
    height: auto;
    overflow: visible;
  }
  /* Showcase (profile Notable Activities): drop the fixed card/body/panel
     heights so the card hugs its content instead of reserving feed-sized
     space. Scoped to the modifier class — the home feed never matches it. */
  &.${SHOWCASE_CARD_CLASS} {
    height: auto;
    min-height: 0;
    max-height: none;
    contain-intrinsic-size: auto;
  }
  &.${SHOWCASE_CARD_CLASS} .home-feed-card__body {
    flex: 0 0 auto;
    height: auto;
  }
  /* Text panels hug their content (no slack). Media/embed panels (images, rich
     internal embeds) can be intrinsically tall and used to be bounded by the
     fixed feed height — cap them here so a tall embed can't inflate the card,
     showing the top (clipped) like the feed does. */
  &.${SHOWCASE_CARD_CLASS} .home-feed-card__panel-preview {
    height: auto;
    max-height: 24rem;
  }
  &.${SHOWCASE_CARD_CLASS} .home-feed-card__rich-embed-preview {
    align-items: flex-start;
  }
  &.${SHOWCASE_CARD_CLASS} .home-feed-card__rich-embed-image {
    max-height: 22rem;
  }
  /* The target preview (replied-to content) is the last element in a showcase
     card, so its bottom border doubles up with the card's own bottom border.
     Drop it so the card reads as one clean box. */
  &.${SHOWCASE_CARD_CLASS} .home-feed-card__target-preview {
    border-bottom: 0;
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }
  /* On mobile the feed drops L/R borders + radius so cards form flush
     edge-to-edge rows. Showcase cards have a gap between them, so that leaves a
     doubled divider (one card's bottom border + the next's top border). Keep
     showcase cards as self-contained rounded single-border boxes on mobile. */
  @media (max-width: ${mobileMaxWidth}) {
    &.${SHOWCASE_CARD_CLASS} {
      border: 1px solid var(--ui-border);
      border-radius: ${borderRadius};
    }
    /* Subject targets delegate their frame to the wide subject preview (the
       target panel itself is borderless), and on mobile that frame drops its
       side borders + radius to read as a full-bleed band. As the card's last
       element its bottom border then stacks with the card's own bottom border,
       so the rule above can't reach it. Drop it here; the band's top border
       still separates it from the content preview above. */
    &.${SHOWCASE_CARD_CLASS}
      .home-feed-card__target-preview--type-subject
      > .home-feed-card__target-subject {
      border-bottom: 0;
    }
  }
  @media (min-width: ${desktopMinWidth}) and (max-width: ${tabletMaxWidth}) {
    &.home-feed-card--tablet-media-attachment {
      min-height: var(--home-feed-card-mobile-height);
      gap: max(0.75rem, 7.5px);
    }
  }
  .heading {
    box-sizing: border-box;
    display: flex;
    flex: 0 0 var(--home-feed-card-heading-height);
    align-items: center;
    gap: 0.9rem;
    width: 100%;
    height: var(--home-feed-card-heading-height);
    padding: 0.2rem 0.2rem 0.4rem 0.2rem;
    overflow: hidden;
  }
  /* room for the Ask corner button, only when it actually shows (it hides
     itself for members without the agent) */
  &:has(> .home-feed-card__ask button) > .heading {
    padding-right: 11.5rem;
    @media (max-width: ${mobileMaxWidth}) {
      padding-right: 4.6rem;
    }
  }
  .heading.compact-feed {
    gap: 0.75rem;
    padding-bottom: 0.2rem;
  }
  .title {
    font-size: 1.6rem;
    font-weight: 700;
    line-height: 1.35;
    overflow: hidden;
    overflow-wrap: break-word;
    word-break: break-word;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
  .heading.compact-feed .title {
    font-weight: 800;
    line-height: 1.18;
  }
  .home-feed-heading-action {
    color: ${Color.green()};
    font-weight: 850;
  }
  .timestamp {
    display: inline-block;
    color: ${Color.gray()};
    font-size: 1.2rem;
  }
  .home-feed-card__heading-skeleton {
    min-height: var(--home-feed-card-heading-height);
  }
  .home-feed-card__body {
    box-sizing: border-box;
    flex: 0 0 var(--home-feed-card-body-height);
    height: var(--home-feed-card-body-height);
    min-height: 0;
    overflow: hidden;
  }
  .home-feed-card__actions {
    box-sizing: border-box;
    flex: 0 0 auto;
    min-height: 2.95rem;
  }
  .home-feed-card__comment-preview-slot {
    box-sizing: border-box;
    flex: 0 0 var(--home-feed-card-comment-preview-height);
    height: var(--home-feed-card-comment-preview-height);
    min-height: 0;
    margin-top: 0.1rem;
    overflow: hidden;
  }
  @media (min-width: ${desktopMinWidth}) and (max-width: ${tabletMaxWidth}) {
    &.home-feed-card--tablet-media-attachment .heading {
      flex-basis: var(--home-feed-card-mobile-heading-height);
      height: var(--home-feed-card-mobile-heading-height);
    }
    &.home-feed-card--tablet-media-attachment
      .home-feed-card__heading-skeleton {
      min-height: var(--home-feed-card-mobile-heading-height);
    }
    &.home-feed-card--tablet-media-attachment .home-feed-card__body {
      flex-basis: var(--home-feed-card-mobile-body-height);
      height: var(--home-feed-card-mobile-body-height);
    }
    &.home-feed-card--tablet-media-attachment .home-feed-card__actions {
      min-height: max(3.1rem, 31px);
    }
    &.home-feed-card--tablet-media-attachment
      .home-feed-card__comment-preview-slot {
      flex-basis: var(--home-feed-card-mobile-comment-preview-height);
      height: var(--home-feed-card-mobile-comment-preview-height);
      margin-top: -0.5rem;
    }
  }
  .home-feed-card__avatar-skeleton,
  .home-feed-card__heading-lines > div,
  .home-feed-card__heading-lines > span {
    background: linear-gradient(90deg, #f2f4f7, #e8ecf2, #f2f4f7);
    background-size: 200% 100%;
    animation: homeFeedCardHeaderSkeleton 1.2s ease-in-out infinite;
  }
  .home-feed-card__avatar-skeleton {
    width: 3.8rem;
    height: 3.8rem;
    flex-shrink: 0;
    border-radius: 999px;
  }
  .home-feed-card__heading-lines {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: 0.5rem;
  }
  .home-feed-card__heading-lines > div {
    width: 58%;
    height: 1.5rem;
    border-radius: 0.6rem;
  }
  .home-feed-card__heading-lines > span {
    width: 24%;
    height: 1rem;
    border-radius: 0.5rem;
  }
  @keyframes homeFeedCardHeaderSkeleton {
    0% {
      background-position: 0% 50%;
    }
    100% {
      background-position: -200% 50%;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    min-height: var(--home-feed-card-mobile-height);
    gap: max(0.75rem, 7.5px);
    padding: max(0.75rem, 7.5px) 0 max(0.2rem, 2px) 0;
    border-left: 0;
    border-right: 0;
    border-radius: 0;
    .heading,
    > div,
    > section {
      padding-left: 1rem;
      padding-right: 1rem;
    }
    .title {
      font-size: 1.94rem;
    }
    .heading {
      flex-basis: var(--home-feed-card-mobile-heading-height);
      height: var(--home-feed-card-mobile-heading-height);
    }
    .home-feed-card__heading-skeleton {
      min-height: var(--home-feed-card-mobile-heading-height);
    }
    .home-feed-card__body {
      flex-basis: var(--home-feed-card-mobile-body-height);
      height: var(--home-feed-card-mobile-body-height);
    }
    &:not(.${SHOWCASE_CARD_CLASS})
      .home-feed-card__body:has(
        .home-feed-card__subject-main--with-attachment
      ) {
      flex-basis: auto;
      height: auto;
    }
    .home-feed-card__actions {
      min-height: max(3.1rem, 31px);
    }
    .home-feed-card__comment-preview-slot {
      flex-basis: var(--home-feed-card-mobile-comment-preview-height);
      height: var(--home-feed-card-mobile-comment-preview-height);
      margin-top: -0.5rem;
    }
  }
`;
