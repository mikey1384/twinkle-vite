import { trackEvent } from '~/helpers/analytics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { cloudFrontURL } from '~/constants/defaultValues';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import ErrorBoundary from '~/components/ErrorBoundary';
import AICard from '~/components/AICard';
import AICardModal from '~/components/Modals/AICardModal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import VideoThumb from '~/components/VideoThumb';
import UsernameText from '~/components/Texts/UsernameText';
import { addCommasToNumber, capitalize } from '~/helpers/stringHelpers';
import { isRevealedDiscoverCard } from '~/helpers/aiCardDisplay';
import { timeSince } from '~/helpers/timeStampHelpers';

const MIN_SHELF_ITEMS = 4;
const MAX_SHELF_ITEMS = 8;
const FRESH_WINDOW_SECONDS = 90 * 86_400;

const QUALITY_RANK: Record<string, number> = {
  black: 6,
  legendary: 5,
  elite: 4,
  rare: 3,
  superior: 2,
  common: 1
};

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

const spotlightCardClass = css`
  width: 100%;
  min-height: 248px;
  border-radius: 18px;
  border: 1px solid #e2e8f0;
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 55%, #312e81 100%);
  color: #ffffff;
  padding: 28px 32px;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 28px;
  overflow: hidden;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
    padding: 20px;
    min-height: 220px;
    gap: 18px;
  }
`;

const spotlightEyebrowClass = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #fbbf24;
  margin-bottom: 10px;
`;

const spotlightTitleClass = css`
  margin: 0 0 10px;
  font-size: 28px;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.02em;
  color: #ffffff;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 22px;
  }
`;

const spotlightBodyClass = css`
  margin: 0 0 18px;
  font-size: 15px;
  line-height: 1.55;
  color: rgba(241, 245, 249, 0.88);
  max-width: 56ch;
