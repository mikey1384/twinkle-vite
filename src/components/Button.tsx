import React, { CSSProperties, ReactNode, useMemo } from 'react';
import { css, cx } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { getThemeAccentVars, type ThemeName } from '~/theme';
import Icon from '~/components/Icon';

export type ButtonVariant = 'solid' | 'soft' | 'outline' | 'ghost' | 'danger';
export type ButtonShape = 'rounded' | 'pill';
export type ButtonSize = 'sm' | 'md' | 'lg';

// What a button means, never a raw colour name. A new look gets a palette
// below, so every button on the site keeps to one set.
export type ButtonColor =
  | 'theme' // the viewer's profile colour (or `theme`'s, when given)
  | 'partner' // the theme's cross-branch partner colour
  | 'neutral'
  | 'success'
  | 'danger'
  | 'wand'
  | 'karma'
  | 'forge'
  | 'zero' // Zero's own blue
  | 'ciel' // Ciel's own pink
  | 'plan'; // the violet of Lumine's build plan

export interface ButtonProps {
  'aria-label'?: string;
  'aria-pressed'?: boolean;
  'aria-expanded'?: boolean;
  'aria-haspopup'?: 'dialog' | 'menu' | 'listbox' | boolean;
  'aria-controls'?: string;
  'aria-describedby'?: string;
  'aria-busy'?: boolean;
  // Announced as unavailable while staying focusable and clickable (the
  // caller ignores the click); defaults to `disabled`.
  'aria-disabled'?: boolean;
  // Spends the user's Coins: Zero and Ciel light it up, the user taps it.
  agentOwnTap?: boolean;
  buttonRef?: React.Ref<HTMLButtonElement>;
  className?: string;
  color?: ButtonColor; // defaults to theme, or neutral for outline / ghost
  // Paint 'theme' / 'partner' in this theme instead of the viewer's own, for
  // a button that belongs to another member's profile or a chat's colour.
  theme?: string;
  disabled?: boolean;
  disabledOpacity?: number; // defaults to 0.5
  loading?: boolean;
  onClick?: (arg?: any) => any;
  onPointerDown?: React.PointerEventHandler<HTMLButtonElement>;
  children?: ReactNode;
  icon?: string | ReactNode;
  trailingIcon?: string | ReactNode;
  stretch?: boolean; // full width; does not affect shape/radius
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  style?: CSSProperties;
  title?: string;
  mobilePadding?: string;
  mobileBorderRadius?: string;
  variant?: ButtonVariant; // defaults to 'solid'
  shape?: ButtonShape; // defaults to 'rounded'
  size?: ButtonSize; // defaults to 'md'
  uppercase?: boolean; // defaults to false (friendly sentence-case)
  tone?: 'flat' | 'raised';
  tactile?: boolean; // defaults to true for solid / dangerSolid
  dangerSolid?: boolean; // solid destructive mode for final confirmation dialogs
  type?: 'button' | 'submit' | 'reset';
}

interface ButtonPalette {
  solid: string;
  solidHover: string;
  solidText: string;
  lip: string;
  tint: string;
  tintHover: string;
  border: string;
  strongBorder: string; // outline hover
  ink: string;
  raisedSoftLip?: boolean;
}

const PALETTES: Record<
  'theme' | 'partner' | 'success' | 'danger' | 'zero' | 'ciel' | 'plan',
  ButtonPalette
