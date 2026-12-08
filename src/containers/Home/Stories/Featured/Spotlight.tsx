import { spotlightVisit } from '~/helpers/spotlightAnalytics';
import { countBand } from '~/helpers/analyticsEvents';
import { observeForeground } from '~/helpers/analyticsExposure';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import {
  desktopMinWidth,
  mobileMaxWidth,
  tabletMaxWidth
} from '~/constants/css';
import { useAppContext, useKeyContext } from '~/contexts';
import { trackEvent } from '~/helpers/analytics';

export interface HomeSpotlightItem {
  id: number;
  contentType: 'subject' | 'video' | 'build' | 'url';
  title: string;
  description?: string;
  thumbUrl?: string | null;
  coverUrl?: string | null;
  uploader: {
    id: number;
    username: string;
    profilePicUrl?: string | null;
  };
  timeStamp: number;
  rewardLevel?: number;
  path: string;
  signalLabel: string;
  isEditorialBoost?: boolean;
}

const portraitTabletMediaQuery = `(min-width: ${desktopMinWidth}) and (max-width: ${tabletMaxWidth}) and (orientation: portrait)`;

const TYPE_META: Record<
  HomeSpotlightItem['contentType'],
  { label: string; icon: string; bg: string; border: string; color: string }
> = {
  build: {
    label: 'Lumine App',
    icon: 'rocket',
    bg: '#ecfdf5',
    border: '#a7f3d0',
    color: '#047857'
  },
  video: {
    label: 'Video',
    icon: 'film',
    bg: '#eff6ff',
    border: '#bfdbfe',
    color: '#1d4ed8'
  },
  subject: {
    label: 'Subject',
    icon: 'bolt',
    bg: '#f5f3ff',
    border: '#ddd6fe',
    color: '#6d28d9'
  },
  url: {
    label: 'Link',
    icon: 'link',
    bg: '#fff7ed',
    border: '#fed7aa',
    color: '#c2410c'
  }
};

const outerWrapClass = css`
  height: 100%;
  width: 100%;
  padding-right: 0.8rem;
  box-sizing: border-box;
  @media (max-width: ${mobileMaxWidth}) {
    padding-left: 0.8rem;
    padding-right: 0.6rem;
  }
`;

const cardClass = css`
  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 1.15rem 1.35rem;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
  box-sizing: border-box;
  overflow: hidden;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.95rem 1.05rem;
    gap: 0.65rem;
    border-radius: 12px;
  }
`;

const topBarClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  min-width: 0;
`;

const badgesGroupClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  overflow: hidden;
`;

const hotBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: 0.01em;
  color: #1e293b;
  white-space: nowrap;
  flex-shrink: 0;
  > svg {
    color: #f97316;
  }
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.08rem;
  }
`;

const typeBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.16rem 0.6rem;
  border-radius: 6px;
  font-size: 1.1rem;
  font-weight: 700;
  white-space: nowrap;
  flex-shrink: 0;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.02rem;
    padding: 0.12rem 0.5rem;
  }
`;

const controlsGroupClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  flex-shrink: 0;
`;

const counterClass = css`
  font-size: 1.15rem;
  font-weight: 700;
  color: #64748b;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  margin-right: 0.15rem;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.08rem;
  }
`;

const navBtnClass = css`
  width: 2.6rem;
  height: 2.6rem;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 1.1rem;
  transition:
    background 0.14s ease,
    border-color 0.14s ease,
    color 0.14s ease;
  &:hover {
    background: #f1f5f9;
    border-color: #cbd5e1;
    color: #0f172a;
  }
  @media (max-width: ${mobileMaxWidth}) {
    width: 2.4rem;
    height: 2.4rem;
  }
`;

const exploreLinkClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  height: 2.6rem;
  padding: 0 0.75rem;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #1e293b;
  font-size: 1.18rem;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  transition:
    background 0.14s ease,
    border-color 0.14s ease;
  &:hover {
    background: #f8fafc;
    border-color: #cbd5e1;
    text-decoration: none;
  }
  @media (max-width: ${mobileMaxWidth}) {
    height: 2.4rem;
    padding: 0 0.6rem;
    font-size: 1.08rem;
  }
  @media ${portraitTabletMediaQuery} {
    padding: 0 0.6rem;
  }
`;

