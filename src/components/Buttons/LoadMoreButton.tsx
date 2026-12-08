import React from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import { TactileActionButton } from '~/components/ContentActions';
import { css, cx } from '@emotion/css';

const loadMoreLabel = 'Load More';
const loadingLabel = 'Loading…';

const wrapClass = css`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
`;

const loadMoreBtnClass = css`
  && {
    min-width: calc(140 * var(--px));
    padding: 0 calc(20 * var(--px));
  }
`;

export default function LoadMoreButton({
  className,
  label,
  loading,
  color: _overrideColor,
  filled: _filled,
  onClick,
  style,
  theme: _theme,
  disabled,
  ...rest
}: {
  className?: string;
  label?: string;
  loading?: boolean;
  color?: string;
  filled?: boolean;
  disabled?: boolean;
  onClick: () => any;
  style?: React.CSSProperties;
  theme?: string;
  [key: string]: any;
}) {
  const {
    variant: _variant,
    tone: _tone,
    shape: _shape,
    size: _size,
    stretch,
    uppercase: _uppercase,
    tactile: _tactile,
    ...buttonProps
  } = rest;

  return (
    <ErrorBoundary componentPath="LoadMoreButton">
      <div className={wrapClass}>
        <TactileActionButton
          {...buttonProps}
          variant="neutral"
          size={stretch ? 'block' : 'default'}
          loading={!!loading}
          disabled={Boolean(disabled || loading)}
          onClick={onClick}
          className={cx(
            'tw-load-more-btn',
            !stretch && loadMoreBtnClass,
            className
          )}
          style={style}
        >
          <span>{loading ? loadingLabel : label || loadMoreLabel}</span>
        </TactileActionButton>
      </div>
    </ErrorBoundary>
  );
}
