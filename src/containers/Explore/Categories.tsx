import PagePin from '~/components/PagePin';
import useExploreTrack from './useExploreTrack';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import FilterBar from '~/components/FilterBar';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import ErrorBoundary from '~/components/ErrorBoundary';
import { mobileMaxWidth } from '~/constants/css';
import { useKeyContext } from '~/contexts';
import { trackEvent } from '~/helpers/analytics';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';
import { EXPLORE_TABS, type ExploreCategory } from '~/helpers/exploreNav';

function tabTelemetryToken(key: ExploreCategory) {
  return key === 'ai-cards' ? 'ai_cards' : key;
}

const titleRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
`;

const headingClass = css`
  margin: 0;
  font-size: 28px;
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.2;
  color: #0f172a;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 22px;
  }
`;

// Stays over the top of every Explore page: 6 + 44 + 8.
export const EXPLORE_TAB_BAR_HEIGHT = 58;

const stickyTabsClass = css`
  position: sticky;
  top: 0;
  z-index: 20;
  padding: 6px 0 8px;
  margin: 0;
  background: var(--tw-page-bg, rgba(248, 250, 252, 0.94));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  @media (max-width: ${mobileMaxWidth}) {
    padding: 4px 0 6px;
  }
`;

const barWrapClass = css`
  position: relative;
  width: 100%;
  > div {
    margin-bottom: 0 !important;
    height: 44px !important;
    min-height: 44px !important;
    border-radius: 12px !important;
  }
  .nav-section {
    padding: 4px;
    gap: 4px;
    overflow-x: auto;
    scrollbar-width: none;
    -ms-overflow-style: none;
    &::-webkit-scrollbar {
      display: none;
    }
    display: flex;
    align-items: center;
    justify-content: flex-start;
    > nav {
      flex: 0 0 auto;
      height: 36px;
      padding: 0 15px;
      font-size: 14px;
      font-weight: 700;
      white-space: nowrap;
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      transition: background-color 0.15s ease, color 0.15s ease;
    }
    @media (max-width: ${mobileMaxWidth}) {
      padding: 4px 28px 4px 4px;
      > nav {
        padding: 0 13px;
        font-size: 13px;
        gap: 6px;
      }
    }
  }
`;

const rightEdgeFadeClass = css`
  pointer-events: none;
  position: absolute;
  top: 2px;
  right: 1px;
  bottom: 2px;
  width: 32px;
  border-radius: 0 11px 11px 0;
  background: linear-gradient(
    to left,
    var(--tw-surface, #ffffff) 12%,
    rgba(255, 255, 255, 0) 100%
  );
  z-index: 3;
`;

export default function Categories({
  filter,
  style
}: {
  filter: ExploreCategory;
  style?: React.CSSProperties;
}) {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const barWrapRef = useExploreTrack(`tabs:${filter}`, '.nav-section');
  const [hasRightOverflow, setHasRightOverflow] = useState(false);

  useEffect(() => {
    const token = tabTelemetryToken(filter);
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'tab_view',
      detail: token
    });
  }, [filter]);

  useEffect(() => {
    const container = barWrapRef.current;
    if (!container) return;
    const scroller = container.querySelector('.nav-section') as HTMLElement | null;
    if (!scroller) return;

    const updateOverflow = () => {
      const remaining = scroller.scrollWidth - scroller.clientWidth - scroller.scrollLeft;
      setHasRightOverflow(remaining > 2);
    };
    updateOverflow();
    scroller.addEventListener('scroll', updateOverflow, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateOverflow);
      ro.observe(scroller);
    }
    window.addEventListener('resize', updateOverflow);
    return () => {
      scroller.removeEventListener('scroll', updateOverflow);
      window.removeEventListener('resize', updateOverflow);
      ro?.disconnect();
    };
  }, [barWrapRef]);

  function handleSelectTab(tab: (typeof EXPLORE_TABS)[number]) {
    const token = tabTelemetryToken(tab.key);
    trackEvent('explore_navigate', {
      tab: token,
      entry_surface: 'tab_bar'
    });
    if (tab.key === 'newspaper') {
      navigate(tab.path, { state: { newspaperEntrySurface: 'explore_tab' } });
    } else {
      navigate(tab.path);
    }
  }

  return (
    <ErrorBoundary componentPath="Explore/Categories">
      <div
        className={titleRowClass}
        style={style}
        data-twinkle-guide={
          filter === 'ai-cards' ? 'ai-cards-entry' : undefined
        }
      >
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <h1 className={headingClass}>Explore</h1>
          <PagePin />
        </div>
        {filter === 'reflections' && userId ? (
          <Button color="theme" onClick={() => navigate('/daily-reflection')}>
            <Icon icon="sparkles" /> Write Today’s Reflection
          </Button>
        ) : null}
      </div>

      <div className={stickyTabsClass} data-testid="explore-tab-bar" data-twinkle-guide="explore-tabs">
        <div ref={barWrapRef} className={barWrapClass}>
          <FilterBar>
            {EXPLORE_TABS.map((tab) => {
              const isActive = filter === tab.key;
              return (
                <nav
                  key={tab.key}
                  data-testid={`explore-tab-${tab.key}`}
                  className={isActive ? 'active' : ''}
                  role="link"
                  tabIndex={0}
                  aria-current={isActive ? 'page' : undefined}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectTab(tab);
                    }
                  }}
                  onClick={() => handleSelectTab(tab)}
                >
                  <Icon
                    icon={tab.icon}
                    style={{
                      fontSize: '13px',
                      color: isActive
                        ? 'var(--tw-tab-ink, var(--tw-accent, #2563eb))'
                        : '#64748b'
                    }}
                  />
                  <span>{tab.label}</span>
                </nav>
              );
            })}
          </FilterBar>
          {hasRightOverflow ? (
            <div className={rightEdgeFadeClass} aria-hidden="true" />
          ) : null}
        </div>
      </div>
    </ErrorBoundary>
  );
}
