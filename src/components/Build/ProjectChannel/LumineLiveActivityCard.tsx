import React, { useEffect, useRef, useState } from 'react';
import { css, keyframes } from '@emotion/css';
import Icon from '~/components/Icon';
import RichText from '~/components/Texts/RichText';
import StreamingThoughtContent from '~/components/StreamingThoughtContent';
import { Color } from '~/constants/css';
import type {
  ProjectChannelLiveRunState,
  ProjectChannelLuminePhase
} from './types';

const PHASES: Array<{ key: ProjectChannelLuminePhase; label: string }> = [
  { key: 'planning', label: 'Planning' },
  { key: 'working', label: 'Working' },
  { key: 'checking', label: 'Checking' },
  { key: 'saving', label: 'Saving' }
];

function resolvePhaseIndex(phase?: string | null): number {
  const normalized = String(phase || '')
    .trim()
    .toLowerCase();
  if (normalized === 'queued') return -1;
  if (normalized === 'saving' || normalized === 'finalizing') return 3;
  if (normalized === 'checking' || normalized === 'validating') return 2;
  if (normalized === 'working' || normalized === 'implementing') return 1;
  return 0;
}

const pulseDot = keyframes`
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.45;
    transform: scale(0.82);
  }
`;

const cardShellClass = css`
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding: 1.15rem 1.35rem;
  border-radius: 16px;
  background: var(--tw-surface, var(--chat-panel-bg, #ffffff));
  border: 1px solid var(--tw-line, var(--ui-border, #dbeafe));
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.05);
  color: var(--chat-text, #0f172a);
  min-width: 0;
  @container (max-width: 340px) {
    padding: 0.95rem 1.05rem;
    gap: 0.75rem;
  }
`;

const statusHeaderRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  min-width: 0;
`;

const statusTitleGroupClass = css`
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-width: 0;
  flex: 1 1 auto;
`;

const pulseIndicatorClass = css`
  width: 9px;
  height: 9px;
  border-radius: 999px;
  flex-shrink: 0;
  animation: ${pulseDot} 1.4s ease-in-out infinite;
