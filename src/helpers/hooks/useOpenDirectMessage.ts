import { useNavigate } from 'react-router-dom';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { useToast } from '~/contexts/Toast';
import { ADMIN_USER_ID } from '~/constants/defaultValues';
import { browserReportsOffline } from '~/helpers/browserNetwork';

export interface DirectMessageRecipient {
  id: number;
  username: string;
  profilePicUrl?: string | null;
}

// The one way a member button opens a direct message: go to the chat the two
// already share, or start a new one. Signed out it opens the sign-in window,
// and a failed lookup says so. `componentPath` names the caller in error
// reports. `preselectChannel` selects the channel before the chat page mounts.
export default function useOpenDirectMessage(componentPath: string) {
  const navigate = useNavigate();
  const showToast = useToast();
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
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
    if (!userId) {
      onOpenSigninModal();
      return;
    }
    // Requests retry for a while before they fail, so say it now. Still try:
    // the browser's offline flag can be out of date.
    const saidOffline = browserReportsOffline();
    if (saidOffline) {
      showToast({ message: "You're offline. Check your connection." });
    }
    let channelId: number;
    let pathId: number | null;
    try {
      ({ channelId, pathId } = await loadDMChannel({ recipient }));
    } catch (error: any) {
      if (saidOffline) return;
      showToast({
        message: error?.isTransportError
          ? "Couldn't open this chat. Check your connection and try again."
          : "Couldn't open this chat. Please try again."
      });
      return;
    }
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
    const state = Number(recipient.id) === ADMIN_USER_ID ? { ownerChat: true } : undefined;
    setTimeout(() => navigate(pathId ? `/chat/${pathId}` : `/chat/new`, { state }), 0);
  };
}
