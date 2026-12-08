import React, { useCallback, useEffect, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import { mobileMaxWidth } from '~/constants/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { getViewCountLabel, normalizeViewCount } from '~/helpers/viewCount';

const barClass = css`
  display: flex;
  align-items: center;
  gap: calc(8 * var(--px));
  flex-wrap: nowrap;
  padding-bottom: calc(2 * var(--px));
  min-width: 0;
  width: 100%;
  @media (max-width: ${mobileMaxWidth}) {
    gap: calc(6 * var(--px));
  }
`;

const barWrapClass = css`
  flex-wrap: wrap;
`;

const groupClass = css`
  display: inline-flex;
  align-items: center;
  gap: calc(8 * var(--px));
  min-width: 0;
  flex-wrap: nowrap;
  @media (max-width: ${mobileMaxWidth}) {
    gap: calc(6 * var(--px));
  }
`;

const groupWrapClass = css`
  flex-wrap: wrap;
`;

const spacerClass = css`
  flex: 1 1 auto;
  min-width: 0;
`;

const scrollOuterClass = css`
  min-width: 0;
  width: 100%;
  container-type: inline-size;
`;

const scrollerClass = css`
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: calc(8 * var(--px));
  flex-wrap: nowrap;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
  padding: calc(4 * var(--px)) calc(6 * var(--px)) calc(8 * var(--px));
  margin-inline: calc(-6 * var(--px));
  margin-bottom: calc(-6 * var(--px));
  position: relative;
  top: calc(-4 * var(--px));
  scroll-padding-inline: 3.2rem;
  pointer-events: none;
  > * {
    pointer-events: auto;
  }
  @media (max-width: ${mobileMaxWidth}) {
    gap: calc(6 * var(--px));
  }
  &[data-more-right='true'] {
    -webkit-mask-image: linear-gradient(
      to right,
      #000 calc(100% - 3.6rem),
      transparent
    );
    mask-image: linear-gradient(
      to right,
      #000 calc(100% - 3.6rem),
      transparent
    );
  }
  &[data-more-left='true'][data-more-right='true'] {
    -webkit-mask-image: linear-gradient(
      to right,
      transparent,
      #000 2.6rem,
      #000 calc(100% - 3.6rem),
      transparent
    );
    mask-image: linear-gradient(
      to right,
      transparent,
      #000 2.6rem,
      #000 calc(100% - 3.6rem),
      transparent
    );
  }
  &[data-more-left='true']:not([data-more-right='true']) {
    -webkit-mask-image: linear-gradient(to right, transparent, #000 2.6rem);
    mask-image: linear-gradient(to right, transparent, #000 2.6rem);
  }
`;

export function ContentActionSpacer() {
  return <span className={spacerClass} aria-hidden="true" />;
}

export function ContentActionGroup({
  children,
  wrap = false,
  className,
  style
}: {
  children: React.ReactNode;
  wrap?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={cx(groupClass, wrap && groupWrapClass, className)}
      style={style}
    >
      {children}
    </div>
  );
}

export default function ContentActionBar({
  children,
  scrollable = false,
  wrap = false,
  className,
  style
}: {
  children: React.ReactNode;
  scrollable?: boolean;
  wrap?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const left = row.scrollLeft > 2;
    const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 2;
    setMore((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right }
    );
  }, []);

  useEffect(() => {
    if (!scrollable) return;
    const row = rowRef.current;
    if (!row) return;
    measure();
    const resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measure);
    resizeObserver?.observe(row);
    const mutationObserver =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver(measure);
    mutationObserver?.observe(row, {
      childList: true,
      subtree: true,
      characterData: true
    });
    return () => {
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
    };
  }, [measure, scrollable]);

  if (scrollable) {
    return (
      <div className={scrollOuterClass} style={style}>
        <div
          ref={rowRef}
          className={cx('tw-content-action-bar', scrollerClass, className)}
          data-more-left={more.left}
          data-more-right={more.right}
          onScroll={measure}
        >
          {children}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cx('tw-content-action-bar', barClass, wrap && barWrapClass, className)}
      style={style}
    >
      {children}
    </div>
  );
}

const viewCountWellClass = css`
  display: inline-flex;
  align-items: center;
  gap: calc(5 * var(--px));
  height: calc(34 * var(--px));
  padding: 0 calc(10 * var(--px));
  flex: 0 0 auto;
  border-radius: calc(8 * var(--px));
  background: var(--tw-well, #f8fafc);
  border: 1px solid var(--tw-line, #e2e8f0);
  color: var(--tw-muted, #64748b);
  font-family: var(--tw-font-ui, 'Inter', sans-serif);
  font-size: calc(13 * var(--px));
  font-weight: 600;
  line-height: 1;
  box-shadow: none;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  cursor: default;
  user-select: none;

  svg {
    font-size: calc(13.5 * var(--px));
    flex-shrink: 0;
  }

  @media (max-width: ${mobileMaxWidth}) {
    height: calc(32 * var(--px));
    padding: 0 calc(8 * var(--px));
    font-size: calc(12.5 * var(--px));
  }
`;

export function ViewCountWell({
  count,
  fallbackCount,
  minimumCount = 10,
  className,
  style
}: {
  count?: number | string | null;
  fallbackCount?: number | string | null;
  minimumCount?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const normalizedCount = normalizeViewCount(count, fallbackCount, 'missing');
  if (normalizedCount <= minimumCount) return null;
  const label = getViewCountLabel(normalizedCount);
  return (
    <span
      className={cx('tw-view-count-well', viewCountWellClass, className)}
      style={style}
      title={label}
      aria-label={label}
    >
      <Icon icon="eye" />
      <span>{addCommasToNumber(normalizedCount)}</span>
    </span>
  );
}
