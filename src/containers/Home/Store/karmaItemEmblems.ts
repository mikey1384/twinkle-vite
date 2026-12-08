import usernameEmblem from '~/assets/karma-items/username.webp';
import rewardBoostEmblem from '~/assets/karma-items/reward-boost.webp';
import fileSizeEmblem from '~/assets/karma-items/file-size.webp';
import profilePictureEmblem from '~/assets/karma-items/profile-picture.webp';
import aiCardEmblem from '~/assets/karma-items/ai-card.webp';
import donorLicenseEmblem from '~/assets/karma-items/donor-license.webp';
import recommendationBoostEmblem from '~/assets/karma-items/recommendation-boost.webp';

export const KARMA_ITEM_EMBLEMS: Record<string, string> = {
  username: usernameEmblem,
  rewardBoost: rewardBoostEmblem,
  file: fileSizeEmblem,
  profilePicture: profilePictureEmblem,
  aiCard: aiCardEmblem,
  donate: donorLicenseEmblem,
  recommendationBoost: recommendationBoostEmblem
};
