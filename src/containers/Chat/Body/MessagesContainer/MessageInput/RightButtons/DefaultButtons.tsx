import React from 'react';
import AddButtons, { type RenderAskRunner } from './AddButtons';
import Loading from '~/components/Loading';
import { needsImageConversion } from '~/helpers/imageHelpers';
import { getFileInfoFromFileName } from '~/helpers/stringHelpers';

export default function DefaultButtons({
  askLumineArmed = false,
  askLumineDisabled = false,
  askLumineRunnerPicker,
  askLumineToggleShown = false,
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
  onToggleAskLumine,
  onWandButtonClick,
  selectedChannelId,
  socketConnected,
  videoButtonShown = true,
  wandButtonShown = false
}: {
  askLumineArmed?: boolean;
  askLumineDisabled?: boolean;
  askLumineRunnerPicker?: RenderAskRunner;
  askLumineToggleShown?: boolean;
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
  onToggleAskLumine?: () => void;
  onWandButtonClick?: () => void;
  selectedChannelId: number;
  socketConnected: boolean;
  videoButtonShown?: boolean;
  wandButtonShown?: boolean;
}) {
  return (
    <>
      <AddButtons
        askLumineArmed={askLumineArmed}
        askLumineDisabled={askLumineDisabled}
        askLumineRunnerPicker={askLumineRunnerPicker}
        askLumineToggleShown={askLumineToggleShown}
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
        filesToShare={getFilesToShare}
        onSelectVideoButtonClick={onSelectVideoButtonClick}
        onSetTransactionModalShown={onSetTransactionModalShown}
        onToggleAskLumine={onToggleAskLumine}
        onWandButtonClick={onWandButtonClick}
        isTwoPeopleChannel={isTwoPeopleChannel}
        videoButtonShown={videoButtonShown}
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

  // As UploadFileModal sends them: photos alone when there is one, otherwise the
  // first file. Zero and Ciel refuse these videos themselves.
  function getFilesToShare(files: File[]) {
    const allowed = files.filter((file) => file.size <= maxSize);
    const hasPhoto = allowed.some(
      (file) =>
        file.type?.startsWith('image/') ||
        getFileInfoFromFileName(file.name).fileType === 'image' ||
        needsImageConversion(file.name)
    );
    return isAIChannel || hasPhoto ? [] : allowed.slice(0, 1);
  }

  function handleFileSelect(file: File) {
    if (file.size > maxSize) {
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

    const allowedFiles = files.filter((file) => file.size <= maxSize);
    if (allowedFiles.length !== files.length) onSetAlertModalShown(true);
    if (allowedFiles.length === 0) return;

    onSetFileObj(allowedFiles);
    onSetUploadModalShown(true);
  }
}
