import React, { useState } from 'react';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import SponsoredHelpModal from '~/containers/Chat/Modals/SponsoredHelpModal';
import { useKeyContext } from '~/contexts';
import {
  OPEN_WAND_COMMENT_DEFAULT_SPONSOR_CAP,
  OPEN_WAND_MAX_SPONSOR_CAP
} from '~/helpers/sponsoredHelp';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { canMakeOpenWandCard, useWandConfig, type WandConfig } from './config';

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
  theme,
  disabled = false,
  className,
  style,
  onClick
}: {
  variant?: 'icon' | 'pill';
  theme?: string;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onClick: () => void;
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

  if (variant === 'pill') {
    return (
      <Button
        aria-label={ariaLabel}
        variant="soft"
        tone="raised"
        shape="pill"
        size="sm"
        uppercase={false}
        color={color}
        hoverColor={hoverColor}
        disabled={disabled}
        className={className}
        style={{
          height: '3rem',
          padding: '0 1rem',
          fontSize: '1.25rem',
          fontWeight: 700,
          ...style
        }}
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
      variant="soft"
      tone="raised"
      color={color}
      hoverColor={hoverColor}
      mobilePadding="0.5rem"
      disabled={disabled}
      className={className}
      style={{ height: '4rem', width: '4rem', padding: 0, ...style }}
      onClick={onClick}
    >
      <Icon icon="wand-magic-sparkles" />
    </Button>
  );
}

export function CommentWandModal({
  isOpen,
  config,
  onInserted,
  onHide
}: {
  isOpen: boolean;
  config: WandConfig | null;
  onInserted: (openCardId: number) => void;
  onHide: () => void;
}) {
  if (!isOpen) return null;
  const maxSponsorCap = config?.openCardMaxSponsorCap ?? OPEN_WAND_MAX_SPONSOR_CAP;
  const defaultSponsorCap = Math.min(OPEN_WAND_COMMENT_DEFAULT_SPONSOR_CAP, maxSponsorCap);
  return (
    <SponsoredHelpModal
      open
      openContext="comment"
      recipientUsername=""
      objectiveMaxLength={config?.objectiveMaxLength}
      openDefaultSponsorCap={defaultSponsorCap}
      openMaxSponsorCap={maxSponsorCap}
      openPerPersonPercent={config?.openCardPerPersonPercent}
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
