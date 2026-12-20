import type { BuildContributionAccess } from '~/helpers/buildProjectHelpers';
import type { BuildCapabilitySnapshot } from '../types/capabilityTypes';

export interface RuntimeBuild {
  creatorId?: number;
  creatorUsername?: string;
  creatorProfilePicUrl?: string | null;
  id: number;
  userId: number;
  username: string;
  profilePicUrl?: string | null;
  title: string;
  description: string | null;
  code: string | null;
  viewCount?: number;
  // The app's official public address: a live bought/connected domain first,
  // else its free lumine.app address; null when nothing is publicly live.
  publicAddress?: { kind: 'domain' | 'free'; host: string; url: string } | null;
  numComments?: number;
  pinnedCommentId?: number | null;
  primaryArtifactId?: number | null;
  currentArtifactVersionId?: number | null;
  publishedArtifactVersionId?: number | null;
  isPublic: boolean;
  thumbnailUrl?: string | null;
  updatedAt?: number | null;
  releaseStatus?: RuntimeBuildReleaseStatus | null;
  collaborationMode?: 'private' | 'contribution' | 'open_source';
  contributionAccess?: BuildContributionAccess;
  contributionRootBuildId?: number | null;
  contributionStatus?: 'none' | 'draft' | 'merging' | 'merged' | null;
  isRewardReviewProposal?: boolean;
  hasActiveContributionInvite?: boolean;
  isFavorited?: boolean;
  // The build a favorite acts on: itself for a project, the parent for a branch.
  favoriteBuildId?: number | null;
  favoritedAt?: number | null;
  capabilitySnapshot?: BuildCapabilitySnapshot | null;
  // Present when the published app pays XP/Coins to this viewer.
  rewardRuntimeGrant?: string | null;
  projectFiles?: Array<{
    id?: number;
    path: string;
    content?: string;
    sizeBytes?: number;
    contentHash?: string;
    createdAt?: number;
    updatedAt?: number;
  }>;
  // The saved workspace's files hash (saved-workspace previews only); the
  // preview compares it with each build_version_saved signal.
  projectFilesHash?: string | null;
}

export interface RuntimeBuildReleaseStatus {
  state?: string;
  hasUnpublishedChanges?: boolean;
  diff?: {
    total?: number;
    added?: number;
    updated?: number;
    deleted?: number;
  };
}

export interface BuildCollaborationRequest {
  id: number;
  inviteId?: number;
  status: 'pending' | 'invited' | 'accepted' | 'rejected' | 'canceled';
  message?: string;
  ownerHidden?: number;
}

export interface AiUsagePolicy {
  energyPercent?: number;
  energyRemaining?: number;
  energySegments?: number;
  currentMode?: 'full_quality' | 'low_energy';
  lastUsageOverflowed?: boolean;
  resetCost?: number;
  resetPurchasesToday?: number;
  dayIndex?: number | string;
  communityFundRechargeCoinsRemaining?: number | null;
  communityFundResetEligibility?: {
    eligible?: boolean | null;
  } | null;
}
