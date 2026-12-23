import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppContext, useKeyContext } from '~/contexts';
import { useToast } from '~/contexts/Toast';
import { socket } from '~/constants/sockets/api';
import {
  isDefinitivePinHistoryDenial,
  mergePinHistoryPage,
  mergePinPage,
  pinHistoryReconnectAction,
  pinJumpDestination,
  reloadPinHistoryWindowAtRevision,
  type ChatPinHistory,
  type ChatPinScope,
  type ChatPinSnapshot
} from '~/helpers/chatPins';
import type {
  ChatPinHistoryView,
  ChatPinLiveReveal,
  ChatPinsController,
  PlayerHistoryFocus
} from './context';

export default function usePins(scope: ChatPinScope): ChatPinsController {
  const userId = useKeyContext((v) => v.myState.userId);
  const loadChatPins = useAppContext((v) => v.requestHelpers.loadChatPins);
  const updateChatPin = useAppContext((v) => v.requestHelpers.updateChatPin);
  const loadChatPinContext = useAppContext(
    (v) => v.requestHelpers.loadChatPinContext
  );
  const loadChatMessage = useAppContext(
    (v) => v.requestHelpers.loadChatMessage
  );
  const toast = useToast();
  const scopeKey = `${userId}:${scope.channelId}:${scope.subchannelId}:${scope.topicId}`;
  const [controllerScope, setControllerScope] = useState(scopeKey);
  const [snapshot, setSnapshot] = useState<ChatPinSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [dialogShown, setDialogShown] = useState(false);
  const [history, setHistory] = useState<ChatPinHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [highlightId, setHighlightId] = useState(0);
  const [liveReveal, setLiveReveal] = useState<ChatPinLiveReveal | null>(
    null
  );
  const [playerHistory, setPlayerHistory] =
    useState<PlayerHistoryFocus | null>(null);
  const alive = useRef(true);
  const reading = useRef(0);
  const historyRequest = useRef(0);
  const historyRevision = useRef(0);
  const jumpRequest = useRef(0);
  const messageReads = useRef(new Map<number, number>());
  const pending = useRef(false);
  const paging = useRef(false);
  const historyView = useRef<ChatPinHistoryView | null>(null);
  const snapshotRef = useRef(snapshot);
  const historyRef = useRef(history);
  const scopeRef = useRef(scopeKey);
  scopeRef.current = scopeKey;
  snapshotRef.current = snapshot;
  historyRef.current = history;

  useEffect(() => {
    alive.current = true;
    void refresh();
    function invalidate(event: { channelId: number }) {
      if (Number(event.channelId) === scope.channelId) void refresh();
    }
    function topicChanged(event: { channelId: number }) {
      if (Number(event.channelId) !== scope.channelId) return;
      historyRequest.current++;
      setHistory(null);
      setHistoryLoading(false);
      void refresh();
    }
    function messageDeleted(event: { channelId: number; messageId: number }) {
      if (Number(event.channelId) !== scope.channelId) return;
      historyRevision.current++;
      // Invalidate any in-flight hydration for this deleted message as well.
      const messageId = Number(event.messageId);
      messageReads.current.set(
        messageId,
        (messageReads.current.get(messageId) || 0) + 1
      );
      void refresh();
      setHistory(
        (current) =>
          current &&
          (Number(current.messageId) === Number(event.messageId)
            ? null
            : {
                ...current,
                messages: current.messages.filter(
                  (row) => Number(row.id) !== Number(event.messageId)
                )
              })
      );
    }
    function messageChanged(event: { channelId: number; messageId: number }) {
      if (Number(event.channelId) !== scope.channelId) return;
      historyRevision.current++;
      if (
        snapshotRef.current?.pinnedMessageIds.includes(Number(event.messageId))
      )
        void refresh();
      if (
        historyRef.current?.messages.some(
          (message) => Number(message.id) === Number(event.messageId)
        )
      ) {
        const version = historyRequest.current;
        const messageId = Number(event.messageId);
        const read = (messageReads.current.get(messageId) || 0) + 1;
        messageReads.current.set(messageId, read);
        loadChatMessage({ messageId: event.messageId, fromWriter: true })
          .then((message: any) => {
            if (
              !isCurrentScope() ||
              version !== historyRequest.current ||
              messageReads.current.get(messageId) !== read
            )
              return;
            setHistory(
              (current) =>
                current && {
                  ...current,
                  messages: current.messages.map((row) =>
                    Number(row.id) === Number(event.messageId)
                      ? { ...message, isLoaded: true }
                      : row
                  )
                }
            );
          })
          .catch(() => {
            /* Keep the last confirmed message on a failed read. */
          });
      }
    }
    function reconnect() {
      historyRevision.current++;
      void refresh();
      // Never re-jump to the pinned anchor here: reconnects happen on macOS
      // Spaces switches and deploys, and a jump would discard every page the
      // user scrolled through and drag them back to the original pin. A
      // window that already reaches the latest messages returns to live chat;
      // an older detached window is re-read in place (same jumpKey) so
      // deleted or hidden messages drop out without moving the scroll.
      // A jump already in flight re-reads after this revision bump on its own.
      if (jumpRequest.current === historyRequest.current) return;
      const action = pinHistoryReconnectAction(historyRef.current);
      if (action === 'exit') exitHistory({ keepHighlight: true });
      else if (action === 'refresh') void refreshHistoryWindow();
    }
    function focus() {
      if (document.visibilityState === 'visible') void refresh();
    }
    socket.on('chat_message_pins_changed', invalidate);
    socket.on('human_topic_state_changed', topicChanged);
    socket.on('chat_message_edited', messageChanged);
    socket.on('hide_message_attachment', messageChanged);
    socket.on('chat_message_deleted', messageDeleted);
    socket.on('connect', reconnect);
    document.addEventListener('visibilitychange', focus);
    return () => {
      alive.current = false;
      // These are request sequence counters, not DOM refs. Invalidate the
      // latest requests at cleanup (including StrictMode's setup/cleanup).
      // eslint-disable-next-line react-hooks/exhaustive-deps
      reading.current++;
      // eslint-disable-next-line react-hooks/exhaustive-deps
      historyRequest.current++;
      socket.off('chat_message_pins_changed', invalidate);
      socket.off('human_topic_state_changed', topicChanged);
      socket.off('chat_message_edited', messageChanged);
      socket.off('hide_message_attachment', messageChanged);
      socket.off('chat_message_deleted', messageDeleted);
      socket.off('connect', reconnect);
      document.removeEventListener('visibilitychange', focus);
    };
    // Requests are invalidated on every topic/subchannel change without
    // remounting the composer and losing the user's draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, scope.channelId, scope.subchannelId, scope.topicId]);

  useEffect(() => {
    if (!highlightId) return;
    const timer = setTimeout(() => setHighlightId(0), 3500);
    return () => clearTimeout(timer);
  }, [highlightId]);

  if (controllerScope !== scopeKey) {
    setControllerScope(scopeKey);
    setSnapshot(null);
    setLoading(true);
    setLoadingMore(false);
    setSavingId(null);
    setError('');
    setDialogShown(false);
    setHistory(null);
    setHistoryLoading(false);
    setHighlightId(0);
    setLiveReveal(null);
    setPlayerHistory(null);
    reading.current++;
    historyRequest.current++;
    pending.current = false;
    paging.current = false;
    messageReads.current.clear();
  }

  return useMemo(
    () => ({
      snapshot,
      loading,
      loadingMore,
      savingId,
      error,
      dialogShown,
      history,
      historyLoading,
      highlightId,
      liveReveal,
      playerHistory,
      openPlayerHistory: (messageId: number, before: string | null) => {
        exitHistory({ keepHighlight: false });
        setDialogShown(false);
        setLiveReveal(null);
        setPlayerHistory({ messageId, before, key: historyRequest.current });
      },
      showDialog: () => {
        setDialogShown(true);
        void refresh();
      },
      hideDialog: () => setDialogShown(false),
      refresh,
      loadMore,
      setPin,
      jump,
      loadHistory,
      leaveHistory: () => exitHistory({ keepHighlight: false }),
      returnToLive: () => exitHistory({ keepHighlight: true }),
      clearLiveReveal: (key: number) =>
        setLiveReveal((current) => (current?.key === key ? null : current)),
      historyView
    }),
    // Context helpers are stable; handlers capture the state listed below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      snapshot,
      loading,
      loadingMore,
      savingId,
      error,
      dialogShown,
      history,
      historyLoading,
      highlightId,
      liveReveal,
      playerHistory,
      userId,
      scope.channelId,
      scope.subchannelId,
      scope.topicId
    ]
  );

  function exitHistory({ keepHighlight }: { keepHighlight: boolean }) {
    historyRequest.current++;
    setHistory(null);
    setPlayerHistory(null);
    if (!keepHighlight) setHighlightId(0);
    setHistoryLoading(false);
  }

  // The server definitively refused this window (access revoked or the
  // pinned anchor is gone): never leave its messages on screen.
  function clearDeniedHistory(failure: any) {
    exitHistory({ keepHighlight: false });
    toast({ message: failure?.message || 'This message is no longer available.' });
    void refresh();
  }

  function isCurrentScope() {
    return alive.current && scopeRef.current === scopeKey;
  }

  async function refresh() {
    if (!scope.channelId) {
      setLoading(false);
      return;
    }
    const version = ++reading.current;
    try {
      const result = await loadChatPins(scope);
      if (!isCurrentScope() || version !== reading.current) return;
      setSnapshot((current) => mergePinPage(current, result));
      setError('');
    } catch {
      if (isCurrentScope() && version === reading.current)
        setError('Couldn’t load pinned messages. Please try again.');
    } finally {
      if (isCurrentScope() && version === reading.current) setLoading(false);
    }
  }

  async function loadMore() {
    if (paging.current || !snapshot?.nextCursor) return;
    paging.current = true;
    setLoadingMore(true);
    const version = reading.current;
    try {
      const result = await loadChatPins({
        ...scope,
        beforeId: snapshot.nextCursor
      });
      if (!isCurrentScope() || reading.current !== version) return;
      if (result.revision !== snapshot.revision) {
        await refresh();
        return;
      }
      setSnapshot((current) => mergePinPage(current, result, true));
      setError('');
    } catch {
      if (isCurrentScope())
        setError('Couldn’t load more pins. Please try again.');
    } finally {
      if (isCurrentScope()) {
        paging.current = false;
        setLoadingMore(false);
      }
    }
  }

  async function setPin(messageId: number, pinned: boolean) {
    if (pending.current || !snapshot?.canManage) return;
    pending.current = true;
    setSavingId(messageId);
    setError('');
    try {
      const result = await updateChatPin({ ...scope, messageId, pinned });
      if (!isCurrentScope()) return;
      reading.current++;
      setSnapshot((current) => mergePinPage(current, result));
      toast({ message: pinned ? 'Message pinned' : 'Message unpinned' });
    } catch (failure: any) {
      if (!isCurrentScope()) return;
      const message =
        failure?.message || 'Couldn’t update this pin. Please try again.';
      toast({ message });
      // A lost write response has an unknown outcome. Only a writer read can
      // determine whether it committed; never toggle locally on failure.
      await refresh();
    } finally {
      if (isCurrentScope()) {
        pending.current = false;
        setSavingId(null);
      }
    }
  }

  async function jump(messageId: number) {
    const version = ++historyRequest.current;
    jumpRequest.current = version;
    setHistoryLoading(true);
    setError('');
    try {
      const result = await readHistoryContext({ ...scope, messageId }, version);
      if (!result) return;
      setHighlightId(messageId);
      setPlayerHistory(null);
      setDialogShown(false);
      // The pin's context already reaches the latest messages: hand off to
      // the live list now (even from a detached window, and whether or not
      // the target is rendered yet) and let it reveal the requested message.
      // A detached copy of the newest messages could never exit on its own
      // when it is too short to scroll.
      const heldBack = !!historyView.current?.isHeldBack(messageId);
      if (pinJumpDestination(result) === 'live' && !heldBack) {
        setHistory(null);
        setLiveReveal({ messageId, key: version });
        return;
      }
      setLiveReveal(null);
      setHistory({
        ...result,
        hasNewer: result.hasNewer || heldBack,
        jumpKey: version
      });
    } catch {
      if (isCurrentScope() && version === historyRequest.current) {
        setHistory(null);
        setHighlightId(0);
        toast({
          message: 'Couldn’t open this message. It may have been removed.'
        });
        void refresh();
      }
    } finally {
      if (jumpRequest.current === version) jumpRequest.current = 0;
      if (isCurrentScope() && version === historyRequest.current)
        setHistoryLoading(false);
    }
  }

  async function loadHistory(direction: 'older' | 'newer') {
    if (!history || historyLoading) return;
    const version = ++historyRequest.current;
    setHistoryLoading(true);
    const cursor =
      direction === 'older'
        ? history.messages[history.messages.length - 1]?.id
        : history.messages[0]?.id;
    try {
      const result = await readHistoryContext(
        {
          ...scope,
          messageId: history.messageId,
          cursor,
          direction
        },
        version
      );
      if (!result) return;
      const next = mergePinHistoryPage(history, result, direction);
      if (!next) {
        // Reached the live latest messages: never stay detached.
        exitHistory({ keepHighlight: true });
        return;
      }
      // Capture the reader's anchor now, not when the request started: they
      // may have scrolled while it was pending.
      historyView.current?.captureScrollAnchor();
      setHistory(
        (current) => current && mergePinHistoryPage(current, result, direction)
      );
    } catch (failure) {
      if (!isCurrentScope() || version !== historyRequest.current) return;
      if (isDefinitivePinHistoryDenial(failure)) clearDeniedHistory(failure);
      else toast({ message: 'Couldn’t load more messages. Please try again.' });
    } finally {
      if (isCurrentScope() && version === historyRequest.current)
        setHistoryLoading(false);
    }
  }

  async function refreshHistoryWindow() {
    const start = historyRef.current;
    if (!start) return;
    const version = ++historyRequest.current;
    const isStale = () =>
      !isCurrentScope() || version !== historyRequest.current;
    const sameWindow = (latest: ChatPinHistory | null) =>
      !!latest &&
      latest.messageId === start.messageId &&
      latest.jumpKey === start.jumpKey;
    setHistoryLoading(true);
    try {
      // One consistent read of the whole window: a revision change during
      // any page restarts the full re-read (see reloadPinHistoryWindowAtRevision),
      // so a row deleted while a later page was pending is never reinstalled.
      const next = await reloadPinHistoryWindowAtRevision({
        getHistory: () =>
          sameWindow(historyRef.current) ? historyRef.current : null,
        readRevision: () => historyRevision.current,
        loadPage: async ({ cursor, direction }) => {
          const page = await loadChatPinContext({
            ...scope,
            messageId: start.messageId,
            cursor,
            direction
          });
          return isStale() ? null : page;
        }
      });
      if (!next || isStale()) return;
      historyView.current?.captureScrollAnchor();
      setHistory((latest) =>
        latest && sameWindow(latest)
          ? { ...next, jumpKey: latest.jumpKey }
          : latest
      );
    } catch (failure) {
      if (isStale()) return;
      // 403/404 are definitive: clear the window. Keep the current window and
      // scroll position only on a transient failure.
      if (isDefinitivePinHistoryDenial(failure)) clearDeniedHistory(failure);
    } finally {
      if (!isStale()) setHistoryLoading(false);
    }
  }

  async function readHistoryContext(
    input: Parameters<typeof loadChatPinContext>[0],
    version: number
  ) {
    // If an edit/deletion arrived while this query was in flight, retry from
    // the writer before using it. Never resurrect an older message snapshot.
    for (let attempt = 0; attempt < 3; attempt++) {
      const revision = historyRevision.current;
      const result = await loadChatPinContext(input);
      if (!isCurrentScope() || version !== historyRequest.current) return null;
      if (revision === historyRevision.current) return result;
    }
    throw new Error('Chat changed while loading messages');
  }
}
