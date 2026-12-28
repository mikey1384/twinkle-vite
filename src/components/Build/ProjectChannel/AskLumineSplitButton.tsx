import { agentConnectionLabel, agentQueueHint } from './agentSetup';
import { buildBuiltInAskPayerChoices } from './studioAiOfferHelpers';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { askLumineBtnClass, projectActionTouchTarget } from './styles';
import type {
  AskLumineTargetOptions,
  ProjectChannelCliDutySummary,
  TeamBatteryOffersViewerPayload
} from './types';

const splitWrapClass = css`
  position: relative;
  display: inline-flex;
  align-items: stretch;
`;

const splitMainBtnClass = css`
  ${askLumineBtnClass};
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
  border-right: 0;
`;

const splitChevronBtnClass = css`
  ${projectActionTouchTarget};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 0.72rem;
  border-radius: 0 10px 10px 0;
  border: 1px solid var(--tw-accent-border, #bfdbfe);
  background: var(--tw-accent-tint, #eaf3fe);
  color: var(--tw-accent-ink, #418ceb);
  font-size: 1.05rem;
  cursor: pointer;
  transition: background-color 0.12s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: var(--tw-accent-tint-hover, #dbeafe);
    }
  }
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

const menuClass = css`
  position: absolute;
  top: calc(100% + 0.45rem);
  left: 0;
  z-index: 90;
  width: max-content;
  min-width: min(22rem, calc(100vw - 2.4rem));
  max-width: min(28rem, calc(100vw - 2.4rem));
  padding: 0.55rem;
  border-radius: 12px;
  border: 1px solid var(--tw-line, var(--ui-border, #cbd5e1));
  background: var(--tw-surface, var(--chat-panel-bg, #ffffff));
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.15);
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
`;

const menuHeaderClass = css`
  padding: 0.3rem 0.65rem;
  font-size: 1.08rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: var(--chat-muted-text, #64748b);
`;

const menuItemClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  width: 100%;
  padding: 0.6rem 0.75rem;
  border-radius: 8px;
  border: 0;
  background: transparent;
  color: var(--chat-text, #0f172a);
  font-size: 1.22rem;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--chat-side-bg, #f1f5f9);
    }
  }
  @media (pointer: coarse), (max-width: 520px) {
    min-height: 44px;
  }
`;

const menuItemSubtitleClass = css`
  font-size: 1.08rem;
  color: var(--chat-muted-text, #64748b);
  font-weight: 500;
`;

const dotClass = css`
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 999px;
  background: #cbd5e1;
  flex-shrink: 0;
  &[data-online='true'] {
    background: #22c55e;
  }
`;

const defaultTagClass = css`
  font-size: 1.02rem;
  font-weight: 800;
  color: var(--tw-accent, #2563eb);
  flex-shrink: 0;
`;

const addedToRequestClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.3rem;
  font-weight: 700;
  color: #15803d;
`;

export default function AskLumineSplitButton({
  messageId,
  cliDuty,
  batteryOffers,
  isFounder = true,
  activeSubchannelId = 0,
  viewerUserId = 0,
  ownerUserId = 0,
  askQueue,
  busy = false,
  requested = false,
  disabled = false,
  testIdPrefix = 'ask-lumine-btn',
  onAskLumine
}: {
  messageId: number;
  cliDuty?: ProjectChannelCliDutySummary | null;
  batteryOffers?: TeamBatteryOffersViewerPayload | null;
  isFounder?: boolean;
  activeSubchannelId?: number;
  viewerUserId?: number;
  ownerUserId?: number;
  askQueue?: import('./askQueue').AskQueue;
  busy?: boolean;
  // This message already has its one answer, or it is on the way.
  requested?: boolean;
  disabled?: boolean;
  testIdPrefix?: string;
  onAskLumine: (messageId: number, target?: AskLumineTargetOptions) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties | undefined>(
    undefined
  );
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!menuOpen || typeof window === 'undefined' || !wrapRef.current) {
      setMenuStyle(undefined);
      return;
    }
    function updateMenuPosition() {
      if (!wrapRef.current) return;
      const wrapRect = wrapRef.current.getBoundingClientRect();
      const viewportW = Math.max(320, window.innerWidth || 320);
      const viewportH = Math.max(320, window.innerHeight || 320);
      const margin = 12;
      const measuredW = menuRef.current?.offsetWidth || Math.min(260, viewportW - margin * 2);
      const measuredH = menuRef.current?.offsetHeight || 220;
      const maxWidth = Math.max(180, Math.min(280, viewportW - margin * 2));
      const effectiveW = Math.min(measuredW, maxWidth);

      const minLeft = margin - wrapRect.left;
      const maxLeft = viewportW - margin - effectiveW - wrapRect.left;
      const clampedLeft = Math.round(Math.max(minLeft, Math.min(0, maxLeft)));

      const spaceBelow = viewportH - wrapRect.bottom - 12;
      const spaceAbove = wrapRect.top - 12;
      const openAbove = spaceBelow < measuredH && spaceAbove > spaceBelow;

      setMenuStyle({
        left: `${clampedLeft}px`,
        maxWidth: `${maxWidth}px`,
        ...(openAbove
          ? { top: 'auto', bottom: 'calc(100% + 0.45rem)' }
          : { top: 'calc(100% + 0.45rem)', bottom: 'auto' })
      });
    }
    updateMenuPosition();
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);
    return () => {
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutside(event: PointerEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleEsc(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const enabledAgents = useMemo(
    () => (cliDuty?.agents || []).filter((a) => a.isEnabled),
    [cliDuty?.agents]
  );
  const defaultAgentId = cliDuty?.defaultCliAgentId ?? null;
  const activeDefaultAgent = useMemo(
    () => enabledAgents.find((a) => a.id === defaultAgentId) || null,
    [defaultAgentId, enabledAgents]
  );

  const payerChoices = useMemo(
    () =>
      buildBuiltInAskPayerChoices({
        batteryOffers,
        isFounder,
        activeSubchannelId,
        viewerUserId,
        ownerUserId
      }),
    [batteryOffers, isFounder, activeSubchannelId, viewerUserId, ownerUserId]
  );

  const queueAgent = askQueue?.agent;
  const alreadyRequested = requested || askQueue?.sourceIds.has(messageId);
  const hasSplit = enabledAgents.length > 0 || payerChoices.length > 0;
  const mainTitle = activeDefaultAgent
    ? `Ask ${activeDefaultAgent.agentName} (@${activeDefaultAgent.ownerUsername}) · ${agentConnectionLabel(activeDefaultAgent)}`
    : 'Ask Built-in Lumine';

  const showsSplit = hasSplit && !queueAgent && !requested;
  // Nothing in the menu can be picked now, and it would come back by itself.
  if (menuOpen && (!showsSplit || busy || disabled)) setMenuOpen(false);

  if (askQueue?.addedIds?.has(messageId)) {
    return (
      <span
        className={addedToRequestClass}
        data-testid={`${testIdPrefix}-added-${messageId}`}
      >
        <Icon icon="check" />
        Added to the current request
      </span>
    );
  }

  if (!showsSplit) {
    return (
      <button
        type="button"
        className={askLumineBtnClass}
        disabled={busy || requested || (queueAgent ? alreadyRequested : disabled)}
        onClick={() =>
          onAskLumine(
            messageId,
            queueAgent
              ? { targetRunner: 'cli', targetAgentId: queueAgent.id, queueDraft: true }
              : undefined
          )
        }
        title={queueAgent ? 'Replies and draft changes only. Review before publishing.' : mainTitle}
        data-testid={`${testIdPrefix}-${messageId}`}
      >
        <Icon icon="sparkles" />
        {queueAgent
          ? busy ? 'Queuing...' : alreadyRequested ? 'Already requested' : `Queue for ${queueAgent.agentName}`
          : busy ? 'Asking Lumine...' : requested ? 'Already requested' : 'Ask Lumine'}
      </button>
    );
  }

  return (
    <div ref={wrapRef} className={splitWrapClass}>
      <button
        type="button"
        className={splitMainBtnClass}
        disabled={busy || disabled}
        onClick={() => {
          setMenuOpen(false);
          onAskLumine(messageId);
        }}
        title={mainTitle}
        data-testid={`${testIdPrefix}-${messageId}`}
      >
        <Icon icon="sparkles" />
        {busy ? 'Asking Lumine...' : 'Ask Lumine'}
      </button>
      <button
        type="button"
        className={splitChevronBtnClass}
        disabled={busy || disabled}
        aria-label="Choose who handles this message"
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        onClick={() => setMenuOpen((prev) => !prev)}
        data-testid={`${testIdPrefix}-chevron-${messageId}`}
      >
        <Icon icon="chevron-down" />
      </button>

      {menuOpen ? (
        <div
          ref={menuRef}
          className={menuClass}
          style={menuStyle}
          role="menu"
          data-testid={`${testIdPrefix}-menu-${messageId}`}
        >
          <div className={menuHeaderClass}>Run this message with</div>
          {activeDefaultAgent && !activeDefaultAgent.isOnline && (
            <div style={{ padding: '0.3rem 0.65rem', fontSize: '1.15rem' }}>
              {agentQueueHint(activeDefaultAgent)} Choose Built-in Lumine to
              start now.
            </div>
          )}
          {payerChoices.length > 0 ? (
            <>
              <div className={menuHeaderClass}>Built-in Lumine · Choose battery</div>
              {payerChoices.map((choice) => (
                <button
                  key={choice.key}
                  type="button"
                  role="menuitem"
                  className={menuItemClass}
                  disabled={busy || disabled || choice.disabled}
                  onClick={() => {
                    setMenuOpen(false);
                    onAskLumine(messageId, {
                      targetRunner: 'builtin',
                      batteryOfferId: choice.batteryOfferId
                    });
                  }}
                  data-testid={
                    choice.batteryOfferId
                      ? `${testIdPrefix}-pick-battery-${choice.batteryOfferId}-${messageId}`
                      : `${testIdPrefix}-pick-builtin-${messageId}`
                  }
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: '0.15rem',
                      minWidth: 0
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem'
                      }}
                    >
                      <Icon
                        icon="sparkles"
                        style={{ color: 'var(--tw-accent, #2563eb)' }}
                      />
                      <span>{choice.label}</span>
                    </span>
                    <span className={menuItemSubtitleClass}>
                      {choice.subtitle}
                    </span>
                  </span>
                </button>
              ))}
            </>
          ) : (
            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              disabled={busy || disabled}
              onClick={() => {
                setMenuOpen(false);
                onAskLumine(messageId, { targetRunner: 'builtin' });
              }}
              data-testid={`${testIdPrefix}-pick-builtin-${messageId}`}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.55rem',
                  minWidth: 0
                }}
              >
                <Icon
                  icon="sparkles"
                  style={{ color: 'var(--tw-accent, #2563eb)' }}
                />
                <span>Built-in Lumine</span>
              </span>
              {defaultAgentId === null ? (
                <span className={defaultTagClass}>Default</span>
              ) : null}
            </button>
          )}
          {enabledAgents.map((agent) => (
            <button
              key={agent.id}
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => {
                setMenuOpen(false);
                onAskLumine(messageId, {
                  targetRunner: 'cli',
                  targetAgentId: agent.id
                });
              }}
              data-testid={`${testIdPrefix}-pick-agent-${agent.id}-${messageId}`}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.55rem',
                  minWidth: 0,
                  overflow: 'hidden'
                }}
              >
                <span
                  className={dotClass}
                  data-online={agent.isOnline ? 'true' : 'false'}
                />
                <span
                  style={{
                    display: 'inline-flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: '0.15rem',
                    minWidth: 0,
                    overflowWrap: 'anywhere'
                  }}
                >
                  <span>
                    {agent.agentName} ({agent.ownerUsername})
                  </span>
                  <span className={menuItemSubtitleClass}>
                    {agentConnectionLabel(agent)}
                  </span>
                </span>
              </span>
              {defaultAgentId === agent.id ? (
                <span className={defaultTagClass}>Default</span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
