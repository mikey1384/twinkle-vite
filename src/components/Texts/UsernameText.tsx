import React, { useState } from 'react';
import { css } from '@emotion/css';
import { Color } from '~/constants/css';
import { User } from '~/types';
import useUserPopupTrigger from '~/components/UserPopup/useUserPopupTrigger';
const deletedLabel = 'Deleted';
const keyboardNameClass = css`
  &:focus-visible {
    outline: 2px solid var(--tw-accent, #418ceb);
    outline-offset: -2px;
    border-radius: 4px;
  }
`;

// The site's one member name: hover or tap opens the profile card. A name that
// already does something when pressed (a link, or text in a linked row) goes in
// as `children`: its press stays, and the card opens on hover only.
export default function UsernameText({
  className,
  color,
  keyboardAccessible,
  onMenuShownChange,
  style = {},
  textStyle = {},
  user = {
    id: 0,
    username: '',
    profilePicUrl: '',
    profileTheme: '',
    profileFirstRow: '',
    rank: 0,
    twinkleXP: 0,
    xpThisMonth: 0
  },
  wordBreakEnabled,
  children,
  plain,
  displayedName,
  wordMasterContext,
  wordMasterPoints,
  wordMasterLabel,
  activityContext,
  activityPoints
}: {
  className?: string;
  color?: string;
  // Tab reaches the name, Enter or Space opens the profile card, Escape closes it
  keyboardAccessible?: boolean;
  onMenuShownChange?: (v: boolean) => void;
  style?: object;
  textStyle?: React.CSSProperties;
  user?: User;
  wordBreakEnabled?: boolean;
  children?: React.ReactNode;
  // takes the color and weight of the text around it
  plain?: boolean;
  displayedName?: string;
  wordMasterContext?: boolean;
  wordMasterPoints?: number;
  wordMasterLabel?: string;
  activityContext?: string;
  activityPoints?: number;
}) {
  const [openedByKeyboard, setOpenedByKeyboard] = useState(false);
  const {
    triggerRef: UsernameTextRef,
    shown,
    popup,
    onMouseEnter,
    onMouseLeave,
    onClick,
    hide
  } = useUserPopupTrigger<HTMLDivElement>({
    user,
    onShownChange: handleShownChange,
    popupProps: {
      wordMasterContext,
      wordMasterPoints,
      wordMasterLabel,
      activityContext,
      activityPoints,
      focusOnOpen: openedByKeyboard
    }
  });

  if (children) {
    return (
      <span
        ref={UsernameTextRef as React.RefObject<any>}
        className={className}
        style={style}
        onMouseLeave={onMouseLeave}
      >
        <span onMouseEnter={onMouseEnter} onClickCapture={hide}>
          {children}
        </span>
        {popup}
      </span>
    );
  }

  return (
    <div
      ref={UsernameTextRef}
      data-feed-card-interactive="true"
      style={{
        display: 'inline',
        ...(shown ? {} : { overflow: 'hidden', textOverflow: 'ellipsis' }),
        position: 'relative',
        ...style
      }}
      className={className}
      onMouseLeave={onMouseLeave}
      onKeyDown={keyboardAccessible ? handleEscape : undefined}
    >
      <div
        style={{
          width: '100%',
          display: 'inline'
        }}
      >
        <div
          {...(keyboardAccessible && user.username
            ? {
                role: 'button',
                tabIndex: 0,
                'aria-haspopup': 'dialog' as const,
                'aria-expanded': shown,
                className: keyboardNameClass,
                onKeyDown: handleOpenKey
              }
            : {})}
          style={{
            display: 'inline',
            cursor: 'pointer',
            fontWeight: plain ? 'inherit' : 'bold',
            touchAction: 'manipulation',
            ...(wordBreakEnabled
              ? { overflowWrap: 'break-word', wordBreak: 'break-word' }
              : {}),
            color: plain
              ? 'inherit'
              : user.username
              ? color || Color.darkerGray()
              : Color.lighterGray(),
            ...textStyle
          }}
          onClick={onClick}
          onMouseEnter={onMouseEnter}
        >
          {displayedName || user.username || `(${deletedLabel})`}
        </div>
      </div>
      {popup}
    </div>
  );

  // Forgotten once the card closes, so a later hover never takes the focus.
  function handleShownChange(isShown: boolean) {
    if (!isShown) setOpenedByKeyboard(false);
    onMenuShownChange?.(isShown);
  }

  function handleOpenKey(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (event.repeat) return;
    setOpenedByKeyboard(true);
    onClick(event);
  }

  // The card is a child here, so Escape inside it arrives too.
  function handleEscape(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key !== 'Escape' || !shown) return;
    event.preventDefault();
    event.stopPropagation();
    hide();
    UsernameTextRef.current
      ?.querySelector<HTMLElement>('[role="button"]')
      ?.focus();
  }
}
