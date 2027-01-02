import React, { RefObject } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { Color } from '~/constants/css';
import MessageRow from './MessageRow';
import FollowUpPromptBubble from './FollowUpPromptBubble';
import ChoicePromptBubble from './ChoicePromptBubble';
import ToolApprovalPromptBubble from './ToolApprovalPromptBubble';
import {
  BuildCurrentActivity,
  BuildPendingToolApproval,
  BuildRuntimeDebugSnapshot,
  BuildRunQueue,
  BuildStatusStepEntry,
  BuildThumbnailNudgePrompt,
  ChatMessage,
  ChatPanelRunMode
} from './types';
import { findLastIndex } from './helpers/utils';
import type { BuildRunMessagesView } from '../types';

interface TranscriptProps {
  messages: ChatMessage[];
  runMode: ChatPanelRunMode;
  generating: boolean;
  generatingStatus: string | null;
  assistantStatusSteps: string[];
  runQueue?: BuildRunQueue | null;
  runMessages?: BuildRunMessagesView;
  onStopGeneration?: () => void;
  currentActivity: BuildCurrentActivity | null;
  statusStepEntries: BuildStatusStepEntry[];
  runtimeDebugSnapshot: BuildRuntimeDebugSnapshot | null;
  runError: string | null;
  activeStreamMessageIds: number[];
  isOwner: boolean;
  chatEndRef: RefObject<HTMLDivElement | null>;
  quickReplyShown?: boolean;
  quickReplyQuestion?: string;
  quickReplyYesLabel?: string;
  quickReplyOnceLabel?: string;
  onQuickReplyOnce?: () => void;
  quickReplyNoLabel?: string;
  quickReplyBusy?: boolean;
  onQuickReplyYes?: () => void;
  onQuickReplyNo?: () => void;
  onQuickReplyRedirect?: () => void;
  pendingToolApproval?: BuildPendingToolApproval | null;
  toolApprovalBusy?: boolean;
  onApproveToolRequest?: (modelId: string) => void;
  onDeclineToolRequest?: () => void;
  thumbnailNudgePrompt?: BuildThumbnailNudgePrompt | null;
  onThumbnailNudgeSelect?: (key: string) => void;
  // The roadmap card that belongs at the end of the chat (proposal,
  // milestone celebration or finished roadmap), already decided upstream.
  roadmapCard?: React.ReactNode;
  // Lumine's playable ideas: last, so nothing pushes them out of view.
  ideaCard?: React.ReactNode;
  secretCard?: React.ReactNode;
  onFixRuntimeObservationMessage: (
    message: ChatMessage
  ) => Promise<boolean> | boolean;
  onDeleteMessage: (message: ChatMessage) => void;
  inSheet?: boolean;
  tight?: boolean;
}

