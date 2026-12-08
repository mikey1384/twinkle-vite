import React from 'react';
import { css, cx, keyframes } from '@emotion/css';
import Icon from '~/components/Icon';

export interface ActionBarProps {
  children?: React.ReactNode;
  bordered?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const actionBarClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: calc(8 * var(--px)) calc(6 * var(--px));
  min-width: 0;
`;

const actionBarBorderedClass = css`
  margin-top: calc(12 * var(--px));
  padding-top: calc(12 * var(--px));
  border-top: 1px solid var(--tw-line, #e2e8f0);
`;

export default function ActionBar({
  children,
  bordered = false,
  className,
  style
}: ActionBarProps) {
  return (
    <div
      className={cx(
        actionBarClass,
        bordered && actionBarBorderedClass,
        className
      )}
      style={style}
    >
      {children}
    </div>
  );
}

const pillBurst = keyframes`
  0% { transform: scale(1); }
  35% { transform: scale(1.32) rotate(-8deg); }
  70% { transform: scale(0.92); }
  100% { transform: scale(1); }
`;

export type ActionPillTone = 'neutral' | 'theme' | 'reward' | 'karma';

export interface ActionPillProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon?: string | React.ReactNode;
  label?: React.ReactNode;
  count?: number | string | null;
  tone?: ActionPillTone;
  active?: boolean;
  alignEnd?: boolean;
  burst?: boolean;
  children?: React.ReactNode;
}

const pillBaseClass = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: calc(6 * var(--px));
  height: var(--tw-btn-h-sm, calc(34 * var(--px)));
  padding: 0 calc(12 * var(--px));
  border-radius: var(--tw-radius-pill, 9999px);
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  color: var(--tw-body, #334155);
  font-family: var(--tw-font-ui);
  font-size: calc(13.5 * var(--px));
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  transition:
    background-color 0.15s var(--tw-ease),
    border-color 0.15s var(--tw-ease),
    color 0.15s var(--tw-ease),
    transform 0.1s var(--tw-ease);

  &:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px var(--tw-accent-ring);
  }

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }

  @media (hover: hover) and (pointer: fine) {
    &:not(:disabled):hover {
      background: var(--tw-well, #f8fafc);
      border-color: var(--tw-line-strong, #cbd5e1);
      color: var(--tw-ink, #0f172a);
    }
  }

  &:not(:disabled):active {
    transform: translateY(1px);
  }
`;

const pillThemeActiveClass = css`
  background: var(--tw-accent-tint, #eaf3fe);
  border-color: var(--tw-accent-border, #bfdbfe);
  color: var(--tw-accent-ink, #2563eb);

  @media (hover: hover) and (pointer: fine) {
    &:not(:disabled):hover {
      background: var(--tw-accent-tint-hover, #dbeafe);
      border-color: var(--tw-accent-border, #bfdbfe);
      color: var(--tw-accent-ink, #2563eb);
    }
  }
`;

const pillRewardClass = css`
  background: var(--tw-reward-bg, #fdf2f8);
  border-color: var(--tw-reward-border, #fbcfe8);
  color: var(--tw-reward-ink, #be185d);

  @media (hover: hover) and (pointer: fine) {
    &:not(:disabled):hover {
      background: var(--tw-reward-bg-hover, #fce7f3);
      border-color: #f472b6;
      color: var(--tw-reward-ink, #be185d);
    }
  }
`;

const pillKarmaClass = css`
  background: var(--tw-karma-bg, #fff8e1);
  border-color: var(--tw-karma-border, #fde68a);
  color: var(--tw-karma-ink, #78350f);

  @media (hover: hover) and (pointer: fine) {
    &:not(:disabled):hover {
      background: var(--tw-karma-bg-hover, #fef3c7);
      border-color: var(--tw-karma-star, #f59e0b);
      color: var(--tw-karma-ink, #78350f);
    }
  }
`;

const pillKarmaActiveClass = css`
  border-color: var(--tw-karma-star, #f59e0b);
`;

const pillAlignEndClass = css`
  margin-left: auto;
`;

const pillCountClass = css`
  font-variant-numeric: tabular-nums;
  opacity: 0.82;
  font-weight: 600;
`;

const pillBurstIconClass = css`
  display: inline-flex;
  animation: ${pillBurst} 0.42s var(--tw-ease);
`;

export function ActionPill({
  icon,
  label,
  count,
  tone = 'neutral',
  active = false,
  alignEnd = false,
  burst = false,
  children,
  className,
  type = 'button',
  ...rest
}: ActionPillProps) {
  const showCount =
    count !== undefined && count !== null && count !== '' && Number(count) !== 0;

  return (
    <button
      type={type}
      className={cx(
        pillBaseClass,
        tone === 'theme' && active && pillThemeActiveClass,
        tone === 'theme' && alignEnd && pillThemeActiveClass,
        tone === 'reward' && active && pillRewardClass,
        tone === 'karma' && active && pillKarmaClass,
        tone === 'karma' && active && pillKarmaActiveClass,
        alignEnd && pillAlignEndClass,
        className
      )}
      {...rest}
    >
      {icon ? (
        <span className={burst ? pillBurstIconClass : undefined}>
          {typeof icon === 'string' ? <Icon icon={icon} /> : icon}
        </span>
      ) : null}
      {label ? <span>{label}</span> : null}
      {children}
      {showCount ? <span className={pillCountClass}>{count}</span> : null}
    </button>
  );
}
