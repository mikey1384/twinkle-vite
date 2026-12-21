import React, { forwardRef } from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import { mobileMaxWidth } from '~/constants/css';

export type TactileActionVariant =
  | 'neutral'
  | 'accent'
  | 'accentTint'
  | 'amber'
  | 'karmaSolid'
  | 'wand'
  | 'danger'
  | 'text'
  | 'subtle';

export type TactileActionSize = 'default' | 'compact' | 'block';

export const tactileActionBaseClass = css`
  && {
    --tw-action-h: calc(34 * var(--px));
    --tw-action-lip: #cbd5e1;
    position: relative;
    appearance: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: calc(6 * var(--px));
    height: var(--tw-action-h);
    min-height: var(--tw-action-h);
    min-width: var(--tw-action-h);
    padding: 0 calc(12 * var(--px));
    flex: 0 0 auto;
    border-radius: calc(8 * var(--px));
    border: 1.5px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    font-family: var(--tw-font-ui, 'Inter', -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif);
    font-size: calc(13.5 * var(--px));
    font-weight: 600;
    line-height: 1;
    letter-spacing: -0.005em;
    text-transform: none;
    white-space: nowrap;
    cursor: pointer;
    box-shadow: 0 calc(2 * var(--px)) 0 var(--tw-action-lip);
    transition:
      background-color 0.15s var(--tw-ease, ease),
      border-color 0.15s var(--tw-ease, ease),
      color 0.15s var(--tw-ease, ease),
      transform 0.08s var(--tw-ease, ease),
      box-shadow 0.08s var(--tw-ease, ease);
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    user-select: none;

    svg {
      flex-shrink: 0;
      font-size: calc(14 * var(--px));
    }

    .tw-action-count {
      font-variant-numeric: tabular-nums;
      font-weight: 600;
      line-height: 1;
    }

    .tw-action-count:empty {
      display: none;
    }

    &:focus-visible {
      outline: none;
      box-shadow:
        0 calc(2 * var(--px)) 0 var(--tw-action-lip),
        0 0 0 calc(3 * var(--px)) var(--tw-accent-ring, rgba(65, 140, 235, 0.22));
    }

    @media (hover: hover) and (pointer: fine) {
      &:not(:disabled):hover {
        background: #f8fafc;
        border-color: #94a3b8;
        color: #0f172a;
      }
    }

    &:not(:disabled):active {
      transform: translateY(calc(1.5 * var(--px)));
      box-shadow: 0 calc(0.5 * var(--px)) 0 var(--tw-action-lip);
    }

    &:disabled {
      opacity: 0.55;
      cursor: not-allowed;
      box-shadow: none;
      transform: none;
    }

    @media (max-width: ${mobileMaxWidth}) {
      --tw-action-h: calc(32 * var(--px));
      padding: 0 calc(10 * var(--px));
      gap: calc(5 * var(--px));
      font-size: calc(13 * var(--px));

      svg {
        font-size: calc(13.5 * var(--px));
      }

      .tw-action-label--responsive {
        display: none;
      }
    }
  }
`;

export const tactileActionIconOnlyClass = css`
  && {
    width: var(--tw-action-h);
    padding: 0;
    @media (max-width: ${mobileMaxWidth}) {
      width: var(--tw-action-h);
      padding: 0;
    }
  }
`;

export const tactileActionIconOnlyMobileClass = css`
  && {
    @media (max-width: ${mobileMaxWidth}) {
      width: var(--tw-action-h);
      padding: 0;
    }
  }
`;