`;

const spotlightMediaClass = css`
  width: 164px;
  flex-shrink: 0;
  @media (max-width: ${mobileMaxWidth}) {
    width: 148px;
    justify-self: center;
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

const subjectsGridClass = css`
  width: 100%;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
  gap: 16px;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
    gap: 12px;
  }
`;

const subjectCardClass = css`
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  padding: 16px 18px;
  box-sizing: border-box;
  min-width: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 10px;
  min-height: 136px;
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    transform 0.16s ease;
  &:hover {
    border-color: #cbd5e1;
    box-shadow: 0 8px 20px rgba(15, 23, 42, 0.06);
    transform: translateY(-2px);
  }
`;

const subjectTitleClass = css`
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.35;
  color: #0f172a;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const subjectExcerptClass = css`
  margin: 0;
  font-size: 13.5px;
  line-height: 1.45;
  color: #475569;
  overflow-wrap: anywhere;
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const subjectMetaClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12.5px;
  color: #64748b;
  flex-wrap: wrap;
`;

function stripExcerpt(text: string): string {
  return String(text || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/[#*_`>[\]()!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getItemTimestamp(item: any): number {
  return Number(
    item?.lastInteraction ||
      item?.timeStamp ||
      item?.updatedAt ||
      item?.createdAt ||
      0
  );
}

function selectFreshOrRecent(items: any[], limit = MAX_SHELF_ITEMS): any[] {
  const nowSec = Math.floor(Date.now() / 1000);
  const cutoff = nowSec - FRESH_WINDOW_SECONDS;
  const deduped: any[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (!item?.id) continue;
    const key = String(item.id);
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }
  const fresh = deduped.filter((item) => {
    const ts = getItemTimestamp(item);
    return ts === 0 || ts >= cutoff;
  });
  return fresh.slice(0, limit);
}

function ShowcaseColumnCard({
  title,
  headerControl,
  seeAllTo,
  testId,
  children
}: {
  title: string;
  headerControl?: React.ReactNode;
  seeAllTo: string;
  testId: string;
  children: React.ReactNode;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);

  function scrollByOffset(direction: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(240, el.clientWidth * 0.75),
      behavior: 'smooth'
    });
  }

  return (
    <section className={showcaseColumnCardClass} data-testid={testId}>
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
          <Link to={seeAllTo} className={seeAllLinkClass}>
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
  children
}: {
  title: string;
  seeAllTo: string;
  testId: string;
  children: React.ReactNode;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);

  function scrollByOffset(direction: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(320, el.clientWidth * 0.7),
      behavior: 'smooth'
    });
  }

  return (
    <section className={shelfSectionClass} data-testid={testId}>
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
          <Link to={seeAllTo} className={seeAllLinkClass}>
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
  const navigate = useNavigate();
  const cardObj = useChatContext((v) => v.state.cardObj);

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
  const loadFeaturedPlaylists = useAppContext(
    (v) => v.requestHelpers.loadFeaturedPlaylists
  );
  const loadContinueWatching = useAppContext(
    (v) => v.requestHelpers.loadContinueWatching
  );
  const loadPublicBuilds = useAppContext(
    (v) => v.requestHelpers.loadPublicBuilds
  );

  const [loading, setLoading] = useState(true);
  const [discoverSpotlightCard, setDiscoverSpotlightCard] = useState<any | null>(
    null
  );
  const [freshCards, setFreshCards] = useState<any[]>([]);
  const [buyNowCards, setBuyNowCards] = useState<any[]>([]);
  const [aiCardTab, setAiCardTab] = useState<'featured' | 'forSale'>(
    'featured'
  );
  const [subjects, setSubjects] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [builds, setBuilds] = useState<any[]>([]);
  const [activeCardId, setActiveCardId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const markPrimarySettled = () => {
      if (!cancelled) setLoading(false);
    };

    async function loadFeaturedCards() {
      const ranked = await loadDiscoverAICards?.({ limit: 12 }).catch(() => null);
      if (cancelled) return;
      const rankedCards = Array.isArray(ranked?.cards)
        ? ranked.cards.filter(isRevealedDiscoverCard)
        : [];
      if (rankedCards.length || isRevealedDiscoverCard(ranked?.spotlightCard)) {
        setDiscoverSpotlightCard(ranked?.spotlightCard || rankedCards[0]);
        setFreshCards(rankedCards.slice(0, MAX_SHELF_ITEMS));
        return;
      }
      const fallback = await loadAICards();
      if (!cancelled && Array.isArray(fallback?.cards)) {
        setFreshCards(
          fallback.cards.filter(isRevealedDiscoverCard).slice(0, MAX_SHELF_ITEMS)
        );
      }
    }

    void loadFeaturedCards().catch(() => {}).finally(markPrimarySettled);

    Promise.resolve(
      loadFilteredAICards({
        filters: { isBuyNow: 'true' },
        limit: 12
      })
    )
      .then((res: any) => {
        if (cancelled) return;
        if (Array.isArray(res?.cards)) {
          setBuyNowCards(
            res.cards.filter(isRevealedDiscoverCard).slice(0, MAX_SHELF_ITEMS)
          );
        }
      })
      .catch(() => {})
      .finally(markPrimarySettled);

    Promise.allSettled([
      loadFeaturedSubjects(),
      loadByUserUploads({ contentType: 'subject', limit: 10 }),
      loadRecommendedUploads({ contentType: 'subject', limit: 10 })
    ])
      .then(([featuredRes, byUserRes, recRes]) => {
        if (cancelled) return;
        const combined: any[] = [];
        if (featuredRes.status === 'fulfilled' && Array.isArray(featuredRes.value)) {
          combined.push(...featuredRes.value);
        }
        if (
          byUserRes.status === 'fulfilled' &&
          Array.isArray(byUserRes.value?.results)
        ) {
          combined.push(...byUserRes.value.results);
        }
        if (
          recRes.status === 'fulfilled' &&
          Array.isArray(recRes.value?.results)
        ) {
          combined.push(...recRes.value.results);
        }
        setSubjects(selectFreshOrRecent(combined, 6));
      })
      .catch(() => {})
      .finally(markPrimarySettled);

    Promise.allSettled([loadContinueWatching(), loadFeaturedPlaylists()])
      .then(([continueRes, playlistsRes]) => {
        if (cancelled) return;
        const combinedVideos: any[] = [];
        if (
          continueRes.status === 'fulfilled' &&
          Array.isArray(continueRes.value?.videos)
        ) {
          combinedVideos.push(...continueRes.value.videos);
        }
        if (
          playlistsRes.status === 'fulfilled' &&
          Array.isArray(playlistsRes.value)
        ) {
          for (const pl of playlistsRes.value) {
            if (Array.isArray(pl?.playlist)) {
              for (const vid of pl.playlist) {
                combinedVideos.push(vid);
              }
            }
          }
        }
        const dedupedVideos: any[] = [];
        const seenVid = new Set<number>();
        for (const v of combinedVideos) {
          const vidId = Number(v?.id || 0);
          if (!vidId || seenVid.has(vidId)) continue;
          seenVid.add(vidId);
          dedupedVideos.push(v);
          if (dedupedVideos.length >= MAX_SHELF_ITEMS) break;
        }
        setVideos(dedupedVideos);
      })
      .catch(() => {});

    if (loadPublicBuilds) {
      Promise.resolve(loadPublicBuilds({ sort: 'popular', limit: 8 }))
        .then((res: any) => {
          if (cancelled) return;
          const list = Array.isArray(res?.builds)
            ? res.builds
            : Array.isArray(res?.results)
              ? res.results
              : [];
          setBuilds(selectFreshOrRecent(list, MAX_SHELF_ITEMS));
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [
    loadAICards, loadDiscoverAICards, loadFilteredAICards, loadFeaturedSubjects,
    loadByUserUploads, loadRecommendedUploads, loadContinueWatching,
    loadFeaturedPlaylists, loadPublicBuilds
  ]);

  const spotlightCard = useMemo(() => {
    // A live update can burn or seal a card after its shelf was fetched.
    const canSpotlight = (card: any) =>
      isRevealedDiscoverCard(card) &&
      isRevealedDiscoverCard({ ...card, ...cardObj[card.id] });
    if (canSpotlight(discoverSpotlightCard)) return discoverSpotlightCard;
    const pool = [...freshCards, ...buyNowCards].filter(canSpotlight);
    if (!pool.length) return null;
    return pool.sort(
      (a, b) =>
        (Number(b.level) === 6 ? 1 : 0) - (Number(a.level) === 6 ? 1 : 0) ||
        (QUALITY_RANK[String(b.quality || '').toLowerCase()] || 0) -
          (QUALITY_RANK[String(a.quality || '').toLowerCase()] || 0) ||
        Number(b.id || 0) - Number(a.id || 0)
    )[0];
  }, [cardObj, discoverSpotlightCard, freshCards, buyNowCards]);

  const spotlightSubject = !spotlightCard ? subjects[0] || null : null;
  const hasAICardsColumn = freshCards.length > 0 || buyNowCards.length > 0;
  const hasLumineAppsColumn = builds.length > 0;
  const activeAICards =
    aiCardTab === 'forSale' ? buyNowCards : freshCards.length > 0 ? freshCards : buyNowCards;
  const aiCardsSeeAllTo =
    aiCardTab === 'forSale' ? '/ai-cards/?search[isBuyNow]=true' : '/ai-cards';

  if (loading && !freshCards.length && !builds.length && !subjects.length && !videos.length) {
    return (
      <div style={{ padding: '48px 0' }}>
        <Loading text="Loading Discover..." />
      </div>
    );
  }

  return (
    <ErrorBoundary componentPath="Explore/Discover">
      <div className={discoverWrapClass} data-testid="explore-discover-view">
        {/* 1. Single Non-Autoplaying Editorial Spotlight Banner */}
        {spotlightCard ? (
          <section
            className={spotlightCardClass}
            data-testid="discover-spotlight"
          >
            <div>
              <div className={spotlightEyebrowClass}>
                <Icon icon="sparkles" />
                <span>
                  {Number(spotlightCard.level) === 6
                    ? String(spotlightCard.style || '').toLowerCase() ===
                      'word battle'
                      ? 'Featured Word Battle Black Card'
                      : 'Featured Black AI Card'
                    : 'Featured AI Card'}
                  {spotlightCard.quality && spotlightCard.quality !== '???'
                    ? ` · ${capitalize(spotlightCard.quality)}`
                    : ''}
                </span>
              </div>
              <h2 className={spotlightTitleClass}>
                #{spotlightCard.id}{' '}
                {spotlightCard.word && spotlightCard.word !== '???'
                  ? spotlightCard.word
                  : 'Collector Card'}
              </h2>
              <p className={spotlightBodyClass}>
                {spotlightCard.owner?.username
                  ? `Collected by ${spotlightCard.owner.username}. `
                  : ''}
                {spotlightCard.askPrice
                  ? `Listed for ${addCommasToNumber(spotlightCard.askPrice)} Twinkle Coins. `
                  : ''}
                Browse live community AI Cards, trade favorites, or explore
                fresh creations across Twinkle.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <Button
                  variant="solid"
                  color="gold"
                  shape="rounded"
                  size="md"
                  onClick={() => openCard(spotlightCard.id, 'featured')}
                >
                  <span>Inspect Card</span>
                </Button>
                <Button
                  variant="outline"
                  color="white"
                  shape="rounded"
                  size="md"
                  onClick={() => navigate('/ai-cards')}
                >
                  <span>Browse AI Cards</span>
                </Button>
              </div>
            </div>
            <div className={spotlightMediaClass}>
              <AICard
                card={spotlightCard}
                fluid
                detailShown
                onClick={() => openCard(spotlightCard.id, 'featured')}
              />
            </div>
          </section>
        ) : spotlightSubject ? (
          <section
            className={spotlightCardClass}
            data-testid="discover-spotlight"
          >
            <div>
              <div className={spotlightEyebrowClass}>
                <Icon icon="sparkles" />
                <span>Featured Subject</span>
              </div>
              <h2 className={spotlightTitleClass}>{spotlightSubject.title}</h2>
              <p className={spotlightBodyClass}>
                {stripExcerpt(spotlightSubject.description) ||
                  'Join this fresh community discussion on Twinkle.'}
              </p>
              <Button
                variant="solid"
                color="gold"
                shape="rounded"
                size="md"
                onClick={() => openSubject(spotlightSubject.id)}
              >
                <span>Read Subject</span>
              </Button>
            </div>
          </section>
        ) : null}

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
                title="AI Cards"
                seeAllTo={aiCardsSeeAllTo}
                testId="discover-shelf-fresh-cards"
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
                      onClick={() => trackEvent('discover_select', {shelf:'apps',action:'open',tab:'all',content_type:'app'})}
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

        {/* 3. Hot Subjects Shelf (2-col clean text cards) */}
        {subjects.length >= MIN_SHELF_ITEMS ? (
          <section
            className={shelfSectionClass}
            data-testid="discover-shelf-subjects"
          >
            <div className={shelfHeaderClass}>
              <h2 className={shelfTitleClass}>Hot Subjects</h2>
              <Link to="/subjects" className={seeAllLinkClass}>
                <span>See all</span>
                <Icon icon="chevron-right" />
              </Link>
            </div>
            <div className={subjectsGridClass}>
              {subjects.map((subject) => {
                const excerpt = stripExcerpt(subject.description);
                const replyCount = Number(
                  subject.numComments ?? subject.commentCount ?? 0
                );
                const likeCount = Array.isArray(subject.likes)
                  ? subject.likes.length
                  : Number(subject.numLikes || 0);
                return (
                  <article
                    key={subject.id}
                    className={subjectCardClass}
                    onClick={() => openSubject(subject.id)}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <h3 className={subjectTitleClass}>{subject.title}</h3>
                      {excerpt ? (
                        <p className={subjectExcerptClass}>{excerpt}</p>
                      ) : null}
                    </div>
                    <div className={subjectMetaClass}>
                      <span onClick={(e) => e.stopPropagation()}>
                        {subject.uploader?.username ? (
                          <UsernameText user={subject.uploader} />
                        ) : (
                          'Community'
                        )}
                        {subject.timeStamp
                          ? ` · ${timeSince(subject.timeStamp)}`
                          : ''}
                      </span>
                      <span style={{ display: 'inline-flex', gap: '10px' }}>
                        {likeCount > 0 ? (
                          <span>
                            <Icon icon="thumbs-up" /> {likeCount}
                          </span>
                        ) : null}
                        <span>
                          <Icon icon="comment" /> {replyCount}
                        </span>
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ) : null}

        <SharedReflections />

        {/* 4. Featured Videos Shelf */}
        {videos.length >= MIN_SHELF_ITEMS ? (
          <HorizontalShelf
            title="Featured Videos"
            seeAllTo="/videos"
            testId="discover-shelf-videos"
          >
            {videos.map((video) => (
              <div key={video.id} className={videoShelfItemClass} onClickCapture={e => {
                const link = (e.target as Element).closest('a');
                if (link?.pathname === '/videos/' + video.id) trackEvent('discover_select', {shelf:'videos',action:'open',tab:'all',content_type:'video'});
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
  function openCard(id: number, tab: 'featured'|'for_sale') {
    trackEvent('discover_select', {shelf:'cards',action:'open',tab,content_type:'card'});
    setActiveCardId(Number(id));
  }
  function openSubject(id: number) {
    trackEvent('discover_select', {shelf:'subjects',action:'open',tab:'all',content_type:'subject'});
    navigate(`/subjects/${id}`);
  }
  function selectTab(next: 'featured'|'forSale') {
    if (aiCardTab === next) return;
    trackEvent('discover_select', {shelf:'cards',action:'tab',tab: next === 'forSale' ? 'for_sale' : 'featured',content_type:'card'});
    setAiCardTab(next);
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
  &:hover,
  &:focus-visible {
    text-decoration: none !important;
    transform: translateY(-2px);
    border-color: #cbd5e1;
    box-shadow: 0 8px 20px rgba(15, 23, 42, 0.07);
  }
  &:hover strong,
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

function SharedReflections() {
  const loadFeeds = useAppContext((v) => v.requestHelpers.loadFeeds);
  const [feeds, setFeeds] = useState<any[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    const controller = new AbortController();
    loadFeeds({ filter: 'dailyReflection', orderBy: 'timeStamp', signal: controller.signal })
      .then((response: any) => {
        if (!controller.signal.aborted) {
          setFeeds((response?.data?.feeds || response?.feeds || []).slice(0, 8));
          setStatus('ready');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });
    return () => controller.abort();
  }, [loadFeeds]);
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
      <Link className={seeAllLinkClass} to="/daily-reflection">
        Write Today’s Reflection →
      </Link>
    </div>
  );
}
