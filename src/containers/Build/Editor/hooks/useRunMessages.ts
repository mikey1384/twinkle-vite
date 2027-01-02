import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { socket } from '~/constants/sockets/api';
import { createBuildChatClientMessageId } from '../helpers/chatMessages';
import {
  addBuildRunMessagesToChat,
  normalizeBuildRunMessages
} from '../helpers/runMessages';
import type {
  BuildRunMessage,
  BuildRunMessagesView,
  ChatMessage
} from '../types';

const ACK_TIMEOUT_MS = 10_000;
const LOAD_RETRY_MS = 2_000;
const LOAD_ATTEMPTS = 3;

// Messages sent while Lumine works, without restarting the run. The server
// says which run takes them (`openRequestId`); until it does (switched off, or
// an older API) nothing here is used and a message restarts the run as before.
export default function useRunMessages({
  buildId,
  enabled,
  getLatestChatMessages,
  replaceChatMessages
}: {
  buildId: number;
  enabled: boolean;
  getLatestChatMessages: () => ChatMessage[];
  replaceChatMessages: (messages: ChatMessage[]) => void;
}) {
  const [messages, setMessages] = useState<Record<number, BuildRunMessage>>({});
  const [switchingId, setSwitchingId] = useState<number | null>(null);
  const [stoppingId, setStoppingId] = useState<number | null>(null);
  const openRequestIdRef = useRef('');
  const followedRunsRef = useRef(new Set<string>());
  // A send that got no answer keeps its ID, so sending it again cannot make
  // a second copy.
  const unansweredRef = useRef<{ text: string; clientMessageId: string } | null>(
    null
  );
  const chatRef = useRef({ getLatestChatMessages, replaceChatMessages });
  chatRef.current = { getLatestChatMessages, replaceChatMessages };

  const apply = useCallback(
    (incoming: BuildRunMessage[]) => {
      if (!incoming.length) return;
      const nextChat = addBuildRunMessagesToChat(
        chatRef.current.getLatestChatMessages(),
        incoming
      );
      if (nextChat) chatRef.current.replaceChatMessages(nextChat);
      setMessages((current) => ({
        ...current,
        ...Object.fromEntries(
          incoming.map((message) => [message.messageId, message])
        )
      }));
    },
    []
  );

  useEffect(() => {
    openRequestIdRef.current = '';
    unansweredRef.current = null;
    setMessages({});
    setSwitchingId(null);
    setStoppingId(null);
    if (!enabled || !(buildId > 0)) return;
    let gone = false;
    let retryTimer = 0;

    function load(attempt = 1) {
      window.clearTimeout(retryTimer);
      socket
        .timeout(ACK_TIMEOUT_MS)
        .emit(
          'build_run_messages_load',
          { buildId },
          (error: unknown, state: any) => {
            if (gone || error) return;
            if (!Array.isArray(state?.messages)) {
              // Asked before this connection was signed in.
              if (attempt < LOAD_ATTEMPTS)
                retryTimer = window.setTimeout(
                  () => load(attempt + 1),
                  LOAD_RETRY_MS
                );
              return;
            }
            openRequestIdRef.current = String(state.openRequestId || '');
            apply(normalizeBuildRunMessages(state.messages));
          }
        );
    }
    function handleConnect() {
      load();
    }
    function handleChange(event: any) {
      if (Number(event?.buildId) !== buildId) return;
      if (event.openRequestId) {
        openRequestIdRef.current = String(event.openRequestId);
      } else if (event.requestId === openRequestIdRef.current) {
        openRequestIdRef.current = '';
      }
      const changed = normalizeBuildRunMessages(event.messages);
      apply(changed);
      if (changed.length) {
        setSwitchingId(null);
        setStoppingId(null);
      }
      for (const { nextRequestId } of changed) {
        if (!nextRequestId || followedRunsRef.current.has(nextRequestId))
          continue;
        // The server started this run; this page shows it like its own.
        followedRunsRef.current.add(nextRequestId);
        socket.emit('build_resume_run', { buildId, requestId: nextRequestId });
      }
    }
    load();
    socket.on('connect', handleConnect);
    socket.on('build_run_messages', handleChange);
    return () => {
      gone = true;
      window.clearTimeout(retryTimer);
      socket.off('connect', handleConnect);
      socket.off('build_run_messages', handleChange);
    };
  }, [apply, buildId, enabled]);

  // 'ordinary': this run takes no messages, so the caller sends it as before.
  async function sendToRun({
    requestId,
    text,
    messageContext
  }: {
    requestId: string;
    text: string;
    messageContext?: string | null;
  }): Promise<'sent' | 'not_sent' | 'ordinary'> {
    if (!requestId || openRequestIdRef.current !== requestId) return 'ordinary';
    const clientMessageId =
      unansweredRef.current?.text === text
        ? unansweredRef.current.clientMessageId
        : createBuildChatClientMessageId({ buildId, role: 'user' });
    unansweredRef.current = { text, clientMessageId };
    const answer = await new Promise<any>((resolve) => {
      socket.timeout(ACK_TIMEOUT_MS).emit(
        'build_run_message_send',
        {
          buildId,
          requestId,
          message: text,
          messageContext: messageContext || undefined,
          clientMessageId
        },
        (error: unknown, value: any) => resolve(error ? null : value)
      );
    });
    if (answer?.status === 'accepted') {
      unansweredRef.current = null;
      apply(normalizeBuildRunMessages([answer.message]));
      return 'sent';
    }
    if (answer?.status === 'closed') {
      // Nothing was stored.
      unansweredRef.current = null;
      if (openRequestIdRef.current === requestId) openRequestIdRef.current = '';
      return 'ordinary';
    }
    if (answer?.status === 'full')
      throw new Error(
        'Lumine already has 10 messages from you to read. Wait until it reads them, then send this again.'
      );
    return 'not_sent';
  }

  const switchNow = useCallback(
    (messageId: number) => {
      const message = messages[messageId];
      if (!message || message.status !== 'waiting') return;
      setSwitchingId(messageId);
      socket.timeout(ACK_TIMEOUT_MS).emit(
        'build_run_message_switch',
        {
          buildId,
          requestId: message.requestId,
          clientMessageId: message.clientMessageId
        },
        (error: unknown, value: any) => {
          if (error || !value?.marked) setSwitchingId(null);
        }
      );
    },
    [buildId, messages]
  );

  const stopLater = useCallback(
    (messageId: number) => {
      const message = messages[messageId];
      if (!message) return;
      setStoppingId(messageId);
      socket.emit('build_stop', {
        buildId,
        requestId: message.requestId,
        stopReason: 'user'
      });
      // The answer is the message's own change (handleChange). Without one,
      // the button can be pressed again.
      window.setTimeout(
        () =>
          setStoppingId((current) => (current === messageId ? null : current)),
        ACK_TIMEOUT_MS
      );
    },
    [buildId, messages]
  );

  const view = useMemo<BuildRunMessagesView>(
    () => ({
      byId: messages,
      switchingId,
      onSwitch: switchNow,
      stoppingId,
      onStop: stopLater
    }),
    [messages, stopLater, stoppingId, switchNow, switchingId]
  );
  return { runMessages: view, sendToRun };
}
