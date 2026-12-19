import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { createPortal } from 'react-dom';
import { css } from '@emotion/css';
import { useArtifactWorkspacePortalContainer } from '~/components/ArtifactWorkspace';
import Icon from '~/components/Icon';
import { Z_INDEX } from '~/constants/zIndex';
import {
  computeClampedPopoverPosition,
  type ClampedPopoverPosition
} from './lumineSidebarBadgeHelpers';
import type {
  ProjectChannelCliAgent,
  ProjectChannelCliDutySummary
} from './types';

export { computeClampedPopoverPosition };

const AGENT_PRESETS = ['Antigravity', 'Claude Code', 'Codex', 'Gemini CLI'];

const wrapClass = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  min-width: 0;
  max-width: 100%;
`;

const pillBtnClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  height: 3.4rem;
  max-width: 22rem;
  padding: 0 1rem;
  border-radius: 999px;
  border: 1px solid var(--tw-line, var(--ui-border, #cbd5e1));
  background: var(--tw-surface, var(--chat-panel-bg, #ffffff));
  color: var(--chat-text, #0f172a);
  font-size: 1.22rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 0.12s ease,
    border-color 0.12s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      border-color: var(--tw-accent, #2563eb);
      background: var(--chat-side-bg, #f8fafc);
    }
  }
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  @container (max-width: 520px) {
    height: 3.2rem;
    max-width: 11.2rem;
    padding: 0 0.62rem;
    font-size: 1.12rem;
    gap: 0.32rem;
  }
`;

const pillLabelClass = css`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
`;

const statusDotClass = css`
  width: 0.85rem;
  height: 0.85rem;
  border-radius: 999px;
  flex-shrink: 0;
  display: inline-block;
  background: #cbd5e1;
  &[data-online='true'] {
    background: #22c55e;
    box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.18);
  }
`;

const popoverClass = css`
  position: fixed;
  z-index: ${Z_INDEX.popover};
  max-height: min(74vh, 54rem);
  overflow-y: auto;
  box-sizing: border-box;
  background: var(--tw-surface, var(--chat-panel-bg, #ffffff));
  border: 1px solid var(--tw-line, var(--ui-border, #cbd5e1));
  border-radius: 16px;
  box-shadow: 0 14px 36px rgba(15, 23, 42, 0.16);
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 1.05rem;
  color: var(--chat-text, #0f172a);
`;

const popoverHeaderClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
`;

const popoverTitleClass = css`
  font-size: 1.42rem;
  font-weight: 800;
  color: var(--chat-text, #0f172a);
`;

const popoverSubClass = css`
  font-size: 1.18rem;
  color: var(--chat-muted-text, #64748b);
  line-height: 1.35;
`;

const sectionLabelClass = css`
  font-size: 1.12rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: var(--chat-muted-text, #64748b);
  margin-bottom: 0.35rem;
`;

const runnerListClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
`;

const runnerRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  width: 100%;
  padding: 0.85rem 1rem;
  border-radius: 12px;
  border: 1px solid var(--tw-line, var(--ui-border, #e2e8f0));
  background: var(--tw-surface, var(--chat-panel-bg, #ffffff));
  color: var(--chat-text, #0f172a);
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.12s ease,
    border-color 0.12s ease;
  &[data-selected='true'] {
    border-color: var(--tw-accent, #2563eb);
    background: rgba(37, 99, 235, 0.05);
  }
  &[data-readonly='true'] {
    cursor: default;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not([data-readonly='true']):not(:disabled) {
      border-color: var(--tw-accent, #2563eb);
    }
  }
`;

const runnerMainColClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.22rem;
  min-width: 0;
  flex: 1 1 auto;
`;

const runnerTitleLineClass = css`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  font-size: 1.32rem;
  font-weight: 700;
  min-width: 0;
`;

const runnerMetaLineClass = css`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  font-size: 1.15rem;
  color: var(--chat-muted-text, #64748b);
`;

const defaultPillClass = css`
  display: inline-flex;
  align-items: center;
  padding: 0.12rem 0.55rem;
  border-radius: 999px;
  font-size: 1.05rem;
  font-weight: 800;
  background: rgba(37, 99, 235, 0.1);
  color: var(--tw-accent, #1d4ed8);
  flex-shrink: 0;
`;

const agentCardClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding: 0.85rem 0.95rem;
  border-radius: 12px;
  border: 1px solid var(--tw-line, var(--ui-border, #e2e8f0));
  background: var(--chat-side-bg, #f8fafc);
`;

const agentActionBarClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
`;

const smallBtnClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.72rem;
  border-radius: 8px;
  border: 1px solid var(--tw-line, var(--ui-border, #cbd5e1));
  background: var(--tw-surface, var(--chat-panel-bg, #ffffff));
  color: var(--chat-text, #334155);
  font-size: 1.14rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: #f1f5f9;
    }
  }
`;

const dangerSmallBtnClass = css`
  ${smallBtnClass};
  color: #b91c1c;
  border-color: #fecaca;
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: #fef2f2;
    }
  }
`;

const cmdSnippetClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  padding: 0.5rem 0.65rem;
  border-radius: 8px;
  border: 1px solid var(--tw-line, var(--ui-border, #e2e8f0));
  background: var(--tw-surface, #ffffff);
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  font-size: 1.1rem;
  color: var(--chat-text, #1e293b);
  min-width: 0;
  > code {
    flex: 1 1 auto;
    min-width: 0;
    overflow-x: auto;
    white-space: nowrap;
  }
`;

const assignToggleBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  width: 100%;
  padding: 0.78rem 1rem;
  border-radius: 12px;
  border: 1px dashed var(--tw-line, #94a3b8);
  background: var(--tw-surface, #ffffff);
  color: var(--tw-accent, #1d4ed8);
  font-size: 1.26rem;
  font-weight: 700;
  cursor: pointer;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      border-color: var(--tw-accent, #2563eb);
      background: rgba(37, 99, 235, 0.04);
    }
  }
`;

const formBoxClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  padding: 1rem;
  border-radius: 12px;
  border: 1px solid var(--tw-line, var(--ui-border, #cbd5e1));
  background: var(--chat-side-bg, #f8fafc);
`;

const fieldInputClass = css`
  width: 100%;
  padding: 0.65rem 0.85rem;
  border-radius: 10px;
  border: 1px solid var(--tw-line, var(--ui-border, #cbd5e1));
  background: var(--tw-surface, #ffffff);
  color: var(--chat-text, #0f172a);
  font-size: 1.28rem;
  outline: none;
  &:focus {
    border-color: var(--tw-accent, #2563eb);
  }
`;

const presetRowClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
`;

const presetChipClass = css`
  padding: 0.28rem 0.68rem;
  border-radius: 999px;
  border: 1px solid var(--tw-line, #cbd5e1);
  background: var(--tw-surface, #ffffff);
  color: var(--chat-text, #334155);
  font-size: 1.12rem;
  font-weight: 700;
  cursor: pointer;
  &[data-active='true'] {
    border-color: var(--tw-accent, #2563eb);
    background: rgba(37, 99, 235, 0.08);
    color: var(--tw-accent, #1d4ed8);
  }
`;

const primarySubmitBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.65rem 1.1rem;
  border-radius: 10px;
  border: 1px solid var(--tw-accent, #1d4ed8);
  background: var(--tw-accent, #2563eb);
  color: #ffffff;
  font-size: 1.24rem;
  font-weight: 700;
  cursor: pointer;
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

export function buildWatchCommand(buildId: number, agentName: string): string {
  const raw = String(agentName || 'Antigravity');
  const posixSingleQuoted = `'${raw.replace(/'/g, `'\\''`)}'`;
  return `lumine channel watch ${buildId} --agent ${posixSingleQuoted}`;
}

export interface RunnerSelectorTriggerRenderArgs {
  open: boolean;
  toggle: () => void;
  busy: boolean;
  activeDefaultAgent: ProjectChannelCliAgent | null;
}

export default function RunnerSelectorPill({
  buildId,
  cliDuty,
  isFounder,
  canAssignAgent,
  viewerUserId,
  busy = false,
  onSetDefaultRunner,
  onAssignAgent,
  onUpdateAgent,
  onRemoveAgent,
  initialOpen = false,
  renderTrigger
}: {
  buildId: number;
  cliDuty?: ProjectChannelCliDutySummary | null;
  isFounder: boolean;
  canAssignAgent: boolean;
  viewerUserId: number;
  busy?: boolean;
  onSetDefaultRunner?: (defaultCliAgentId: number | null) => Promise<void> | void;
  onAssignAgent?: (input: {
    agentName: string;
    providerLabel?: string;
    dailyTaskLimit?: number | null;
    setAsDefault?: boolean;
  }) => Promise<ProjectChannelCliAgent | null | void> | void;
  onUpdateAgent?: (input: {
    agentId: number;
    isEnabled?: boolean;
    dailyTaskLimit?: number | null;
  }) => Promise<void> | void;
  onRemoveAgent?: (agentId: number) => Promise<void> | void;
  initialOpen?: boolean;
  renderTrigger?: (args: RunnerSelectorTriggerRenderArgs) => React.ReactNode;
}) {
  const [open, setOpen] = useState(initialOpen);
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [agentName, setAgentName] = useState('');
  const [providerLabel, setProviderLabel] = useState('');
  const [dailyLimitText, setDailyLimitText] = useState('');
  const [setAsDefault, setSetAsDefault] = useState(isFounder);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [popoverPos, setPopoverPos] = useState<ClampedPopoverPosition | null>(
    null
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const prevBuildIdRef = useRef(buildId);
  const workspacePortalContainer = useArtifactWorkspacePortalContainer();

  useEffect(() => {
    setSetAsDefault(isFounder);
  }, [isFounder]);

  useEffect(() => {
    if (prevBuildIdRef.current === buildId) return;
    prevBuildIdRef.current = buildId;
    setOpen(initialOpen);
    setShowAssignForm(false);
    setAgentName('');
    setProviderLabel('');
    setDailyLimitText('');
    setFormError('');
    setCopiedKey('');
  }, [buildId, initialOpen]);

  const toggleOpen = useCallback(() => {
    setOpen((prev) => !prev);
  }, []);

  const updatePopoverPosition = useCallback(() => {
    if (typeof window === 'undefined' || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const measuredHeight = popoverRef.current?.offsetHeight || 420;
    const pos = computeClampedPopoverPosition({
      anchorRect: {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
        width: rect.width,
        height: rect.height
      },
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      preferredWidth: 360,
      estimatedHeight: measuredHeight
    });
    setPopoverPos(pos);
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setPopoverPos(null);
      return;
    }
    updatePopoverPosition();
    const rafId =
      typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function'
        ? window.requestAnimationFrame(updatePopoverPosition)
        : 0;
    window.addEventListener('resize', updatePopoverPosition);
    window.addEventListener('scroll', updatePopoverPosition, true);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updatePopoverPosition);
      window.removeEventListener('scroll', updatePopoverPosition, true);
    };
  }, [open, showAssignForm, cliDuty?.agents?.length, updatePopoverPosition]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: PointerEvent) {
      const target = event.target as Node | null;
      if (
        (containerRef.current && target && containerRef.current.contains(target)) ||
        (popoverRef.current && target && popoverRef.current.contains(target))
      ) {
        return;
      }
      setOpen(false);
    }
    function handleEsc(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const agents = useMemo(() => cliDuty?.agents || [], [cliDuty?.agents]);
  const enabledAgents = useMemo(
    () => agents.filter((a) => a.isEnabled),
    [agents]
  );
  const defaultAgentId = cliDuty?.defaultCliAgentId ?? null;
  const activeDefaultAgent = useMemo(
    () => enabledAgents.find((a) => a.id === defaultAgentId) || null,
    [defaultAgentId, enabledAgents]
  );

  async function handleCopy(text: string, key: string) {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? '' : prev));
      }, 1800);
    } catch {
      setCopiedKey('');
    }
  }

  async function handleAssignSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmedName = agentName.trim();
    if (!trimmedName) {
      setFormError('Give your CLI agent a short name (e.g. Antigravity).');
      return;
    }
    let parsedLimit: number | null = null;
    if (dailyLimitText.trim()) {
      const n = Number(dailyLimitText.trim());
      if (!Number.isInteger(n) || n < 1 || n > 500) {
        setFormError('Daily limit must be a whole number between 1 and 500.');
        return;
      }
      parsedLimit = n;
    }
    if (!onAssignAgent) return;
    setSubmitting(true);
    setFormError('');
    try {
      await onAssignAgent({
        agentName: trimmedName,
        providerLabel: providerLabel.trim(),
        dailyTaskLimit: parsedLimit,
        setAsDefault: isFounder ? setAsDefault : false
      });
      setAgentName('');
      setProviderLabel('');
      setDailyLimitText('');
      setShowAssignForm(false);
    } catch (err: any) {
      setFormError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not assign CLI agent.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const pillText = activeDefaultAgent
    ? `${activeDefaultAgent.agentName} (${activeDefaultAgent.ownerUsername})`
    : 'Built-in Lumine';

  if (!isFounder) {
    return null;
  }

  const popoverPortalTarget =
    workspacePortalContainer ||
    (typeof document !== 'undefined' ? document.body : null);

  const popoverContent = open ? (
    <div
      ref={popoverRef}
      className={popoverClass}
      style={
        popoverPos
          ? {
              top: `${popoverPos.top}px`,
              left: `${popoverPos.left}px`,
              width: `${popoverPos.width}px`,
              maxHeight: `${popoverPos.maxHeight}px`
            }
          : {
              top: '12px',
              left: '12px',
              width: 'min(36rem, calc(100vw - 2.4rem))',
              visibility: 'hidden'
            }
      }
      role="dialog"
      aria-label="Lumine Runner Selector"
      data-testid="pc-runner-selector-popover"
    >
          <div className={popoverHeaderClass}>
            <div>
              <div className={popoverTitleClass}>Lumine Runner</div>
              <div className={popoverSubClass}>
                {isFounder
                  ? 'Choose which agent handles Ask Lumine by default.'
                  : 'See who runs Ask Lumine here, or offer your own CLI agent.'}
              </div>
            </div>
          </div>

          <div>
            <div className={sectionLabelClass}>Default Runner</div>
            <div className={runnerListClass}>
              <button
                type="button"
                className={runnerRowClass}
                data-selected={defaultAgentId === null ? 'true' : 'false'}
                data-readonly={!isFounder ? 'true' : 'false'}
                disabled={busy || !isFounder}
                onClick={() => {
                  if (isFounder && defaultAgentId !== null) {
                    void onSetDefaultRunner?.(null);
                  }
                }}
                data-testid="pc-runner-option-builtin"
              >
                <div className={runnerMainColClass}>
                  <div className={runnerTitleLineClass}>
                    <Icon
                      icon="sparkles"
                      style={{ color: 'var(--tw-accent, #2563eb)' }}
                    />
                    <span>Built-in Lumine</span>
                    {defaultAgentId === null ? (
                      <span className={defaultPillClass}>Default</span>
                    ) : null}
                  </div>
                  <div className={runnerMetaLineClass}>
                    <span className={statusDotClass} data-online="true" />
                    <span>Always online · Twinkle Studio AI</span>
                  </div>
                </div>
                {defaultAgentId === null ? (
                  <Icon
                    icon="check"
                    style={{ color: 'var(--tw-accent, #2563eb)' }}
                  />
                ) : null}
              </button>

              {enabledAgents.map((agent) => {
                const isSelected = defaultAgentId === agent.id;
                return (
                  <button
                    key={agent.id}
                    type="button"
                    className={runnerRowClass}
                    data-selected={isSelected ? 'true' : 'false'}
                    data-readonly={!isFounder ? 'true' : 'false'}
                    disabled={busy || !isFounder}
                    onClick={() => {
                      if (isFounder && !isSelected) {
                        void onSetDefaultRunner?.(agent.id);
                      }
                    }}
                    data-testid={`pc-runner-option-agent-${agent.id}`}
                  >
                    <div className={runnerMainColClass}>
                      <div className={runnerTitleLineClass}>
                        <Icon
                          icon="code"
                          style={{ color: 'var(--chat-muted-text, #475569)' }}
                        />
                        <span className={pillLabelClass}>
                          {agent.agentName}
                        </span>
                        {isSelected ? (
                          <span className={defaultPillClass}>Default</span>
                        ) : null}
                      </div>
                      <div className={runnerMetaLineClass}>
                        <span
                          className={statusDotClass}
                          data-online={agent.isOnline ? 'true' : 'false'}
                        />
                        <span>{agent.isOnline ? 'Online' : 'Offline'}</span>
                        <span>&middot; @{agent.ownerUsername}</span>
                        {agent.dailyTaskLimit ? (
                          <span>
                            &middot; {agent.tasksUsedToday || 0}/
                            {agent.dailyTaskLimit} today
                          </span>
                        ) : null}
                      </div>
                    </div>
                    {isSelected ? (
                      <Icon
                        icon="check"
                        style={{ color: 'var(--tw-accent, #2563eb)' }}
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {agents.length > 0 ? (
            <div>
              <div className={sectionLabelClass}>Assigned External Agents</div>
              <div className={runnerListClass}>
                {agents.map((agent) => {
                  const isMine =
                    Number(agent.ownerUserId) === Number(viewerUserId);
                  const canPauseOrRemove = isMine || isFounder;
                  const watchCmd = buildWatchCommand(buildId, agent.agentName);
                  return (
                    <div
                      key={`manage-${agent.id}`}
                      className={agentCardClass}
                      data-testid={`pc-assigned-agent-${agent.id}`}
                    >
                      <div className={agentActionBarClass}>
                        <div className={runnerMainColClass}>
                          <div className={runnerTitleLineClass}>
                            <span
                              className={statusDotClass}
                              data-online={
                                agent.isEnabled && agent.isOnline
                                  ? 'true'
                                  : 'false'
                              }
                            />
                            <span>{agent.agentName}</span>
                            {!agent.isEnabled ? (
                              <span
                                style={{
                                  fontSize: '1.08rem',
                                  color: '#94a3b8',
                                  fontWeight: 700
                                }}
                              >
                                (Paused)
                              </span>
                            ) : null}
                          </div>
                          <div className={runnerMetaLineClass}>
                            <span>by @{agent.ownerUsername}</span>
                            {agent.providerLabel ? (
                              <span>&middot; {agent.providerLabel}</span>
                            ) : null}
                            {agent.dailyTaskLimit ? (
                              <span>
                                &middot; {agent.tasksUsedToday || 0}/
                                {agent.dailyTaskLimit} daily
                              </span>
                            ) : null}
                          </div>
                        </div>
                        {canPauseOrRemove ? (
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            {(isMine || agent.isEnabled) && onUpdateAgent ? (
                              <button
                                type="button"
                                className={smallBtnClass}
                                disabled={busy}
                                onClick={() =>
                                  void onUpdateAgent({
                                    agentId: agent.id,
                                    isEnabled: !agent.isEnabled
                                  })
                                }
                              >
                                {agent.isEnabled ? 'Pause' : 'Resume'}
                              </button>
                            ) : null}
                            {onRemoveAgent ? (
                              <button
                                type="button"
                                className={dangerSmallBtnClass}
                                disabled={busy}
                                onClick={() => void onRemoveAgent(agent.id)}
                                data-testid={`pc-unassign-agent-${agent.id}`}
                              >
                                Unassign
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>

                      {isMine ? (
                        <div className={cmdSnippetClass}>
                          <code style={{ whiteSpace: 'nowrap' }}>
                            {watchCmd}
                          </code>
                          <button
                            type="button"
                            className={smallBtnClass}
                            onClick={() =>
                              void handleCopy(watchCmd, `cmd-${agent.id}`)
                            }
                            data-testid={`pc-copy-watch-cmd-${agent.id}`}
                          >
                            {copiedKey === `cmd-${agent.id}`
                              ? 'Copied!'
                              : 'Copy'}
                          </button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {canAssignAgent && onAssignAgent ? (
            showAssignForm ? (
              <form
                className={formBoxClass}
                onSubmit={handleAssignSubmit}
                data-testid="pc-assign-agent-form"
              >
                <div
                  style={{
                    fontSize: '1.28rem',
                    fontWeight: 800,
                    color: 'var(--chat-text, #0f172a)'
                  }}
                >
                  Assign your CLI agent to this project
                </div>
                <div className={presetRowClass}>
                  {AGENT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={presetChipClass}
                      data-active={agentName === preset ? 'true' : 'false'}
                      onClick={() => setAgentName(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  className={fieldInputClass}
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  placeholder="Agent name (e.g. Antigravity, Claude Code)"
                  maxLength={64}
                  data-testid="pc-assign-agent-name-input"
                />
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 12rem',
                    gap: '0.6rem'
                  }}
                >
                  <input
                    type="text"
                    className={fieldInputClass}
                    value={providerLabel}
                    onChange={(e) => setProviderLabel(e.target.value)}
                    placeholder="Provider label (optional)"
                    maxLength={64}
                  />
                  <input
                    type="number"
                    min={1}
                    max={500}
                    className={fieldInputClass}
                    value={dailyLimitText}
                    onChange={(e) => setDailyLimitText(e.target.value)}
                    placeholder="Daily cap"
                  />
                </div>
                {isFounder ? (
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.55rem',
                      fontSize: '1.22rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={setAsDefault}
                      onChange={(e) => setSetAsDefault(e.target.checked)}
                    />
                    <span>Set as project default runner</span>
                  </label>
                ) : null}
                {formError ? (
                  <div
                    style={{
                      fontSize: '1.18rem',
                      color: '#b91c1c',
                      fontWeight: 600
                    }}
                  >
                    {formError}
                  </div>
                ) : null}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '0.55rem'
                  }}
                >
                  <button
                    type="button"
                    className={smallBtnClass}
                    onClick={() => {
                      setShowAssignForm(false);
                      setFormError('');
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={primarySubmitBtnClass}
                    disabled={submitting}
                    data-testid="pc-assign-agent-submit-btn"
                  >
                    {submitting ? 'Assigning...' : 'Assign Agent'}
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                className={assignToggleBtnClass}
                onClick={() => setShowAssignForm(true)}
                data-testid="pc-assign-my-cli-agent-btn"
              >
                <Icon icon="plus" />
                <span>Assign my CLI agent</span>
              </button>
            )
          ) : null}
        </div>
  ) : null;

  return (
    <div ref={containerRef} className={wrapClass}>
      {renderTrigger ? (
        renderTrigger({
          open,
          toggle: toggleOpen,
          busy,
          activeDefaultAgent
        })
      ) : (
        <button
          type="button"
          className={pillBtnClass}
          aria-expanded={open}
          aria-haspopup="dialog"
          disabled={busy}
          onClick={toggleOpen}
          title={
            activeDefaultAgent
              ? `Default runner: ${activeDefaultAgent.agentName} by @${activeDefaultAgent.ownerUsername} (${activeDefaultAgent.isOnline ? 'Online' : 'Offline'})`
              : 'Default runner: Built-in Lumine'
          }
          data-testid="pc-runner-selector-pill"
        >
          <Icon
            icon="sparkles"
            style={{ color: 'var(--tw-accent, #2563eb)', flexShrink: 0 }}
          />
          <span className={pillLabelClass}>{pillText}</span>
          {activeDefaultAgent ? (
            <span
              className={statusDotClass}
              data-online={activeDefaultAgent.isOnline ? 'true' : 'false'}
              aria-label={activeDefaultAgent.isOnline ? 'Online' : 'Offline'}
            />
          ) : null}
          <Icon
            icon={open ? 'chevron-up' : 'chevron-down'}
            style={{
              fontSize: '1rem',
              color: 'var(--chat-muted-text, #64748b)',
              flexShrink: 0
            }}
          />
        </button>
      )}
      {popoverContent && popoverPortalTarget
        ? createPortal(popoverContent, popoverPortalTarget)
        : popoverContent}
    </div>
  );
}
