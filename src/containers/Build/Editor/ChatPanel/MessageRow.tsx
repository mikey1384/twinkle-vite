import React, { useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import RichText from '~/components/Texts/RichText';
import { Color } from '~/constants/css';
import { useLazyLoad } from '~/helpers/hooks';
import { timeSince } from '~/helpers/timeStampHelpers';
import AssistantMessage, { visibleContent } from './AssistantMessage';
import NoticeRow from './NoticeRow';
import ReadingTools from './ReadingTools';
import useMessageInView from './hooks/useMessageInView';
import {
  BuildCurrentActivity,
  BuildRunQueue,
  BuildStatusStepEntry,
  ChatMessage,
  ChatPanelRunMode
} from './types';
import { isBuildAssistantPlaceholderContent } from './helpers/utils';
import RunMessageStatus from './RunMessageStatus';
import type { BuildRunMessage } from '../types';
import AppReferenceChips from './AppReferenceChips';
import { parseBuildAppReferenceMessage } from '../helpers/appReferences';

const metaClass = css`
  display: flex;
  align-items: center;
  gap: 0.4rem;
  max-width: 100%;
  margin-top: 0.25rem;
  font-size: var(--build-workshop-message-meta-font-size);
  color: var(--chat-text);
`;

// Stays from the first Listen on, so Pause, Resume and any notice are there.
const tuckedMetaClass = css`
  &:not(
      :has(
          [aria-pressed='true'],
          [aria-busy='true'],
          [aria-label='Download voice audio'],
          .voice-notice
        )
    ) {
    display: none;
  }
`;

interface MessageRowProps {
  message: ChatMessage;
  messages: ChatMessage[];
  runMode: ChatPanelRunMode;
  index: number;
  lastAssistantIndex: number;
  generating: boolean;
  generatingStatus: string | null;
  assistantStatusSteps: string[];
  runQueue?: BuildRunQueue | null;
  runMessage?: BuildRunMessage;
  runMessageSwitching?: boolean;
  onSwitchToRunMessage?: (messageId: number) => void;
  runMessageStopping?: boolean;
  onStopRunMessage?: (messageId: number) => void;
  onStopGeneration?: () => void;
  currentActivity: BuildCurrentActivity | null;
  statusStepEntries: BuildStatusStepEntry[];
  activeStreamMessageIds: number[];
  isOwner: boolean;
  onFixRuntimeObservationMessage: (
    message: ChatMessage
  ) => Promise<boolean> | boolean;
  onDeleteMessage: (message: ChatMessage) => void;
  inSheet?: boolean;
  // Words only: the time and tools step away until they are in use.
  metaTucked?: boolean;
}

export default function MessageRow({
  message,
  messages,
  runMode,
  index,
  lastAssistantIndex,
  generating,
  generatingStatus,
  assistantStatusSteps,
  runQueue = null,
  runMessage,
  runMessageSwitching = false,
  onSwitchToRunMessage,
  runMessageStopping = false,
  onStopRunMessage,
  onStopGeneration,
  currentActivity,
  statusStepEntries,
  activeStreamMessageIds,
  isOwner,
  onFixRuntimeObservationMessage,
  onDeleteMessage,
  inSheet = false,
  metaTucked = false
}: MessageRowProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const { componentRef, inView } = useMessageInView();
  const [placeholderHeight, setPlaceholderHeight] = useState(0);
  const isLastAssistant =
    message.role === 'assistant' && index === lastAssistantIndex;
  const isActiveStreamMessage = activeStreamMessageIds.includes(message.id);
  const hasMeaningfulAssistantContent =
    message.role === 'assistant' &&
    !isBuildAssistantPlaceholderContent(message.content);
  const isStreamingTarget =
    generating &&
    (isActiveStreamMessage ||
      (activeStreamMessageIds.length === 0 &&
        message.role === 'assistant' &&
        isLastAssistant &&
        (runMode === 'greeting' || !hasMeaningfulAssistantContent)));
  // The server's own status line: a notice row, not Lumine's bubble. A run's
  // row streams as Lumine's until the server says what it finished as.
  const isNotice =
    message.role === 'assistant' &&
    message.kind === 'notice' &&
    !isStreamingTarget;
  const shouldLazyLoad =
    messages.length > 10 && index < messages.length - 8 && !isStreamingTarget;
  const isVisible = useLazyLoad({
    id: `build-chat-message-${message.id}`,
    PanelRef: panelRef,
    inView,
    onSetPlaceholderHeight: setPlaceholderHeight,
    delay: 400
  });
  const contentShown =
    !shouldLazyLoad || isVisible || inView || placeholderHeight <= 0;
  const userMessage =
    message.role === 'user'
      ? parseBuildAppReferenceMessage(message.content)
      : null;

  return (
    <div
      ref={componentRef}
      className={css`
        display: flex;
        flex-direction: column;
        align-items: ${message.role === 'user' ? 'flex-end' : 'flex-start'};
        position: relative;
      `}
    >
      {contentShown ? (
        <div
          ref={panelRef}
          className={css`
            display: flex;
            flex-direction: column;
            align-items: ${message.role === 'user' ? 'flex-end' : 'flex-start'};
            position: relative;
            width: 100%;
          `}
        >
          {!isStreamingTarget ? (
            <button
              onClick={() => onDeleteMessage(message)}
              title="Delete message"
              className={`${css`
                position: absolute;
                top: -0.35rem;
                right: ${message.role === 'user' ? '-0.25rem' : 'auto'};
                left: ${message.role === 'user' ? 'auto' : '-0.25rem'};
                padding: 0;
                border: none;
                background: transparent;
                color: var(--chat-text);
                font-size: 1.1rem;
                line-height: 1;
                opacity: 0.55;
                pointer-events: auto;
                transition:
                  opacity 0.15s ease,
                  transform 0.15s ease,
                  color 0.15s ease;
                transform: translateY(0);
                cursor: pointer;
                z-index: 2;
                &:hover,
                &:focus-visible {
                  opacity: 1;
                  color: ${Color.rose()};
                  transform: translateY(-1px);
                }
              `} build-chat-delete-button`}
            >
              <Icon icon="times-circle" />
            </button>
          ) : null}
          {isNotice ? (
            <NoticeRow content={message.content} />
          ) : (
          <div
            className={css`
              max-width: ${inSheet && message.role === 'assistant'
                ? '100%'
                : '85%'};
              padding: 0.85rem 1.05rem;
              border-radius: 12px;
              background: ${
                message.role === 'user'
                  ? 'var(--build-chat-user-bg)'
                  : 'var(--chat-bg)'
              };
              color: ${
                message.role === 'user'
                  ? 'var(--build-chat-user-text)'
                  : 'var(--chat-text)'
              };
              word-break: break-word;
              font-size: var(--build-workshop-message-font-size);
              line-height: 1.48;
              border: 1px solid
                ${
                  message.role === 'user'
                    ? 'var(--build-chat-user-border)'
                    : 'var(--ui-border)'
                };
            `}
          >
            {message.role === 'assistant' ? (
              <AssistantMessage
                message={message}
                messages={messages}
                generating={generating}
                generatingStatus={generatingStatus}
                statusSteps={isStreamingTarget ? assistantStatusSteps : []}
                runQueue={isStreamingTarget ? runQueue : null}
                onStopGeneration={onStopGeneration}
                currentActivity={isStreamingTarget ? currentActivity : null}
                statusStepEntries={isStreamingTarget ? statusStepEntries : []}
                isOwner={isOwner}
                onFixRuntimeObservationMessage={onFixRuntimeObservationMessage}
                isStreamingTarget={isStreamingTarget}
                readingToolsOutside={inSheet}
              />
            ) : (
              <>
                <AppReferenceChips apps={userMessage?.apps || []} />
                <RichText
                  maxLines={15}
                  readMoreColor="var(--build-chat-user-text)"
                >
                  {userMessage?.text || ''}
                </RichText>
              </>
            )}
          </div>
          )}
          {runMessage && message.role === 'user' ? (
            <RunMessageStatus
              message={runMessage}
              inLine={Boolean(runQueue)}
              switching={runMessageSwitching}
              onSwitch={isOwner && generating ? onSwitchToRunMessage : undefined}
              stopping={runMessageStopping}
              onStop={isOwner && !generating ? onStopRunMessage : undefined}
            />
          ) : null}
          <div
            className={cx(metaClass, metaTucked && tuckedMetaClass)}
          >
            <span
              className={css`
                opacity: 0.5;
                padding: 0 0.5rem;
              `}
            >
              {timeSince(message.createdAt)}
            </span>
            {inSheet &&
            message.role === 'assistant' &&
            !isNotice &&
            !isStreamingTarget &&
            hasMeaningfulAssistantContent ? (
              <ReadingTools
                messageId={message.id}
                text={visibleContent(message)}
              />
            ) : null}
          </div>
        </div>
      ) : (
        <div
          className={css`
            width: 100%;
            display: flex;
            justify-content: ${
              message.role === 'user' ? 'flex-end' : 'flex-start'
            };
          `}
        >
          <div
            className={css`
              width: min(85%, 42rem);
              height: ${Math.max(placeholderHeight, 56)}px;
              border-radius: 12px;
              border: 1px solid var(--ui-border);
              background: linear-gradient(
                90deg,
                rgba(236, 241, 246, 0.8) 0%,
                rgba(247, 249, 252, 0.95) 45%,
                rgba(236, 241, 246, 0.8) 100%
              );
              opacity: 0.72;
            `}
          />
        </div>
      )}
    </div>
  );
}
