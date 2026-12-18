import { useEffect, useRef, useState } from 'react';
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
  messages,
  socketClient = defaultSocket
}: {
  channelId: number;
  messages: ProjectChannelMessage[];
  socketClient?: {
    on: (event: string, listener: (...args: any[]) => void) => any;
    off: (event: string, listener: (...args: any[]) => void) => any;
  } | null;
}): Map<number, ProjectChannelLiveRunState> {
  const [liveRunsByMessageId, setLiveRunsByMessageId] = useState<
    Map<number, ProjectChannelLiveRunState>
  >(() => reconcileLiveRunsWithMessages(new Map(), messages));
  const terminalMessageIdsRef = useRef<Set<number>>(
    collectTerminalProjectChannelMessageIds(messages)
  );
  terminalMessageIdsRef.current =
    collectTerminalProjectChannelMessageIds(messages);

  // Clear stale state when switching channels
  useEffect(() => {
    setLiveRunsByMessageId(() =>
      reconcileLiveRunsWithMessages(new Map(), messages)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelId]);

  // Seed from hydrated message.liveRun and prune entries once messages leave 'building'
  useEffect(() => {
    setLiveRunsByMessageId((prev) =>
      reconcileLiveRunsWithMessages(prev, messages)
    );
  }, [messages]);

  useEffect(() => {
    if (!channelId || !socketClient) return;
    function handleStreamEvent(payload: ProjectChannelLumineStreamEvent) {
      setLiveRunsByMessageId((prev) =>
        applyProjectChannelLumineStreamEvent(
          prev,
          payload,
          channelId,
          terminalMessageIdsRef.current
        )
      );
    }
    socketClient.on(PROJECT_CHANNEL_LUMINE_STREAM_EVENT, handleStreamEvent);
    return () => {
      socketClient.off(PROJECT_CHANNEL_LUMINE_STREAM_EVENT, handleStreamEvent);
    };
  }, [channelId, socketClient]);

  return liveRunsByMessageId;
}