const bodyLinkClass = css`
  display: flex;
  align-items: center;
  gap: 1.1rem;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  text-decoration: none;
  color: inherit;
  border-radius: 10px;
  padding: 0.25rem;
  margin: -0.25rem;
  transition: background 0.14s ease;
  &:hover {
    background: #f8fafc;
    text-decoration: none;
  }
  @media (max-width: ${mobileMaxWidth}) {
    gap: 0.85rem;
  }
`;

const thumbWrapClass = css`
  width: 8.6rem;
  height: 8.6rem;
  flex-shrink: 0;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
  @media (max-width: ${mobileMaxWidth}) {
    width: 6.8rem;
    height: 6.8rem;
    border-radius: 8px;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
`;

const textColClass = css`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.35rem;
  flex: 1 1 auto;
  min-width: 0;
`;

const titleClass = css`
  margin: 0;
  font-size: 1.55rem;
  font-weight: 800;
  line-height: 1.28;
  color: #0f172a;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.35rem;
  }
`;

const descClass = css`
  margin: 0;
  font-size: 1.25rem;
  line-height: 1.35;
  color: #475569;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  @media (max-width: ${mobileMaxWidth}) {
    display: none;
  }
`;

const metaRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  min-width: 0;
  font-size: 1.2rem;
  color: #64748b;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.12rem;
  }
`;

const authorClass = css`
  font-weight: 600;
  color: #334155;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 12rem;