> = {
  theme: {
    solid: 'var(--tw-accent, #418ceb)',
    solidHover: 'var(--tw-accent-hover, #327ad9)',
    solidText: 'var(--tw-accent-fg, #ffffff)',
    lip: 'var(--tw-accent-lip, #2563b8)',
    tint: 'var(--tw-accent-tint, #eaf3fe)',
    tintHover: 'var(--tw-accent-tint-hover, #dbeafe)',
    border: 'var(--tw-accent-border, #bfdbfe)',
    strongBorder: 'var(--tw-accent, #418ceb)',
    ink: 'var(--tw-accent-button-ink, var(--tw-accent-ink, #2563eb))'
  },
  // The theme's cross-branch partner (src/theme/index.ts): a harmonious
  // color from another hue family, for spots where the profile color
  // itself would be one accent too many.
  partner: {
    solid: 'var(--tw-partner, #0d9488)',
    solidHover: 'var(--tw-partner-hover, #0f766e)',
    solidText: '#ffffff',
    lip: 'var(--tw-partner-hover, #0f766e)',
    tint: 'var(--tw-partner-tint, #f0fdfa)',
    tintHover: 'var(--tw-partner-tint-hover, #ccfbf1)',
    border: 'var(--tw-partner-border, #99f6e4)',
    strongBorder: 'var(--tw-partner, #0d9488)',
    ink: 'var(--tw-partner-ink, #0f766e)',
    raisedSoftLip: true
  },
  success: {
    solid: 'var(--tw-success, #16a34a)',
    solidHover: 'var(--tw-success-hover, #15803d)',
    solidText: '#ffffff',
    lip: 'var(--tw-success-lip, #166534)',
    tint: 'var(--tw-success-tint, #eaf8eb)',
    tintHover: 'var(--tw-success-tint-hover, #dcfce7)',
    border: 'var(--tw-success-border, #bbf7d0)',
    strongBorder: 'var(--tw-success, #16a34a)',
    ink: 'var(--tw-success-ink, #15803d)',
    raisedSoftLip: true
  },
  danger: {
    solid: 'var(--tw-danger, #dc2626)',
    solidHover: 'var(--tw-danger-hover, #b91c1c)',
    solidText: '#ffffff',
    lip: 'var(--tw-danger-lip, #991b1b)',
    tint: 'var(--tw-danger-tint, #fef2f2)',
    tintHover: 'var(--tw-danger-tint-hover, #fee2e2)',
    border: 'var(--tw-danger-border, #fecaca)',
    strongBorder: 'var(--tw-danger, #dc2626)',
    ink: 'var(--tw-danger-ink, #b91c1c)'
  },
  zero: {
    solid: '#418ceb',
    solidHover: '#327ad9',
    solidText: '#ffffff',
    lip: '#2563b8',
    tint: '#eef5ff',
    tintHover: '#dbeafe',
    border: '#bfdbfe',
    strongBorder: '#418ceb',
    ink: '#1e5eb3',
    raisedSoftLip: true
  },
  ciel: {
    solid: '#f3677b',
    solidHover: '#e4566b',
    solidText: '#ffffff',
    lip: '#d6455d',
    tint: '#fff1f3',
    tintHover: '#ffe4e8',
    border: '#fbc7cf',
    strongBorder: '#f3677b',
    ink: '#b92942',
    raisedSoftLip: true
  },
  plan: {
    solid: '#7b5cff',
    solidHover: '#6b4bf0',
    solidText: '#ffffff',
    lip: '#5636d1',
    tint: '#f2efff',
    tintHover: '#e6e0ff',
    border: '#cfc5ff',
    strongBorder: '#7b5cff',
    ink: '#5636d1'
  }
};

const SIZE_SPECS: Record<
  ButtonSize,
  {
    height: string;
    fontSize: string;
    padX: string;
    gap: string;
    radius: string;
  }
> = {
  sm: {
    height: 'var(--tw-btn-h-sm, calc(34 * var(--px)))',
    fontSize: 'calc(13 * var(--px))',
    padX: 'calc(12 * var(--px))',
    gap: 'var(--tw-btn-gap-sm, calc(6 * var(--px)))',
    radius: 'var(--tw-radius-sm, calc(10 * var(--px)))'
  },
  md: {
    height: 'var(--tw-btn-h-md, calc(40 * var(--px)))',
    fontSize: 'calc(14.5 * var(--px))',
    padX: 'calc(16 * var(--px))',
    gap: 'var(--tw-btn-gap-md, calc(7 * var(--px)))',
    radius: 'var(--tw-radius-md, calc(12 * var(--px)))'
  },
  lg: {
    height: 'var(--tw-btn-h-lg, calc(46 * var(--px)))',
    fontSize: 'calc(16 * var(--px))',
    padX: 'calc(20 * var(--px))',
    gap: 'var(--tw-btn-gap-lg, calc(8 * var(--px)))',
    radius: 'calc(14 * var(--px))'
  }
};

