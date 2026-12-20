import { createContext, useContext } from 'react';
import type { ProjectChannelState } from './types';

// Expose just the authorized channel so streaming messages never drive
// composer rerenders. Match askLumineOnProjectChannelMessage's founder gate.
// canInvokeLumine describes legacy mention modes, not paid Ask Lumine access.
export const TeamChatLumineChannel = createContext<number | null>(null);

export function teamChatLumineChannel(
  state: ProjectChannelState | null,
  viewerId: number
): number | null {
  if (
    !state?.link ||
    !state.permissions.isFounder ||
    !(viewerId > 0) ||
    Number(state.build.ownerId) !== Number(viewerId)
  ) {
    return null;
  }
  return Number(state.link.channelId) || null;
}

export function useCanAskTeamLumine(channelId: number) {
  return useContext(TeamChatLumineChannel) === Number(channelId);
}
