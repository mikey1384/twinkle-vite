import { getLumineChatKind } from './lumineChats';

export function determineSelectedChatTab({
  currentSelectedChatTab,
  selectedChatTab,
  selectedChannel
}: {
  currentSelectedChatTab: string;
  selectedChatTab?: string;
  selectedChannel?: any;
}) {
  if (selectedChatTab) return selectedChatTab;
  // opening a chat that is not under the Lumine tab goes back to Home, where
  // its row is
  if (currentSelectedChatTab === 'lumine' && !getLumineChatKind(selectedChannel)) {
    return 'home';
  }
  return currentSelectedChatTab;
}
