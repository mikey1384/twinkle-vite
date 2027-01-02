import type React from 'react';

export type LumineDutyMode = 'off' | 'owner_only' | 'team_mention' | 'manual_cli';

export type ProjectChannelKind = 'studio_private' | 'linked_group';

export type ProjectChannelRole = 'founder' | 'collaborator' | 'member';

export type ProjectChannelMessageKind =
  | 'member_idea'
  | 'lumine_proposal'
  | 'lumine_reply'
  | 'cli_prompt'
  | 'cli_reply'
  | 'preview_release'
  | 'share_grant_notice';

export type ProjectChannelMessageOrigin =
  | 'web'
  | 'lumine_agent'
  | 'lumine_cli'
  | 'system';

export type ProjectProposalStatus =
  | 'none'
  | 'proposed'
  | 'building'
  | 'preview_ready'
  | 'dismissed'
  | 'failed';

export type ProjectChannelVoteKind =
  | 'upvote_idea'
  | 'playtest_fixed'
  | 'playtest_bug';

export interface ProjectChannelDiffSummary {
  branchSuggestion?: { branchBuildId: number; revisionHash: string };
  hasScreenshot?: boolean;
  showId?: number;
  filesChanged: number;
  addedLines: number;
  removedLines: number;
  paths: string[];
}

export type ProjectChannelLuminePhase =
  | 'planning'
  | 'working'
  | 'checking'
  | 'saving';

export interface ProjectChannelLumineStep {
  id: string;
  label: string;
  toolName?: string | null;
  toolPhase?: string | null;
  state: 'active' | 'done';
}

export interface ProjectChannelLiveRunState {
  status: string | null;
  phase: ProjectChannelLuminePhase | string | null;
  steps: ProjectChannelLumineStep[];
  thoughtContent: string;
  isThinkingHard: boolean;
  isThoughtComplete: boolean;
  replyPreview: string;
  queuePosition?: number | null;
  updatedAt?: number;
}

export interface ProjectChannelLumineStreamEvent {
  subchannelId?: number;
  channelId: number;
  buildId: number;
  messageId: number;
  runRequestId: string;
  kind:
    | 'status'
    | 'thought'
    | 'tool_step'
    | 'reply_delta'
    | 'reply_snapshot'
    | 'queue'
    | 'done';
  phase?: string | null;
  status?: string | null;
  step?: ProjectChannelLumineStep;
  thought?: {
    content: string;
    isDelta: boolean;
    isComplete: boolean;
    isThinkingHard: boolean;
    startOffset?: number;
  };
  replyDelta?: string;
  replySnapshot?: string;
  replyStartOffset?: number;
  queuePosition?: number | null;
  updatedAt: number;
}

export interface ProjectChannelCliAgent {
  id: number;
  buildId: number;
  ownerUserId: number;
  ownerUsername: string;
  ownerProfilePicUrl?: string | null;
  agentName: string;
  providerLabel: string;
  offerMode?: 'owner_self' | 'offered_to_founder' | 'branch_personal';
  offeredState?: 'active' | 'paused' | 'withdrawn';
  taskScope?: 'main_draft' | 'main_publish' | 'branch_draft';
  dailyTaskLimit?: number | null;
  tasksUsedToday?: number;
  isEnabled: boolean;
  isOnline: boolean;
  lastSeenAt?: number | null;
  activeWatcherCount: number;
  createdAt?: number;
  updatedAt?: number;
}

export interface ProjectChannelCliDutySummary {
  defaultCliAgentId: number | null;
  agents: ProjectChannelCliAgent[];
}

export type TeamBatteryOfferStatus =
  | 'active'
  | 'withdrawn'
  | 'declined'
  | 'exhausted'
  | 'expired'
  | 'revoked';

export interface TeamBatteryOffer {
  id: number;
  rootBuildId: number;
  channelId: number;
  ownerUserId: number;
  donorUserId: number;
  donorUsername: string;
  siteDayIndex: number;
  resetAt: number;
  capEnergyUnits: number;
  donorBaseBatteryUnits: number;
  heldEnergyUnits: number;
  settledEnergyUnits: number;
  remainingCapUnits: number;
  availableEnergyUnits: number;
  capPercent: number;
  usedPercent: number;
  availablePercent: number;
  status: TeamBatteryOfferStatus;
  hasInFlightHold: boolean;
  createdAt: number;
  updatedAt: number;
  endedAt: number;
}

export interface TeamBatteryOfferReceipt {
  id: number;
  offerId: number;
  rootBuildId: number;
  channelId: number;
  ownerUserId: number;
  donorUserId: number;
  donorUsername: string;
  siteDayIndex: number;
  sourceMessageId: number;
  replyMessageId: number | null;
  runRequestId: string;
  heldEnergyUnits: number;
  settledEnergyUnits: number;
  releasedEnergyUnits: number;
  settledPercent: number;
  donorBaseBatteryUnits: number;
  status: 'held' | 'settled' | 'released' | 'failed';
  createdAt: number;
  settledAt: number | null;
}

