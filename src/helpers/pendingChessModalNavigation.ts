export function navigateToChatWithPendingChessModal({
  channelId,
  chatPath,
  navigate,
  onSetPendingChessModalChannelId,
  onUpdateSelectedChannelId
}: {
  channelId: number;
  chatPath: string;
  navigate: (path: string) => void;
  onSetPendingChessModalChannelId: (channelId: number | null) => void;
  onUpdateSelectedChannelId: (channelId: number) => void;
}) {
  onUpdateSelectedChannelId(channelId);
  onSetPendingChessModalChannelId(channelId);
  navigate(chatPath);
}

export function navigateToChatWithPendingOmokModal({
  channelId,
  chatPath,
  navigate,
  onSetPendingOmokModalChannelId,
  onUpdateSelectedChannelId
}: {
  channelId: number;
  chatPath: string;
  navigate: (path: string) => void;
  onSetPendingOmokModalChannelId: (channelId: number | null) => void;
  onUpdateSelectedChannelId: (channelId: number) => void;
}) {
  onUpdateSelectedChannelId(channelId);
  onSetPendingOmokModalChannelId(channelId);
  navigate(chatPath);
}
