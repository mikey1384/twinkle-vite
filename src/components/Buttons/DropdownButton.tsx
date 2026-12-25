import React, { useEffect, useRef, useState } from 'react';
import Button, { type ButtonShape, type ButtonSize, type ButtonVariant } from '~/components/Button';
import DropdownList from '~/components/DropdownList';
import Icon from '~/components/Icon';
import ErrorBoundary from '~/components/ErrorBoundary';
import { TactileActionButton } from '~/components/ContentActions';
import { css } from '@emotion/css';

export default function DropdownButton({
  buttonStyle = {},
  className,
  color,
  isMenuShownWhenMounted,
  onDropdownShown,
  style,
  icon = 'ellipsis-h',
  iconSize = '1x',
  trailingIcon,
  listStyle = {},
  menuProps = [],
  noBorderRadius,
  onButtonClick,
  text = '',
  stretch,
  innerRef,
  xAdjustment,
  size = 'md',
  shape = 'rounded',
  variant,
  tone = 'flat',
  uppercase = false,
  'aria-label': ariaLabel,
  ...props
}: {
  'aria-label'?: string;
  buttonStyle?: any;
  color?: string;
  className?: string;
  disabled?: boolean;
  isMenuShownWhenMounted?: boolean;
  onDropdownShown?: (isShown: boolean) => void;
  style?: React.CSSProperties;
  icon?: string;
  iconSize?: string;
  trailingIcon?: string | React.ReactNode;
  listStyle?: React.CSSProperties;
  menuProps?: any[];
  mobilePadding?: string;
  noBorderRadius?: boolean;
  onButtonClick?: (arg: any) => void;
  text?: string | React.ReactNode;
  stretch?: boolean;
  innerRef?: React.RefObject<any>;
  xAdjustment?: number;
  size?: ButtonSize;
  shape?: ButtonShape;
  variant?: ButtonVariant;
  tone?: 'flat' | 'raised';
  uppercase?: boolean;
}) {
  const [dropdownContext, setDropdownContext] = useState(null);
  const isDropdownShown = !!dropdownContext;
  const ButtonRef: React.RefObject<any> = useRef(null);
  const onDropdownShownRef = useRef(onDropdownShown);
  onDropdownShownRef.current = onDropdownShown;

  useEffect(() => {
    if (isMenuShownWhenMounted) {
      handleClick();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    onDropdownShownRef.current?.(isDropdownShown);
  }, [isDropdownShown]);

  const isIconOnly = !text;
  const isLegacyOverflowBrick =
    isIconOnly &&
    variant === 'solid' &&
    (color === 'darkerGray' || !color) &&
    (icon === 'chevron-down' || icon === 'ellipsis-h' || icon === 'ellipsis-v');
  const useTactileIconTrigger = isIconOnly && !noBorderRadius;
  const resolvedVariant: ButtonVariant = isLegacyOverflowBrick
    ? isDropdownShown
      ? 'soft'
      : 'ghost'
    : variant || (isDropdownShown ? 'soft' : 'outline');
  const resolvedColor = isLegacyOverflowBrick
    ? 'neutral'
    : color ||
      (resolvedVariant === 'ghost' || resolvedVariant === 'outline'
        ? 'neutral'
        : 'darkerGray');
  const resolvedTone =
    resolvedVariant === 'ghost' || isLegacyOverflowBrick ? 'flat' : tone;
  const resolvedSize: ButtonSize =
    isIconOnly && size === 'md' ? 'sm' : size;
  const resolvedIcon =
    isLegacyOverflowBrick && icon === 'chevron-down' ? 'ellipsis-h' : icon;

  return (
    <ErrorBoundary
      componentPath="DropdownButton"
      innerRef={innerRef}
      style={{
        position: 'relative',
        display: stretch ? 'block' : 'inline-flex',
        ...style
      }}
    >
      <div
        ref={ButtonRef}
        style={{
          display: stretch ? 'block' : 'inline-flex',
          width: stretch ? '100%' : undefined
        }}
      >
        {useTactileIconTrigger ? (
          <TactileActionButton
            aria-expanded={isDropdownShown}
            aria-haspopup="menu"
            aria-label={
              ariaLabel ||
              (resolvedIcon === 'share' ? 'Share' : 'More options')
            }
            variant={
              color === 'success'
                ? 'accentTint'
                : isDropdownShown
                  ? 'accentTint'
                  : 'neutral'
            }
            iconOnly
            className={className}
            style={{
              ...(stretch ? { width: '100%' } : {}),
              ...buttonStyle
            }}
            onClick={handleClick}
          >
            {resolvedIcon ? <Icon icon={resolvedIcon} size={iconSize} /> : null}
          </TactileActionButton>
        ) : (
          <Button
            {...props}
            aria-expanded={isDropdownShown}
            aria-haspopup="menu"
            color={resolvedColor}
            variant={resolvedVariant}
            tone={resolvedTone}
            tactile={isIconOnly ? false : undefined}
            size={resolvedSize}
            shape={shape}
            uppercase={uppercase}
            trailingIcon={trailingIcon}
            className={`${className ? `${className} ` : ''}${css`
              && {
                @media (hover: hover) and (pointer: fine) {
                  &:hover {
                    opacity: 1;
                  }
                }
              }
            `}`}
            style={{
              borderRadius: noBorderRadius ? 0 : undefined,
              border: noBorderRadius ? 0 : undefined,
              margin: noBorderRadius ? 0 : undefined,
              ...(stretch ? { width: '100%' } : {}),
              ...buttonStyle
            }}
            onClick={handleClick}
          >
            {resolvedIcon ? <Icon icon={resolvedIcon} size={iconSize} /> : null}
            {text ? <span>{text}</span> : null}
          </Button>
        )}
        {dropdownContext && (
          <DropdownList
            style={{
              textTransform: 'none',
              minWidth: '12rem',
              ...listStyle
            }}
            xAdjustment={xAdjustment}
            dropdownContext={dropdownContext}
            triggerRef={ButtonRef}
            onHideMenu={handleHideMenu}
          >
            {renderMenu()}
          </DropdownList>
        )}
      </div>
    </ErrorBoundary>
  );

  function handleClick() {
    const menuDisplayed = !!dropdownContext;
    if (typeof onButtonClick === 'function') {
      onButtonClick(!menuDisplayed);
    }
    const parentElementDimensions =
      ButtonRef.current?.getBoundingClientRect?.() || {
        x: 0,
        y: 0,
        width: 0,
        height: 0
      };
    setDropdownContext(menuDisplayed ? null : parentElementDimensions);
  }

  function handleHideMenu() {
    setDropdownContext(null);
  }

  function renderMenu() {
    return menuProps.map((prop: any, index: number) => {
      if (prop.separator) {
        return <hr key={index} />;
      }
      return (
        <li
          aria-disabled={prop.disabled || undefined}
          style={prop.style}
          className={`${css`
            opacity: ${prop.disabled && 0.3};
            cursor: ${prop.disabled ? 'default' : 'pointer'};
            @media (hover: hover) and (pointer: fine) {
              &:hover {
                background: ${prop.disabled ? '#fff !important' : ''};
              }
            }
          `} ${prop.className || ''}`}
          onClick={
            prop.disabled ? () => null : () => handleMenuClick(prop.onClick)
          }
          key={index}
        >
          {prop.label}
        </li>
      );
    });
  }

  function handleMenuClick(action: any) {
    action?.();
    setDropdownContext(null);
  }
}
