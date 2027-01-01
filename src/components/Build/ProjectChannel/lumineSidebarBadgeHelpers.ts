import { personalBranchBuildId, personalBranchDuty } from './branchCli';
import { agentConnectionLabel } from './agentSetup';
import type {
  ProjectChannelCliAgent,
  ProjectChannelCliDutySummary,
  ProjectChannelSidebarSummary,
  ProjectChannelState
} from './types';

export interface PopoverAnchorRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

export interface ClampedPopoverPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
}

export function computeClampedPopoverPosition({
  anchorRect,
  viewportWidth,
  viewportHeight,
  preferredWidth = 360,
  estimatedHeight = 420,
  gap = 8,
  margin = 12
}: {
  anchorRect: PopoverAnchorRect;
  viewportWidth: number;
  viewportHeight: number;
  preferredWidth?: number;
  estimatedHeight?: number;
  gap?: number;
  margin?: number;
}): ClampedPopoverPosition {
  const safeViewportW = Math.max(320, Number(viewportWidth || 0));
  const safeViewportH = Math.max(320, Number(viewportHeight || 0));
  const maxAllowedWidth = Math.max(220, safeViewportW - margin * 2);
  const width = Math.min(preferredWidth, maxAllowedWidth);

  const idealLeft = anchorRect.right - width;
  const maxLeft = Math.max(margin, safeViewportW - width - margin);
  const left = Math.round(Math.min(maxLeft, Math.max(margin, idealLeft)));

  const spaceBelow = safeViewportH - anchorRect.bottom - gap - margin;
  const spaceAbove = anchorRect.top - gap - margin;
  const crampedBelow =
    estimatedHeight > spaceBelow && spaceAbove > spaceBelow * 1.5;

  if (
    !crampedBelow &&
    (spaceBelow >= Math.min(estimatedHeight, 260) || spaceBelow >= spaceAbove)
  ) {
    const top = Math.round(Math.max(margin, anchorRect.bottom + gap));
    const maxHeight = Math.round(
      Math.max(180, Math.min(540, safeViewportH - top - margin))
    );
    return { top, left, width: Math.round(width), maxHeight, placement: 'bottom' };
  }

  const maxHeight = Math.round(Math.max(180, Math.min(540, spaceAbove)));
  const clampedHeight = Math.min(estimatedHeight, maxHeight);
  const top = Math.round(Math.max(margin, anchorRect.top - gap - clampedHeight));
  return { top, left, width: Math.round(width), maxHeight, placement: 'top' };
}

export function getActiveOnlineDefaultCliAgent(
  cliDuty?: ProjectChannelCliDutySummary | null
): ProjectChannelCliAgent | null {
  const defaultId = Number(cliDuty?.defaultCliAgentId || 0);
  if (!Number.isSafeInteger(defaultId) || defaultId <= 0) return null;
  const agents = cliDuty?.agents || [];
  return (
    agents.find(
      (agent) =>
        Number(agent.id) === defaultId &&
        Boolean(agent.isEnabled) &&
        Boolean(agent.isOnline)
    ) || null
  );
}

export function computeLumineCliActiveFromCliDuty(
  cliDuty?: ProjectChannelCliDutySummary | null
): boolean {
  return Boolean(getActiveOnlineDefaultCliAgent(cliDuty));
}

export interface LumineSidebarBadgeState {
  isPersonalBranch?: boolean;
  isFounder: boolean;
  isOnline: boolean;
  lumineCliActive: boolean;
  label: 'Lumine CLI' | 'Studio AI' | 'Listening' | 'Offline'
    | 'CLI connected' | 'CLI offline' | 'CLI paused' | 'Checking…' | 'Check CLI';
  showCodeIcon: boolean;
  showChevron: boolean;
  interaction: 'runner_selector' | 'cli_guide' | 'static';
  tooltip: string | undefined;
  activeAgentName: string | null;
  cliDuty: ProjectChannelCliDutySummary | null;
  buildId: number;
  buildTitle: string;
}

// Branch helpers are chosen per message. Report pickup availability without
// assigning a default or implying the connected helper will answer every send.
function branchConnection(
  duty: ProjectChannelCliDutySummary | null,
  failed: boolean
): Pick<LumineSidebarBadgeState, 'label' | 'activeAgentName' | 'tooltip' | 'lumineCliActive'> {
  const idle = { activeAgentName: null, lumineCliActive: false };
  if (failed) {
    return { ...idle, label: 'Check CLI', tooltip: 'Couldn’t check your branch helpers. Open to retry.' };
  }
  if (!duty) {
    return { ...idle, label: 'Checking…', tooltip: 'Checking your branch helpers' };
  }
  const enabled = duty.agents.filter((agent) => agent.isEnabled);
  const connected = enabled.filter((agent) => agent.isOnline === true);
  if (connected.length) {
    const name = connected.length === 1 ? connected[0].agentName : null;
    return {
      activeAgentName: name,
      lumineCliActive: true,
      label: 'CLI connected',
      tooltip: (name ? name + ' is connected.' : connected.length + ' helpers connected.') +
        ' Turn on Ask Lumine and choose who answers your message.'
    };
  }
  if (enabled.some((agent) => agent.activeWatcherCount > 0)) {
    return { ...idle, label: 'Listening', tooltip: 'Listening only. Automatic pickup is off.' };
  }
  if (enabled.length) {
    return { ...idle, label: 'CLI offline', tooltip: 'Open to connect your branch helper' };
  }
  if (duty.agents.length) {
    return { ...idle, label: 'CLI paused', tooltip: 'Open to resume your branch helper' };
  }
  return { ...idle, label: 'Studio AI', tooltip: 'Connect your own CLI to this branch' };
}

