import React, { useEffect, useId, useState } from 'react';
import { cx } from '@emotion/css';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import UploadButton from '~/components/Buttons/UploadButton';
import { useAppContext } from '~/contexts';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import {
  composerChatWandButtonClass,
  composerGlowButtonClass,
  composerGlowDotClass,
  composerSrOnlyClass
} from '../composerStyles';

export default function AddButtons({
  channelId,
  currentTransactionId,
  disabled,
  isTradeButtonShown,
  isTwoPeopleChannel,
  isAIChannel,
  myId,
  onFileSelect,
  onFilesSelect,
  onSelectVideoButtonClick,
  onSetTransactionModalShown,
  onWandButtonClick,
  wandButtonShown = false
}: {
  channelId: number;
  currentTransactionId: number;
  disabled: boolean;
  isTradeButtonShown: boolean;
  isTwoPeopleChannel: boolean;
  isAIChannel?: boolean;
  myId: number;
  onFileSelect: (file: File) => void;
  onFilesSelect: (files: File[]) => void;
  onSelectVideoButtonClick: () => any;
  onSetTransactionModalShown: (v: boolean) => any;
  onWandButtonClick?: () => void;
  wandButtonShown?: boolean;
}) {
  const [transactionButtonIsGlowing, setTransactionButtonIsGlowing] =
    useState(false);
  const alertRole = useRoleColor('alert', { fallback: 'gold' });
  const isGoldTheme = alertRole.themeName === 'gold';
  const isOrangeTheme = alertRole.themeName === 'orange';
  const buttonRole = useRoleColor('button', { fallback: 'logoBlue' });
  const buttonColorKey = buttonRole.colorKey;
  const buttonHoverRole = useRoleColor('buttonHovered', {
    fallback: buttonColorKey
  });
  const buttonHoverColorKey = buttonHoverRole.colorKey || buttonColorKey;

  // Override base colors for gold and orange theme buttons to keep contrast high
  const baseButtonColorKey = isGoldTheme
    ? 'bluerGray'
    : isOrangeTheme
    ? 'darkGray'
    : buttonColorKey;
  const baseHoverColorKey = isGoldTheme
    ? 'darkBluerGray'
    : isOrangeTheme
    ? 'darkerGray'
    : buttonHoverColorKey;
  const tradeOfferDescId = useId();

  const loadPendingTransaction = useAppContext(
    (v) => v.requestHelpers.loadPendingTransaction
  );

  useEffect(() => {
    if (isTwoPeopleChannel) {
      init();
    }
    if (!currentTransactionId) {
      setTransactionButtonIsGlowing(false);
    }
    async function init() {
      const { transaction } = await loadPendingTransaction(channelId);
      setTransactionButtonIsGlowing(transaction && transaction.from !== myId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelId, currentTransactionId]);

  const showTradeButton =
    isTwoPeopleChannel && isTradeButtonShown && !isAIChannel;
  const showOpenWandButton =
    !isAIChannel && wandButtonShown && Boolean(onWandButtonClick);

  return (
    <div
      data-composer-area="right"
      style={{
        display: 'flex',
        margin: '0.2rem 0 0.2rem 0',
        alignItems: 'center'
      }}
    >
      {showTradeButton && (
        <>
          <Button
            aria-label="Open trade"
            aria-describedby={
              transactionButtonIsGlowing ? tradeOfferDescId : undefined
            }
            className={
              transactionButtonIsGlowing ? composerGlowButtonClass : undefined
            }
            variant="soft"
            tone="raised"
            disabled={disabled}
            onClick={onSetTransactionModalShown}
            color={baseButtonColorKey}
            mobilePadding="0.5rem"
            hoverColor={baseHoverColorKey}
          >
            <Icon size="lg" icon="coins" />
            {transactionButtonIsGlowing && (
              <span aria-hidden="true" className={composerGlowDotClass} />
            )}
          </Button>
          {transactionButtonIsGlowing && (
            <span id={tradeOfferDescId} className={composerSrOnlyClass}>
              You have a trade offer
            </span>
          )}
        </>
      )}
      {showOpenWandButton && (
        <button
          type="button"
          data-wand-trigger
          aria-label={
            isTwoPeopleChannel
              ? 'Send a wand card to this chat'
              : 'Send a wand card for anyone in this group chat'
          }
          title="Send a wand card"
          disabled={disabled}
          onClick={onWandButtonClick}
          className={cx(composerChatWandButtonClass, 'unselectable')}
          style={{ marginLeft: showTradeButton ? '0.5rem' : 0 }}
        >
          <Icon icon="wand-magic-sparkles" />
          <span data-wand-label>Wand</span>
        </button>
      )}
      <UploadButton
        icon="upload"
        disabled={disabled}
        onFileSelect={onFileSelect}
        onFilesSelect={onFilesSelect}
        multiple
        color={baseButtonColorKey}
        hoverColor={baseHoverColorKey}
        mobilePadding={isTwoPeopleChannel ? '0.5rem' : undefined}
        style={{
          marginLeft: showTradeButton || showOpenWandButton ? '0.5rem' : 0
        }}
      />
      {!isAIChannel && (
        <Button
          aria-label="Attach a video"
          variant="soft"
          tone="raised"
          disabled={disabled}
          color={baseButtonColorKey}
          hoverColor={baseHoverColorKey}
          onClick={onSelectVideoButtonClick}
          mobilePadding={isTwoPeopleChannel ? '0.5rem' : undefined}
          style={{ marginLeft: '0.5rem' }}
        >
          <Icon size="lg" icon="film" />
        </Button>
      )}
    </div>
  );
}
