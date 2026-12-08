import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import FilterBar from '~/components/FilterBar';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import ErrorBoundary from '~/components/ErrorBoundary';
import { mobileMaxWidth } from '~/constants/css';
import { useKeyContext } from '~/contexts';

const EXPLORE_TABS = [
  { key: 'discover', path: '/explore', label: 'Discover' },
  { key: 'ai-cards', path: '/ai-cards', label: 'AI Cards' },
  { key: 'subjects', path: '/subjects', label: 'Subjects' },
  { key: 'videos', path: '/videos', label: 'Videos' },
  { key: 'links', path: '/links', label: 'Links' }
] as const;

const headerShellClass = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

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
  top: 4.5rem;
  z-index: 20;
  padding: 6px 0 8px;
  margin: 0;
  background: var(--tw-page-bg, rgba(248, 250, 252, 0.92));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  @media (max-width: ${mobileMaxWidth}) {
    top: 0;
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

const subPageNavRowClass = css`
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
`;

const backLinkClass = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: #475569;
  text-decoration: none;
  padding: 6px 12px;
  border-radius: 9999px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  transition: border-color 0.15s ease, color 0.15s ease;
  &:hover {
    border-color: #cbd5e1;
    color: #0f172a;
  }
`;

export default function Categories({
  filter,
  style
}: {
  filter: string;
  style?: React.CSSProperties;
}) {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);

  if (filter === 'reflections') {
    return (
      <ErrorBoundary componentPath="Explore/Categories">
        <div
          className={headerShellClass}
          style={{ ...style, marginBottom: '20px' }}
          data-testid="explore-reflections-header"
        >
          <div className={subPageNavRowClass}>
            <Link to="/explore" className={backLinkClass}>
              <Icon icon="arrow-left" />
              <span>Back to Discover</span>
            </Link>
            <Link to="/" className={backLinkClass}>
              <Icon icon="home" />
              <span>Home</span>
            </Link>
          </div>
          <div className={titleRowClass}>
            <h1 className={headingClass}>Explore Reflections</h1>
            {userId ? (
              <Button
                variant="solid"
                color="theme"
                shape="rounded"
                size="md"
                onClick={() => navigate('/daily-reflection')}
              >
                <Icon icon="sparkles" />
                <span>Write Today’s Reflection</span>
              </Button>
            ) : null}
          </div>
        </div>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary componentPath="Explore/Categories">
      <div className={headerShellClass} style={style}>
        <div
          className={titleRowClass}
          data-twinkle-guide={
            filter === 'ai-cards' ? 'ai-cards-entry' : undefined
          }
        >
          <h1 className={headingClass}>Explore</h1>
        </div>

        <div className={stickyTabsClass} data-testid="explore-tab-bar">
          <FilterBar>
            {EXPLORE_TABS.map((tab) => (
              <nav
                key={tab.key}
                data-testid={`explore-tab-${tab.key}`}
                className={filter === tab.key ? 'active' : ''}
                onClick={() => navigate(tab.path)}
              >
                {tab.label}
              </nav>
            ))}
          </FilterBar>
        </div>
      </div>
    </ErrorBoundary>
  );
}
