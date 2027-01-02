import { useCallback, useEffect, useRef, useState } from 'react';
import { socket } from '~/constants/sockets/api';
import { useAppContext } from '~/contexts';

// Who can post in a project's Team Chat. The server owns the rules and checks
// every message (twinkle-api controllers/chat/model/teamChatPosting.ts); this
// reads them so the message box can say why it is closed.
export type TeamPostingMode = 'everyone' | 'chosen' | 'owner';
export type TeamMuteLength = 'hour' | 'day' | 'undone';
export interface TeamPostingPerson {
  id: number;
  username: string;
  profilePicUrl?: string | null;
}
export interface TeamPosting {
  enabled: true;
  channelId: number;
  // 0 is Main; any other is a branch's own room
  subchannelId: number;
  mode: TeamPostingMode;
  slowMode: boolean;
  posters: TeamPostingPerson[];
  mutes: Array<TeamPostingPerson & { mutedUntil: number }>;
  canManage: boolean;
  exemptIds: number[];
  viewer: {
    canPost: boolean;
    reason: 'owner' | 'chosen' | 'muted' | 'slow' | null;
    mutedUntil: number;
    slowSeconds: number;
    nextPostAt: number;
  };
  serverTime: number;
}

// A project's Team Chat before the first teammate joins.
export const ALONE_NOTE =
  'Nobody else is here yet. New teammates can read earlier messages.';

// `posting` is null where these rules don't apply: another kind of chat, the
// controls are off, or an older server.
export default function useTeamPosting({
  channelId,
  subchannelId = 0,
  lastOwnPostAt = 0,
  staleKey
}: {
  channelId: number;
  subchannelId?: number;
  // the time on this person's newest saved message here, for slow mode
  lastOwnPostAt?: number;
  // a new value reads the rules again (the server just refused a message)
  staleKey?: unknown;
}) {
  const loadTeamPosting = useAppContext((v) => v.requestHelpers.loadTeamPosting);
  const room = `${channelId}:${subchannelId}`;
  const [loaded, setLoaded] = useState<{ room: string; posting: TeamPosting | null } | null>(null);
  const clockOffset = useRef(0);
  // the newest read; an older answer that comes late is ignored
  const turn = useRef(0);
  const [, setTick] = useState(0);

  const apply = useCallback((data: any) => {
    if (data?.enabled) clockOffset.current = Number(data.serverTime) - Date.now() / 1000;
    setLoaded({ room, posting: data?.enabled ? data : null });
  }, [room]);

  const refresh = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const data = channelId ? await loadTeamPosting({ channelId, subchannelId }) : null;
      if (mine === turn.current) apply(data);
    } catch {
      // The server still checks every message, so keep what is shown.
      if (mine === turn.current) {
        setLoaded((prev) => (prev?.room === room ? prev : { room, posting: null }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helper
  }, [apply, channelId, room, subchannelId]);

  useEffect(() => {
    void refresh();
    const reads = turn;
    return () => {
      reads.current++;
    };
  }, [refresh, staleKey]);

  useEffect(() => {
    if (!channelId || !socket) return;
    const changed = (event: { channelId?: number }) => {
      if (Number(event?.channelId) === channelId) void refresh();
    };
    socket.on('team_chat_posting_changed', changed);
    return () => {
      socket.off('team_chat_posting_changed', changed);
    };
  }, [channelId, refresh]);

  const posting = loaded?.room === room ? loaded.posting : null;
  const viewer = posting?.viewer;
  const now = Date.now() / 1000 + clockOffset.current;
  const muted = viewer?.reason === 'muted';
  const nextPostAt = viewer?.slowSeconds
    ? Math.max(
        viewer.nextPostAt,
        // not from a device whose clock runs ahead: the server's word will do
        lastOwnPostAt <= now + 5 ? lastOwnPostAt + viewer.slowSeconds : 0
      )
    : 0;
  const slowLeft = Math.ceil(nextPostAt - now);
  const muteLeft = muted && viewer.mutedUntil ? viewer.mutedUntil - now : 0;

  useEffect(() => {
    if (slowLeft <= 0) return;
    const timer = setTimeout(() => setTick((tick) => tick + 1), 1000);
    return () => clearTimeout(timer);
  });

  useEffect(() => {
    if (!(muteLeft > 0)) return;
    // one second late, so the server agrees it has ended
    const timer = setTimeout(() => void refresh(), (muteLeft + 1) * 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewer?.mutedUntil, refresh]);

  return {
    loading: !!channelId && loaded?.room !== room,
    posting,
    apply,
    // closed until someone changes something, or the mute ends
    blocked: !!viewer && !viewer.canPost,
    // slow mode's short wait: what is typed stays
    waiting: !!viewer?.canPost && slowLeft > 0,
    // what the message box shows instead of a place to write
    notice: !viewer
      ? ''
      : viewer.reason === 'muted'
        ? viewer.mutedUntil
          ? `You’re muted in this chat until ${formatTeamMuteTime(viewer.mutedUntil)}.`
          : 'You’re muted in this chat until the owner undoes it.'
        : viewer.reason === 'chosen'
          ? 'Only chosen people can post here.'
          : viewer.reason === 'owner'
            ? `Only the ${posting.subchannelId ? 'branch' : 'project'} owner can post here.`
            : slowLeft > 0
              ? `Slow mode is on. You can write again in ${slowLeft} second${slowLeft === 1 ? '' : 's'}.`
              : ''
  };
}

export function formatTeamMuteTime(seconds: number) {
  const date = new Date(seconds * 1000);
  const time = { hour: 'numeric', minute: '2-digit' } as const;
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString('en-US', time)
    : date.toLocaleString('en-US', { month: 'short', day: 'numeric', ...time });
}

// Text for a message the server refused, kept in the chat so it can be copied.
export function teamPostingFailedText(reason?: string) {
  if (reason === 'slow') {
    return 'Not sent: slow mode is on. Wait a moment, then copy it and send it again.';
  }
  return reason === 'muted'
    ? 'Not sent: you’re muted in this chat. Copy it if you want to keep it.'
    : 'Not sent: you can’t post here right now. Copy it if you want to keep it.';
}
