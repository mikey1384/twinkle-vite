import useExploreTrack from '../useExploreTrack';
import { trackEvent } from '~/helpers/analytics';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { cloudFrontURL } from '~/constants/defaultValues';
import {
  useAppContext,
  useExploreContext,
  useKeyContext
} from '~/contexts';
import {
  discoverHasSnapshot,
  discoverNeedsRefresh,
  discoverShelvesDiffer,
  fetchDiscoverSnapshot,
  initialDiscoverState,
  loadDiscoverShelves,
  pickDiscoverShelves,
  refreshDisplayedShelves,
  type DiscoverHelpers,
  type DiscoverState
} from '~/contexts/Explore/discoverSnapshot';
import ErrorBoundary from '~/components/ErrorBoundary';
import AICard from '~/components/AICard';
import AICardModal from '~/components/Modals/AICardModal';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import VideoThumb from '~/components/VideoThumb';
import SubjectCardGrid from '../Subjects/SubjectCardGrid';
import DiscoverNewspaperHero from './DiscoverNewspaperHero';
import DiscoverMarketReport from './DiscoverMarketReport';

const MIN_SHELF_ITEMS = 4;

const discoverWrapClass = css`
  width: 100%;
  max-width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 32px;
  margin-top: 20px;
  @media (max-width: ${mobileMaxWidth}) {
    gap: 24px;
    margin-top: 16px;
  }
`;

const introClass = css`
  margin: 0 0 -12px;
  font-size: 15px;
  color: #475569;
`;

// Sticks to the top of the scroller so it stays in reach mid-scroll; the
// shelves under it only change when the viewer taps it.
const updatePillRowClass = css`
  position: sticky;
  top: 12px;
  z-index: 5;
  display: flex;
  justify-content: center;
  height: 0;
  overflow: visible;
  pointer-events: none;
  /* cancels the wrap's gap: the pill appearing never moves the shelves */
  margin-bottom: -32px;
  @media (max-width: ${mobileMaxWidth}) {
    margin-bottom: -24px;
  }
`;

const updatePillClass = css`
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 16px;
  border-radius: 999px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  color: var(--tw-ink-2, #1e293b);
  box-shadow: var(--tw-shadow-pop);
  font-family: var(--tw-font-ui);
  font-size: 13.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    transform 0.08s ease;
  svg {
    font-size: 12px;
    color: var(--tw-tab-ink, #2563eb);
  }
  .dot {
    color: var(--tw-faint, #94a3b8);
  }
  b {
    color: var(--tw-tab-ink, #2563eb);
    font-weight: 700;
  }
  &:hover {
    background: var(--tw-well-hover, #f1f5f9);
    border-color: #cbd5e1;
  }
  &:active {
    transform: translateY(1px);
  }
  &:focus-visible {
    outline: none;
    box-shadow:
      var(--tw-shadow-pop),
      0 0 0 3px var(--tw-accent-ring, rgba(37, 99, 235, 0.25));
  }
`;

const shelfSectionClass = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const shelfHeaderClass = css`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const shelfTitleClass = css`
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: #0f172a;
`;

const shelfActionsClass = css`
  display: inline-flex;
  align-items: center;
  gap: 8px;
`;

const seeAllLinkClass = css`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 600;
  color: var(--tw-accent, #2563eb);
  text-decoration: none;
  white-space: nowrap;
  &:hover {
    text-decoration: underline;
  }
`;

const arrowButtonClass = css`
  width: 32px;
  height: 32px;
  border-radius: 9999px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #334155;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
  &:hover {
    background: #f8fafc;
    border-color: #cbd5e1;
  }
  @media (max-width: ${mobileMaxWidth}) {
    display: var(--discover-mobile-arrow-display, none);
  }
`;

const showcaseBandClass = css`
  width: 100%;
  max-width: 100%;
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 24px;
  align-items: stretch;
  @media (max-width: 900px) {
    grid-template-columns: 1fr;
    gap: 20px;
  }
`;

const showcaseBandSingleClass = css`
  width: 100%;
  max-width: 100%;
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
`;

const showcaseColumnCardClass = css`
  width: 100%;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  overflow: hidden;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 16px;
    gap: 12px;
  }
`;

const showcaseColumnHeaderClass = css`
  width: 100%;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