export interface TeamBatteryOffersViewerPayload {
  role: 'founder' | 'donor' | 'none';
  siteDayIndex: number;
  resetAt: number;
  canOffer: boolean;
  myGiveableUnits?: number;
  myBaseBatteryUnits?: number;
  myOffer: TeamBatteryOffer | null;
  offers: TeamBatteryOffer[];
  recentReceipts: TeamBatteryOfferReceipt[];
}

export type ShareholderAskStatus =
  | 'open'
  | 'founder_approved'
  | 'founder_dismissed'
  | 'vote_passed'
  | 'vote_rejected'
  | 'vote_tied'
  | 'cancelled_ineligible'
  | 'cancelled_source_changed'
  | 'cancelled_source_deleted'
  | 'failed_energy'
  | 'failed_dispatch';

export type ShareholderAskVoteChoice = 'yes' | 'no';

export interface ShareholderAskRequest {
  id: number;
  bindingId: number;
  rootBuildId: number;
  channelId: number;
  subchannelId: number;
  sourceMessageId: number;
  sourceMessageHash: string;
  requesterUserId: number;
  requesterUsername: string;
  founderUserId: number;
  founderUsername: string;
  status: ShareholderAskStatus;
  outcomeReason: string | null;
  deadlineAt: number;
  resolvedAt: number | null;
  resolvedByUserId: number | null;
  runRequestId: string | null;
  responseMessageId: number | null;
  yesCount: number;
  noCount: number;
  viewerVote: ShareholderAskVoteChoice | null;
  createdAt: number;
  updatedAt: number;
}

export interface ShareholderAskChannelState {
  allowShareholderAsk: boolean;
  sharesEnabled: boolean;
  windowSeconds: number;
  viewerShares: number;
  viewerIsShareholderTeammate: boolean;
  viewerCanRequest: boolean;
  requests: ShareholderAskRequest[];
}

export interface AskLumineTargetOptions {
  queueDraft?: boolean;
  targetRunner?: 'builtin' | 'cli';
  targetAgentId?: number | null;
  batteryOfferId?: number | null;
  subchannelId?: number;
}

export interface BuildBranchSubchannel {
  id: number;
  bindingId: number;
  rootBuildId: number;
  branchBuildId: number;
  channelId: number;
  subchannelId: number;
  path: string;
  label: string;
  branchTitle: string;
  branchNumber: number;
  ownerUserId: number;
  ownerUsername: string;
  ownerProfilePicUrl: string | null;
  status: 'active' | 'archived';
  contributionStatus: string;
  audienceMode: 'team_all' | 'owner_and_founder';
  latestVersionNumber: number;
  isEditable: boolean;
  canAskLumine: boolean;
  canSuggestToMain: boolean;
  createdAt: number;
  updatedAt: number;
  archivedAt: number;
}

export interface ProjectChannelRoomPermissions {
  subchannelId: number;
  targetBuildId: number;
  branchBuildId: number | null;
  roomOwnerId: number;
  roomLabel: string;
  isBranchRoom: boolean;
  isArchived: boolean;
  canAskLumine: boolean;
  canWrite: boolean;
  canPreview: boolean;
  canSuggestToMain: boolean;
  canMergeToMain: boolean;
  canUseCliRunner: boolean;
}

export interface TeamChatAskIntentEnvelope {
  clientNonce: string;
  armed: boolean;
  targetRunner?: 'builtin' | 'cli' | null;
  targetAgentId?: number | null;
  queueDraft?: boolean;
  batteryOfferId?: number | null;
}

export interface TeamChatAskIntentReceipt {
  intentId: number;
  clientNonce: string;
  status:
    | 'pending'
    | 'dispatching'
    | 'dispatched'
    | 'completed'
    | 'failed_dispatch'
    | 'cancelled';
  triggerKind:
    | 'ask_lumine'
    | 'owner_reply_to_lumine'
    | 'owner_send_toggle'
    | 'shareholder_vote';
  channelId: number;
  subchannelId: number;
  buildId: number;
  sourceMessageId: number | null;
  replyMessageId: number | null;
  runRequestId: string | null;
  cliTaskId: number | null;
  runnerKind: 'builtin' | 'cli';
  targetAgentId: number | null;
  queueDraft: boolean;
  payerUserId: number;
  failureCode: string | null;
  failureMessage: string | null;
  replayed?: boolean;
  message?: ProjectChannelMessage | null;
  dispatchStatus?: string | null;
}

