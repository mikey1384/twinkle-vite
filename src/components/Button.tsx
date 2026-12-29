import React, { CSSProperties, ReactNode, useMemo } from 'react';
import { css, cx } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import Icon from '~/components/Icon';

export type ButtonVariant = 'solid' | 'soft' | 'outline' | 'ghost' | 'danger';
export type ButtonShape = 'rounded' | 'pill';
export type ButtonSize = 'sm' | 'md' | 'lg';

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
  color?: string; // 'theme' | 'partner' | 'neutral' | 'wand' | 'karma' | 'forge' | 'success' | 'danger' | keyof Color
  disabled?: boolean;
  disabledOpacity?: number; // defaults to 0.5
  loading?: boolean;
  onClick?: (arg?: any) => any;
  onPointerDown?: React.PointerEventHandler<HTMLButtonElement>;
  children?: ReactNode;
  icon?: string | ReactNode;
  trailingIcon?: string | ReactNode;
  hoverColor?: string; // a key in `Color`; defaults to `color`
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

const SEMANTIC_COLORS = new Set([
  'theme',
  'partner',
  'neutral',
  'wand',
  'karma',
  'forge',
  'success',
  'danger'
]);

const LIGHT_SOLID_KEYS = new Set([
  'gold',
  'darkGold',
  'brownOrange',
  'brightGold',
  'goldOrange',
  'yellow',
  'lightGold',
  'lightYellow',
  'lightYellowGreen',
  'ivory'
]);