`;

const showcaseHeaderLeftClass = css`
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex-wrap: wrap;
`;

const segmentedToggleClass = css`
  display: inline-flex;
  align-items: center;
  padding: 2px;
  border-radius: 8px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  gap: 2px;
`;

const segmentedToggleBtnClass = css`
  border: none;
  background: transparent;
  color: #475569;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1;
  padding: 6px 10px;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
  &:hover {
    color: #0f172a;
  }
  &[data-active='true'] {
    background: #ffffff;
    color: #0f172a;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
  }
`;

const columnTrackClass = css`
  width: 100%;
  min-width: 0;
  display: flex;
  gap: 14px;
  overflow-x: auto;
  scroll-snap-type: x proximity;
  scrollbar-width: none;
  padding-bottom: 4px;
  &::-webkit-scrollbar {
    display: none;
  }
  @media (max-width: ${mobileMaxWidth}) {
    gap: 12px;
  }
`;

const horizontalTrackClass = css`
  display: flex;
  gap: 16px;
  overflow-x: auto;
  scroll-snap-type: x proximity;
  scrollbar-width: none;
  padding: 4px 0 8px;
  &::-webkit-scrollbar {
    display: none;
  }
  @media (max-width: ${mobileMaxWidth}) {
    gap: 12px;
    margin-inline: -16px;
    padding-inline: 16px;
    scroll-padding-inline: 16px;
  }
`;

const cardShelfItemClass = css`
  flex: 0 0 144px;
  width: 144px;
  scroll-snap-align: start;
  @media (max-width: ${mobileMaxWidth}) {
    flex: 0 0 128px;
    width: 128px;
  }
`;

const videoShelfItemClass = css`
  flex: 0 0 280px;
  width: 280px;
  scroll-snap-align: start;
  @media (max-width: ${mobileMaxWidth}) {
    flex: 0 0 248px;
    width: 248px;
  }
`;

const appShelfItemClass = css`
  flex: 0 0 214px;
  width: 214px;
  scroll-snap-align: start;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  padding: 12px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  text-decoration: none;
  color: inherit;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease,
    box-shadow 0.16s ease,
    transform 0.16s ease;
  &:hover,
  &:focus-visible {
    text-decoration: none;
    border-color: #cbd5e1;
    background: #ffffff;
    box-shadow: 0 8px 20px rgba(15, 23, 42, 0.07);
    transform: translateY(-2px);
  }
  @media (max-width: ${mobileMaxWidth}) {
    flex: 0 0 196px;
    width: 196px;
  }
