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
import {
  agentConnectionLabel,
  agentQueueHint,
  buildAgentSetup,
  CLAUDE_PRESET,
  CODEX_PRESET
} from './agentSetup';
import Button from '~/components/Button';
import Input from '~/components/Texts/Input';
import SwitchButton from '~/components/Buttons/SwitchButton';
import Icon from '~/components/Icon';
import { Z_INDEX } from '~/constants/zIndex';
import {
  computeClampedPopoverPosition,
  type ClampedPopoverPosition
} from './lumineSidebarBadgeHelpers';
import BatteryOfferSection from './BatteryOfferSection';
import type {
  ProjectChannelCliAgent,
  ProjectChannelCliDutySummary,
  TeamBatteryOffersViewerPayload
} from './types';

export { computeClampedPopoverPosition };

const CUSTOM_NAME = 'Use a custom name';
const AGENT_PRESETS = [
  'Antigravity',
  CLAUDE_PRESET,
  CODEX_PRESET,
  'Gemini CLI',
  CUSTOM_NAME
];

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
  @media (pointer: coarse) {
    min-height: 44px;
    height: auto;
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
  @media (pointer: coarse), (max-width: 767px) {
    &[data-personal-branch] button {
      min-height: 44px;
    }
  }
  max-height: min(74vh, 54rem);
  overflow-y: auto;
  box-sizing: border-box;
  background: var(--tw-surface, var(--chat-panel-bg, #ffffff));
  border: 1px solid var(--tw-line, var(--ui-border, #cbd5e1));
  border-radius: var(--tw-radius-md, 12px);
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
  overflow-wrap: anywhere;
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
  @media (pointer: coarse), (max-width: 767px) {
    min-height: 44px;
    padding: 0.55rem 0.9rem;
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

const formBoxClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  padding: 1rem;
  border-radius: 12px;
  border: 1px solid var(--tw-line, var(--ui-border, #cbd5e1));
  background: var(--chat-side-bg, #f8fafc);
`;

const fieldClass = css`
  display: grid;
  gap: 0.4rem;
  margin-top: 0.65rem;
  font-size: 1.2rem;
  font-weight: 600;
  input {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
  }
`;

const advancedSummaryClass = css`
  cursor: pointer;
  @media (pointer: coarse), (max-width: 767px) {
    display: list-item;
    list-style-position: inside;
    line-height: 44px;
  }
`;

const presetRowClass = css`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.55rem;
  button:last-child {
    grid-column: 1 / -1;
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
  color: var(--tw-accent-fg, #ffffff);
  font-size: 1.24rem;
  font-weight: 700;
  cursor: pointer;
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

export interface RunnerSelectorTriggerRenderArgs {
  open: boolean;
  toggle: () => void;
  busy: boolean;
  activeDefaultAgent: ProjectChannelCliAgent | null;
}

export default function RunnerSelectorPill({
  buildId,
  buildTitle = 'this project',
  ownerUserId = 0,
  ownerUsername = 'owner',
  activeSubchannelId = 0,
  isPersonalBranch = false,
  branchAgentsFailed,
  refreshBranchAgents,
  activeRoomLabel = 'Main',
  cliDuty,
  batteryOffers,
  isFounder,
  canAssignAgent,
  loadMyAgents,
  onLoadBatteryOffers,
  onCreateBatteryOffer,
  onRevokeBatteryOffer,
  onOpenCliGuide,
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
  buildTitle?: string;
  ownerUserId?: number;
  ownerUsername?: string;
  activeSubchannelId?: number;
  isPersonalBranch?: boolean;
  branchAgentsFailed?: boolean;
  refreshBranchAgents?: () => void;
  activeRoomLabel?: string;
  cliDuty?: ProjectChannelCliDutySummary | null;
  batteryOffers?: TeamBatteryOffersViewerPayload | null;
  isFounder: boolean;
  canAssignAgent: boolean;
  loadMyAgents?: (input: { buildId: number }) => Promise<ProjectChannelCliDutySummary>;
  onLoadBatteryOffers?: () => Promise<TeamBatteryOffersViewerPayload | null> | void;
  onCreateBatteryOffer?: (input: {
    capEnergyUnits: number;
    percent: number;
  }) => Promise<void> | void;
  onRevokeBatteryOffer?: (offerId: number) => Promise<void> | void;
  onOpenCliGuide?: (agentLabel?: string | null) => void;
  viewerUserId: number;
  busy?: boolean;
  onSetDefaultRunner?: (
    defaultCliAgentId: number | null
  ) => Promise<void> | void;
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
  const [choice, setChoice] = useState('');
  const [customName, setCustomName] = useState('');
  const agentName = choice === CUSTOM_NAME ? customName : choice;
  const advancedRef = useRef<HTMLDetailsElement>(null);
  const assigningRef = useRef(false);
  const [providerLabel, setProviderLabel] = useState('');
  const [dailyLimitText, setDailyLimitText] = useState('');
  const [setAsDefault, setSetAsDefault] = useState(isFounder);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [manualCopy, setManualCopy] = useState('');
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
  }, [isFounder, buildId]);

  useEffect(() => {
    if (prevBuildIdRef.current === buildId) return;
    prevBuildIdRef.current = buildId;
    setOpen(initialOpen);
    setShowAssignForm(false);
    setChoice('');
    setCustomName('');
    setProviderLabel('');
    setDailyLimitText('');
    setFormError('');
    setCopiedKey('');
    setManualCopy('');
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
      typeof window !== 'undefined' &&
      typeof window.requestAnimationFrame === 'function'
        ? window.requestAnimationFrame(updatePopoverPosition)
        : 0;
    const observer =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(updatePopoverPosition)
        : null;
    if (popoverRef.current) observer?.observe(popoverRef.current);
    window.addEventListener('resize', updatePopoverPosition);
    window.addEventListener('scroll', updatePopoverPosition, true);
    return () => {
      observer?.disconnect();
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
        (containerRef.current &&
          target &&
          containerRef.current.contains(target)) ||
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

  // Non-founders receive no project CLI roster in the channel bootstrap.
  // Fetch only their own assignments on demand and discard stale responses.
  const branchNotice = activeSubchannelId > 0 && !isPersonalBranch;
  const canOffer = Boolean(
    canAssignAgent && loadMyAgents && onAssignAgent && viewerUserId > 0
  );
  const [mine, setMine] = useState<ProjectChannelCliAgent[]>([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!open || busy || Number(activeSubchannelId || 0) > 0) return;
    if (onLoadBatteryOffers) {
      void onLoadBatteryOffers();
    }
    if (isFounder || !canOffer || !loadMyAgents) return;
    const load = loadMyAgents;
    let current = true;
    let generation = 0;
    async function refresh() {
      const request = ++generation;
      try {
        const result = await load({ buildId });
        if (!current || request !== generation) return;
        if (!Array.isArray(result?.agents)) throw new Error();
        setMine(result.agents.filter((a) => a.ownerUserId === viewerUserId));
        setLoadError(false);
      } catch {
        if (!current || request !== generation) return;
        setMine([]);
        setLoadError(true);
      }
    }
    void refresh();
    window.addEventListener('focus', refresh);
    return () => {
      current = false;
      window.removeEventListener('focus', refresh);
    };
  }, [
    buildId,
    viewerUserId,
    isFounder,
    canOffer,
    loadMyAgents,
    onLoadBatteryOffers,
    activeSubchannelId,
    open,
    busy
  ]);

  const agents = useMemo(
    () => (isFounder || isPersonalBranch ? cliDuty?.agents || [] : mine),
    [isFounder, isPersonalBranch, cliDuty?.agents, mine]
  );
  const enabledAgents = useMemo(
    () => agents.filter((a) => a.isEnabled),
    [agents]
  );
  const defaultAgentId = isFounder ? cliDuty?.defaultCliAgentId ?? null : null;
  const activeDefaultAgent = useMemo(
    () => enabledAgents.find((a) => a.id === defaultAgentId) || null,
    [defaultAgentId, enabledAgents]
  );

  async function handleCopy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setManualCopy('');
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? '' : prev));
      }, 1800);
    } catch {
      setManualCopy(key);
      setCopiedKey('');
    }
  }

  async function handleAssignSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmedName = agentName.trim();
    if (!trimmedName || busy || assigningRef.current || !onAssignAgent) return;
    let parsedLimit: number | null = null;
    if (dailyLimitText.trim()) {
      const n = Number(dailyLimitText.trim());
      if (!/^\d+$/.test(dailyLimitText.trim()) || n < 1 || n > 500) {
        if (advancedRef.current) advancedRef.current.open = true;
        setFormError('Daily limit must be a whole number between 1 and 500.');
        return;
      }
      parsedLimit = n;
    }
    assigningRef.current = true;
    setSubmitting(true);
    setFormError('');
    try {
      await onAssignAgent({
        agentName: trimmedName,
        providerLabel: providerLabel.trim(),
        dailyTaskLimit: parsedLimit,
        setAsDefault: isFounder ? setAsDefault : false
      });
      setChoice('');
      setCustomName('');
      setSetAsDefault(isFounder);
      setProviderLabel('');
      setDailyLimitText('');
      setShowAssignForm(false);
    } catch (err: any) {
      setFormError(
        err?.response?.data?.error || err?.message || 'Could not add this AI.'
      );
    } finally {
      assigningRef.current = false;
      setSubmitting(false);
    }
  }

  const pillText = activeDefaultAgent
    ? `${activeDefaultAgent.agentName} (${activeDefaultAgent.ownerUsername})`
    : 'Built-in Lumine';

  if (!isFounder && !isPersonalBranch && !branchNotice && !canOffer) {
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
      aria-label="Choose who helps you build"
      data-personal-branch={isPersonalBranch || undefined}
      data-testid="pc-runner-selector-popover"
    >
      <div className={popoverHeaderClass}>
        <div>
          <div className={popoverTitleClass}>
            {isPersonalBranch
              ? 'AI for your branch'
              : branchNotice
                ? 'Team offers'
                : isFounder ? 'Who helps you build?' : 'Offer help to your team'}
          </div>
          <div className={popoverSubClass}>
            {isPersonalBranch
              ? 'Use your own CLI subscription to edit this draft. Turn on Ask Lumine, then choose your AI for each message. Main stays unchanged.'
              : branchNotice
                ? `You’re viewing ${activeRoomLabel}. Offers apply to the project owner on Main only.`
                : isFounder
                  ? 'Choose a default helper for Main. Pick a teammate battery offer separately per built-in Ask.'
                  : `Help @${ownerUsername} build ${buildTitle} on Main. Offered CLI helpers are draft-only and never publish.`}
          </div>
        </div>
      </div>

      {branchNotice ? (
        <div
          className={popoverSubClass}
          data-testid="pc-branch-offers-excluded-note"
        >
          Switch back to Main to offer or manage project CLI helpers and daily
          AI Energy offers.
        </div>
      ) : (
        <>
          {isPersonalBranch && (branchAgentsFailed || !cliDuty) ? (
            branchAgentsFailed ? (
              <div role="alert" className={popoverSubClass}>
                Couldn’t refresh your CLI agents.{' '}
                <button type="button" className={smallBtnClass} onClick={refreshBranchAgents}>
                  Try again
                </button>
              </div>
            ) : <div role="status" className={popoverSubClass}>Loading your CLI agents…</div>
          ) : null}
          {!isFounder && !isPersonalBranch ? (
            <BatteryOfferSection
              isFounder={false}
              viewerUserId={viewerUserId}
              ownerUserId={ownerUserId}
              ownerUsername={ownerUsername}
              buildTitle={buildTitle}
              activeSubchannelId={activeSubchannelId}
              batteryOffers={batteryOffers}
              busy={busy}
              onCreateOffer={onCreateBatteryOffer}
              onRevokeOffer={onRevokeBatteryOffer}
            />
          ) : null}

          {!isFounder && !isPersonalBranch && onOpenCliGuide ? (
            <button
              type="button"
              className={smallBtnClass}
              onClick={() => {
                setOpen(false);
                onOpenCliGuide(null);
              }}
            >
              How Lumine CLI works
            </button>
          ) : null}
          {!isFounder && !isPersonalBranch && loadError ? (
            <div role="alert">Could not load your agents. Reopen to try again.</div>
          ) : null}

          {isFounder ? (
            <div>
              <div className={sectionLabelClass}>Default helper</div>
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
                          <span className={pillLabelClass}>{agent.agentName}</span>
                          {isSelected ? (
                            <span className={defaultPillClass}>Default</span>
                          ) : null}
                        </div>
                        <div className={runnerMetaLineClass}>
                          <span
                            className={statusDotClass}
                            data-online={agent.isOnline ? 'true' : 'false'}
                          />
                          <span>{agentConnectionLabel(agent)}</span>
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
          ) : null}

          {agents.length > 0 ? (
            <div>
              <div className={sectionLabelClass}>
                {isFounder ? 'Project agents' : 'Your CLI agents'}
              </div>
              <div className={runnerListClass}>
                {agents.map((agent) => {
                  const isMine = Number(agent.ownerUserId) === Number(viewerUserId);
                  const canPauseOrRemove = isMine || isFounder;
                  const setup = isMine
                    ? buildAgentSetup(
                        buildId, agent.id, agent.agentName,
                        isPersonalBranch ? 'branch' : isFounder ? 'owner' : 'offered'
                      )
                    : null;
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
                            agent.isEnabled && agent.isOnline ? 'true' : 'false'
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
                      <div style={{ display: 'flex', gap: '0.8rem' }}>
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

                  {setup ? (
                    <>
                      <div className={popoverSubClass}>
                        {!agent.isEnabled
                          ? 'Tap Resume to connect again.'
                          : agent.isOnline
                            ? 'Automatic pickup is connected.'
                            : agentQueueHint(agent)}
                        {agent.isEnabled && !agent.isOnline && (
                          <div>
                            {setup.automaticName
                              ? isPersonalBranch
                                ? `Paste into ${setup.automaticName} on your computer and keep it running. It uses your subscription and can only edit this branch draft.`
                                : setup.draftOnly
                                ? `Paste into ${setup.automaticName} on your computer and keep it running. Draft-only offered-helper mode: it edits Main drafts when the project owner asks and never publishes.`
                                : `Paste into ${setup.automaticName} on your computer and keep it running. It can pick up your queued requests, reply and edit drafts using your plan. It publishes only when you ask directly.`
                              : 'Paste the prompt into your coding AI on your computer to set up automatic pickup if supported.'}
                          </div>
                        )}
                      </div>
                      {agent.isEnabled ? (
                        <button
                          type="button"
                          className={primarySubmitBtnClass}
                          style={{ width: '100%', minHeight: '4.4rem' }}
                          onClick={() =>
                            void handleCopy(setup.prompt, `prompt-${agent.id}`)
                          }
                          data-testid={`pc-copy-setup-prompt-${agent.id}`}
                        >
                          <span aria-live="polite">
                            {copiedKey === `prompt-${agent.id}`
                              ? 'Copied! Paste into your AI'
                              : 'Copy setup prompt'}
                          </span>
                        </button>
                      ) : null}
                      {agent.isEnabled &&
                      manualCopy === `prompt-${agent.id}` ? (
                        <label className={popoverSubClass}>
                          Select and copy the prompt here.
                          <textarea
                            readOnly
                            rows={5}
                            style={{ width: '100%' }}
                            onFocus={(event) => event.currentTarget.select()}
                            value={setup.prompt}
                          />
                        </label>
                      ) : null}
                      <details className={popoverSubClass}>
                        <summary className={advancedSummaryClass}>
                          Advanced
                        </summary>
                        <p>
                          {setup.automaticName
                            ? 'Start automatic pickup in a new, empty folder. Press Ctrl+C to stop.'
                            : 'Listen for requests in a terminal. Claim them manually.'}
                        </p>
                        <div className={cmdSnippetClass}>
                          <code>{setup.watch}</code>
                          <button
                            type="button"
                            className={smallBtnClass}
                            onClick={() =>
                              void handleCopy(setup.watch, `cmd-${agent.id}`)
                            }
                            data-testid={`pc-copy-watch-cmd-${agent.id}`}
                          >
                            {copiedKey === `cmd-${agent.id}`
                              ? 'Copied!'
                              : 'Copy'}
                          </button>
                        </div>
                        {manualCopy === `cmd-${agent.id}` ? (
                          <span role="status">
                            Select and copy the command above.
                          </span>
                        ) : null}
                      </details>
                    </>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {canAssignAgent && onAssignAgent && (!isPersonalBranch || cliDuty) ? (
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
              Which AI do you use on your computer?
            </div>
            <div
              className={presetRowClass}
              role="group"
              aria-label="Choose an AI"
            >
              {AGENT_PRESETS.map((preset) => (
                <Button
                  key={preset}
                  type="button"
                  size="sm"
                  color="logoBlue"
                  variant={choice === preset ? 'solid' : 'outline'}
                  aria-pressed={choice === preset}
                  disabled={submitting}
                  style={{ paddingInline: '.35rem' }}
                  onClick={() => {
                    setChoice(preset);
                    setFormError('');
                  }}
                >
                  {preset}
                </Button>
              ))}
            </div>
            {choice === CUSTOM_NAME && (
              <label className={fieldClass}>
                AI name
                <Input
                  autoFocus
                  value={customName}
                  onChange={(value) => {
                    setCustomName(value);
                    setFormError('');
                  }}
                  disabled={submitting}
                  maxLength={64}
                  data-testid="pc-assign-agent-name-input"
                />
              </label>
            )}
            {!isFounder && !isPersonalBranch && (choice === CODEX_PRESET || choice === CLAUDE_PRESET) && (
              <div className={popoverSubClass}>
                Offered {choice} runs in draft-only mode (--offered-helper). It can
                edit Main drafts when the owner asks and never publishes.
              </div>
            )}
            {isFounder && (
              <SwitchButton
                small
                checked={setAsDefault}
                disabled={submitting}
                label="Use this AI by default for Ask Lumine"
                labelStyle={{ fontSize: '1.2rem', fontWeight: 600 }}
                onChange={() => setSetAsDefault((current) => !current)}
              />
            )}
            <details ref={advancedRef}>
              <summary
                className={advancedSummaryClass}
                style={{ fontSize: '1.25rem' }}
              >
                Advanced
              </summary>
              <label className={fieldClass}>
                Provider (optional)
                <Input
                  value={providerLabel}
                  disabled={submitting}
                  maxLength={64}
                  onChange={(value) => {
                    setProviderLabel(value);
                    setFormError('');
                  }}
                />
              </label>
              <label className={fieldClass}>
                Daily request limit (optional)
                <Input
                  inputMode="numeric"
                  placeholder="1–500"
                  value={dailyLimitText}
                  disabled={submitting}
                  onChange={(value) => {
                    setDailyLimitText(value);
                    setFormError('');
                  }}
                />
              </label>
            </details>
            {formError && (
              <div
                role="alert"
                style={{
                  color: '#b91c1c',
                  fontWeight: 600,
                  fontSize: '1.18rem'
                }}
              >
                {formError}
              </div>
            )}
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '0.55rem',
                flexWrap: 'wrap'
              }}
            >
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={submitting}
                onClick={() => {
                  setShowAssignForm(false);
                  setFormError('');
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                color="logoBlue"
                disabled={!agentName.trim() || submitting || busy}
                buttonRef={(node) => {
                  if (node) node.dataset.testid = 'pc-assign-agent-submit-btn';
                }}
              >
                {submitting ? 'Adding…' : 'Add and show setup'}
              </Button>
            </div>
          </form>
        ) : (
          <Button
            type="button"
            variant="outline"
            color="logoBlue"
            icon="plus"
            stretch
            onClick={() => setShowAssignForm(true)}
            buttonRef={(node) => {
              if (node) node.dataset.testid = 'pc-assign-my-cli-agent-btn';
            }}
          >
            {isFounder || isPersonalBranch ? 'Connect my AI' : 'Offer my CLI agent'}
          </Button>
        )
      ) : null}

      {isFounder ? (
        <BatteryOfferSection
          isFounder
          viewerUserId={viewerUserId}
          ownerUserId={ownerUserId}
          ownerUsername={ownerUsername}
          buildTitle={buildTitle}
          activeSubchannelId={activeSubchannelId}
          batteryOffers={batteryOffers}
          busy={busy}
          onRevokeOffer={onRevokeBatteryOffer}
        />
      ) : null}
        </>
      )}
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
              ? `Default runner: ${activeDefaultAgent.agentName} by @${activeDefaultAgent.ownerUsername} (${agentConnectionLabel(activeDefaultAgent)})`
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
              aria-label={agentConnectionLabel(activeDefaultAgent)}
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