const Transcript = React.memo(function Transcript({
  messages,
  runMode,
  generating,
  generatingStatus,
  assistantStatusSteps,
  runQueue = null,
  runMessages,
  onStopGeneration,
  currentActivity,
  statusStepEntries,
  runtimeDebugSnapshot,
  runError,
  activeStreamMessageIds,
  isOwner,
  chatEndRef,
  quickReplyShown,
  quickReplyQuestion,
  quickReplyYesLabel,
  quickReplyOnceLabel,
  onQuickReplyOnce,
  quickReplyNoLabel,
  quickReplyBusy,
  onQuickReplyYes,
  onQuickReplyNo,
  onQuickReplyRedirect,
  pendingToolApproval,
  toolApprovalBusy,
  onApproveToolRequest,
  onDeclineToolRequest,
  thumbnailNudgePrompt,
  onThumbnailNudgeSelect,
  roadmapCard,
  ideaCard,
  secretCard,
  onFixRuntimeObservationMessage,
  onDeleteMessage,
  inSheet = false,
  tight = false
}: TranscriptProps) {
  const normalizedRunError =
    !generating && typeof runError === 'string' ? runError.trim() : '';
  const shouldShowRunFailureNotice =
    Boolean(normalizedRunError) &&
    !messages.some(
      (message) =>
        message.role === 'assistant' &&
        String(message.content || '').trim() === normalizedRunError
    );
  const emptyState = (
    <div
      className={css`
        min-height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        padding: 1.5rem;
        color: var(--chat-text);
        opacity: 0.7;
      `}
    >
      <Icon icon="comments" size="2x" style={{ marginBottom: '0.8rem' }} />
      <p
        style={{
          margin: 0,
          fontSize: 'var(--build-workshop-message-font-size)'
        }}
      >
        {isOwner
          ? 'Describe what you want to build and I will help you create it.'
          : 'No messages yet.'}
      </p>
    </div>
  );

  if (messages.length === 0 && !secretCard) {
    if (!normalizedRunError) {
      return emptyState;
    }
    return (
      <div
        className={css`
          display: grid;
          gap: 1rem;
        `}
      >
        <FailureNotice runError={normalizedRunError} />
        {emptyState}
        <div ref={chatEndRef} />
      </div>
    );
  }

  const lastAssistantIndex = findLastIndex(
    messages,
    (message) =>
      message.role === 'assistant' &&
      message.source !== 'runtime_observation' &&
      // A finished notice row (forum notice, Energy stop) is never the row a
      // new run streams into.
      message.kind !== 'notice'
  );

  return (
    <div
      className={css`
        display: flex;
        flex-direction: column;
        gap: ${inSheet ? '1.4rem' : '1rem'};
      `}
    >
      {shouldShowRunFailureNotice ? (
        <FailureNotice runError={normalizedRunError} />
      ) : null}
      {messages.map((message, index) => (
        <MessageRow
          key={message.id}
          message={message}
          messages={messages}
          runMode={runMode}
          index={index}
          lastAssistantIndex={lastAssistantIndex}
          generating={generating}
          generatingStatus={generatingStatus}
          assistantStatusSteps={assistantStatusSteps}
          runQueue={runQueue}
          runMessage={runMessages?.byId[message.id]}
          runMessageSwitching={runMessages?.switchingId === message.id}
          onSwitchToRunMessage={runMessages?.onSwitch}
          runMessageStopping={runMessages?.stoppingId === message.id}
          onStopRunMessage={runMessages?.onStop}
          onStopGeneration={onStopGeneration}
          currentActivity={currentActivity}
          statusStepEntries={statusStepEntries}
          activeStreamMessageIds={activeStreamMessageIds}
          isOwner={isOwner}
          onFixRuntimeObservationMessage={onFixRuntimeObservationMessage}
          onDeleteMessage={onDeleteMessage}
          inSheet={inSheet}
          metaTucked={inSheet && tight && index === messages.length - 1}
        />
      ))}
      {runtimeDebugSnapshot ? (
        <RuntimeDebugProjection snapshot={runtimeDebugSnapshot} />
      ) : null}
      {roadmapCard || null}
      {pendingToolApproval && onApproveToolRequest && onDeclineToolRequest ? (
        <ToolApprovalPromptBubble
          approval={pendingToolApproval}
          busy={toolApprovalBusy}
          onApprove={onApproveToolRequest}
          onDecline={onDeclineToolRequest}
        />
      ) : quickReplyShown &&
        onQuickReplyYes &&
        onQuickReplyNo &&
        onQuickReplyRedirect ? (
        <FollowUpPromptBubble
          question={quickReplyQuestion || ''}
          yesLabel={quickReplyYesLabel}
          onceLabel={quickReplyOnceLabel}
          onOnce={onQuickReplyOnce}
          noLabel={quickReplyNoLabel}
          busy={quickReplyBusy}
          onYes={onQuickReplyYes}
          onNo={onQuickReplyNo}
          onRedirect={onQuickReplyRedirect}
        />
      ) : null}
      {thumbnailNudgePrompt && onThumbnailNudgeSelect ? (
        <ChoicePromptBubble
          question={thumbnailNudgePrompt.question}
          busyLabel={thumbnailNudgePrompt.busyLabel}
          footnote={thumbnailNudgePrompt.footnote}
          options={thumbnailNudgePrompt.options}
          onSelect={onThumbnailNudgeSelect}
        />
      ) : null}
      {ideaCard}
      {secretCard}
      <div
        ref={chatEndRef}
        className={inSheet ? sheetEndClass : undefined}
      />
    </div>
  );
});

// The marker is not a message: no gap of its own.
const sheetEndClass = css`
  margin-top: -1.4rem;
`;

export default Transcript;

function RuntimeDebugProjection({
  snapshot
}: {
  snapshot: BuildRuntimeDebugSnapshot;
}) {
  return (
    <details
      className={css`
        align-self: stretch;
        border: 1px dashed rgba(52, 109, 255, 0.26);
        border-radius: 8px;
        background: rgba(52, 109, 255, 0.04);
        color: var(--chat-text);
        padding: 0.65rem 0.75rem;
      `}
    >
      <summary
        className={css`
          cursor: pointer;
          color: ${Color.logoBlue()};
          font-size: 1.1rem;
          font-weight: 800;
          letter-spacing: 0;
        `}
      >
        Runtime metadata
      </summary>
      <pre
        className={css`
          margin: 0.7rem 0 0;
          max-height: 20rem;
          overflow: auto;
          white-space: pre-wrap;
          word-break: break-word;
          font-size: 1.1rem;
          line-height: 1.45;
          font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
        `}
      >
        {snapshot.compactJson}
      </pre>
    </details>
  );
}

function FailureNotice({ runError }: { runError: string }) {
  const normalizedRunError = String(runError || '').trim();
  if (!normalizedRunError) return null;

  return (
    <div
      className={css`
        border: 1px solid ${Color.rose(0.32)};
        background: ${Color.rose(0.08)};
        border-radius: 10px;
        padding: 0.75rem 0.8rem;
        display: grid;
        gap: 0.45rem;
      `}
    >
      <div
        className={css`
          display: flex;
          align-items: center;
          gap: 0.5rem;
          color: ${Color.rose()};
          font-weight: 800;
          font-size: var(--build-workshop-label-font-size);
        `}
      >
        <Icon icon="exclamation-triangle" />
        <span>Last run failed</span>
      </div>
      <div
        className={css`
          font-size: var(--build-workshop-body-font-size);
          line-height: 1.45;
          color: var(--chat-text);
          white-space: pre-wrap;
          word-break: break-word;
        `}
      >
        {normalizedRunError}
      </div>
    </div>
  );
}