function tint(key: string, a: number) {
  const fn = (Color as any)[key];
  return typeof fn === 'function' ? fn(a) : key;
}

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
    disabled,
    disabledOpacity = 0.5,
    loading,
    onClick,
    onPointerDown,
    children,
    icon,
    trailingIcon,
    hoverColor,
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
  const resolvedColor =
    // the old filled green, everywhere it is still asked for, is today's
    // success green
    (color === 'green' &&
    !hoverColor &&
    (resolvedVariant === 'solid' || resolvedVariant === 'soft')
      ? 'success'
      : color) ||
    (resolvedVariant === 'danger'
      ? 'danger'
      : resolvedVariant === 'outline' || resolvedVariant === 'ghost'
        ? 'neutral'
        : 'theme');
  const hoverColorKey = hoverColor || resolvedColor;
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
    const isSemantic = SEMANTIC_COLORS.has(resolvedColor);
    const baseIsWhite = resolvedColor === 'white';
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
    } else if (isSemantic) {
      if (resolvedColor === 'wand') {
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
      } else if (resolvedColor === 'success') {
        if (v === 'solid') {
          bg = 'var(--tw-success, #16a34a)';
          border = 'transparent';
          textColor = '#ffffff';
          hoverBg = 'var(--tw-success-hover, #15803d)';
          hoverBorder = 'transparent';
          hoverTextColor = '#ffffff';
          lipColor = 'var(--tw-success-lip, #166534)';
        } else {
          bg = 'var(--tw-success-tint, #eaf8eb)';
          border = 'var(--tw-success-border, #bbf7d0)';
          textColor = 'var(--tw-success-ink, #15803d)';
          hoverBg = 'var(--tw-success-tint-hover, #dcfce7)';
          hoverBorder = 'var(--tw-success-border, #bbf7d0)';
          hoverTextColor = 'var(--tw-success-ink, #15803d)';
          if (tone === 'raised') {
            lipColor = 'var(--tw-success-border, #bbf7d0)';
          }
        }
      } else if (resolvedColor === 'danger') {
        if (v === 'solid') {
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
      } else if (resolvedColor === 'partner') {
        // The theme's cross-branch partner (src/theme/index.ts): a harmonious
        // color from another hue family, for spots where the profile color
        // itself would be one accent too many.
        if (v === 'solid') {
          bg = 'var(--tw-partner, #0d9488)';
          border = 'transparent';
          textColor = '#ffffff';
          hoverBg = 'var(--tw-partner-hover, #0f766e)';
          hoverBorder = 'transparent';
          hoverTextColor = '#ffffff';
          lipColor = 'var(--tw-partner-hover, #0f766e)';
        } else if (v === 'soft') {
          bg = 'var(--tw-partner-tint, #f0fdfa)';
          border = 'var(--tw-partner-border, #99f6e4)';
          textColor = 'var(--tw-partner-ink, #0f766e)';
          hoverBg = 'var(--tw-partner-tint-hover, #ccfbf1)';
          hoverBorder = 'var(--tw-partner-border, #99f6e4)';
          hoverTextColor = 'var(--tw-partner-ink, #0f766e)';
          if (tone === 'raised') {
            lipColor = 'var(--tw-partner-border, #99f6e4)';
          }
        } else {
          bg = v === 'outline' ? 'var(--tw-surface, #ffffff)' : 'transparent';
          border =
            v === 'outline' ? 'var(--tw-partner-border, #99f6e4)' : 'transparent';
          textColor = 'var(--tw-partner-ink, #0f766e)';
          hoverBg = 'var(--tw-partner-tint, #f0fdfa)';
          hoverBorder =
            v === 'outline' ? 'var(--tw-partner, #0d9488)' : 'transparent';
          hoverTextColor = 'var(--tw-partner-ink, #0f766e)';
        }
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
        // resolvedColor === 'theme'
        if (v === 'solid') {
          if (isSolidThemeDisabled) {
            bg = '#e2e8f0';
            border = '#cbd5e1';
            textColor = '#64748b';
            hoverBg = '#e2e8f0';
            hoverBorder = '#cbd5e1';
            hoverTextColor = '#64748b';
            lipColor = '';
          } else {
            bg = 'var(--tw-accent, #418ceb)';
            border = 'transparent';
            textColor = 'var(--tw-accent-fg, #ffffff)';
            hoverBg = 'var(--tw-accent-hover, #327ad9)';
            hoverBorder = 'transparent';
            hoverTextColor = 'var(--tw-accent-fg, #ffffff)';
            lipColor = 'var(--tw-accent-lip, #2563b8)';
          }
        } else if (v === 'soft') {
          bg = 'var(--tw-accent-tint, #eaf3fe)';
          border = 'var(--tw-accent-border, #bfdbfe)';
          textColor = 'var(--tw-accent-ink, #2563eb)';
          hoverBg = 'var(--tw-accent-tint-hover, #dbeafe)';
          hoverBorder = 'var(--tw-accent-border, #bfdbfe)';
          hoverTextColor = 'var(--tw-accent-ink, #2563eb)';
        } else if (v === 'outline') {
          bg = 'var(--tw-surface, #ffffff)';
          border = 'var(--tw-accent-border, #bfdbfe)';
          borderWidth = tone === 'raised' ? '1.5px' : '1px';
          textColor = 'var(--tw-accent-ink, #2563eb)';
          hoverBg = 'var(--tw-accent-tint, #eaf3fe)';
          hoverBorder = 'var(--tw-accent, #418ceb)';
          hoverTextColor = 'var(--tw-accent-ink, #2563eb)';
          if (tone === 'raised') {
            lipColor = 'var(--tw-accent-border, #bfdbfe)';
          }
        } else {
          bg = 'transparent';
          border = 'transparent';
          textColor = 'var(--tw-accent-ink, #2563eb)';
          hoverBg = 'var(--tw-accent-tint, #eaf3fe)';
          hoverBorder = 'transparent';
          hoverTextColor = 'var(--tw-accent-ink, #2563eb)';
        }
      }
    } else {
      // Legacy Color key compatibility
      if (v === 'solid') {
        bg = tint(resolvedColor, 1);
        border = baseIsWhite ? 'var(--tw-line-strong, #cbd5e1)' : 'transparent';
        textColor = baseIsWhite
          ? 'var(--tw-ink-2, #1e293b)'
          : LIGHT_SOLID_KEYS.has(resolvedColor)
            ? '#422006'
            : '#ffffff';
        hoverBg = baseIsWhite
          ? 'var(--tw-well, #f8fafc)'
          : tint(hoverColorKey, 0.9);
        hoverBorder = baseIsWhite
          ? 'var(--tw-faint, #94a3b8)'
          : 'transparent';
        hoverTextColor =
          baseIsWhite || hoverColorKey === 'white'
            ? 'var(--tw-ink-2, #1e293b)'
            : LIGHT_SOLID_KEYS.has(hoverColorKey)
              ? '#422006'
              : '#ffffff';
        if (!baseIsWhite) {
          lipColor = 'rgba(15, 23, 42, 0.2)';
        }
      } else if (v === 'soft') {
        bg = baseIsWhite ? 'var(--tw-surface, #ffffff)' : tint(resolvedColor, 0.12);
        border = baseIsWhite
          ? 'var(--tw-line, #e2e8f0)'
          : tint(resolvedColor, 0.28);
        textColor = baseIsWhite
          ? 'var(--tw-ink-2, #1e293b)'
          : LIGHT_SOLID_KEYS.has(resolvedColor)
            ? 'var(--tw-karma-ink, #78350f)'
            : tint(resolvedColor, 1);
        hoverBg = baseIsWhite
          ? 'var(--tw-well, #f8fafc)'
          : tint(hoverColorKey, 0.18);
        hoverBorder = baseIsWhite
          ? 'var(--tw-line-strong, #cbd5e1)'
          : tint(hoverColorKey, 0.34);
        hoverTextColor =
          hoverColorKey === 'white'
            ? 'var(--tw-ink, #0f172a)'
            : LIGHT_SOLID_KEYS.has(hoverColorKey)
              ? 'var(--tw-karma-ink, #78350f)'
              : tint(hoverColorKey, 1);
      } else if (v === 'outline') {
        bg = 'var(--tw-surface, #ffffff)';
        borderWidth = tone === 'raised' ? '1.5px' : '1px';
        border = baseIsWhite
          ? 'var(--tw-line-strong, #cbd5e1)'
          : tint(resolvedColor, 0.52);
        textColor = baseIsWhite
          ? 'var(--tw-ink-2, #1e293b)'
          : LIGHT_SOLID_KEYS.has(resolvedColor)
            ? 'var(--tw-karma-ink, #78350f)'
            : tint(resolvedColor, 1);
        hoverBg = baseIsWhite
          ? 'var(--tw-well, #f8fafc)'
          : tint(hoverColorKey, 0.08);
        hoverBorder = baseIsWhite
          ? 'var(--tw-faint, #94a3b8)'
          : tint(hoverColorKey, 0.72);
        hoverTextColor =
          hoverColorKey === 'white'
            ? 'var(--tw-ink, #0f172a)'
            : LIGHT_SOLID_KEYS.has(hoverColorKey)
              ? 'var(--tw-karma-ink, #78350f)'
              : tint(hoverColorKey, 1);
        if (tone === 'raised') {
          lipColor = baseIsWhite ? '#cbd5e1' : tint(resolvedColor, 0.36);
        }
      } else {
        // ghost: zero shadow ever
        bg = 'transparent';
        border = 'transparent';
        textColor = baseIsWhite
          ? '#ffffff'
          : resolvedColor === 'darkerGray' || resolvedColor === 'darkGray'
            ? 'var(--tw-body, #334155)'
            : LIGHT_SOLID_KEYS.has(resolvedColor)
              ? 'var(--tw-karma-ink, #78350f)'
              : tint(resolvedColor, 1);
        hoverBg = baseIsWhite
          ? 'rgba(255, 255, 255, 0.14)'
          : 'var(--tw-well-hover, #f1f5f9)';
        hoverBorder = 'transparent';
        hoverTextColor = baseIsWhite
          ? '#ffffff'
          : hoverColorKey === 'darkerGray' || hoverColorKey === 'darkGray'
            ? 'var(--tw-ink, #0f172a)'
            : LIGHT_SOLID_KEYS.has(hoverColorKey)
              ? 'var(--tw-karma-ink, #78350f)'
              : tint(hoverColorKey, 1);
        activeBg = baseIsWhite
          ? 'rgba(255, 255, 255, 0.22)'
          : 'var(--tw-line, #e2e8f0)';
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
    hoverColorKey,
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
        style?.height !== undefined && style.minHeight === undefined
          ? { minHeight: style.height, ...style }
          : style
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
