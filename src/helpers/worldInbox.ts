import { toTrustedHostAvatarUrl } from './buildProfilePicUrl';

export interface Person {
  id: number;
  username: string;
  profilePicUrl?: string | null;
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
        profilePicUrl:
          typeof user.profilePicUrl === 'string' && user.profilePicUrl.trim()
            ? user.profilePicUrl.trim()
            : null,
        channelId: Number(channel.id),
        unread: Number(channel.numUnreads) || 0
      }
    : null;
}

export function resolveWorldInboxAvatarSrc(
  profilePicUrl: string | null | undefined,
  cloudFrontBaseUrl: string
): string {
  return toTrustedHostAvatarUrl({
    src: profilePicUrl,
    cloudFrontBaseUrl
  });
}

export function formatWorldInboxTime(
  unixSeconds: number,
  nowMs: number = Date.now()
): string {
  const date = new Date(unixSeconds * 1000);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date(nowMs);
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit'
    });
  }
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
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