export interface ProjectChannelTargetMessage {
  id: number;
  userId: number;
  username: string;
  content: string;
  timeStamp: number;
  isLumineSender: boolean;
}

export interface BranchCreatorChange {
  what: string;
  // The creator's version, then the branch's.
  yours: string;
  theirs: string;
  isPoint: boolean;
}

export interface ProjectChannelMessage {
  // A finished shot its owner kept.
  movieTake?: { buildId: number; takeId: number } | null;
  branchSuggestion?: {
    rootBuildId: number;
    branchBuildId: number;
    ownerUserId: number;
    contributorUserId: number;
    status: 'open' | 'closed' | 'declined';
    ownerUsername?: string;
    contributorUsername?: string;
    // The start screen of the version that was sent.
    pictureUrl?: string;
    // What it changes of the creator's own work. isPoint: that is what the
    // suggestion is for. isComplete: false when it couldn't all be checked.
    creatorChanges?: { items: BranchCreatorChange[]; isComplete: boolean };
    // False or absent on cards sent before Accept existed.
    canAccept?: boolean;
    // Absent until the creator presses Accept.
    accept?: {
      state:
        | 'working'
        | 'waiting_energy'
        | 'needs_branch_owner'
        | 'nothing_left'
        | 'failed'
        | 'accepted';
      kept: string[];
      left: string[];
      paidBy: 'branch_owner' | 'creator';
      // Lumine did part of it, and the next try carries on from there.
      hasProgress?: boolean;
      // False when the maker's newer work kept their branch as it was.
      branchUpdated?: boolean;
    };
    // The server sends the card again whenever Lumine's reply changes.
    lumineReply?: 'working' | 'answered';
  } | null;
  id: number;
  channelId: number;
  subchannelId?: number;
  userId: number;
  username: string;
  profilePicUrl: string | null;
  content: string;
  timeStamp: number;
  isNotification: boolean;
  targetMessageId?: number | null;
  targetMessage?: ProjectChannelTargetMessage | null;
  meta: {
    buildId?: number | null;
    kind: ProjectChannelMessageKind;
    origin: ProjectChannelMessageOrigin;
    proposalStatus: ProjectProposalStatus;
    approvedByUserId: number | null;
    approvedAt: number | null;
    sourceMessageId: number | null;
    artifactVersionId: number | null;
    isPublishedVersion?: boolean;
    liveUrl?: string | null;
    branchBuildId: number | null;
    runRequestId: string | null;
    diffSummary: ProjectChannelDiffSummary | null;
    cliMeta: {
      cliVersion?: string | null;
      agentLabel?: string | null;
      idempotencyKey?: string | null;
      taskId?: number | null;
      agentId?: number | null;
      ownerUserId?: number | null;
      ownerUsername?: string | null;
      taskStatus?: string | null;
      addedToTaskId?: number | null;
      draftOnly?: boolean;
      permittedOutput?: 'reply_only' | 'branch_draft' | 'main_draft' | 'main_publish';
      shareholderAskRequestId?: number | null;
      requesterUserId?: number | null;
      requesterUsername?: string | null;
      outcome?: string | null;
      isAgentOnline?: boolean | null;
      failureReason?: string | null;
    } | null;
  } | null;
  votes: {
    upvote_idea: number;
    playtest_fixed: number;
    playtest_bug: number;
    viewerVotes: ProjectChannelVoteKind[];
  };
  liveRun?: ProjectChannelLiveRunState | null;
}

export interface ProjectChannelCredit {
  id: number;
  buildId: number;
  userId: number;
  username: string;
  profilePicUrl: string | null;
  role: 'idea' | 'builder' | 'playtester';
  sourceMessageId: number | null;
  artifactVersionId: number | null;
  grantedByUserId: number;
  note: string | null;
  createdAt: number;
}

export interface ProjectChannelSidebarSummary {
  projectKind?: 'movie';
  publicGroupPilot?: boolean;
  teamMembership?: boolean;
  buildId: number;
  buildTitle: string;
  buildThumbnailUrl: string | null;
  channelKind: ProjectChannelKind;
  lumineDutyMode: LumineDutyMode;
  buildOwnerId: number;
  lumineCliActive?: boolean;
  cliDuty?: ProjectChannelCliDutySummary;
  batteryOffers?: TeamBatteryOffersViewerPayload;
  shareholderAsk?: ShareholderAskChannelState;
  branchSubchannels?: BuildBranchSubchannel[];
  activeSubchannelId?: number;
  activeBranch?: BuildBranchSubchannel | null;
  roomPermissions?: ProjectChannelRoomPermissions;
}

