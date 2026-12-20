export interface Person {
  id: number;
  username: string;
  channelId?: number;
  unread?: number;
}
export interface Line {
  id: number;
  channelId: number;
  userId: number;
  content?: string;
  timeStamp: number;
  rootType?: string;
  isNotification?: boolean;
  fileName?: string;
  transactionDetails?: unknown;
}

export function directPartner(channel: any, viewerId: number): Person | null {
  if (!viewerId || !channel?.twoPeople || !Number(channel.id)) return null;
  const pair = [Number(channel.member1), Number(channel.member2)];
  const id = pair.find((n) => n !== viewerId);
  if (!id || !pair.includes(viewerId)) return null;
  const user = channel.members?.find((m: Person) => Number(m.id) === id);
  return user?.username
    ? {
        id,
        username: user.username,
        channelId: Number(channel.id),
        unread: Number(channel.numUnreads) || 0
      }
    : null;
}

// General is a possible fallback for a revoked channel. Never display it in a DM.
export function directHistory(
  data: any,
  channelId: number,
  viewerId: number,
  partnerId: number
) {
  if (
    Number(data?.channel?.id) !== channelId ||
    directPartner(data?.channel, viewerId)?.id !== partnerId ||
    !Array.isArray(data?.messages)
  )
    throw new Error('Unavailable conversation');
  return conversationLines(data.messages, channelId);
}

export function conversationLines(rows: Line[], channelId: number) {
  const seen = new Map<number, Line>();
  for (const row of rows) {
    if (row?.id && Number(row.channelId) === channelId)
      seen.set(Number(row.id), row);
  }
  return [...seen.values()].sort((a, b) => a.id - b.id);
}
