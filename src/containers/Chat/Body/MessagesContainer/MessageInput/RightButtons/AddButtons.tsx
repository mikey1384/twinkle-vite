import React, { useEffect, useId, useState } from 'react';
import { cx } from '@emotion/css';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import UploadButton from '~/components/Buttons/UploadButton';
import { useAppContext } from '~/contexts';
import {
  composerAskLumineGroupClass,
  composerAskLumineSwitchTrackClass,
  composerAskLumineToggleClass,
  composerChatWandButtonClass,
  composerGlowButtonClass,
  composerGlowDotClass,
  composerSrOnlyClass
} from '../composerStyles';

// The runner beside the switch: disabled with it, and its hint describes it.
export type RenderAskRunner = (switchState: {
  disabled: boolean;
  hintId: string;
}) => React.ReactNode;

export default function AddButtons({
  askLumineArmed = false,
  askLumineDisabled = false,
  askLumineRunnerPicker,
  askLumineToggleShown = false,
  channelId,
  currentTransactionId,
  disabled,
  isTradeButtonShown,
  isTwoPeopleChannel,
  isAIChannel,
  myId,
  onFileSelect,
  onFilesSelect,
  filesToShare,
  onSelectVideoButtonClick,
  onSetTransactionModalShown,
  onToggleAskLumine,
  onWandButtonClick,
  videoButtonShown = true,
  wandButtonShown = false
}: {
  askLumineArmed?: boolean;
  askLumineDisabled?: boolean;
  askLumineRunnerPicker?: RenderAskRunner;
  askLumineToggleShown?: boolean;
  channelId: number;
  currentTransactionId: number;
  disabled: boolean;
  isTradeButtonShown: boolean;
  isTwoPeopleChannel: boolean;
  isAIChannel?: boolean;
  myId: number;
  onFileSelect: (file: File) => void;
  onFilesSelect: (files: File[]) => void;
  filesToShare: (files: File[]) => File[];
  onSelectVideoButtonClick: () => any;
  onSetTransactionModalShown: (v: boolean) => any;
  onToggleAskLumine?: () => void;
  onWandButtonClick?: () => void;
  videoButtonShown?: boolean;
  wandButtonShown?: boolean;
}) {
  const [transactionButtonIsGlowing, setTransactionButtonIsGlowing] =
    useState(false);
  const tradeOfferDescId = useId();
  const askLumineHintId = useId();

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
  const showAskLumineToggle =
    !isAIChannel && askLumineToggleShown && Boolean(onToggleAskLumine);
  const showOpenWandButton =
    !isAIChannel && wandButtonShown && Boolean(onWandButtonClick);

  return (
    <div
      data-composer-area="right"
      style={{
        display: 'flex',
        // A long runner name shortens instead of pushing past the row
        maxWidth: '100%',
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
            variant="outline"
            tone="flat"
            color="neutral"
            disabled={disabled}
            onClick={onSetTransactionModalShown}
            mobilePadding="0.5rem"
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
      {showAskLumineToggle && (
        <div
          className={composerAskLumineGroupClass}
          data-armed={askLumineArmed ? 'true' : 'false'}
          style={{ marginLeft: showTradeButton ? '0.5rem' : 0 }}
        >
          {askLumineRunnerPicker?.({
            disabled: disabled || askLumineDisabled,
            hintId: askLumineHintId
          })}
          <button
            type="button"
            role="switch"
            aria-checked={askLumineArmed}
            aria-label="Ask Lumine about each message"
            aria-describedby={askLumineArmed ? askLumineHintId : undefined}
            data-testid="composer-ask-lumine-switch"
            title="Ask Lumine about each message"
            disabled={disabled || askLumineDisabled}
            onClick={onToggleAskLumine}
            className={cx(composerAskLumineToggleClass, 'unselectable')}
          >
            <span
              aria-hidden="true"
              data-checked={askLumineArmed ? 'true' : 'false'}
              className={composerAskLumineSwitchTrackClass}
            />
            <span>Ask Lumine</span>
          </button>
        </div>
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
          style={{
            marginLeft: showTradeButton || showAskLumineToggle ? '0.5rem' : 0
          }}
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
        filesToShare={filesToShare}
        multiple
        color="neutral"
        buttonProps={{ variant: 'outline', tone: 'flat' }}
        mobilePadding={isTwoPeopleChannel ? '0.5rem' : undefined}
        style={{
          marginLeft:
            showTradeButton || showAskLumineToggle || showOpenWandButton
              ? '0.5rem'
              : 0
        }}
      />
      {!isAIChannel && videoButtonShown && (
        <Button
          aria-label="Attach a video"
          variant="outline"
          tone="flat"
          color="neutral"
          disabled={disabled}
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