export interface ProjectChannelState {
  build: {
    projectKind?: 'movie' | null;
    id: number;
    title: string;
    slug: string;
    isPublic: boolean;
    thumbnailUrl: string | null;
    publishedArtifactVersionId: number;
    latestVersionNumber: number;
    ownerId: number;
    ownerUsername: string;
    archivedForumThreadCount: number;
  };
  link: {
    id: number;
    buildId: number;
    channelId: number;
    channelKind: ProjectChannelKind;
    lumineDutyMode: LumineDutyMode;
    defaultCliAgentId?: number | null;
    legacyChatCutoffId: number | null;
    createdAt: number;
  } | null;
  lumineCliActive?: boolean;
  cliDuty?: ProjectChannelCliDutySummary;
  batteryOffers?: TeamBatteryOffersViewerPayload;
  shareholderAsk?: ShareholderAskChannelState;
  branchSubchannels?: BuildBranchSubchannel[];
  activeSubchannelId?: number;
  activeBranch?: BuildBranchSubchannel | null;
  roomPermissions?: ProjectChannelRoomPermissions;
  channel: {
    id: number;
    pathId: number;
    channelName: string;
    memberCount: number;
    isPrivateGroup: boolean;
    ownerId: number;
  } | null;
  permissions: {
    role: ProjectChannelRole;
    isFounder: boolean;
    // The app's CEO asks Lumine on Main as the founder does.
    isCeo?: boolean;
    isCollaborator: boolean;
    isChannelMember: boolean;
    canWrite: boolean;
    canManageLink: boolean;
    canApproveBuild: boolean;
    canInvokeLumine: boolean;
    canUseCliMirror: boolean;
    // Movies only: its owner and its Director. An older server sends nothing.
    canAskLumine?: boolean;
  };
  messages: ProjectChannelMessage[];
  activeReplies?: ProjectChannelMessage[];
  credits: ProjectChannelCredit[];
  eligibleGroups: Array<{
    channelId: number;
    channelName: string;
    memberCount: number;
    isPrivateGroup: boolean;
  }>;
  // The owner's, for a project with a Team Chat from the start: 'empty' until
  // it is made, 'alone' while nobody else has joined. Older servers send nothing.
  teamChatDefault?: 'empty' | 'alone';
  canRequestTeamChat?: boolean;
  pendingTeamChatRequest?: {
    messageId: number;
    channelId: number;
    pathId: number;
    requesterUserId: number;
    createdAt: number;
  } | null;
  chatChannelBootstrap?: Record<string, any> | null;
}

export interface ProjectChannelStudioMenuItem {
  key: string;
  label: React.ReactNode;
  disabled?: boolean;
  danger?: boolean;
  separatorBefore?: boolean;
  onClick: () => void;
}

export interface ProjectChannelStudioBridge {
  activeRunState?: 'idle' | 'running' | 'paused';
  onInspectPreviewVersion?: (artifactVersionId: number) => void;
  onInspectDiff?: (messageId: number, paths: string[]) => void;
  onWatchLumineCode?: () => void;
  onArtifactVersionUpdated?: (artifactVersionId: number) => void;
  onOpenFilesTab?: () => void;
  onOpenArchivedForum?: () => void;
  archivedForumThreadCount?: number;
  studioTeamMenuItems?: ProjectChannelStudioMenuItem[];
  studioTopNoticeSlot?: React.ReactNode;
  onStateLoaded?: (state: ProjectChannelState) => void;
}

export interface ProjectChannelChatBridge {
  onOpenPlayModal?: (buildId: number, artifactVersionId?: number) => void;
  onOpenStudio?: (buildId: number) => void;
}

export interface ProjectChannelProps {
  surface: 'chat' | 'studio';
  buildId?: number;
  channelId?: number;
  initialState?: ProjectChannelState | null;
  studioBridge?: ProjectChannelStudioBridge;
  chatBridge?: ProjectChannelChatBridge;
  onUnlinked?: () => void;
  className?: string;
}

export const LUMINE_DUTY_MODE_OPTIONS: Array<{
  value: LumineDutyMode;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    value: 'owner_only',
    label: 'Owner only',
    shortLabel: 'Owner only',
    description: 'Only the founder can @Lumine here.'
  },
  {
    value: 'team_mention',
    label: 'Team can @Lumine',
    shortLabel: 'Team',
    description:
      'Teammates can @Lumine for ideas & scoped plans. The creator always approves before Energy is spent.'
  },
  {
    value: 'manual_cli',
    label: 'Manual CLI',
    shortLabel: 'Manual CLI',
    description:
      'Pause in-channel Lumine auto-replies; mirror work from lumine-cli.'
  },
  {
    value: 'off',
    label: 'Off',
    shortLabel: 'Off',
    description: 'Lumine stays quiet in this channel.'
  }
];
