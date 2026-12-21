// Mirrors GENERAL_CHAT_ID from constants/defaultValues without importing Vite's import.meta.env
export const GENERAL_CHAT_CHANNEL_ID = 2;

export interface BranchSubchannelMeta {
  id: number;
  bindingId: number;
  rootBuildId: number;
  branchBuildId: number;
  subchannelId: number;
  ownerUserId: number;
  ownerUsername: string;
  branchTitle: string;
  branchNumber: number;
  status: 'active' | 'archived';
  contributionStatus: string;
  audienceMode: 'team_all' | 'owner_and_founder';
  archivedAt?: number;
}

export function isTeamChatSubchannelChannel({
  selectedChannelId,
  currentChannel,
  subchannels
}: {
  selectedChannelId: number;
  currentChannel?: any;
  subchannels: any[];
}): boolean {
  if (Number(selectedChannelId) === GENERAL_CHAT_CHANNEL_ID) {
    return false;
  }
  if (currentChannel?.projectChannel?.buildId) {
    return true;
  }
  return subchannels.some(
    (sub) => sub?.type === 'build_branch' || Boolean(sub?.branchSubchannel)
  );
}

export function getMainSubchannelLabel({
  selectedChannelId,
  isTeamChat
}: {
  selectedChannelId: number;
  isTeamChat: boolean;
}): string {
  if (Number(selectedChannelId) === GENERAL_CHAT_CHANNEL_ID) {
    return 'Main (Wordle)';
  }
  return isTeamChat ? 'Main' : 'Main';
}

export function shouldReportSingleSubchannelError({
  selectedChannelId,
  subchannelCount,
  isTeamChat
}: {
  selectedChannelId: number;
  subchannelCount: number;
  isTeamChat: boolean;
}): boolean {
  if (subchannelCount !== 1) return false;
  if (isTeamChat) return false;
  return Number(selectedChannelId) === GENERAL_CHAT_CHANNEL_ID;
}

export function partitionSubchannelsForDisplay(subchannels: any[]): {
  activeSubchannels: any[];
  archivedBranchSubchannels: any[];
} {
  const activeSubchannels: any[] = [];
  const archivedBranchSubchannels: any[] = [];
  for (const sub of subchannels) {
    const branchMeta = sub?.branchSubchannel as BranchSubchannelMeta | undefined;
    if (branchMeta && branchMeta.status === 'archived') {
      archivedBranchSubchannels.push(sub);
    } else {
      activeSubchannels.push(sub);
    }
  }
  return { activeSubchannels, archivedBranchSubchannels };
}

export function formatBranchSubchannelSubtitle({
  branchMeta,
  viewerUserId
}: {
  branchMeta?: BranchSubchannelMeta | null;
  viewerUserId: number;
}): string | null {
  if (!branchMeta) return null;
  const isOwner =
    viewerUserId > 0 && Number(branchMeta.ownerUserId) === Number(viewerUserId);
  const ownerPart = isOwner
    ? 'Your branch'
    : branchMeta.ownerUsername
      ? `${branchMeta.ownerUsername}’s branch`
      : 'Teammate branch';
  return branchMeta.status === 'archived'
    ? `${ownerPart} · Merged`
    : ownerPart;
}
