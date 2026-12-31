import { createContext, useContext } from 'react';
import type { ProjectChannelState } from './types';

export interface TeamChatLumineRoomAccess {
  channelId: number;
  subchannelId: number;
  buildId: number;
  rootBuildId?: number;
  roomLabel: string;
  ownerUserId: number;
  isBranchRoom?: boolean;
}

// Expose just the authorized channel so streaming messages never drive
// composer rerenders. Match askLumineOnProjectChannelMessage's founder gate.
// canInvokeLumine describes legacy mention modes, not paid Ask Lumine access.
export const TeamChatLumineChannel = createContext<number | null>(null);
export const TeamChatLumineAccessContext =
  createContext<TeamChatLumineRoomAccess | null>(null);

export function teamChatLumineChannel(
  state: ProjectChannelState | null,
  viewerId: number
): number | null {
  if (
    !state?.link ||
    !(viewerId > 0) ||
    !(state.build.projectKind === 'movie'
      ? state.permissions.canAskLumine
      : state.permissions.isCeo ||
        (state.permissions.isFounder &&
          Number(state.build.ownerId) === Number(viewerId)))
  ) {
    return null;
  }
  return Number(state.link.channelId) || null;
}

export function teamChatLumineAccess(
  state: ProjectChannelState | null,
  viewerId: number,
  subchannelId = 0
): TeamChatLumineRoomAccess | null {
  const normalizedSubchannelId = Math.max(0, Math.floor(Number(subchannelId || 0)));
  if (
    !state?.link ||
    !state?.build?.id ||
    !(viewerId > 0)
  ) {
    return null;
  }
  const channelId = Number(state.link.channelId) || 0;
  if (!channelId) return null;

  if (normalizedSubchannelId > 0) {
    // Strictly exact branch owner on their own active editable branch subchannel!
    // Founder is NEVER auto-promoted on another teammate's branch.
    const activeBranch =
      state.activeBranch &&
      Number(state.activeBranch.subchannelId) === normalizedSubchannelId
        ? state.activeBranch
        : state.branchSubchannels?.find(
            (b) => Number(b.subchannelId) === normalizedSubchannelId
          ) || null;
    if (
      !activeBranch ||
      activeBranch.status !== 'active' ||
      !activeBranch.isEditable ||
      !activeBranch.canAskLumine ||
      Number(activeBranch.ownerUserId) !== Number(viewerId)
    ) {
      return null;
    }
    return {
      channelId,
      subchannelId: normalizedSubchannelId,
      buildId: Number(activeBranch.branchBuildId),
      rootBuildId: Number(state.build.id),
      roomLabel: activeBranch.label || activeBranch.branchTitle || 'Branch',
      ownerUserId: Number(activeBranch.ownerUserId),
      isBranchRoom: true
    };
  }

  const mainChannelId = teamChatLumineChannel(state, viewerId);
  if (!mainChannelId) {
    return null;
  }
  return {
    channelId: mainChannelId,
    subchannelId: 0,
    buildId: Number(state.build.id),
    roomLabel: 'Main',
    // Whoever asks on Main is who it runs for.
    ownerUserId: state.permissions.isCeo || state.permissions.canAskLumine
      ? Number(viewerId)
      : Number(state.build.ownerId)
  };
}

export function useCanAskTeamLumine(channelId: number, subchannelId = 0) {
  const normalizedSubchannelId = Math.max(0, Math.floor(Number(subchannelId || 0)));
  const roomAccess = useContext(TeamChatLumineAccessContext);
  if (roomAccess) {
    return (
      roomAccess.channelId === Number(channelId) &&
      roomAccess.subchannelId === normalizedSubchannelId
    );
  }
  return (
    normalizedSubchannelId === 0 &&
    useContext(TeamChatLumineChannel) === Number(channelId)
  );
}

export function useTeamChatLumineAccess(channelId: number, subchannelId = 0) {
  const normalizedSubchannelId = Math.max(0, Math.floor(Number(subchannelId || 0)));
  const roomAccess = useContext(TeamChatLumineAccessContext);
  if (
    roomAccess &&
    roomAccess.channelId === Number(channelId) &&
    roomAccess.subchannelId === normalizedSubchannelId
  ) {
    return roomAccess;
  }
  return null;
}