export default function Button(props: ButtonProps) {
  const {
    'aria-label': ariaLabel,
    'aria-pressed': ariaPressed,
    'aria-expanded': ariaExpanded,
    'aria-haspopup': ariaHasPopup,
    'aria-controls': ariaControls,
    'aria-describedby': ariaDescribedBy,
    'aria-busy': ariaBusy,
    'aria-disabled': ariaDisabled,
    agentOwnTap,
    buttonRef,
    className = '',
    color,
    theme,
    disabled,
    disabledOpacity = 0.5,
    loading,
    onClick,
    onPointerDown,
    children,
    icon,
    trailingIcon,
    stretch,
    onMouseEnter = () => null,
    onMouseLeave = () => null,
    style = {},
    title,
    mobilePadding,
    mobileBorderRadius,
    variant,
    shape = 'rounded',
    size = 'md',
    uppercase = false,
    tone = 'flat',
    tactile,
    dangerSolid = false,
    type = 'button'
  } = props;

  const isDisabled = !!(disabled || loading);
  const resolvedVariant: ButtonVariant = variant || 'solid';
  const resolvedColor: ButtonColor =
    color ||
    (resolvedVariant === 'danger'
      ? 'danger'
      : resolvedVariant === 'outline' || resolvedVariant === 'ghost'
        ? 'neutral'
        : 'theme');
  const spec = SIZE_SPECS[size] || SIZE_SPECS.md;
  const radius = shape === 'pill' ? 'var(--tw-radius-pill, 9999px)' : spec.radius;

  const useTactileLip =
    tactile !== undefined
      ? tactile
      : resolvedVariant === 'solid' ||
        (resolvedVariant === 'danger' && dangerSolid) ||
        (tone === 'raised' && resolvedVariant !== 'ghost');

  const cssClass = useMemo(() => {
    const v = resolvedVariant;
    const isSolidThemeDisabled = isDisabled && v === 'solid' && resolvedColor === 'theme';

    let bg = 'transparent';
    let border = 'transparent';
    let textColor = 'var(--tw-body, #334155)';
    let hoverBg = 'var(--tw-well-hover, #f1f5f9)';
    let hoverBorder = 'transparent';
    let hoverTextColor = 'var(--tw-ink, #0f172a)';
    let activeBg = '';
    let lipColor = '';
    let iconAccentColor = '';
    let borderWidth = '1px';

    if (v === 'danger') {
      if (dangerSolid) {
        bg = 'var(--tw-danger, #dc2626)';
        border = 'transparent';
        textColor = '#ffffff';
        hoverBg = 'var(--tw-danger-hover, #b91c1c)';
        hoverBorder = 'transparent';
        hoverTextColor = '#ffffff';
        lipColor = 'var(--tw-danger-lip, #991b1b)';
      } else {
        bg = 'var(--tw-danger-tint, #fef2f2)';
        border = 'var(--tw-danger-border, #fecaca)';
        textColor = 'var(--tw-danger-ink, #b91c1c)';
        hoverBg = 'var(--tw-danger-tint-hover, #fee2e2)';
        hoverBorder = 'var(--tw-danger-border, #fecaca)';
        hoverTextColor = 'var(--tw-danger-ink, #b91c1c)';
      }
    } else if (resolvedColor === 'wand') {
      bg = 'var(--tw-wand-bg, #fef3c7)';
      border = tone === 'raised' ? '#f59e0b' : 'transparent';
      borderWidth = tone === 'raised' ? '1.5px' : '1px';
      textColor = 'var(--tw-wand-ink, #92400e)';
      hoverBg = 'var(--tw-wand-bg-hover, #fde68a)';
      hoverBorder = tone === 'raised' ? '#d97706' : 'transparent';
      hoverTextColor = 'var(--tw-wand-ink, #92400e)';
      activeBg = 'var(--tw-wand-bg-active, #fcd34d)';
      iconAccentColor = 'var(--tw-wand-icon, #d97706)';
      if (tone === 'raised') {
        lipColor = '#d97706';
      }
    } else if (resolvedColor === 'karma') {
      bg = 'var(--tw-karma-bg-hover, #fef3c7)';
      border = 'var(--tw-karma-star, #f59e0b)';
      borderWidth = '1.5px';
      textColor = 'var(--tw-karma-ink, #78350f)';
      hoverBg = '#fde68a';
      hoverBorder = '#d97706';
      hoverTextColor = 'var(--tw-karma-ink, #78350f)';
      iconAccentColor = '#d97706';
      lipColor = '#d97706';
    } else if (resolvedColor === 'forge') {
      bg = 'var(--tw-forge-bg, #f3e8ff)';
      border = 'var(--tw-forge-border, #d8b4fe)';
      textColor = 'var(--tw-forge-ink, #6d28d9)';
      hoverBg = 'var(--tw-forge-bg-hover, #e9d5ff)';
      hoverBorder = 'var(--tw-forge-border, #d8b4fe)';
      hoverTextColor = 'var(--tw-forge-ink, #6d28d9)';
    } else if (resolvedColor === 'neutral') {
      if (v === 'solid') {
        bg = 'var(--tw-ink-2, #1e293b)';
        border = 'transparent';
        textColor = '#ffffff';
        hoverBg = 'var(--tw-ink, #0f172a)';
        hoverBorder = 'transparent';
        hoverTextColor = '#ffffff';
        lipColor = '#020617';
      } else if (v === 'soft') {
        bg = 'var(--tw-well, #f8fafc)';
        border = 'var(--tw-line, #e2e8f0)';
        textColor = 'var(--tw-ink-2, #1e293b)';
        hoverBg = 'var(--tw-well-hover, #f1f5f9)';
        hoverBorder = 'var(--tw-line-strong, #cbd5e1)';
        hoverTextColor = 'var(--tw-ink, #0f172a)';
        if (tone === 'raised') {
          borderWidth = '1.5px';
          border = '#cbd5e1';
          lipColor = '#cbd5e1';
        }
      } else if (v === 'outline') {
        bg = 'var(--tw-surface, #ffffff)';
        border = 'var(--tw-line-strong, #cbd5e1)';
        borderWidth = tone === 'raised' ? '1.5px' : '1px';
        textColor = 'var(--tw-body, #334155)';
        hoverBg = 'var(--tw-well, #f8fafc)';
        hoverBorder = 'var(--tw-faint, #94a3b8)';
        hoverTextColor = 'var(--tw-ink, #0f172a)';
        activeBg = 'var(--tw-well-hover, #f1f5f9)';
        if (tone === 'raised') {
          lipColor = '#cbd5e1';
        }
      } else {
        bg = 'transparent';
        border = 'transparent';
        textColor = 'var(--tw-body, #334155)';
        hoverBg = 'var(--tw-well-hover, #f1f5f9)';
        hoverBorder = 'transparent';
        hoverTextColor = 'var(--tw-ink, #0f172a)';
        activeBg = 'var(--tw-line, #e2e8f0)';
      }
    } else {
      // a value that got past the types must not take the page down
      const palette = PALETTES[resolvedColor] || PALETTES.theme;
      if (isSolidThemeDisabled) {
        bg = '#e2e8f0';
        border = '#cbd5e1';
        textColor = '#64748b';
        hoverBg = '#e2e8f0';
        hoverBorder = '#cbd5e1';
        hoverTextColor = '#64748b';
      } else if (v === 'solid') {
        bg = palette.solid;
        textColor = palette.solidText;
        hoverBg = palette.solidHover;
        hoverTextColor = palette.solidText;
        lipColor = palette.lip;
      } else if (v === 'soft') {
        bg = palette.tint;
        border = palette.border;
        textColor = palette.ink;
        hoverBg = palette.tintHover;
        hoverBorder = palette.border;
        hoverTextColor = palette.ink;
        if (tone === 'raised' && palette.raisedSoftLip) {
          lipColor = palette.border;
        }
      } else {
        textColor = palette.ink;
        hoverBg = palette.tint;
        hoverTextColor = palette.ink;
        if (v === 'outline') {
          bg = 'var(--tw-surface, #ffffff)';
          border = palette.border;
          hoverBorder = palette.strongBorder;
          if (resolvedColor !== 'partner' && tone === 'raised') {
            borderWidth = '1.5px';
            lipColor = palette.border;
          }
        }
      }
    }

    const lipShadow =
      useTactileLip && lipColor && v !== 'ghost' && !isDisabled
        ? `0 var(--tw-btn-lip-h, calc(2 * var(--px))) 0 ${lipColor}`
        : '';
    const activeLipShadow =
      useTactileLip && lipColor && v !== 'ghost'
        ? `0 0.5px 0 ${lipColor}`
        : '';
    const raisedShadow =
      tone === 'raised' && v !== 'ghost' && !lipShadow && !isDisabled
        ? 'var(--tw-shadow-card, 0 1px 2px rgba(15, 23, 42, 0.06))'
        : '';
    const restingShadow = lipShadow || raisedShadow;

    return css`
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: ${spec.gap};
      min-height: ${spec.height};
      padding: 0 ${spec.padX};
      cursor: ${isDisabled ? 'not-allowed' : 'pointer'};
      font-family: var(--tw-font-ui, 'Inter', Helvetica, Arial, sans-serif);
      text-transform: ${uppercase ? 'uppercase' : 'none'};
      letter-spacing: ${uppercase ? '0.03em' : '-0.005em'};
      font-weight: 600;
      line-height: 1.15;
      font-size: ${spec.fontSize};
      white-space: nowrap;
      color: ${textColor};
      background: ${bg};
      border: ${borderWidth} solid ${border};
      border-radius: ${radius};
      ${restingShadow ? `box-shadow: ${restingShadow};` : 'box-shadow: none;'}
      transition:
        background-color 0.15s var(--tw-ease, ease),
        color 0.15s var(--tw-ease, ease),
        border-color 0.15s var(--tw-ease, ease),
        box-shadow 0.1s var(--tw-ease, ease),
        transform 0.1s var(--tw-ease, ease);
      ${stretch ? 'width: 100%;' : ''}
      ${isDisabled
        ? `opacity: ${isSolidThemeDisabled ? 1 : disabledOpacity}; pointer-events: none;`
        : ''}
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;

      ${iconAccentColor ? `.tw-btn-icon { color: ${iconAccentColor}; }` : ''}

      &:focus {
        outline: none;
      }

      &:focus-visible {
        outline: none;
        box-shadow: ${restingShadow
          ? `${restingShadow}, 0 0 0 2px rgba(100, 116, 139, 0.35)`
          : '0 0 0 2px rgba(100, 116, 139, 0.35)'};
      }

      ${v === 'ghost'
        ? `
      &[aria-expanded='true'] {
        background: ${hoverBg};
        color: ${hoverTextColor};
      }`
        : ''}

      @media (hover: hover) and (pointer: fine) {
        &:not(:disabled):hover {
          background: ${hoverBg};
          border-color: ${hoverBorder};
          color: ${hoverTextColor};
        }
      }

      &:not(:disabled):active {
        ${activeBg ? `background: ${activeBg};` : ''}
        ${useTactileLip && lipColor && v !== 'ghost'
          ? `transform: translateY(1.5px); box-shadow: ${activeLipShadow};`
          : v !== 'ghost'
            ? 'transform: translateY(1px);'
            : ''}
      }

      @media (max-width: ${mobileMaxWidth}) {
        ${mobilePadding ? `padding: ${mobilePadding};` : ''}
        ${mobileBorderRadius ? `border-radius: ${mobileBorderRadius};` : ''}
      }
    `;
  }, [
    resolvedVariant,
    resolvedColor,
    tone,
    useTactileLip,
    dangerSolid,
    isDisabled,
    uppercase,
    spec.gap,
    spec.height,
    spec.padX,
    spec.fontSize,
    radius,
    stretch,
    disabledOpacity,
    mobilePadding,
    mobileBorderRadius
  ]);

  return (
    <button
      type={type}
      ref={buttonRef}
      data-agent-own-tap={agentOwnTap ? '' : undefined}
      aria-label={ariaLabel}
      aria-pressed={ariaPressed}
      aria-expanded={ariaExpanded}
      aria-haspopup={ariaHasPopup}
      aria-controls={ariaControls}
      aria-describedby={ariaDescribedBy}
      aria-busy={ariaBusy ?? loading}
      aria-disabled={ariaDisabled ?? isDisabled}
      disabled={isDisabled}
      style={
        {
          ...(theme ? getThemeAccentVars(theme as ThemeName) : {}),
          ...(style?.height !== undefined && style.minHeight === undefined
            ? { minHeight: style.height }
            : {}),
          ...style
        } as CSSProperties
      }
      title={title}
      className={cx(cssClass, className, 'unselectable')}
      onClick={isDisabled ? undefined : (e) => onClick?.(e)}
      onPointerDown={isDisabled ? undefined : onPointerDown}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {icon ? (
        <span className="tw-btn-icon" style={{ display: 'inline-flex', alignItems: 'center' }}>
          {typeof icon === 'string' ? <Icon icon={icon} /> : icon}
        </span>
      ) : null}
      {children}
      {trailingIcon && !loading ? (
        <span className="tw-btn-icon" style={{ display: 'inline-flex', alignItems: 'center' }}>
          {typeof trailingIcon === 'string' ? <Icon icon={trailingIcon} /> : trailingIcon}
        </span>
      ) : null}
      {loading && <Icon icon="spinner" pulse />}
    </button>
  );
}
