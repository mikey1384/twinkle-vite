import React, { useState } from 'react';
import { css, cx } from '@emotion/css';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { getTactileActionClass } from '~/components/ContentActions';
import SponsoredHelpModal from '~/containers/Chat/Modals/SponsoredHelpModal';
import { useKeyContext } from '~/contexts';
import {
  OPEN_WAND_COMMENT_DEFAULT_SPONSOR_CAP,
  OPEN_WAND_MAX_SPONSOR_CAP,
  type OpenWandContext
} from '~/helpers/sponsoredHelp';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { canMakeOpenWandCard, useWandConfig, type WandConfig } from './config';

// The golden Wand button in comment boxes; builds on TactileActionButton's
// shared wand variant so every composer shares exact height, corners, and lip.
export const composerWandBtnClass = cx(
  getTactileActionClass({ variant: 'wand' }),
  css`
    && {
      gap: calc(5 * var(--px));
      svg {
        font-size: var(--input-wand-icon-size, calc(14 * var(--px)));
      }
      &[data-icon-only='true'] {
        padding: 0;
        width: var(--tw-action-h);
      }
    }
  `
);

// Open wand card state for a comment/reply composer: works on every comment
// surface (own posts, others' posts, replies, Build drawers, reflections,
// domain launches, subjects, videos, links, profiles) whenever open wand cards
// are enabled for this signed-in member.
export function useCommentOpenWand({
  disabled = false
}: {
  disabled?: boolean;
}) {
  const myId = Number(useKeyContext((v) => v.myState.userId) || 0);
  const config = useWandConfig();
  const [modalOpen, setModalOpen] = useState(false);

  const available = !!myId && !disabled && canMakeOpenWandCard(config);

  return {
    available,
    config,
    modalOpen,
    openModal: () => setModalOpen(true),
    closeModal: () => setModalOpen(false)
  };
}

export function CommentWandTrigger({
  variant = 'icon',
  iconOnly = false,
  theme,
  disabled = false,
  className,
  style,
  onClick,
  onPointerDown
}: {
  variant?: 'icon' | 'pill' | 'composer';
  iconOnly?: boolean;
  theme?: string;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onClick: () => void;
  onPointerDown?: React.PointerEventHandler<HTMLButtonElement>;
}) {
  const { colorKey: color } = useRoleColor('button', {
    themeName: theme,
    fallback: 'logoBlue'
  });
  const { colorKey: hoverColor } = useRoleColor('buttonHovered', {
    themeName: theme,
    fallback: 'logoBlue'
  });
  const ariaLabel = 'Add a wand card for anyone who sees your comment';

  if (variant === 'composer') {
    return (
      <button
        type="button"
        aria-label={ariaLabel}
        title="Add a wand card"
        data-wand-trigger
        data-twinkle-guide="wand-button"
        data-icon-only={iconOnly ? 'true' : undefined}
        disabled={disabled}
        className={cx(composerWandBtnClass, className, 'unselectable')}
        style={style}
        onPointerDown={onPointerDown}
        onClick={onClick}
      >
        <Icon icon="wand-magic-sparkles" />
        {!iconOnly && <span data-wand-label>Wand</span>}
      </button>
    );
  }

  if (variant === 'pill') {
    return (
      <Button
        aria-label={ariaLabel}
        title="Add a wand card"
        variant="soft"
        tone="flat"
        tactile={false}
        shape="rounded"
        size="sm"
        uppercase={false}
        color={color}
        hoverColor={hoverColor}
        disabled={disabled}
        className={className}
        style={{
          height: '3rem',
          padding: '0 1rem',
          borderRadius: 'calc(8 * var(--px))',
          fontSize: '1.25rem',
          fontWeight: 700,
          ...style
        }}
        onPointerDown={onPointerDown}
        onClick={onClick}
      >
        <Icon icon="wand-magic-sparkles" style={{ marginRight: '0.5rem' }} />
        <span>Wand</span>
      </Button>
    );
  }

  return (
    <Button
      aria-label={ariaLabel}
      title="Add a wand card"
      variant="soft"
      tone="raised"
      color={color}
      hoverColor={hoverColor}
      mobilePadding="0.5rem"
      disabled={disabled}
      className={className}
      style={{ height: '4rem', width: '4rem', padding: 0, ...style }}
      onPointerDown={onPointerDown}
      onClick={onClick}
    >
      <Icon icon="wand-magic-sparkles" />
    </Button>
  );
}

export function CommentWandModal({
  isOpen,
  config,
  openContext = 'comment',
  defaultSponsorCap,
  recipientUsername = '',
  onInserted,
  onHide
}: {
  isOpen: boolean;
  config: WandConfig | null;
  openContext?: OpenWandContext;
  defaultSponsorCap?: number;
  recipientUsername?: string;
  onInserted: (openCardId: number) => void | Promise<void>;
  onHide: () => void;
}) {
  if (!isOpen) return null;
  const maxSponsorCap = config?.openCardMaxSponsorCap ?? OPEN_WAND_MAX_SPONSOR_CAP;
  const resolvedDefaultSponsorCap = Math.max(
    0,
    Math.min(
      defaultSponsorCap ?? OPEN_WAND_COMMENT_DEFAULT_SPONSOR_CAP,
      maxSponsorCap
    )
  );
  return (
    <SponsoredHelpModal
      open
      openContext={openContext}
      recipientUsername={recipientUsername}
      objectiveMaxLength={config?.objectiveMaxLength}
      openDefaultSponsorCap={resolvedDefaultSponsorCap}
      openMaxSponsorCap={maxSponsorCap}
      openPerPersonPercent={config?.openCardPerPersonPercent}
      openDomainHelpOpen={config?.domainHelpOpen === true}
      onInserted={onInserted}
      onHide={onHide}
    />
  );
}

// Standalone open-wand trigger + modal for any comment/reply composer that
// inserts /wand/<id> into its draft text.
export default function CommentWandButton({
  theme,
  disabled = false,
  variant = 'icon',
  className,
  style,
  onInsert
}: {
  theme?: string;
  disabled?: boolean;
  variant?: 'icon' | 'pill';
  className?: string;
  style?: React.CSSProperties;
  onInsert: (openCardId: number) => void;
}) {
  const wand = useCommentOpenWand({ disabled });
  if (!wand.available) return null;
  return (
    <>
      <CommentWandTrigger
        variant={variant}
        theme={theme}
        disabled={disabled}
        className={className}
        style={style}
        onClick={wand.openModal}
      />
      <CommentWandModal
        isOpen={wand.modalOpen}
        config={wand.config}
        onInserted={onInsert}
        onHide={wand.closeModal}
      />
    </>
  );
}
