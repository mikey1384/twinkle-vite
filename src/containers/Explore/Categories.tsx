import React from 'react';
import { useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import FilterBar from '~/components/FilterBar';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import ErrorBoundary from '~/components/ErrorBoundary';
import { mobileMaxWidth } from '~/constants/css';
import { useKeyContext } from '~/contexts';
import { EXPLORE_TABS, type ExploreCategory } from '~/helpers/exploreNav';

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
    display: flex;
    align-items: center;
    justify-content: flex-start;
    > nav {
      flex: 0 0 auto;
      height: 36px;
      padding: 0 18px;
      font-size: 14px;
      font-weight: 700;
      white-space: nowrap;
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    @media (max-width: ${mobileMaxWidth}) {
      > nav {
        font-size: 13px;
      }
    }
  }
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

  return (
    <ErrorBoundary componentPath="Explore/Categories">
      <div
        className={titleRowClass}
        style={style}
        data-twinkle-guide={
          filter === 'ai-cards' ? 'ai-cards-entry' : undefined
        }
      >
        <h1 className={headingClass}>Explore</h1>
        {filter === 'reflections' && userId ? (
          <Button color="theme" onClick={() => navigate('/daily-reflection')}>
            <Icon icon="sparkles" /> Write Today’s Reflection
          </Button>
        ) : null}
      </div>

      <div className={stickyTabsClass} data-testid="explore-tab-bar">
        <FilterBar>
          {EXPLORE_TABS.map((tab) => (
            <nav
              key={tab.key}
              data-testid={`explore-tab-${tab.key}`}
              className={filter === tab.key ? 'active' : ''}
              role="link"
              tabIndex={0}
              aria-current={filter === tab.key ? 'page' : undefined}
              onKeyDown={(e) => {
                if (e.key === 'Enter') navigate(tab.path);
              }}
              onClick={() => navigate(tab.path)}
            >
              {tab.label}
            </nav>
          ))}
        </FilterBar>
      </div>
    </ErrorBoundary>
  );
}
