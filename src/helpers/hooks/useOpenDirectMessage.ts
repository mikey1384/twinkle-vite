import { useNavigate } from 'react-router-dom';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';

export interface DirectMessageRecipient {
  id: number;
  username: string;
  profilePicUrl?: string | null;
}

// The one way a member button opens a direct message: go to the chat the two
// already share, or start a new one. `componentPath` names the caller in error
// reports. `preselectChannel` selects the channel before the chat page mounts.
export default function useOpenDirectMessage(componentPath: string) {
  const navigate = useNavigate();
  const loadDMChannel = useAppContext((v) => v.requestHelpers.loadDMChannel);
  const reportError = useAppContext((v) => v.requestHelpers.reportError);
  const onOpenNewChatTab = useChatContext((v) => v.actions.onOpenNewChatTab);
  const onUpdateSelectedChannelId = useChatContext(
    (v) => v.actions.onUpdateSelectedChannelId
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const username = useKeyContext((v) => v.myState.username);
  const profilePicUrl = useKeyContext((v) => v.myState.profilePicUrl);

  return async function openDirectMessage(
    recipient: DirectMessageRecipient,
    { preselectChannel = false }: { preselectChannel?: boolean } = {}
  ) {
    const { channelId, pathId } = await loadDMChannel({ recipient });
    if (!pathId) {
      if (!recipient?.id) {
        return reportError({
          componentPath,
          message: `openDirectMessage: recipient userId is null. recipient: ${JSON.stringify(
            recipient
          )}`
        });
      }
      onOpenNewChatTab({
        user: { username, id: userId, profilePicUrl },
        recipient: {
          username: recipient.username,
          id: recipient.id,
          profilePicUrl: recipient.profilePicUrl
        }
      });
    }
    // A new chat has no channel yet; opening its tab already selected it.
    if (preselectChannel && pathId) onUpdateSelectedChannelId(channelId);
    setTimeout(() => navigate(pathId ? `/chat/${pathId}` : `/chat/new`), 0);
  };
}
