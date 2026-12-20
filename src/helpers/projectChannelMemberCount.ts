// Shared member-count helpers for Project Channels where Lumine [Studio AI] is
// pinned as a synthetic member row (not stored in
// msg_channel_members / allMemberIds).
// Kept free of React/context imports so node/tsx tests can import it directly.

export interface PinnedLumineChannelRef {
  buildId?: number | null;
}

/**
 * Single source of truth for whether a project channel reference has an active
 * linked build (and therefore includes Lumine [Studio AI] as a pinned member).
 */
export function hasPinnedLumineMember(
  projectChannel?: PinnedLumineChannelRef | null
): boolean {
  const buildId = Number(projectChannel?.buildId);
  return Number.isSafeInteger(buildId) && buildId > 0;
}

/**
 * Shared predicate used by both Members (to render LuminePinnedMemberRow) and
 * ChatInfo (to compute X/Y Online and N members) so the rendered row and
 * displayed counts can never drift out of sync.
 */
export function shouldShowPinnedLumineMember({
  projectChannel,
  isTwoPeople = false,
  isAIChat = false,
  channelId,
  generalChatId
}: {
  projectChannel?: PinnedLumineChannelRef | null;
  isTwoPeople?: boolean;
  isAIChat?: boolean;
  channelId?: number | null;
  generalChatId?: number;
}): boolean {
  if (isTwoPeople || isAIChat) return false;
  if (
    typeof generalChatId === 'number' &&
    typeof channelId === 'number' &&
    channelId === generalChatId
  ) {
    return false;
  }
  return hasPinnedLumineMember(projectChannel);
}

/**
 * Returns the displayed member count for a linked project channel header
 * (ProjectStrip in Chat and Studio), counting Lumine (+1) whenever linked.
 */
export function getProjectChannelDisplayedMemberCount(
  humanMemberCount: number | null | undefined,
  projectChannel?: PinnedLumineChannelRef | null
): number {
  const base = Math.max(0, Number(humanMemberCount) || 0);
  return base + (hasPinnedLumineMember(projectChannel) ? 1 : 0);
}

export interface ChatInfoMemberSummaryInput {
  channelId: number | null | undefined;
  generalChatId: number;
  isTwoPeople: boolean;
  isAIChat?: boolean;
  humanOnlineCount: number;
  humanTotalCount: number;
  projectChannel?: PinnedLumineChannelRef | null;
  lumineOnline?: boolean;
  onlineLabel?: string;
}

export interface ChatInfoMemberSummary {
  includesPinnedLumine: boolean;
  onlineCount: number;
  totalCount: number;
  showMembersLabel: boolean;
  isMutedOnlineState: boolean;
  membersText: string;
}

export function getChatInfoMemberSummary({
  channelId,
  generalChatId,
  isTwoPeople,
  isAIChat = false,
  humanOnlineCount,
  humanTotalCount,
  projectChannel,
  lumineOnline = true,
  onlineLabel = 'Online'
}: ChatInfoMemberSummaryInput): ChatInfoMemberSummary {
  const isGeneralChat = channelId === generalChatId;
  const safeHumanOnline = Math.max(0, Number(humanOnlineCount) || 0);
  const safeHumanTotal = Math.max(0, Number(humanTotalCount) || 0);

  const includesPinnedLumine = shouldShowPinnedLumineMember({
    projectChannel,
    isTwoPeople,
    isAIChat,
    channelId,
    generalChatId
  });

  const lumineCount = includesPinnedLumine ? 1 : 0;
  const onlineCount = safeHumanOnline + (lumineOnline ? lumineCount : 0);
  // Only add Lumine to totalCount once the channel's human roster is populated
  // (> 0), so we never show a bogus "2/1 Online" while allMemberIds is loading.
  const totalCount =
    safeHumanTotal > 0 ? safeHumanTotal + lumineCount : 0;

  const showMembersLabel =
    !isTwoPeople &&
    (onlineCount > 1 ||
      (onlineCount === 1 && totalCount > 1 && !isGeneralChat));

  let membersText = '';
  if (showMembersLabel) {
    if (onlineCount > 1) {
      const totalPart =
        !isGeneralChat && totalCount > 0 ? `/${totalCount}` : '';
      membersText = `${onlineCount}${totalPart} ${onlineLabel}`;
    } else {
      membersText = `${totalCount} members`;
    }
  }

  return {
    includesPinnedLumine,
    onlineCount,
    totalCount,
    showMembersLabel,
    isMutedOnlineState: onlineCount === 1,
    membersText
  };
}
