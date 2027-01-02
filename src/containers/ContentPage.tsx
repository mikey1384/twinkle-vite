import React, { useMemo, useRef, useState, useEffect } from 'react';
import ContentPanel from '~/components/ContentPanel';
import InvalidPage from '~/components/InvalidPage';
import request from 'axios';
import URL from '~/constants/URL';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { useContentState } from '~/helpers/hooks';
import { useScrollAnchorRestoration } from '~/helpers/hooks/useScrollAnchorRestoration';
import { useOwnerTraceContentScroll } from '~/helpers/hooks/useOwnerTrace';
import {
  clearHomeFeedActionIntentState,
  clearHomeFeedNavigationState,
  getMatchingHomeFeedActionIntent,
  getMatchingHomeFeedNavigationState,
  homeFeedNavigationKeyShouldClear
} from '~/helpers/homeFeedActionIntent';
import { scrollAnchorSavesAreSuppressed } from '~/helpers/scrollAnchorRestorationCoordinator';
import SubjectSparkForumPage from '~/components/SubjectSparkForum/SparkForumExperience';

const sectionCss = css`
  width: 65%;
  min-width: 0;
  max-width: 100%;
  @media (max-width: ${mobileMaxWidth}) {
    width: 100%;
    min-height: auto;
  }
`;

interface ContentExistenceCheck {
  key: string;
  exists: boolean | null;
}

