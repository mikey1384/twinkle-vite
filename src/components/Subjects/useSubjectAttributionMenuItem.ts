import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import { useToast } from '~/contexts/Toast';
import { DESCRIPTION_LENGTH_FOR_EXTRA_REWARD_LEVEL } from '~/constants/defaultValues';

export default function useSubjectAttributionMenuItem({
  subjectId,
  byUser,
  description,
  filePath,
  uploaderId,
  username,
  locked = false
}: {
  subjectId?: number;
  byUser?: boolean;
  description?: string;
  filePath?: string;
  uploaderId?: number;
  username?: string;
  // protected by a higher-level recommender: the API refuses the change
  locked?: boolean;
}) {
  const myId = useKeyContext((v) => v.myState.userId);
  const canReward = useKeyContext((v) => v.myState.canReward);
  const canEditRewardLevel = useKeyContext((v) => v.myState.canEditRewardLevel);
  const setByUser = useAppContext((v) => v.requestHelpers.setByUser);
  const onSetByUserStatus = useContentContext((v) => v.actions.onSetByUserStatus);
  const showToast = useToast();
  const written =
    !filePath &&
    (byUser || (description?.length || 0) > DESCRIPTION_LENGTH_FOR_EXTRA_REWARD_LEVEL);
  if (
    locked ||
    !subjectId ||
    !myId ||
    (!filePath && !written) ||
    (myId !== uploaderId && !canReward && !canEditRewardLevel)
  ) return null;

  const author = myId === uploaderId ? 'me' : username;
  return {
    label: `This ${byUser ? "wasn't" : 'was'} ${written ? 'written' : 'made'} by ${author}`,
    onClick: async () => {
      try {
        const result = await setByUser({ contentType: 'subject', contentId: subjectId });
        if (result.cannotChange) {
          showToast({ message: `${result.moderatorName} has locked attribution for this post.` });
          return;
        }
        onSetByUserStatus({ contentType: 'subject', contentId: subjectId, byUser: result.byUser });
      } catch {
        showToast({ message: 'Could not update the attribution. Please try again.' });
      }
    }
  };
}