`;

const statusTextClass = css`
  font-size: 1.38rem;
  font-weight: 700;
  color: var(--chat-text, #0f172a);
  line-height: 1.35;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const stepCountBadgeClass = css`
  display: inline-flex;
  align-items: center;
  padding: 0.14rem 0.62rem;
  border-radius: 999px;
  background: var(--chat-side-bg, #f1f5f9);
  border: 1px solid var(--tw-line, var(--ui-border, #e2e8f0));
  color: var(--chat-muted-text, #475569);
  font-size: 1.12rem;
  font-weight: 700;
  flex-shrink: 0;
`;

const toggleThoughtBtnClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.32rem 0.78rem;
  border-radius: 999px;
  border: 1px solid var(--tw-line, var(--ui-border, #cbd5e1));
  background: var(--chat-side-bg, #f8fafc);
  color: var(--chat-muted-text, #475569);
  font-size: 1.16rem;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.12s ease, border-color 0.12s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #e2e8f0;
      color: var(--chat-text, #0f172a);
    }
  }
`;

const phaseRailClass = css`
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-wrap: wrap;
  padding: 0.55rem 0.75rem;
  border-radius: 10px;
  background: var(--chat-side-bg, #f8fafc);
  border: 1px solid var(--tw-line, var(--ui-border, #e2e8f0));
  @container (max-width: 340px) {
    gap: 0.25rem;
    padding: 0.45rem 0.55rem;
  }
`;

const phaseNodeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 1.16rem;
  font-weight: 600;
  color: var(--chat-muted-text, #64748b);
  white-space: nowrap;
  &[data-state='done'] {
    color: #15803d;
  }
  &[data-state='active'] {
    color: var(--tw-accent, #2563eb);
    font-weight: 800;
  }
  &[data-state='active'][data-thinking-hard='true'] {
    color: ${Color.orange()};
  }
  @container (max-width: 340px) {
    font-size: 1.05rem;
    gap: 0.2rem;
  }
`;

const phaseArrowClass = css`
  color: var(--tw-line, #cbd5e1);
  font-size: 1.05rem;
  user-select: none;
  @container (max-width: 340px) {
    font-size: 0.95rem;
  }
`;

const cardNoteClass = css`
  font-size: 1.16rem;
  line-height: 1.4;
  color: var(--chat-muted-text, #64748b);
`;

const stepListClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.32rem;
  font-size: 1.24rem;
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
`;

const stepRowClass = css`
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  line-height: 1.45;
  color: var(--chat-muted-text, #64748b);
  word-break: break-word;
  &[data-active='true'] {
    color: var(--chat-text, #0f172a);
    font-weight: 600;
  }
`;

const stepIconSlotClass = css`
  width: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 0.25rem;
`;

const thoughtDrawerWrapClass = css`
  padding: 0.75rem 0.9rem;
  border-radius: 12px;
  background: var(--chat-side-bg, #f8fafc);
  border: 1px solid var(--tw-line, var(--ui-border, #e2e8f0));
`;

const liveReplyWrapClass = css`
  padding-top: 0.45rem;
  border-top: 1px solid var(--tw-line, var(--ui-border, #e2e8f0));
  font-size: 1.48rem;
  line-height: 1.56;
  color: var(--chat-text, #0f172a);
  word-break: break-word;
  overflow-wrap: anywhere;
  min-width: 0;
  max-width: 100%;

  p + p {
    margin-top: 0.7rem;
  }
  ol,
  ul {
    margin: 0.55rem 0;
    padding-left: 2rem;
  }
  li {
    margin: 0.25rem 0;
  }
  code {
    font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
    font-size: 0.9em;
    padding: 0.1rem 0.38rem;
    border-radius: 6px;
    background: rgba(37, 99, 235, 0.09);
    color: #1e3a8a;
  }
  pre {
    margin: 0.7rem 0;
    max-width: 100%;
    overflow-x: auto;
    border-radius: 10px;
  }
  pre code {
    padding: 0;
    background: transparent;
    color: inherit;
  }
`;

const liveReplyChatOverrideClass = css`
  font-size: 1.6rem;
`;

export default function LumineLiveActivityCard({
  liveRun,
  surface = 'studio',
  messageId,
  note = ''
}: {
  liveRun?: ProjectChannelLiveRunState | null;
  surface?: 'chat' | 'studio';
  messageId: number;
  note?: string;
}) {
  const thoughtScrollRef = useRef<HTMLDivElement | null>(null);
  const thoughtContent = String(liveRun?.thoughtContent || '');
  const hasThought = thoughtContent.trim().length > 0;
  const replyPreview = String(liveRun?.replyPreview || '');
  const hasReplyPreview = replyPreview.trim().length > 0;
  const isThinkingHard = Boolean(liveRun?.isThinkingHard);
  const isThoughtComplete = Boolean(liveRun?.isThoughtComplete);
  const steps = Array.isArray(liveRun?.steps) ? liveRun.steps : [];
  const activePhaseIdx = resolvePhaseIndex(liveRun?.phase);

  // Open by default while thinking is streaming; auto-collapse once reply tokens begin
  // (mirroring Zero/Ciel in TextMessage), unless the user explicitly toggles it.
  const [userToggledThought, setUserToggledThought] = useState<boolean | null>(
    null
  );
  const isThoughtOpen =
    userToggledThought !== null
      ? userToggledThought
      : hasThought && !hasReplyPreview;

  // Auto-follow thought scroll while streaming
  useEffect(() => {
    const el = thoughtScrollRef.current;
    if (!el || !isThoughtOpen) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom < 120) {
      el.scrollTop = el.scrollHeight;
    }
  }, [thoughtContent, isThoughtOpen]);

  const statusLabel =
    liveRun?.status ||
    (isThinkingHard ? 'Thinking hard...' : 'Starting Lumine...');
  const accentColor = isThinkingHard
    ? Color.orange()
    : 'var(--tw-accent, #2563eb)';

  return (
    <div
      className={cardShellClass}
      data-testid={`pc-lumine-live-card-${messageId}`}
    >
      <div className={statusHeaderRowClass}>
        <div className={statusTitleGroupClass}>
          <span
            className={pulseIndicatorClass}
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          />
          <span className={statusTextClass} title={statusLabel}>
            {statusLabel}
          </span>
          {steps.length > 0 ? (
            <span className={stepCountBadgeClass}>
              {steps.length} {steps.length === 1 ? 'step' : 'steps'}
            </span>
          ) : null}
        </div>
        {note ? (
          <span className={cardNoteClass} data-testid={`pc-lumine-note-${messageId}`}>
            {note}
          </span>
        ) : null}
        {hasThought ? (
          <button
            type="button"
            className={toggleThoughtBtnClass}
            onClick={() => setUserToggledThought(!isThoughtOpen)}
            data-testid={`pc-lumine-thought-toggle-${messageId}`}
          >
            <Icon icon={isThoughtOpen ? 'chevron-up' : 'chevron-down'} />
            {isThoughtOpen ? 'Hide thinking' : 'Show thinking'}
          </button>
        ) : null}
      </div>

      {/* Deterministic Phase Progress Rail */}
      <div
        className={phaseRailClass}
        aria-label="Lumine progress stages"
        data-testid={`pc-lumine-phase-rail-${messageId}`}
      >
        {PHASES.map((phase, idx) => {
          const state =
            idx < activePhaseIdx
              ? 'done'
              : idx === activePhaseIdx
                ? 'active'
                : 'pending';
          return (
            <React.Fragment key={phase.key}>
              {idx > 0 ? (
                <span className={phaseArrowClass} aria-hidden="true">
                  &rarr;
                </span>
              ) : null}
              <span
                className={phaseNodeClass}
                data-state={state}
                data-thinking-hard={isThinkingHard ? 'true' : 'false'}
              >
                {state === 'done' ? (
                  <Icon icon="check" style={{ fontSize: '1rem' }} />
                ) : state === 'active' ? (
                  <span
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '999px',
                      backgroundColor: accentColor,
                      display: 'inline-block'
                    }}
                    aria-hidden="true"
                  />
                ) : null}
                <span>{phase.label}</span>
              </span>
            </React.Fragment>
          );
        })}
      </div>

      {/* Live Tool Step Checklist */}
      {steps.length > 0 ? (
        <div
          className={stepListClass}
          data-testid={`pc-lumine-step-list-${messageId}`}
        >
          {steps.map((step) => {
            const isActive = step.state === 'active';
            return (
              <div
                key={step.id}
                className={stepRowClass}
                data-active={isActive ? 'true' : 'false'}
              >
                <span className={stepIconSlotClass}>
                  {isActive ? (
                    <span
                      style={{ color: accentColor, fontSize: '0.95rem' }}
                      aria-hidden="true"
                    >
                      &#9679;
                    </span>
                  ) : (
                    <Icon
                      icon="check"
                      style={{ color: Color.green(), fontSize: '1.05rem' }}
                    />
                  )}
                </span>
                <span>{step.label}</span>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Collapsible "Think hard" Reasoning Drawer */}
      {hasThought && isThoughtOpen ? (
        <div
          className={thoughtDrawerWrapClass}
          data-testid={`pc-lumine-thought-drawer-${messageId}`}
        >
          <StreamingThoughtContent
            thoughtContent={thoughtContent}
            scrollRef={thoughtScrollRef}
            isThinkingHard={isThinkingHard}
            status={isThoughtComplete ? 'thinking_complete' : 'thinking'}
            label={isThinkingHard ? 'Thinking Hard...' : 'Thinking...'}
          />
        </div>
      ) : null}

      {/* Live Streaming Reply Text */}
      {hasReplyPreview ? (
        <div
          className={`${liveReplyWrapClass}${
            surface === 'chat' ? ` ${liveReplyChatOverrideClass}` : ''
          }`}
          data-testid={`pc-lumine-live-reply-${messageId}`}
        >
          <RichText
            isAIMessage
            isStreaming
            hideDictation
            contentType="chat"
            contentId={messageId}
            section="main"
            readMoreHeightFixed
            maxLines={5000}
          >
            {replyPreview.trimEnd()}
          </RichText>
        </div>
      ) : null}
    </div>
  );
}
