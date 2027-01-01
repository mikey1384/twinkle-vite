import { useEffect, useMemo, useRef, useState } from 'react';
import { socket as defaultSocket } from '~/constants/sockets/api';
import {
  applyProjectChannelLumineStreamEvent,
  collectTerminalProjectChannelMessageIds,
  PROJECT_CHANNEL_LUMINE_STREAM_EVENT,
  reconcileLiveRunsWithMessages
} from './lumineStreamState';
import type {
  ProjectChannelLiveRunState,
  ProjectChannelLumineStreamEvent,
  ProjectChannelMessage
} from './types';

export {
  applyProjectChannelLumineStreamEvent,
  PROJECT_CHANNEL_LUMINE_STREAM_EVENT,
  reconcileLiveRunsWithMessages
};

export function useProjectChannelLumineStream({
  channelId,
  subchannelId = 0,
  messages: channelMessages,
  socketClient = defaultSocket
}: {
  channelId: number;
  subchannelId?: number;
  messages: ProjectChannelMessage[];
  socketClient?: {
    on: (event: string, listener: (...args: any[]) => void) => any;
    off: (event: string, listener: (...args: any[]) => void) => any;
  } | null;
}): Map<number, ProjectChannelLiveRunState> {
  const room = [channelId, subchannelId].join('/');
  const liveRoom = useRef(room);
  const messages = useMemo(() => channelMessages.filter((message) =>
    message.channelId === channelId && Number(message.subchannelId ?? 0) === subchannelId
  ), [channelId, subchannelId, channelMessages]);
  const [liveRunsByMessageId, setLiveRunsByMessageId] = useState<
    Map<number, ProjectChannelLiveRunState>
  >(() => reconcileLiveRunsWithMessages(new Map(), messages));
  const terminalMessageIdsRef = useRef<Set<number>>(
    collectTerminalProjectChannelMessageIds(messages)
  );
  const deletedMessageIdsRef = useRef<Set<number>>(new Set());
  terminalMessageIdsRef.current =
    collectTerminalProjectChannelMessageIds(messages);

  // Clear stale state when switching channels
  useEffect(() => {
    liveRoom.current = room;
    deletedMessageIdsRef.current = new Set();
    setLiveRunsByMessageId(() =>
      reconcileLiveRunsWithMessages(new Map(), messages)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  // Seed from hydrated message.liveRun and prune entries once messages leave 'building'
  useEffect(() => {
    setLiveRunsByMessageId((prev) => {
      const reconciled = reconcileLiveRunsWithMessages(prev, messages);
      if (deletedMessageIdsRef.current.size === 0) return reconciled;
      let pruned = false;
      const next = new Map(reconciled);
      for (const deletedId of deletedMessageIdsRef.current) {
        if (next.delete(deletedId)) {
          pruned = true;
        }
      }
      return pruned ? next : reconciled;
    });
  }, [messages]);

  useEffect(() => {
    if (!channelId || !socketClient) return;
    function handleStreamEvent(payload: ProjectChannelLumineStreamEvent) {
      const terminalIds =
        deletedMessageIdsRef.current.size > 0
          ? new Set<number>([
              ...terminalMessageIdsRef.current,
              ...deletedMessageIdsRef.current
            ])
          : terminalMessageIdsRef.current;
      setLiveRunsByMessageId((prev) =>
        applyProjectChannelLumineStreamEvent(
          prev,
          payload,
          channelId,
          terminalIds,
          subchannelId
        )
      );
    }
    function handleChatMessageDeleted(payload: {
      channelId?: number;
      messageId?: number;
    }) {
      const deletedId = Number(payload?.messageId || 0);
      if (
        Number(payload?.channelId) !== Number(channelId) ||
        deletedId <= 0
      ) {
        return;
      }
      deletedMessageIdsRef.current.add(deletedId);
      setLiveRunsByMessageId((prev) => {
        if (!prev.has(deletedId)) return prev;
        const next = new Map(prev);
        next.delete(deletedId);
        return next;
      });
    }
    socketClient.on(PROJECT_CHANNEL_LUMINE_STREAM_EVENT, handleStreamEvent);
    socketClient.on('chat_message_deleted', handleChatMessageDeleted);
    return () => {
      socketClient.off(PROJECT_CHANNEL_LUMINE_STREAM_EVENT, handleStreamEvent);
      socketClient.off('chat_message_deleted', handleChatMessageDeleted);
    };
  }, [channelId, subchannelId, socketClient]);

  return liveRoom.current === room ? liveRunsByMessageId : new Map<number, ProjectChannelLiveRunState>();
}
