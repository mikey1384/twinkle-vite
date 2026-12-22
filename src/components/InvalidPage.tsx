import React from 'react';
import { css, cx } from '@emotion/css';
import type { IconProp } from '@fortawesome/fontawesome-svg-core';
import Icon from '~/components/Icon';
import { Color, mobileMaxWidth } from '~/constants/css';

export interface InvalidPageProps {
  title?: string;
  text?: React.ReactNode;
  icon?: IconProp | null;
  action?: React.ReactNode;
  compact?: boolean;
  role?: React.AriaRole;
  style?: React.CSSProperties;
  className?: string;
}

const rootClass = css`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
`;

const fullRootClass = css`
  min-height: min(56vh, 46rem);
  padding: clamp(4.8rem, 11vh, 10rem) 1.6rem 4.8rem;
  @media (max-width: ${mobileMaxWidth}) {
    min-height: min(46vh, 34rem);
    padding: 3.2rem 1.2rem 3.6rem;
  }
`;

const compactRootClass = css`
  padding: 2.4rem 1.6rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.6rem 1.2rem;
  }
`;

const cardClass = css`
  width: 100%;
  max-width: 52rem;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  padding: 3.2rem 2.8rem 3rem;
  border-radius: 14px;
  border: 1px solid var(--tw-line, ${Color.borderGray(0.75)});
  background: var(--tw-surface, ${Color.white()});
  box-shadow: var(
    --tw-shadow-card,
    0 1px 2px rgba(15, 23, 42, 0.04),
    0 8px 24px rgba(15, 23, 42, 0.06)
  );
  @media (max-width: ${mobileMaxWidth}) {
    padding: 2.4rem 1.8rem 2.2rem;
  }
`;

const compactCardClass = css`
  max-width: 46rem;
  gap: 0.85rem;
  padding: 2.6rem 2.2rem 2.4rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 2rem 1.6rem 1.9rem;
  }
`;

const iconBadgeClass = css`
  width: 4.4rem;
  height: 4.4rem;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--tw-well, ${Color.whiteGray()});
  border: 1px solid var(--tw-line, ${Color.borderGray(0.65)});
  color: var(--tw-muted, ${Color.blueGray()});
  font-size: 1.9rem;
  margin-bottom: 0.2rem;
`;

const compactIconBadgeClass = css`
  width: 3.8rem;
  height: 3.8rem;
  font-size: 1.65rem;
`;

const titleClass = css`
  margin: 0;
  font-family: var(--tw-font-ui, 'Inter', Helvetica, Arial, sans-serif);
  font-size: clamp(2.1rem, 3.6vw, 2.6rem);
  font-weight: 800;
  line-height: 1.22;
  letter-spacing: -0.015em;
  color: var(--tw-ink, ${Color.black()});
  overflow-wrap: anywhere;
`;

const compactTitleClass = css`
  font-size: clamp(1.85rem, 3vw, 2.1rem);
`;

const textClass = css`
  margin: 0;
  max-width: 40rem;
  font-size: 1.5rem;
  line-height: 1.55;
  color: var(--tw-muted, ${Color.darkerGray()});
  overflow-wrap: anywhere;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.4rem;
  }
`;

const compactTextClass = css`
  font-size: 1.45rem;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.35rem;
  }
`;

const actionWrapClass = css`
  margin-top: 0.8rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;
  --tw-radius-md: calc(10 * var(--px));
  --tw-radius-sm: calc(8 * var(--px));

  button,
  a[role='button'] {
    border-radius: calc(10 * var(--px));
  }

  @media (pointer: coarse) {
    button,
    a[role='button'] {
      min-height: 44px;
    }
  }
`;

const compactActionWrapClass = css`
  margin-top: 0.6rem;
`;

export default function InvalidPage({
  title,
  text,
  icon,
  action,
  compact = false,
  role,
  style,
  className
}: InvalidPageProps) {
  const resolvedIcon = icon === undefined ? 'compass' : icon;
  const resolvedTitle = title || 'Not Found';
  const resolvedText = text || 'The page you requested does not exist';

  return (
    <div
      style={style}
      role={role}
      className={cx(
        rootClass,
        compact ? compactRootClass : fullRootClass,
        className
      )}
    >
      <div className={cx(cardClass, compact && compactCardClass)}>
        {resolvedIcon ? (
          <div
            className={cx(iconBadgeClass, compact && compactIconBadgeClass)}
            aria-hidden="true"
          >
            <Icon icon={resolvedIcon} />
          </div>
        ) : null}
        <h2 className={cx(titleClass, compact && compactTitleClass)}>
          {resolvedTitle}
        </h2>
        <p className={cx(textClass, compact && compactTextClass)}>
          {resolvedText}
        </p>
        {action ? (
          <div
            className={cx(actionWrapClass, compact && compactActionWrapClass)}
          >
            {action}
          </div>
        ) : null}
      </div>
    </div>
  );
}
