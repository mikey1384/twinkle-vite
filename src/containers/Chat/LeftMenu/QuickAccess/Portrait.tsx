import React from 'react';
import Icon from '~/components/Icon';
import { Color } from '~/constants/css';
import { css } from '@emotion/css';
import useUserPopupTrigger from '~/components/UserPopup/useUserPopupTrigger';
import type { User } from '~/types';
import QuickAccessAvatar from './Avatar';
import { quickAccessButtonClass, quickAccessCircleClass } from './styles';
import type { ChatQuickAccessPartner } from './types';
import useQuickAccessPartnerIdentity from './usePartnerIdentity';

export default function QuickAccessPortrait({
  disabled,
  loading,
  partner,
  selected,
  onClick
}: {
  disabled?: boolean;
  loading: boolean;
  partner: ChatQuickAccessPartner;
  selected: boolean;
  onClick: (partner: ChatQuickAccessPartner) => void;
}) {
  const isDisabled = loading || disabled;
  const displayedPartner = useQuickAccessPartnerIdentity(partner);
  // Hover shows the profile card (desktop); a tap still switches chats.
  const { triggerRef, popup, onMouseEnter, onMouseLeave, hide } =
    useUserPopupTrigger<HTMLButtonElement>({
      user: displayedPartner as unknown as User
    });

  return (
    <button
      ref={triggerRef}
      type="button"
      aria-label={`Open chat with ${displayedPartner.username}`}
      disabled={isDisabled}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={() => {
        hide();
        onClick(displayedPartner);
      }}
      className={quickAccessButtonClass}
    >
      <span
        className={quickAccessCircleClass}
        data-selected={selected}
      >
        <QuickAccessAvatar partner={displayedPartner} size="100%" />
        {loading ? (
          <span
            className={css`
              position: absolute;
              inset: 0.125rem;
              display: flex;
              align-items: center;
              justify-content: center;
              border-radius: 50%;
              background: rgba(255, 255, 255, 0.78);
              color: ${Color.black()};
            `}
          >
            <Icon icon="spinner" pulse />
          </span>
        ) : null}
      </span>
      {popup}
    </button>
  );
}
