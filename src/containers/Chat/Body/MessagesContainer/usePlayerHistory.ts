import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { socket } from '~/constants/sockets/api';
import { useAppContext } from '~/contexts';
import {
  createPlayerHistoryFeed,
  loadingPlayerHistory
} from '~/contexts/Chat/playerHistoryFeed';
import {
  matchesWorld,
  type PlayerWorld,
  type WorldFrameUpdate
} from '~/contexts/Chat/worldFrame';
import {
  GENERAL_CHAT_ID,
  getMessageWorldOrigin,
  subscribeGeneralChatFeed,
  WORLD_ORIGIN_BUILD_ID
} from '~/helpers/generalChatFeed';
import useBlockedUsers from '~/helpers/hooks/useBlockedUsers';
import type { PlayerHistoryFocus } from '../../Pins/context';

const BACKGROUND_POLL_INTERVAL_MS = 120_000;

// The messages typed inside the game, for a game's own chat. With a focus it
// is only the part of them around that message. Without a world it is idle.
export default function usePlayerHistory({
  userId,
  world,
  channelId,
  focus = null
}: {
  userId: number;
  world: PlayerWorld | null;
  channelId: number;
  focus?: PlayerHistoryFocus | null;
}) {
  const loadPlayerHistory = useAppContext(
    (v) => v.requestHelpers.loadPlayerHistory
  );
  const { blockedIds } = useBlockedUsers();
  const blockedIdsRef = useRef(blockedIds);
  blockedIdsRef.current = blockedIds;
  const feedRef = useRef<ReturnType<typeof createPlayerHistoryFeed> | null>(
    null
  );
  const scope = world
    ? `${userId}:${channelId}:${world}:${focus?.key || 0}`
    : '';
  const [loaded, setLoaded] = useState({ scope, state: loadingPlayerHistory });
  // Never the messages of the chat or the account that was open before.
  const state = loaded.scope === scope ? loaded.state : loadingPlayerHistory;

  useEffect(() => {
    if (!world) return;
    const feed = createPlayerHistoryFeed({
      loadPage: (before) =>
        loadPlayerHistory(userId, world, before ?? focus?.before ?? undefined),
      world,
      channelId,
      getBlocked: () => blockedIdsRef.current,
      onChange: (next) => setLoaded({ scope, state: next })
    });
    feedRef.current = feed;

    const refresh = (reach: 'newest' | 'oldest') => {
      if (!document.hidden) feed.refresh(reach);
    };
    const reread = (messageId: number) => {
      if (!document.hidden)
        feed.reread(`general:${GENERAL_CHAT_ID}:${messageId}`);
    };
    const catchUp = () => refresh('oldest');
    // A picture follows its message a moment later.
    const handleFrame = (update: WorldFrameUpdate) => {
      if (
        Number(update?.channelId) === GENERAL_CHAT_ID &&
        !update.subchannelId
      )
        reread(update.messageId);
    };
    // Typed or deleted in the game itself, which General never hears about.
    const handleGameChange = (update: { channelId?: number }) => {
      if (!focus && Number(update?.channelId) === channelId) refresh('newest');
    };
    const unsubscribe = subscribeGeneralChatFeed((event) => {
      if (event.type === 'message') {
        const origin = getMessageWorldOrigin(event.rawMessage.settings);
        // An opened older message is a part of the past. Nothing arrives there.
        if (
          !focus &&
          event.subchannelId === 0 &&
          !blockedIdsRef.current.has(Number(event.rawMessage.userId)) &&
          origin?.buildId === WORLD_ORIGIN_BUILD_ID &&
          matchesWorld(world, origin.landmarkId)
        )
          refresh('newest');
      } else if (
        (event.type === 'delete' || event.type === 'edit') &&
        event.subchannelId === 0
      )
        reread(event.messageId);
    });

    refresh('newest');
    const timer = focus
      ? 0
      : window.setInterval(
          () => refresh('newest'),
          BACKGROUND_POLL_INTERVAL_MS
        );
    document.addEventListener('visibilitychange', catchUp);
    window.addEventListener('online', catchUp);
    socket.on('connect', catchUp);
    socket.on('chat_world_frame', handleFrame);
    socket.on('player_history_changed', handleGameChange);
    return () => {
      feed.stop();
      feedRef.current = null;
      setLoaded({ scope: '', state: loadingPlayerHistory });
      unsubscribe();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', catchUp);
      window.removeEventListener('online', catchUp);
      socket.off('connect', catchUp);
      socket.off('chat_world_frame', handleFrame);
      socket.off('player_history_changed', handleGameChange);
    };
    // The scope names the account, the room, the world and the focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadPlayerHistory, scope]);

  const messages = useMemo(
    () => state.messages.filter((row) => !blockedIds.has(row.userId)),
    [blockedIds, state.messages]
  );
  const loadEarlier = useCallback(() => feedRef.current?.loadEarlier(), []);
  const retry = useCallback(() => feedRef.current?.retry(), []);

  // `loaded` still has the messages of blocked people, which `messages` hides.
  return {
    ...state,
    messages,
    loaded: state.messages,
    blockedIds,
    loadEarlier,
    retry
  };
}