`;

const signalClass = css`
  font-weight: 600;
  color: #475569;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export default function Spotlight({
  style
}: {
  isLoggedIn?: boolean;
  style?: React.CSSProperties;
}) {
  const loadHomeSpotlight = useAppContext(
    (v) => v.requestHelpers.loadHomeSpotlight
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const [items, setItems] = useState<HomeSpotlightItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [visit] = useState(spotlightVisit);
  const element = useRef<HTMLDivElement>(null);
  const currentIndexRef = useRef(0);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const res = await loadHomeSpotlight();
        if (cancelled) return;
        const nextItems = Array.isArray(res?.items)
          ? res.items.slice(0, 10)
          : [];
        setItems(nextItems);
        setCurrentIndex(0);
      } catch (error) {
        if (!cancelled) {
          console.error('Failed to load home spotlight:', error);
        }
      } finally {
        if (!cancelled) {
          setLoaded(true);
        }
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    if (items.length <= 1 || paused) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      visit.move('auto', (currentIndexRef.current + 1) % items.length);
      setCurrentIndex((prev) => (prev + 1) % items.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [items.length, paused, visit]);

  useEffect(() => {
    if (currentIndex >= items.length && items.length > 0) {
      setCurrentIndex(0);
    }
  }, [currentIndex, items.length]);

  const activeItem = useMemo(
    () => items[currentIndex] || null,
    [items, currentIndex]
  );

  useEffect(() => {
    if (!element.current || !items.length) return;
    return observeForeground(element.current, () => {
      if (visit.expose(currentIndexRef.current)) trackEvent('spotlight_shown', { surface: 'home_spotlight', board_size_band: countBand(items.length) });
    });
  }, [visit, items.length]);
  useEffect(() => {
    function leave() {
      const summary = visit.finish('leave');
      if (summary) trackEvent('spotlight_browse', summary);
    }
    window.addEventListener('pagehide', leave);
    return () => { window.removeEventListener('pagehide', leave); leave(); };
  }, [visit]);

  if (!loaded && items.length === 0) {
    return (
      <div className={outerWrapClass} style={style}>
        <div className={cardClass} aria-busy="true" />
      </div>
    );
  }

  if (!activeItem) {
    return (
      <div className={outerWrapClass} style={style}>
        <div className={cardClass}>
          <div className={topBarClass}>
            <span className={hotBadgeClass}>
              <Icon icon="fire" />
              <span>Hottest Today</span>
            </span>
            <Link to="/explore" className={exploreLinkClass}>
              <span>Explore</span>
              <Icon icon="arrow-right" />
            </Link>
          </div>
          <Link to="/explore" className={bodyLinkClass}>
            <div className={textColClass}>
              <h3 className={titleClass}>
                Discover trending apps, videos, subjects &amp; links
              </h3>
              <p className={descClass}>
                See what creators across Twinkle are making right now.
              </p>
            </div>
          </Link>
        </div>
      </div>
    );
  }

  const typeMeta = TYPE_META[activeItem.contentType] || TYPE_META.subject;
  const mediaUrl = activeItem.coverUrl || activeItem.thumbUrl || null;
  const imageKey = `${activeItem.contentType}:${activeItem.id}:${mediaUrl || ''}`;
  const showMedia = Boolean(mediaUrl && !brokenImages[imageKey]);

  return (
    <ErrorBoundary componentPath="Home/Stories/Featured/Spotlight">
      <div
        ref={element}
        className={outerWrapClass}
        style={style}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <div className={cardClass} data-testid="home-spotlight-carousel">
          <div className={topBarClass}>
            <div className={badgesGroupClass}>
              <span className={hotBadgeClass}>
                <Icon icon="fire" />
                <span>Hottest Today</span>
              </span>
              <span
                className={typeBadgeClass}
                style={{
                  background: typeMeta.bg,
                  border: `1px solid ${typeMeta.border}`,
                  color: typeMeta.color
                }}
              >
                <Icon icon={typeMeta.icon} />
                <span>{typeMeta.label}</span>
              </span>
            </div>
            <div className={controlsGroupClass}>
              {items.length > 1 && (
                <>
                  <span className={counterClass}>
                    {currentIndex + 1} / {items.length}
                  </span>
                  <button
                    type="button"
                    aria-label="Previous spotlight item"
                    className={navBtnClass}
                    onClick={handlePrevious}
                  >
                    <Icon icon="chevron-left" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next spotlight item"
                    className={navBtnClass}
                    onClick={handleNext}
                  >
                    <Icon icon="chevron-right" />
                  </button>
                </>
              )}
              <Link to="/explore" className={exploreLinkClass}>
                <span>Explore</span>
                <Icon icon="arrow-right" />
              </Link>
            </div>
          </div>

          <Link
            to={activeItem.path}
            className={bodyLinkClass}
            onClick={handleOpen}
          >
            {showMedia && mediaUrl ? (
              <div className={thumbWrapClass}>
                <img
                  src={mediaUrl}
                  alt={activeItem.title}
                  onError={() =>
                    setBrokenImages((prev) => ({ ...prev, [imageKey]: true }))
                  }
                />
              </div>
            ) : null}
            <div className={textColClass}>
              <h3 className={titleClass}>{activeItem.title}</h3>
              {activeItem.description ? (
                <p className={descClass}>{activeItem.description}</p>
              ) : null}
              <div className={metaRowClass}>
                {activeItem.uploader?.username ? (
                  <span className={authorClass}>
                    {activeItem.uploader.username}
                  </span>
                ) : null}
                {activeItem.uploader?.username && activeItem.signalLabel ? (
                  <span aria-hidden="true">·</span>
                ) : null}
                {activeItem.signalLabel ? (
                  <span className={signalClass}>{activeItem.signalLabel}</span>
                ) : null}
              </div>
            </div>
          </Link>
        </div>
      </div>
    </ErrorBoundary>
  );

  function handlePrevious() {
    visit.move('previous', (currentIndex - 1 + items.length) % items.length);
    setCurrentIndex((prev) => (prev - 1 + items.length) % items.length);
  }

  function handleNext() {
    visit.move('next', (currentIndex + 1) % items.length);
    setCurrentIndex((prev) => (prev + 1) % items.length);
  }

  function handleOpen() {
    const summary = visit.finish('open');
    if (summary) trackEvent('spotlight_browse', summary);
    trackEvent('featured_click', {
      selection_mode: visit.selection(),
      position_band: countBand(currentIndex + 1),
      content_id: activeItem.id,
      content_type: activeItem.contentType,
      position: currentIndex + 1,
      board_size: items.length,
      surface: 'home_spotlight'
    });
  }
}