`;

const appCoverPlaceholderClass = css`
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 8px;
  background: linear-gradient(135deg, #eef2ff 0%, #e0f2fe 100%);
  color: #4f46e5;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
`;

const emptyTabStateClass = css`
  width: 100%;
  min-height: 180px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #64748b;
  font-size: 13.5px;
  text-align: center;
  padding: 16px;
  box-sizing: border-box;
`;

function ShowcaseColumnCard({
  title,
  trackKey,
  headerControl,
  seeAllTo,
  testId,
  telemetryShelf,
  onSeeAll,
  children
}: {
  title: string;
  trackKey?: string;
  headerControl?: React.ReactNode;
  seeAllTo: string;
  testId: string;
  telemetryShelf?: 'ai_cards' | 'lumine_apps';
  onSeeAll?: () => void;
  children: React.ReactNode;
}) {
  const trackRef = useExploreTrack(trackKey || testId);

  function scrollByOffset(direction: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    if (telemetryShelf) {
      reportFeatureHealth({
        feature: 'explore_engagement',
        outcome: 'carousel_scroll',
        detail: telemetryShelf
      });
    }
    el.scrollBy({
      left: direction * Math.max(240, el.clientWidth * 0.75),
      behavior: 'smooth'
    });
  }

  return (
    <section className={showcaseColumnCardClass} data-testid={testId} data-scroll-anchor-id={testId}>
      <div className={showcaseColumnHeaderClass}>
        <div className={showcaseHeaderLeftClass}>
          <h2 className={shelfTitleClass}>{title}</h2>
          {headerControl}
        </div>
        <div className={shelfActionsClass}>
          <button
            type="button"
            className={arrowButtonClass}
            aria-label={`Scroll ${title} left`}
            onClick={() => scrollByOffset(-1)}
          >
            <Icon icon="chevron-left" />
          </button>
          <button
            type="button"
            className={arrowButtonClass}
            aria-label={`Scroll ${title} right`}
            onClick={() => scrollByOffset(1)}
          >
            <Icon icon="chevron-right" />
          </button>
          <Link to={seeAllTo} className={seeAllLinkClass} onClick={onSeeAll}>
            <span>See all</span>
            <Icon icon="chevron-right" />
          </Link>
        </div>
      </div>
      <div ref={trackRef} className={columnTrackClass}>
        {children}
      </div>
    </section>
  );
}

function HorizontalShelf({
  title,
  seeAllTo,
  testId,
  telemetryShelf,
  onSeeAll,
  children
}: {
  title: string;
  seeAllTo: string;
  testId: string;
  telemetryShelf?: 'reflections' | 'videos';
  onSeeAll?: () => void;
  children: React.ReactNode;
}) {
  const trackRef = useExploreTrack(testId);

  function scrollByOffset(direction: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    if (telemetryShelf) {
      reportFeatureHealth({
        feature: 'explore_engagement',
        outcome: 'carousel_scroll',
        detail: telemetryShelf
      });
    }
    el.scrollBy({
      left: direction * Math.max(320, el.clientWidth * 0.7),
      behavior: 'smooth'
    });
  }

  return (
    <section className={shelfSectionClass} data-testid={testId} data-scroll-anchor-id={testId}>
      <div className={shelfHeaderClass}>
        <h2 className={shelfTitleClass}>{title}</h2>
        <div className={shelfActionsClass}>
          <button
            type="button"
            className={arrowButtonClass}
            aria-label={`Scroll ${title} left`}
            onClick={() => scrollByOffset(-1)}
          >
            <Icon icon="chevron-left" />
          </button>
          <button
            type="button"
            className={arrowButtonClass}
            aria-label={`Scroll ${title} right`}
            onClick={() => scrollByOffset(1)}
          >
            <Icon icon="chevron-right" />
          </button>
          <Link to={seeAllTo} className={seeAllLinkClass} onClick={onSeeAll}>
            <span>See all</span>
            <Icon icon="chevron-right" />
          </Link>
        </div>
      </div>
      <div ref={trackRef} className={horizontalTrackClass}>
        {children}
      </div>
    </section>
  );
}

export default function Discover() {
  const userId = useKeyContext((v) => v.myState.userId);
  return <DiscoverShelves key={userId || 0} />;
}

function DiscoverShelves() {
  const viewerId = Number(useKeyContext((v) => v.myState.userId) || 0);

  const getNewspaperCurrent = useAppContext(
    (v) => v.requestHelpers.getNewspaperCurrent
  );
  const loadAICards = useAppContext((v) => v.requestHelpers.loadAICards);
  const loadDiscoverAICards = useAppContext(
    (v) => v.requestHelpers.loadDiscoverAICards
  );
  const loadFilteredAICards = useAppContext(
    (v) => v.requestHelpers.loadFilteredAICards
  );
  const loadFeaturedSubjects = useAppContext(
    (v) => v.requestHelpers.loadFeaturedSubjects
  );
  const loadByUserUploads = useAppContext(
    (v) => v.requestHelpers.loadByUserUploads
  );
  const loadRecommendedUploads = useAppContext(
    (v) => v.requestHelpers.loadRecommendedUploads
  );
  const loadDiscoverVideos = useAppContext(
    (v) => v.requestHelpers.loadDiscoverVideos
  );
  const loadPublicBuilds = useAppContext(
    (v) => v.requestHelpers.loadPublicBuilds
  );
  const loadTradeMarketSummary = useAppContext(
    (v) => v.requestHelpers.loadTradeMarketSummary
  );
  const loadFeeds = useAppContext((v) => v.requestHelpers.loadFeeds);
  const discoverState = useExploreContext(
    (v) => v.state.discover as DiscoverState | undefined
  );
  const onPatchDiscover = useExploreContext((v) => v.actions.onPatchDiscover);
  const onSetDiscoverPendingUpdate = useExploreContext(
    (v) => v.actions.onSetDiscoverPendingUpdate
  );
  const onApplyDiscoverPendingUpdate = useExploreContext(
    (v) => v.actions.onApplyDiscoverPendingUpdate
  );
  // Another viewer's snapshot is never shown.
  const discover: DiscoverState =
    discoverState && discoverState.viewerId === viewerId
      ? discoverState
      : initialDiscoverState;
  const discoverRef = useRef(discover);
  discoverRef.current = discover;
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const {
    newspaper,
    newspaperStatus,
    tradeMarketSummary,
    tradeMarketSummaryStatus,
    featuredCards: freshCards,
    buyNowCards,
    subjects,
    videos,
    builds,
    reflections,
    reflectionsStatus,
    loaded,
    pendingUpdate
  } = discover;
  const aiCardTab = discover.aiCardTab || 'featured';
  const [activeCardId, setActiveCardId] = useState<number | null>(null);

  // On each visit: no snapshot yet loads it shelf by shelf; a stale one
  // refreshes quietly in the background and never replaces what is shown.
  useEffect(() => {
    let cancelled = false;
    const isCancelled = () => cancelled;
    const helpers: DiscoverHelpers = {
      getNewspaperCurrent,
      loadTradeMarketSummary,
      loadAICards,
      loadDiscoverAICards,
      loadFilteredAICards,
      loadFeaturedSubjects,
      loadByUserUploads,
      loadRecommendedUploads,
      loadDiscoverVideos,
      loadPublicBuilds,
      loadFeeds
    };
    const current = discoverRef.current;
    if (!discoverHasSnapshot(current, viewerId)) {
      // fetchedAt stays 0 until every shelf has answered: a visit cut short
      // loads again next time instead of keeping a half-filled snapshot.
      const startedAt = Date.now();
      if (current.viewerId !== viewerId) {
        onPatchDiscover({
          viewerId,
          reset: true,
          patch: { ...initialDiscoverState }
        });
      }
      void loadDiscoverShelves(helpers, {
        isCancelled,
        onShelf: (patch) => onPatchDiscover({ viewerId, patch })
      }).then(() => {
        if (!cancelled) {
          onPatchDiscover({
            viewerId,
            patch: { loaded: true, fetchedAt: startedAt }
          });
        }
      });
    } else if (discoverNeedsRefresh(current, viewerId)) {
      void refreshInBackground();
    }

    async function refreshInBackground() {
      const startedAt = Date.now();
      const shown = pickDiscoverShelves(discoverRef.current);
      const next = await fetchDiscoverSnapshot(helpers, shown, isCancelled);
      if (cancelled) return;
      const latest = discoverRef.current;
      if (latest.viewerId !== viewerId) return;
      if (discoverShelvesDiffer(pickDiscoverShelves(latest), next)) {
        onSetDiscoverPendingUpdate({
          viewerId,
          pendingUpdate: { shelves: next, fetchedAt: startedAt }
        });
      } else {
        // The shelves retained their members. Refresh their content in place.
        onPatchDiscover({
          viewerId,
          patch: { ...refreshDisplayedShelves(latest, next), fetchedAt: startedAt, pendingUpdate: null }
        });
      }
    }

    return () => {
      cancelled = true;
    };
    // Runs once per visit (the parent remounts it for another viewer).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasAICardsColumn = freshCards.length > 0 || buyNowCards.length > 0;
  const hasLumineAppsColumn = builds.length > 0;
  const activeAICards =
    aiCardTab === 'forSale' ? buyNowCards : freshCards.length > 0 ? freshCards : buyNowCards;
  const aiCardsSeeAllTo =
    aiCardTab === 'forSale' ? '/ai-cards/?search[isBuyNow]=true' : '/ai-cards';

  if (
    !loaded &&
    !newspaper &&
    !freshCards.length &&
    !builds.length &&
    !subjects.length &&
    !videos.length
  ) {
    return (
      <div style={{ padding: '48px 0' }}>
        <Loading text="Loading Discover..." />
      </div>
    );
  }

  return (
    <ErrorBoundary componentPath="Explore/Discover">
      <div
        ref={wrapRef}
        className={discoverWrapClass}
        data-testid="explore-discover-view"
      >
        <p className={introClass}>
          New on Twinkle: cards, subjects, videos and apps. Tap anything you like.
        </p>
        {pendingUpdate ? (
          <div className={updatePillRowClass}>
            <button
              type="button"
              className={updatePillClass}
              data-testid="discover-update-pill"
              onClick={handleApplyUpdate}
            >
              <Icon icon="arrow-up" />
              <span>New updates available</span>
              <span aria-hidden="true" className="dot">
                ·
              </span>
              <b>Refresh</b>
            </button>
          </div>
        ) : null}
        {/* 1. Twinkle Newspaper Front Page Hero */}
        <DiscoverNewspaperHero
          newspaper={newspaper}
          status={newspaperStatus}
        />

        {/* 1b. Twinkle Trade · Market Report */}
        <DiscoverMarketReport
          summary={tradeMarketSummary}
          status={tradeMarketSummaryStatus}
        />

        {/* 2. Prime 2-Column Showcase Band: AI Cards (Featured | For Sale) + Lumine Apps */}
        {hasAICardsColumn || hasLumineAppsColumn ? (
          <div
            className={
              hasAICardsColumn && hasLumineAppsColumn
                ? showcaseBandClass
                : showcaseBandSingleClass
            }
            data-testid="discover-showcase-band"
          >
            {hasAICardsColumn ? (
              <ShowcaseColumnCard
                key={aiCardTab}
                trackKey={aiCardTab}
                title="AI Cards"
                seeAllTo={aiCardsSeeAllTo}
                testId="discover-shelf-fresh-cards"
                telemetryShelf="ai_cards"
                onSeeAll={() => handleSeeAll('ai_cards', 'cards', 'card')}
                headerControl={
                  <div
                    className={segmentedToggleClass}
                    role="group"
                    aria-label="AI Cards view"
                  >
                    <button
                      type="button"
                      className={segmentedToggleBtnClass}
                      data-active={aiCardTab === 'featured'}
                      aria-pressed={aiCardTab === 'featured'}
                      onClick={() => selectTab('featured')}
                    >
                      Featured
                    </button>
                    <button
                      type="button"
                      className={segmentedToggleBtnClass}
                      data-active={aiCardTab === 'forSale'}
                      aria-pressed={aiCardTab === 'forSale'}
                      onClick={() => selectTab('forSale')}
                    >
                      For Sale
                    </button>
                  </div>
                }
              >
                {activeAICards.length > 0 ? (
                  activeAICards.map((card) => (
                    <div key={card.id} className={cardShelfItemClass}>
                      <AICard
                        card={card}
                        fluid
                        detailShown
                        onClick={() => openCard(card.id, aiCardTab === 'forSale' ? 'for_sale' : 'featured')}
                      />
                    </div>
                  ))
                ) : (
                  <div className={emptyTabStateClass}>
                    <span>No AI Cards listed for sale right now.</span>
                    <Link to="/ai-cards" className={seeAllLinkClass}>
                      <span>Browse all AI Cards</span>
                      <Icon icon="chevron-right" />
                    </Link>
                  </div>
                )}
              </ShowcaseColumnCard>
            ) : null}

            {hasLumineAppsColumn ? (
              <ShowcaseColumnCard
                title="Lumine Apps"
                seeAllTo="/build"
                testId="discover-shelf-apps"
                telemetryShelf="lumine_apps"
                onSeeAll={() => handleSeeAll('lumine_apps', 'apps', 'app')}
              >
                {builds.map((app) => {
                  const rawThumb = String(
                    app.thumbnailUrl || app.thumbnailPath || ''
                  ).trim();
                  const thumb = rawThumb
                    ? rawThumb.startsWith('http')
                      ? rawThumb
                      : `${cloudFrontURL}${rawThumb.startsWith('/') ? '' : '/'}${rawThumb}`
                    : '';
                  return (
                    <Link
                      key={app.id}
                      onClick={() => {
                        reportFeatureHealth({
                          feature: 'explore_engagement',
                          outcome: 'shelf_open',
                          detail: 'lumine_apps',
                          attemptKey: `app:${app.id}`
                        });
                        trackEvent('discover_select', {shelf:'apps',action:'open',tab:'all',content_type:'app'});
                      }}
                      to={`/app/${app.id}`}
                      className={appShelfItemClass}
                    >
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={app.title || 'Community app'}
                          style={{
                            width: '100%',
                            aspectRatio: '16 / 9',
                            objectFit: 'cover',
                            borderRadius: '8px',
                            background: '#f1f5f9'
                          }}
                        />
                      ) : (
                        <div className={appCoverPlaceholderClass}>
                          <Icon icon="sparkles" />
                        </div>
                      )}
                      <div
                        style={{
                          fontSize: '14.5px',
                          fontWeight: 700,
                          color: '#0f172a',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {app.title || `App #${app.id}`}
                      </div>
                      <div
                        style={{
                          fontSize: '12.5px',
                          color: '#64748b',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        by {app.username || app.ownerUsername || 'Twinkle Builder'}
                      </div>
                    </Link>
                  );
                })}
              </ShowcaseColumnCard>
            ) : null}
          </div>
        ) : null}

        {/* 3. Hot Subjects Shelf (Unified Option B Color-Banded SubjectCardGrid) */}
        {subjects.length >= MIN_SHELF_ITEMS ? (
          <section
            className={shelfSectionClass}
            data-testid="discover-shelf-subjects"
          >
            <div className={shelfHeaderClass}>
              <h2 className={shelfTitleClass}>Hot Subjects</h2>
              <Link
                to="/subjects"
                className={seeAllLinkClass}
                onClick={() => handleSeeAll('subjects', 'subjects', 'subject')}
              >
                <span>See all</span>
                <Icon icon="chevron-right" />
              </Link>
            </div>
            <SubjectCardGrid
              subjects={subjects}
              anchorPrefix="discover-hot"
              onOpenSubject={(subject) => {
                reportFeatureHealth({
                  feature: 'explore_engagement',
                  outcome: 'shelf_open',
                  detail: 'subjects',
                  attemptKey: `subject:${subject.id}`
                });
                trackEvent('discover_select', {
                  shelf: 'subjects',
                  action: 'open',
                  tab: 'all',
                  content_type: 'subject'
                });
              }}
            />
          </section>
        ) : null}

        <SharedReflections feeds={reflections} status={reflectionsStatus} />

        {/* 4. Trending Videos Shelf: fresh, actively recommended videos */}
        {videos.length >= MIN_SHELF_ITEMS ? (
          <HorizontalShelf
            title="Trending Videos"
            seeAllTo="/videos"
            testId="discover-shelf-videos"
            telemetryShelf="videos"
            onSeeAll={() => handleSeeAll('videos', 'videos', 'video')}
          >
            {videos.map((video) => (
              <div key={video.id} className={videoShelfItemClass} onClickCapture={e => {
                const link = (e.target as Element).closest('a');
                if (link?.pathname === '/videos/' + video.id) {
                  reportFeatureHealth({
                    feature: 'explore_engagement',
                    outcome: 'shelf_open',
                    detail: 'videos',
                    attemptKey: `video:${video.id}`
                  });
                  trackEvent('discover_select', {shelf:'videos',action:'open',tab:'all',content_type:'video'});
                }
              }}>
                <VideoThumb
                  to={`videos/${video.id}`}
                  style={{ width: '100%' }}
                  video={video}
                  user={video.uploader}
                />
              </div>
            ))}
          </HorizontalShelf>
        ) : null}

        {activeCardId ? (
          <AICardModal
            cardId={activeCardId}
            onHide={() => setActiveCardId(null)}
          />
        ) : null}
      </div>
    </ErrorBoundary>
  );
  function handleApplyUpdate() {
    onApplyDiscoverPendingUpdate();
    const top = wrapRef.current?.getBoundingClientRect?.().top;
    if (typeof top === 'number' && top < 0) {
      wrapRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    }
  }
  function handleSeeAll(
    detail: 'ai_cards' | 'lumine_apps' | 'subjects' | 'reflections' | 'videos',
    shelf: 'cards' | 'apps' | 'subjects' | 'reflections' | 'videos',
    contentType: 'card' | 'app' | 'subject' | 'dailyReflection' | 'video'
  ) {
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'see_all',
      detail,
      attemptKey: `see_all:${detail}:${Date.now()}`
    });
    trackEvent('discover_select', {
      shelf,
      action: 'see_all',
      tab: 'all',
      content_type: contentType
    });
  }
  function openCard(id: number, tab: 'featured'|'for_sale') {
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'shelf_open',
      detail: tab === 'for_sale' ? 'ai_cards_for_sale' : 'ai_cards_featured',
      attemptKey: `card:${id}`
    });
    trackEvent('discover_select', {shelf:'cards',action:'open',tab,content_type:'card'});
    setActiveCardId(Number(id));
  }
  function selectTab(next: 'featured'|'forSale') {
    if (aiCardTab === next) return;
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'subtab_switch',
      detail: next === 'forSale' ? 'ai_cards_for_sale' : 'ai_cards_featured'
    });
    trackEvent('discover_select', {shelf:'cards',action:'tab',tab: next === 'forSale' ? 'for_sale' : 'featured',content_type:'card'});
    onPatchDiscover({ viewerId, patch: { aiCardTab: next } });
  }

}