export function resolveLumineSidebarBadgeState({
  projectChannel,
  projectChannelState,
  activeSubchannelId,
  branchAgentsFailed = false,
  viewerUserId
}: {
  projectChannel?: ProjectChannelSidebarSummary | null;
  projectChannelState?: ProjectChannelState | null;
  activeSubchannelId?: number;
  branchAgentsFailed?: boolean;
  viewerUserId?: number | null;
}): LumineSidebarBadgeState {
  const normalizedViewerId = Number(viewerUserId || 0);
  // A sidebar summary is not a membership grant. The full matching
  // channel state is required before the teammate can offer their helper
  // or daily AI Energy cap to the project owner on Main.
  const canOffer = Boolean(
    normalizedViewerId > 0 &&
      projectChannelState?.link &&
      Number(projectChannelState.build.id) ===
        Number(projectChannelState.link.buildId) &&
      !(
        'projectKind' in projectChannelState.build &&
        (projectChannelState.build as { projectKind?: string }).projectKind ===
          'movie'
      ) &&
      projectChannelState.permissions.isCollaborator &&
      projectChannelState.permissions.isChannelMember &&
      projectChannelState.permissions.canWrite
  );

  const subchannelId = activeSubchannelId ?? projectChannelState?.roomPermissions?.subchannelId ?? 0;
  if (subchannelId || projectChannelState?.roomPermissions?.isBranchRoom) {
    const branchId = personalBranchBuildId(projectChannelState, normalizedViewerId, subchannelId);
    const duty = branchId && projectChannelState?.cliDuty
      ? personalBranchDuty(projectChannelState.cliDuty, branchId, normalizedViewerId)
      : null;
    const connection = branchId
      ? branchConnection(duty, branchAgentsFailed)
      : { label: 'Studio AI' as const, activeAgentName: null, lumineCliActive: false, tooltip: undefined };
    const canExplainOffers = Boolean(
      projectChannelState?.roomPermissions?.isBranchRoom &&
      projectChannelState.roomPermissions.subchannelId === subchannelId &&
      (canOffer || projectChannelState.permissions.isFounder)
    );
    const showChevron = Boolean(branchId || canExplainOffers);
    return {
      isPersonalBranch: Boolean(branchId),
      isFounder: false,
      buildId: branchId || projectChannelState?.build.id || 0,
      buildTitle: projectChannelState?.roomPermissions?.roomLabel || 'this branch',
      cliDuty: duty,
      ...connection,
      isOnline: connection.lumineCliActive || connection.label === 'Studio AI',
      showCodeIcon: connection.lumineCliActive,
      showChevron,
      interaction: showChevron ? 'runner_selector' : 'static'
    };
  }
  const isFounder = projectChannelState?.permissions
    ? Boolean(projectChannelState.permissions.isFounder)
    : Boolean(
        normalizedViewerId > 0 &&
          Number(projectChannel?.buildOwnerId || 0) === normalizedViewerId
      );

  const cliDuty = isFounder
    ? projectChannelState?.cliDuty || projectChannel?.cliDuty || null
    : null;
  const activeOnlineDefaultAgent = isFounder
    ? getActiveOnlineDefaultCliAgent(cliDuty)
    : null;

  const lumineCliActive =
    isFounder && cliDuty
      ? Boolean(activeOnlineDefaultAgent)
      : typeof projectChannelState?.lumineCliActive === 'boolean'
        ? projectChannelState.lumineCliActive
        : typeof projectChannel?.lumineCliActive === 'boolean'
          ? projectChannel.lumineCliActive
          : false;

  const buildId = Number(
    projectChannelState?.build?.id || projectChannel?.buildId || 0
  );
  const buildTitle = String(
    projectChannelState?.build?.title ||
      projectChannel?.buildTitle ||
      'this project'
  );

  if (isFounder) {
    const activeAgentName = activeOnlineDefaultAgent?.agentName || null;
    const pending = !lumineCliActive && cliDuty?.agents.find(
      (agent) => agent.id === cliDuty.defaultCliAgentId && agent.isEnabled
    );
    return {
      isFounder: true,
      isOnline: !pending,
      lumineCliActive,
      label: lumineCliActive ? 'Lumine CLI' : pending ? (pending.activeWatcherCount > 0 ? 'Listening' : 'Offline') : 'Studio AI',
      showCodeIcon: lumineCliActive,
      showChevron: true,
      interaction: 'runner_selector',
      tooltip: lumineCliActive
        ? activeAgentName
          ? `Powered by ${activeAgentName} (Lumine CLI) — click to switch runner`
          : 'Powered by Lumine CLI — click to switch runner'
        : pending
          ? `${pending.agentName} · ${agentConnectionLabel(pending)} — click to choose who helps`
          : 'Built-in Lumine — click to choose who helps',
      activeAgentName,
      cliDuty,
      buildId,
      buildTitle
    };
  }

  return {
    isFounder: false,
    isOnline: true,
    lumineCliActive,
    label: lumineCliActive ? 'Lumine CLI' : 'Studio AI',
    showCodeIcon: lumineCliActive,
    showChevron: canOffer,
    interaction: canOffer
      ? 'runner_selector'
      : lumineCliActive
        ? 'cli_guide'
        : 'static',
    tooltip: canOffer
      ? 'Offer a CLI helper or daily AI Energy to the project owner'
      : lumineCliActive
        ? 'Powered by Lumine CLI — click to learn how'
        : undefined,
    activeAgentName: null,
    cliDuty: null,
    buildId,
    buildTitle
  };
}
