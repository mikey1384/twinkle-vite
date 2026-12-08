import React from 'react';
import { css, cx } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

export type SurfaceCardHighlight = 'none' | 'theme' | 'karma';

export interface SurfaceCardProps {
  children?: React.ReactNode;
  header?: React.ReactNode;
  highlight?: SurfaceCardHighlight;
  padding?: string;
  mobilePadding?: string;
  mobileBleed?: boolean;
  className?: string;
  style?: React.CSSProperties;
  as?: 'div' | 'section' | 'article';
  onClick?: React.MouseEventHandler<HTMLElement>;
}

const baseCardClass = css`
  background: var(--tw-surface, #ffffff);
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: var(--tw-radius-lg, 16px);
  box-shadow: var(--tw-shadow-card);
  overflow: hidden;
  min-width: 0;
`;

const highlightThemeClass = css`
  border-color: var(--tw-accent-border, #bfdbfe);
`;

const highlightKarmaClass = css`
  border-color: var(--tw-karma-border, #fde68a);
`;

const mobileBleedClass = css`
  @media (max-width: ${mobileMaxWidth}) {
    border-radius: 0;
    border-left: none;
    border-right: none;
  }
`;

const headerBaseClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: calc(8 * var(--px));
  flex-wrap: wrap;
  padding: calc(10 * var(--px)) calc(14 * var(--px));
  border-bottom: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-well, #f8fafc);
  font-size: calc(14 * var(--px));
  color: var(--tw-ink, #0f172a);
`;

const headerThemeClass = css`
  background: var(--tw-accent-tint, #eaf3fe);
  border-bottom-color: var(--tw-accent-border, #bfdbfe);
  color: var(--tw-accent-ink, #2563eb);
`;

const headerKarmaClass = css`
  background: var(--tw-karma-bg, #fff8e1);
  border-bottom-color: var(--tw-karma-border, #fde68a);
  color: var(--tw-ink, #0f172a);
`;

export default function SurfaceCard({
  children,
  header,
  highlight = 'none',
  padding,
  mobilePadding,
  mobileBleed = false,
  className,
  style,
  as = 'div',
  onClick
}: SurfaceCardProps) {
  const Element = as as any;
  const bodyClass =
    padding || mobilePadding
      ? css`
          ${padding ? `padding: ${padding};` : ''}
          ${mobilePadding
            ? `@media (max-width: ${mobileMaxWidth}) { padding: ${mobilePadding}; }`
            : ''}
        `
      : '';

  return (
    <Element
      className={cx(
        baseCardClass,
        highlight === 'theme' && highlightThemeClass,
        highlight === 'karma' && highlightKarmaClass,
        mobileBleed && mobileBleedClass,
        !header && bodyClass,
        className
      )}
      style={style}
      onClick={onClick}
    >
      {header ? (
        <>
          <div
            className={cx(
              headerBaseClass,
              highlight === 'theme' && headerThemeClass,
              highlight === 'karma' && headerKarmaClass
            )}
          >
            {header}
          </div>
          {bodyClass ? <div className={bodyClass}>{children}</div> : children}
        </>
      ) : (
        children
      )}
    </Element>
  );
}
