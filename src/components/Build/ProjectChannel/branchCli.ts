import { teamChatLumineAccess } from './teamChatLumineAccess';
import type { ProjectChannelCliDutySummary, ProjectChannelState } from './types';

// The chat channel is shared by Main and every branch. Only a confirmed
// room can supply the build ID used to manage a personal subscription.
export function personalBranchBuildId(
  state: ProjectChannelState | null | undefined,
  viewerId: number,
  subchannelId: number
): number {
  const room = state?.roomPermissions;
  if (
    !state?.link || state.build.projectKind === 'movie' ||
    state.link.buildId !== state.build.id ||
    !room?.isBranchRoom || !room.canUseCliRunner || room.isArchived ||
    room.subchannelId !== subchannelId || room.roomOwnerId !== viewerId ||
    !room.branchBuildId || room.branchBuildId === state.build.id ||
    room.targetBuildId !== room.branchBuildId
  ) return 0;
  const access = teamChatLumineAccess(state, viewerId, subchannelId);
  return access?.isBranchRoom && access.buildId === room.branchBuildId
    ? access.buildId
    : 0;
}

export function personalBranchDuty(
  duty: ProjectChannelCliDutySummary,
  buildId: number,
  viewerId: number
): ProjectChannelCliDutySummary {
  return {
    defaultCliAgentId: null,
    agents: duty.agents.filter((agent) =>
      agent.buildId === buildId && agent.ownerUserId === viewerId &&
      agent.offerMode === 'branch_personal' && agent.taskScope === 'branch_draft'
    )
  };
}