const reflectionShelfCardClass = css`
  flex: 0 0 min(296px, 82%);
  scroll-snap-align: start;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 18px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  color: #1e293b;
  text-decoration: none;
  transition:
    transform 0.16s ease,
    border-color 0.16s ease,
    box-shadow 0.16s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      text-decoration: none !important;
      transform: translateY(-2px);
      border-color: #cbd5e1;
      box-shadow: 0 8px 20px rgba(15, 23, 42, 0.07);
    }
    &:hover strong {
      color: var(--tw-tab-ink, var(--tw-accent, #2563eb));
    }
  }
  &:focus-visible {
    text-decoration: none !important;
    border-color: #cbd5e1;
    box-shadow: 0 8px 20px rgba(15, 23, 42, 0.07);
  }
  &:focus-visible strong {
    color: var(--tw-tab-ink, var(--tw-accent, #2563eb));
  }
  small {
    color: var(--tw-tab-ink, #475569);
    font-weight: 700;
    font-size: 12.5px;
    text-decoration: none;
  }
  strong {
    font-size: 15px;
    line-height: 1.38;
    color: #0f172a;
    transition: color 0.16s ease;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  span {
    font-size: 13.5px;
    line-height: 1.48;
    color: #475569;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
`;

function SharedReflections({
  feeds,
  status
}: {
  feeds: any[];
  status: 'loading' | 'ready' | 'error';
}) {
  return (
    <div
      className={css`
        display: flex;
        flex-direction: column;
        gap: 10px;
        --discover-mobile-arrow-display: inline-flex;
      `}
    >
      <HorizontalShelf
        title="Shared Reflections"
        seeAllTo="/reflections"
        testId="discover-shelf-reflections"
        telemetryShelf="reflections"
        onSeeAll={() => {
          reportFeatureHealth({
            feature: 'explore_engagement',
            outcome: 'see_all',
            detail: 'reflections',
            attemptKey: `see_all:reflections:${Date.now()}`
          });
          trackEvent('discover_select', {
            shelf: 'reflections',
            action: 'see_all',
            tab: 'all',
            content_type: 'dailyReflection'
          });
        }}
      >
        {feeds.map((feed) => {
          const { contentId, previewContent: preview } = feed;
          const author =
            preview?.uploader?.username ||
            preview?.username ||
            feed.feedUploader?.username ||
            feed?.uploader?.username ||
            feed?.username ||
            '';
          const streak = Number(preview?.streakAtTime ?? feed?.streakAtTime ?? 0);
          const metaParts = [
            author,
            streak > 0 ? `${streak}-day streak` : ''
          ].filter(Boolean);
          return (
            <Link
              key={contentId}
              to={`/daily-reflections/${contentId}`}
              className={reflectionShelfCardClass}
              onClick={() => {
                reportFeatureHealth({
                  feature: 'explore_engagement',
                  outcome: 'shelf_open',
                  detail: 'reflections',
                  attemptKey: `reflection:${contentId}`
                });
                trackEvent('discover_select', {
                  shelf: 'reflections',
                  action: 'open',
                  tab: 'all',
                  content_type: 'dailyReflection'
                });
              }}
            >
              {metaParts.length > 0 ? (
                <small>{metaParts.join(' · ')}</small>
              ) : null}
              <strong>{preview?.question || feed?.question}</strong>
              <span>{preview?.description || feed?.description}</span>
            </Link>
          );
        })}
      </HorizontalShelf>
      {status === 'error' && (<p role="status">Shared reflections could not be loaded.</p>)}
      {status === 'ready' && !feeds.length && (
        <p style={{ color: '#64748b', margin: 0 }}>No shared reflections yet.</p>
      )}
      <Link
        className={seeAllLinkClass}
        to="/daily-reflection"
        onClick={() => {
          reportFeatureHealth({
            feature: 'explore_engagement',
            outcome: 'see_all',
            detail: 'write_reflection',
            attemptKey: `see_all:write_reflection:${Date.now()}`
          });
          trackEvent('discover_select', {
            shelf: 'reflections',
            action: 'cta',
            tab: 'all',
            content_type: 'dailyReflection'
          });
        }}
      >
        Write Today’s Reflection →
      </Link>
    </div>
  );
}