export default function ContentPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { contentId: initialContentId } = useParams();
  const contentId = Number(initialContentId);
  const contentAnchorRef = useRef<HTMLDivElement | null>(null);
  const { contentType, rootType } = useMemo(() => {
    const rawContentType = location.pathname
      .split('/')[1]
      .slice(0, -1)
      .toLowerCase();
    if (rawContentType === 'bountie') {
      return { contentType: 'bounty', rootType: undefined };
    }
    if (rawContentType === 'ai-storie') {
      return { contentType: 'aiStory', rootType: undefined };
    }
    if (rawContentType === 'ai-card-summon') {
      return { contentType: 'aiCard', rootType: undefined };
    }
    if (rawContentType === 'mission-passe') {
      return { contentType: 'pass', rootType: 'mission' };
    }
    if (rawContentType === 'achievement-unlock') {
      return { contentType: 'pass', rootType: 'achievement' };
    }
    if (rawContentType === 'daily-reward') {
      return { contentType: 'xpChange', rootType: undefined };
    }
    if (rawContentType === 'bridge-step') {
      return { contentType: 'meetupQuestStep', rootType: undefined };
    }
    if (rawContentType === 'arena-challenge') {
      return { contentType: 'arenaChallenge', rootType: undefined };
    }
    if (rawContentType === 'domain-launche') {
      return { contentType: 'domainLaunch', rootType: undefined };
    }
    if (rawContentType === 'moment') {
      return { contentType: 'spotlightMoment', rootType: undefined };
    }
    if (rawContentType === 'shared-prompt') {
      return { contentType: 'sharedTopic', rootType: undefined };
    }
    if (rawContentType === 'daily-reflection') {
      return { contentType: 'dailyReflection', rootType: undefined };
    }
    return { contentType: rawContentType, rootType: undefined };
  }, [location.pathname]);
  const {
    isDeleted,
    isDeleteNotification,
    loaded: contentLoadedLocally
  } = useContentState({
    contentType,
    contentId
  });
  const contentAnchorKey = `content:${rootType || 'root'}:${contentType}:${contentId}`;
  const [existenceCheck, setExistenceCheck] = useState<ContentExistenceCheck>({
    key: '',
    exists: null
  });
  const contentCheckKey = `${rootType || 'root'}:${contentType}:${contentId}`;
  const contentExistsConfirmed =
    existenceCheck.key === contentCheckKey && existenceCheck.exists === true;
  const contentExistsRejected =
    existenceCheck.key === contentCheckKey && existenceCheck.exists === false;
  const homeFeedActionIntent = useMemo(
    () =>
      getMatchingHomeFeedActionIntent({
        contentId,
        contentType,
        state: location.state
      }),
    [contentId, contentType, location.state]
  );
  const homeFeedNavigationState = useMemo(
    () =>
      getMatchingHomeFeedNavigationState({
        contentId,
        contentType,
        state: location.state
      }),
    [contentId, contentType, location.state]
  );
  const contentReady =
    contentExistsConfirmed && !isDeleted && !isDeleteNotification;

  // The scroll restore must not wait for the /content/check round-trip when
  // the content is already in ContentContext (back-navigation renders the full
  // cached body on first paint); the existence check stays authoritative only
  // for deleted-content handling. The non-loaded terms must mirror the render
  // condition for the anchor container below, so restoration tears down when
  // the container is replaced by InvalidPage.
  const scrollRestoreReady =
    (contentLoadedLocally || contentExistsConfirmed) &&
    !contentExistsRejected &&
    !isDeleted &&
    !isDeleteNotification;

  useScrollAnchorRestoration({
    anchorKey: contentAnchorKey,
    containerRef: contentAnchorRef,
    ignoreSavedAnchor: Boolean(homeFeedNavigationState),
    initialScroll: { type: 'top' },
    itemsReady: scrollRestoreReady
  });
  useOwnerTraceContentScroll({
    contentType,
    contentId,
    ready: scrollRestoreReady
  });

  useEffect(() => {
    if (
      !contentReady ||
      !homeFeedNavigationState ||
      homeFeedNavigationState.action ||
      homeFeedActionIntent
    ) {
      return;
    }
    handleConsumeHomeFeedNavigationState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    contentReady,
    homeFeedActionIntent?.nonce,
    homeFeedNavigationState?.nonce
  ]);

  useEffect(() => {
    if (
      !contentReady ||
      !homeFeedNavigationState?.action ||
      homeFeedActionIntent
    ) {
      return;
    }

    addHomeFeedNavigationClearListeners();
    return removeHomeFeedNavigationClearListeners;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    contentReady,
    homeFeedActionIntent?.nonce,
    homeFeedNavigationState?.action,
    homeFeedNavigationState?.nonce
  ]);

  useEffect(() => {
    const requestKey = contentCheckKey;
    setExistenceCheck({ key: requestKey, exists: null });
    let active = true;
    checkExists();
    async function checkExists() {
      try {
        const {
          data: { exists }
        } = await request.get(
          `${URL}/content/check?contentId=${contentId}&contentType=${contentType}${
            rootType ? `&rootType=${rootType}` : ''
          }`
        );
        if (active) {
          setExistenceCheck({ key: requestKey, exists });
        }
      } catch (error) {
        console.error(error);
        if (active) {
          setExistenceCheck({ key: requestKey, exists: false });
        }
      }
    }
    return function cleanUp() {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentCheckKey, location.pathname]);

  const pageBody =
    !contentExistsRejected && !isDeleted && !isDeleteNotification ? (
      <div
        key={contentAnchorKey}
        ref={contentAnchorRef}
        data-scroll-anchor-id={contentAnchorKey}
        data-scroll-anchor-secondary-id={String(contentId)}
        data-scroll-anchor-content-key={`${contentType}:${contentId}`}
      >
        <ContentPanel
          key={contentType + contentId}
          isContentPage
          contentPageExistsConfirmed={contentExistsConfirmed}
          showActualDate
          className={css`
            margin-top: 1rem;
            @media (max-width: ${mobileMaxWidth}) {
              margin-top: 0;
            }
          `}
          autoExpand
          commentsLoadLimit={5}
          contentId={Number(contentId)}
          contentType={contentType}
          homeFeedActionIntent={homeFeedActionIntent}
          onConsumeHomeFeedActionIntent={
            handleConsumeHomeFeedActionIntent
          }
          rootType={rootType}
        />
      </div>
    ) : isDeleted ? (
      // deleted while it was open: "page not found" reads like a failure
      <InvalidPage
        icon="trash-alt"
        title="This was deleted"
        text="It no longer shows on Twinkle."
      />
    ) : (
      <InvalidPage />
    );

  return (
    <ErrorBoundary
      componentPath="ContentPage"
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%'
      }}
    >
      <div
        className={css`
          width: 100%;
          display: flex;
          justify-content: center;
          margin-bottom: 1rem;
          padding-bottom: 20rem;
        `}
      >
        {contentType === 'subject' ? (
          // Subject Spark forum (12-10): only Subject pages load it; every
          // other content page renders exactly as before.
          <SubjectSparkForumPage
            subjectId={contentId}
            sectionClassName={sectionCss}
          >
            {pageBody}
          </SubjectSparkForumPage>
        ) : (
          <section className={sectionCss}>{pageBody}</section>
        )}
      </div>
    </ErrorBoundary>
  );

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
    window.removeEventListener(
      'touchmove',
      handleHomeFeedNavigationUserScroll,
      {
        capture: true
      }
    );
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
