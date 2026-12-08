import React from 'react';
import { css, cx } from '@emotion/css';
import FilterBar from '~/components/FilterBar';
import Icon from '~/components/Icon';

export interface TabFilterOption<T extends string = string> {
  value: T;
  label: string;
  icon?: string;
  title?: string;
}

interface TabFilterProps<T extends string = string> {
  activeTab: T;
  color?: string;
  density?: 'default' | 'compact' | 'mini';
  onChange: (tab: T) => void;
  tabs: Array<TabFilterOption<T>>;
  // Flow tabs onto multiple rows instead of the default single scrollable
  // row. Use in narrow containers where tabs would otherwise be clipped.
  wrap?: boolean;
  // A rounded, bordered track instead of the flat strip, for tabs that sit
  // beside pill-shaped buttons.
  rounded?: boolean;
}

const defaultTabFilterClass = css`
  && {
    margin: -0.7rem 0 1.4rem;
    padding: 4px;
    border-radius: 11px;
    border: 1px solid rgba(15, 23, 42, 0.08);
    background: #f1f5f9;
  }

  && > .nav-section {
    gap: 4px;
  }

  && > .nav-section > nav {
    min-height: 3.2rem;
    padding: 0.45rem 0.9rem;
    border-radius: 7px;
    font-size: 1.25rem;
  }

  && > .nav-section > nav > a {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
  }
`;

const compactTabFilterClass = css`
  && {
    margin: 0;
    border-radius: 0;
    border-left: 0;
    border-right: 0;
    border-top: 1px solid #e2e8f0;
    border-bottom: 1px solid #e2e8f0;
    padding: 4px;
    background: #f1f5f9;
  }

  && > .nav-section {
    gap: 3px;
  }

  && > .nav-section > nav {
    flex: 1 1 0;
    min-width: 0;
    min-height: 3rem;
    padding: 0.4rem 0.45rem;
    border-radius: 7px;
    font-size: 1.2rem;
  }

  && > .nav-section > nav > a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    min-width: 0;
  }
`;

// Doubled (&&) so these rules beat FilterBar's own class, which is generated
// at render time and therefore inserted after this module-level class.
const miniTabFilterClass = css`
  && {
    margin: 0;
    border-radius: 0;
    border-left: 0;
    border-right: 0;
    border-top: 0;
    border-bottom: 1px solid #e2e8f0;
    padding: 3px 4px;
    background: #f1f5f9;
  }

  && > .nav-section {
    gap: 3px;
  }

  && > .nav-section > nav {
    min-width: max-content;
    min-height: 2.6rem;
    border-radius: 7px;
    padding: 0.35rem 0.85rem;
    font-size: 1.2rem;
  }

  && > .nav-section > nav > a {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
`;

// Concentric standalone segmented control track (11px outer - 4px pad = 7px inner).
const roundedTabFilterClass = css`
  && {
    border: 1px solid rgba(15, 23, 42, 0.08);
    border-radius: 11px;
    padding: 4px;
    background: #f1f5f9;
    box-shadow: none;
  }

  && > .nav-section > nav {
    border-radius: 7px;
  }
`;

const wrapTabFilterClass = css`
  && > .nav-section {
    flex-wrap: wrap;
    overflow-x: visible;
    row-gap: 4px;
  }

  && > .nav-section > nav {
    flex: 0 0 auto;
  }
`;

export default function TabFilter<T extends string = string>({
  activeTab,
  color,
  density = 'default',
  onChange,
  tabs,
  wrap = false,
  rounded = false
}: TabFilterProps<T>) {
  const isCompact = density === 'compact';
  const isMini = density === 'mini';
  const densityClass = isMini
    ? miniTabFilterClass
    : isCompact
      ? compactTabFilterClass
      : defaultTabFilterClass;
  return (
    <FilterBar
      bordered={rounded || density === 'default'}
      className={cx(
        densityClass,
        wrap && wrapTabFilterClass,
        rounded && roundedTabFilterClass
      )}
      color={color}
      style={{
        margin: 0,
        height: wrap
          ? 'auto'
          : isMini
            ? '3.2rem'
            : isCompact
              ? '3.8rem'
              : '4rem',
        fontSize: '1.2rem'
      }}
    >
      {tabs.map((tab) => (
        <nav
          key={tab.value}
          title={tab.title || tab.label}
          className={activeTab === tab.value ? 'active' : ''}
          onClick={() => onChange(tab.value)}
        >
          <a>
            {tab.icon ? <Icon icon={tab.icon} /> : null}
            {tab.label}
          </a>
        </nav>
      ))}
    </FilterBar>
  );
}
