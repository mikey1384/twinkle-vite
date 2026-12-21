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
  hasScreenshot?: boolean;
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

export interface AskLumineTargetOptions {
  queueDraft?: boolean;
  targetRunner?: 'builtin' | 'cli';
  targetAgentId?: number | null;
}

export interface ProjectChannelTargetMessage {
  id: number;
  userId: number;
  username: string;
  content: string;
  timeStamp: number;
  isLumineSender: boolean;
}

export interface ProjectChannelMessage {
  branchSuggestion?: {
    rootBuildId: number;
    branchBuildId: number;
    ownerUserId: number;
    contributorUserId: number;
    status: 'open' | 'closed' | 'declined';
  } | null;
  id: number;
  channelId: number;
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
      draftOnly?: boolean;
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
}

export interface ProjectChannelState {
  build: {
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
    isCollaborator: boolean;
    isChannelMember: boolean;
    canWrite: boolean;
    canManageLink: boolean;
    canApproveBuild: boolean;
    canInvokeLumine: boolean;
    canUseCliMirror: boolean;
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
