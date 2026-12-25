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
