import React from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import ErrorBoundary from '~/components/ErrorBoundary';

export type HomeFeedSlice =
  | 'everything'
  | 'picked'
  | 'dailyReflections'
  | 'subjects';

const SLICE_META: Record<
  Exclude<HomeFeedSlice, 'everything' | 'picked'>,
  { label: string; icon: string }
> = {
  dailyReflections: {
    label: 'Daily Reflections',
    icon: 'book-open'
  },
  subjects: {
    label: 'Subjects',
    icon: 'comment-alt'
  }
};

const stripClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: calc(8 * var(--px));
  width: 100%;
  min-height: calc(36 * var(--px));
  margin-bottom: calc(10 * var(--px));
  padding: 0 calc(2 * var(--px));
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0 1rem;
  }
`;

const activePillClass = css`
  display: inline-flex;
  align-items: center;
  gap: calc(7 * var(--px));
  padding: calc(6 * var(--px)) calc(12 * var(--px));
  border-radius: 9999px;
  background: var(--tw-karma-bg, #fffbeb);
  border: 1px solid var(--tw-karma-border, #fde68a);
  color: var(--tw-karma-ink, #78350f);
  font-family: var(--tw-font-ui);
  font-size: calc(13.5 * var(--px));
  font-weight: 700;
`;

export function resolveHomeFeedSlice(
  category: string,
  selectedFilter: string
): HomeFeedSlice {
  if (category === 'recommended') return 'picked';
  if (category === 'dailyReflections') return 'dailyReflections';
  if (category === 'uploads' && selectedFilter === 'subject') return 'subjects';
  return 'everything';
}

export default function HomeFilter({
  applyFilter,
  category,
  changeCategory,
  selectedFilter
}: {
  applyFilter: (arg0: string) => void;
  category: string;
  changeCategory: (arg0: string) => void;
  displayOrder?: string;
  gemFeedActive?: boolean;
  setDisplayOrder?: (arg0: string) => void;
  selectedFilter: string;
}) {
  const activeSlice = resolveHomeFeedSlice(category, selectedFilter);
  if (activeSlice === 'everything' || activeSlice === 'picked') {
    return (
      <div
        className={stripClass}
        role="group"
        aria-label="Home feed"
        style={{ justifyContent: 'flex-start' }}
      >
        {(['recommended', 'uploads'] as const).map((value) => {
          const selected = value === category;
          return (
            <Button
              key={value}
              aria-pressed={selected}
              variant={selected ? 'solid' : 'outline'}
              color={selected ? 'theme' : 'neutral'}
              tone="flat"
              shape="pill"
              size="sm"
              onClick={() => {
                if (!selected) changeCategory(value);
              }}
            >
              {value === 'recommended' ? 'Recommended' : 'All'}
            </Button>
          );
        })}
      </div>
    );
  }
  const meta = SLICE_META[activeSlice];

  return (
    <ErrorBoundary componentPath="Home/Stories/HomeFilter">
      <div className={stripClass} data-testid="home-feed-filter-strip">
        <span className={activePillClass}>
          <Icon icon={meta.icon} />
          <span>{meta.label}</span>
        </span>
        <Button
          variant="outline"
          color="neutral"
          tone="flat"
          shape="pill"
          size="sm"
          onClick={() => applyFilter('all')}
        >
          <Icon icon="arrow-left" />
          <span>Back to Home</span>
        </Button>
      </div>
    </ErrorBoundary>
  );
}
