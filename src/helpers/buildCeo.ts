// The app's CEO: a teammate the owner lets run the main app
// (twinkle-api helpers/build/ceo.ts decides; these are only the words and types).
export interface BuildCeo {
  userId: number;
  username: string;
  profilePicUrl?: string | null;
  canPublish: boolean;
  canMerge: boolean;
}

export interface BuildGiftState {
  published: boolean;
  openSource: boolean;
  openJoining: boolean;
  teamChat: boolean;
  giverUserId: number;
  giverOnTeam: boolean;
  giverIsCeo: boolean;
  canPublish: boolean;
  canMerge: boolean;
}

export interface BuildGiftOptions {
  buildId: number;
  keepOpenTeam: boolean;
  stayOnTeam: boolean;
  becomeCeo: boolean;
}

export function ceoPowersText({
  canPublish = true,
  canMerge = true
}: { canPublish?: boolean; canMerge?: boolean } = {}) {
  const powers = ['direct Lumine', 'save changes'];
  if (canPublish) powers.push('publish');
  if (canMerge) powers.push('merge branches into Main');
  return `${powers.slice(0, -1).join(', ')} and ${powers[powers.length - 1]}`;
}

export const ceoLimitsText =
  'can’t delete or transfer the app, or change its shares, rewards or owner settings';

// The owner just ended the role while an update waited for its review.
export const ceoReviewClosedText =
  'The update they sent for review was closed too. You can send it yourself with Update App.';

// What to tell the owner when a CEO change didn't save. The server's own
// sentences are clear; its bare "Internal server error" and a dropped
// connection are not.
export function ceoSaveErrorText(error: any) {
  const status = Number(error?.status || 0);
  if (error?.isTransportError) {
    return 'Couldn’t reach the server. Check your connection, then try again.';
  }
  if (error?.code === 'ceo_not_teammate') {
    return 'They aren’t on the team anymore. Choose someone else, or invite them again.';
  }
  if (status >= 400 && status < 500 && error?.message) {
    return String(error.message);
  }
  return 'That didn’t save. Please try again.';
}

export interface AppPeople {
  rootBuildId: number;
  onBranch: boolean;
  ownerUserId: number;
  ownerUsername: string;
  ownerProfilePicUrl: string;
  viewerIsOwner: boolean;
}

// Who the app belongs to, seen from Main or from one of its branches. A
// branch has its own owner, who is not the app's.
export function getAppPeople(
  build: {
    id: number;
    userId: number;
    username?: string | null;
    profilePicUrl?: string | null;
    contributionRootBuildId?: number | null;
    rootBuildUserId?: number | null;
    rootBuildUsername?: string | null;
    rootBuildProfilePicUrl?: string | null;
  },
  viewerId?: number | null
): AppPeople {
  const rootId = Number(build.contributionRootBuildId || 0);
  const onBranch = rootId > 0 && rootId !== Number(build.id);
  const ownerUserId = Number(
    (onBranch ? build.rootBuildUserId : build.userId) || 0
  );
  return {
    rootBuildId: onBranch ? rootId : Number(build.id),
    onBranch,
    ownerUserId,
    ownerUsername: (onBranch ? build.rootBuildUsername : build.username) || '',
    ownerProfilePicUrl:
      (onBranch ? build.rootBuildProfilePicUrl : build.profilePicUrl) || '',
    viewerIsOwner: ownerUserId > 0 && ownerUserId === Number(viewerId || 0)
  };
}

export function teamSizeText(
  invites: { acceptedAt?: number | null }[],
  ceo: BuildCeo | null
) {
  const joined = invites.filter(({ acceptedAt }) => Number(acceptedAt) > 0);
  const invited = invites.length - joined.length;
  const others = joined.length - (ceo ? 1 : 0);
  const parts: string[] = [];
  if (others > 0) {
    parts.push(
      `${others} ${ceo ? 'other ' : ''}${others === 1 ? 'teammate' : 'teammates'}`
    );
  } else if (!ceo) {
    parts.push('No teammates yet');
  }
  if (invited > 0) parts.push(`${invited} invited`);
  return parts.join(' · ');
}
