import type { BuildContributionAccess } from '~/helpers/buildProjectHelpers';
import type { BuildCeo } from '~/helpers/buildCeo';
import type { BranchMainUpdateNoticeControl } from '../BranchMainUpdateNotice';
import type {
  BuildContributionLumineFix,
  BuildContributionLumineFixDetails
} from '~/components/Build/ContributionLumineFix';

export type BuildCollaborationMode = 'private' | 'open_source';
export type BuildContributionStatus = 'none' | 'draft' | 'merging' | 'merged';

export interface BuildContributionFileDiff {
  path: string;
  status: 'added' | 'updated' | 'deleted';
  baseContent?: string;
  currentContent?: string;
  contributionContent?: string;
  mergeStatus?: 'clean' | 'conflict' | 'unchanged';
  conflictType?: string;
  autoMergedContent?: string;
}

export interface BuildProjectFile {
  path: string;
  content?: string;
}

export interface BuildLike {
  isPublic?: boolean;
  id: number;
  userId: number;
  title: string;
  collaborationMode?: BuildCollaborationMode | 'contribution';
  contributionAccess?: BuildContributionAccess;
  contributionRootBuildId?: number | null;
  contributionBranchNumber?: number | null;
  contributionStatus?: BuildContributionStatus;
  contributionContributorId?: number | null;
  username?: string;
  profilePicUrl?: string | null;
  rootBuildUserId?: number | null;
  rootBuildUsername?: string | null;
  rootBuildProfilePicUrl?: string | null;
  rootBuildTitle?: string | null;
  // on Main: the teammate the owner lets run it
  ceo?: BuildCeo | null;
  // The identity of the contributor's work: the delta between the branch and
  // the base it was branched from. Empty means a freshly branched or fully
  // merged branch — nothing to hand to the owner.
  contributionRevisionHash?: string | null;
  // The author's open hand-over to the owner (0 / '' when none is waiting).
  contributionSubmittedAt?: number | null;
  contributionSubmittedRevisionHash?: string | null;
  updatedAt?: number | null;
  code?: string | null;
  projectFiles?: BuildProjectFile[] | null;
  pendingCollaborationRequestCount?: number | null;
}

export interface BuildProjectLumineFixControl {
  checking: boolean;
  contributionBuildId: number;
  fix: BuildContributionLumineFix | null;
  details: BuildContributionLumineFixDetails | null;
  selectedModel: string;
  loading: string;
  error: string;
  canSponsor: boolean;
  applyCanonicalUpdate: (result: any) => boolean;
  onOpenSponsor: () => void;
  onSelectModel: (model: string) => void;
  onSponsor: () => void;
  onApply: () => void;
}

export type BuildForumAuthorRole = 'user' | 'lumine';

export interface BuildForumActivityPosition {
  activitySeq: number;
}

export type BuildForumNewsEventType =
  'branchUpdates' | 'branchMerged' | 'mainReplaced' | 'mainPublished';

export interface BuildForumThread {
  id: number;
  buildId: number;
  contributionBuildId?: number | null;
  branchId?: number | null;
  branchTitle?: string | null;
  branchContributorId?: number | null;
  branchContributionBranchNumber?: number | null;
  branchContributionStatus?: BuildContributionStatus | null;
  branchContributorUsername?: string | null;
  branchContributorProfilePicUrl?: string | null;
  userId: number;
  authorRole?: BuildForumAuthorRole | null;
  eventType?: BuildForumNewsEventType | string | null;
  subjectBuildId?: number | null;
  broadcastToBranches?: number | null;
  subjectBranchTitle?: string | null;
  subjectBranchNumber?: number | null;
  subjectBranchStatus?: BuildContributionStatus | null;
  title: string;
  body: string;
  replyCount?: number | null;
  likeCount?: number | null;
  likedByViewer?: number | boolean | null;
  lastReplyAt?: number | null;
  lastReplyUserId?: number | null;
  username?: string | null;
  profilePicUrl?: string | null;
  lastReplyUsername?: string | null;
  lastReplyProfilePicUrl?: string | null;
  createdAt?: number | null;
  updatedAt?: number | null;
}

export interface BuildForumReply {
  id: number;
  threadId: number;
  buildId: number;
  contributionBuildId?: number | null;
  userId: number;
  authorRole?: BuildForumAuthorRole | null;
  replyToReplyId?: number | null;
  replyToUserId?: number | null;
  replyToUsername?: string | null;
  replyToProfilePicUrl?: string | null;
  replyToBody?: string | null;
  body: string;
  likeCount?: number | null;
  likedByViewer?: number | boolean | null;
  username?: string | null;
  profilePicUrl?: string | null;
  createdAt?: number | null;
}

export interface BuildContributorInvite {
  userId: number;
  username?: string | null;
  profilePicUrl?: string | null;
  acceptedAt?: number | null;
  declinedAt?: number | null;
}

export interface BuildCollaborationRequest {
  id: number;
  inviteId?: number;
  buildId: number;
  requesterUserId: number;
  ownerUserId: number;
  message: string;
  status: 'pending' | 'invited' | 'accepted' | 'rejected' | 'canceled';
  ownerHidden?: number;
  username?: string | null;
  profilePicUrl?: string | null;
  createdAt?: number | null;
  updatedAt?: number | null;
}

export interface CollaborationPanelProps {
  build: BuildLike;
  embedded?: boolean;
  isOwner: boolean;
  onBuildPatch: (patch: Record<string, any>, onlyForBuildId?: number) => void;
  onBuildReload?: () => Promise<void> | void;
  onContributionBranchCreated?: (branch: BuildLike) => void;
  onCanonicalMerge: (payload: {
    build?: Record<string, any> | null;
    projectFiles?: BuildProjectFile[] | null;
    filesHash?: string | null;
  }) => void;
  onVersionProjectFilesUpdate?: (payload: {
    build?: Record<string, any> | null;
    projectFiles?: BuildProjectFile[] | null;
    filesHash?: string | null;
  }) => void;
  onAcceptedContributorCountChange?: (count: number) => void;
  onBeforeContributionAction?: (
    action: 'merge' | 'replace' | 'update-from-main' | 'complete-merge'
  ) => Promise<{
    ready: boolean;
  }>;
  onAskLumineToResolveConflicts?: (
    paths: string[]
  ) => Promise<boolean> | boolean;
  mainUpdateNoticeControl?: BranchMainUpdateNoticeControl | null;
  // A Lumine run is working on this build (the open branch).
  lumineRunActive?: boolean;
  projectLumineFixControl?: BuildProjectLumineFixControl | null;
  onOpenCollaborationSettings?: () => void;
  initialScrollTop?: number;
  onScrollTopChange?: (scrollTop: number) => void;
  initialSelectedForumThreadId?: number;
  onSelectedForumThreadChange?: (threadId: number) => void;
  onProjectChannelArtifactVersionUpdated?: (artifactVersionId: number) => void;
  onInspectProjectChannelPreview?: (artifactVersionId: number) => void;
  onInspectProjectChannelDiff?: (messageId: number, paths: string[]) => void;
  onWatchProjectChannelLumineCode?: () => void;
  onProjectChannelLinked?: () => void;
  hideProjectChannel?: boolean;
  archivedForumModalOnly?: boolean;
  onCloseArchivedForumModal?: () => void;
}
