import React from 'react';
import { css } from '@emotion/css';
import Backdrop from './Backdrop';
import PromptMessage from './PromptMessage';

interface VocabularyWidgetProps {
  widgetHeight: string;
  wordRegisterStatus: any;
  inputTextIsEmpty: boolean;
  isNewWord: boolean;
  undiscovered?: boolean;
  missionWord?: boolean;
  searchedWord: any;
  socketConnected: boolean;
  vocabErrorMessage?: string;
  isCensored?: boolean;
  isPrivateLookup?: boolean;
  isSubmitting?: boolean;
  statusMessage: string;
  canHit?: boolean;
  onWordMasterBreak?: (status: any) => void;
  wordMasterBreak?: any;
  wordMasterBreakLoading?: boolean;
  onOpenBreaks?: () => void;
  strikeAnimationKey?: number;
  maskWordMasterStatus?: boolean;
  // A word discovery in progress or just finished takes the prompt's place.
  discoveryMoment?: React.ReactNode;
}

export default function VocabularyWidget({
  widgetHeight,
  wordRegisterStatus,
  inputTextIsEmpty,
  isNewWord,
  undiscovered,
  missionWord,
  searchedWord,
  socketConnected,
  vocabErrorMessage,
  isSubmitting,
  isCensored,
  isPrivateLookup,
  statusMessage,
  canHit,
  onWordMasterBreak,
  wordMasterBreak,
  wordMasterBreakLoading,
  onOpenBreaks,
  strikeAnimationKey,
  maskWordMasterStatus,
  discoveryMoment
}: VocabularyWidgetProps) {
  const hasWordRegisterStatus = Boolean(wordRegisterStatus);
  const isSearching = !inputTextIsEmpty;

  return (
    <div
      className={css`
        position: relative;
        z-index: 5;
        width: 100%;
        height: ${widgetHeight};
        overflow: visible;
      `}
    >
      <Backdrop
        breakStatus={wordMasterBreak}
        breakLoading={wordMasterBreakLoading}
        onOpenBreaks={onOpenBreaks}
      />
      {discoveryMoment || (
        <PromptMessage
          isSearching={isSearching}
          searchedWord={searchedWord}
          socketConnected={socketConnected}
          vocabErrorMessage={vocabErrorMessage}
          isSubmitting={isSubmitting}
          isNewWord={isNewWord}
          undiscovered={undiscovered}
          missionWord={missionWord}
          isCensored={isCensored}
          isPrivateLookup={isPrivateLookup}
          wordRegisterStatus={hasWordRegisterStatus ? wordRegisterStatus : null}
          statusMessage={statusMessage}
          canHit={canHit}
          onWordMasterBreak={onWordMasterBreak}
          strikeAnimationKey={strikeAnimationKey}
          maskWordMasterStatus={maskWordMasterStatus}
        />
      )}
    </div>
  );
}
