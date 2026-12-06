import React from 'react';
import AddButtons from './AddButtons';
import Loading from '~/components/Loading';
import { mb } from '~/constants/defaultValues';

export default function DefaultButtons({
  currentTransactionId,
  isChatBanned,
  isAiUsageBlocked,
  isLoading,
  isRestrictedChannel,
  isTradeButtonShown,
  isTwoPeopleChannel,
  isAIChannel,
  maxSize,
  myId,
  onSetAlertModalShown,
  onSetFileObj,
  onSetTransactionModalShown,
  onSetUploadModalShown,
  onSelectVideoButtonClick,
  onWandButtonClick,
  selectedChannelId,
  socketConnected,
  wandButtonShown = false
}: {
  currentTransactionId: number;
  inputText: string;
  isChatBanned: boolean;
  isAiUsageBlocked?: boolean;
  isLoading: boolean;
  isRestrictedChannel: boolean;
  isTradeButtonShown: boolean;
  isTwoPeopleChannel: boolean;
  isAIChannel?: boolean;
  maxSize: number;
  myId: number;
  onSelectVideoButtonClick: () => void;
  onSetAlertModalShown: (shown: boolean) => void;
  onSetFileObj: (fileObj: any) => void;
  onSetTransactionModalShown: (shown: boolean) => void;
  onSetUploadModalShown: (shown: boolean) => void;
  onWandButtonClick?: () => void;
  selectedChannelId: number;
  socketConnected: boolean;
  wandButtonShown?: boolean;
}) {
  return (
    <>
      <AddButtons
        channelId={selectedChannelId}
        disabled={
          isRestrictedChannel ||
          isLoading ||
          isChatBanned ||
          !socketConnected ||
          !!isAiUsageBlocked
        }
        currentTransactionId={currentTransactionId}
        isTradeButtonShown={isTradeButtonShown}
        isAIChannel={isAIChannel}
        myId={myId}
        onFileSelect={handleFileSelect}
        onFilesSelect={handleFilesSelect}
        onSelectVideoButtonClick={onSelectVideoButtonClick}
        onSetTransactionModalShown={onSetTransactionModalShown}
        onWandButtonClick={onWandButtonClick}
        isTwoPeopleChannel={isTwoPeopleChannel}
        wandButtonShown={wandButtonShown}
      />
      {!socketConnected && (
        <Loading
          style={{
            height: 0,
            width: 0,
            position: 'absolute',
            right: '7rem',
            bottom: '3.2rem'
          }}
        />
      )}
    </>
  );

  function handleFileSelect(file: File) {
    if (file.size / mb > maxSize) {
      return onSetAlertModalShown(true);
    }
    onSetFileObj(file);
    onSetUploadModalShown(true);
  }

  function handleFilesSelect(files: File[]) {
    if (files.length === 0) return;
    if (files.length === 1) {
      return handleFileSelect(files[0]);
    }

    const allowedFiles = files.filter((file) => file.size / mb <= maxSize);
    if (allowedFiles.length !== files.length) onSetAlertModalShown(true);
    if (allowedFiles.length === 0) return;

    onSetFileObj(allowedFiles);
    onSetUploadModalShown(true);
  }
}