const tactileVariantClasses: Record<TactileActionVariant, string> = {
  neutral: '',
  accent: css`
    && {
      --tw-action-lip: var(--tw-accent-lip, #2563b8);
      background: var(--tw-accent, #418ceb);
      border-color: var(--tw-accent-lip, #2563b8);
      color: var(--tw-accent-fg, #ffffff);
      box-shadow: 0 calc(2 * var(--px)) 0 var(--tw-accent-lip, #2563b8);

      @media (hover: hover) and (pointer: fine) {
        &:not(:disabled):hover {
          background: var(--tw-accent-hover, #327ad9);
          border-color: var(--tw-accent-lip, #2563b8);
          color: var(--tw-accent-fg, #ffffff);
        }
      }

      &:disabled,
      &:disabled:hover {
        background: #e2e8f0;
        border-color: #e2e8f0;
        color: #94a3b8;
        opacity: 1;
        box-shadow: none;
      }
    }
  `,
  accentTint: css`
    && {
      --tw-action-lip: var(--tw-accent-border, #bfdbfe);
      background: var(--tw-accent-tint, #eaf3fe);
      border-color: var(--tw-accent, #418ceb);
      color: var(--tw-accent-ink, #2563eb);
      box-shadow: 0 calc(2 * var(--px)) 0 var(--tw-accent-border, #bfdbfe);

      @media (hover: hover) and (pointer: fine) {
        &:not(:disabled):hover {
          background: var(--tw-accent-tint-hover, #dbeafe);
          border-color: var(--tw-accent, #418ceb);
          color: var(--tw-accent-ink, #2563eb);
        }
      }
    }
  `,
  amber: css`
    && {
      --tw-action-lip: #d97706;
      background: #fef3c7;
      border-color: #f59e0b;
      color: #78350f;
      box-shadow: 0 calc(2 * var(--px)) 0 #d97706;

      @media (hover: hover) and (pointer: fine) {
        &:not(:disabled):hover {
          background: #fde68a;
          border-color: #f59e0b;
          color: #78350f;
        }
      }
    }
  `,
  karmaSolid: css`
    && {
      --tw-action-lip: #b45309;
      background: #f59e0b;
      border-color: #d97706;
      color: #451a03;
      box-shadow: 0 calc(2 * var(--px)) 0 #b45309;

      @media (hover: hover) and (pointer: fine) {
        &:not(:disabled):hover {
          background: #fbbf24;
          border-color: #d97706;
          color: #451a03;
        }
      }

      &:disabled,
      &:disabled:hover {
        background: #fde68a;
        border-color: #fde68a;
        color: #92400e;
        opacity: 0.65;
        box-shadow: none;
      }
    }
  `,
  wand: css`
    && {
      --tw-action-lip: #fcd34d;
      background: #fef3c7;
      border-color: #fcd34d;
      color: #92400e;
      box-shadow: 0 calc(2 * var(--px)) 0 #fcd34d;

      svg {
        color: #d97706;
      }

      @media (hover: hover) and (pointer: fine) {
        &:not(:disabled):hover {
          background: #fde68a;
          border-color: #f59e0b;
          color: #92400e;
        }
      }
    }
  `,
  danger: css`
    && {
      --tw-action-lip: #fca5a5;
      background: #fef2f2;
      border-color: #ef4444;
      color: #b91c1c;
      box-shadow: 0 calc(2 * var(--px)) 0 #fca5a5;

      @media (hover: hover) and (pointer: fine) {
        &:not(:disabled):hover {
          background: #fee2e2;
          border-color: #dc2626;
          color: #991b1b;
        }
      }
    }
  `,
  text: css`
    && {
      --tw-action-lip: transparent;
      max-width: 100%;
      gap: 0.35em;
      border: 0;
      background: transparent;
      color: var(--tw-accent-ink, #2563eb);
      box-shadow: none;

      svg {
        font-size: 0.85em;
      }

      @media (hover: hover) and (pointer: fine) {
        &:not(:disabled):hover {
          background: transparent;
          text-decoration: underline;
          text-underline-offset: 0.15em;
        }
      }
    }
  `,
  subtle: css`
    && {
      --tw-action-h: calc(28 * var(--px));
      --tw-action-lip: transparent;
      min-width: auto;
      padding: 0 calc(10 * var(--px));
      gap: calc(5 * var(--px));
      border-radius: calc(8 * var(--px));
      border: 1px solid #e2e8f0;
      background: #f8fafc;
      color: #334155;
      font-size: calc(12.5 * var(--px));
      box-shadow: none;

      @media (hover: hover) and (pointer: fine) {
        &:not(:disabled):hover {
          background: #f1f5f9;
          border-color: #cbd5e1;
          color: #0f172a;
        }
      }

      &:not(:disabled):active {
        transform: none;
        box-shadow: none;
        background: #e2e8f0;
      }

      @media (max-width: ${mobileMaxWidth}) {
        --tw-action-h: calc(28 * var(--px));
        padding: 0 calc(10 * var(--px));
        font-size: calc(12.5 * var(--px));
      }
    }
  `
};

const tactileSizeClasses: Record<TactileActionSize, string> = {
  default: '',
  compact: css`
    && {
      --tw-action-h: calc(28 * var(--px));
      padding: 0 calc(10 * var(--px));
      font-size: calc(12.5 * var(--px));
      @media (max-width: ${mobileMaxWidth}) {
        --tw-action-h: calc(28 * var(--px));
        padding: 0 calc(9 * var(--px));
        font-size: calc(12 * var(--px));
      }
    }
  `,
  block: css`
    && {
      --tw-action-h: calc(36 * var(--px));
      width: 100%;
      border-radius: calc(9 * var(--px));
      @media (max-width: ${mobileMaxWidth}) {
        --tw-action-h: calc(36 * var(--px));
      }
    }
  `
};

export function getTactileActionClass({
  variant = 'neutral',
  size = 'default',
  iconOnly = false,
  iconOnlyOnMobile = false,
  className
}: {
  variant?: TactileActionVariant;
  size?: TactileActionSize;
  iconOnly?: boolean;
  iconOnlyOnMobile?: boolean;
  className?: string;
} = {}) {
  return cx(
    'tw-tactile-btn',
    tactileActionBaseClass,
    tactileVariantClasses[variant],
    tactileSizeClasses[size],
    iconOnly && tactileActionIconOnlyClass,
    !iconOnly && iconOnlyOnMobile && tactileActionIconOnlyMobileClass,
    className
  );
}

export interface TactileActionButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: TactileActionVariant;
  size?: TactileActionSize;
  iconOnly?: boolean;
  iconOnlyOnMobile?: boolean;
  loading?: boolean;
}

const TactileActionButton = forwardRef<
  HTMLButtonElement,
  TactileActionButtonProps
>(function TactileActionButton(
  {
    variant = 'neutral',
    size = 'default',
    iconOnly = false,
    iconOnlyOnMobile = false,
    loading = false,
    disabled,
    type = 'button',
    className,
    children,
    ...rest
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={Boolean(disabled || loading)}
      aria-busy={loading || undefined}
      className={getTactileActionClass({
        variant,
        size,
        iconOnly,
        iconOnlyOnMobile,
        className
      })}
      {...rest}
    >
      {loading ? <Icon icon="spinner" pulse /> : null}
      {children}
    </button>
  );
});

export default TactileActionButton;
