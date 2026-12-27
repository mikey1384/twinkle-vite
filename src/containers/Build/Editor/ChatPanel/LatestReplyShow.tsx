import React, { useEffect, useState } from 'react';
import ReplyShow from '~/components/Build/ReplyShow';
import { socket } from '~/constants/sockets/api';
import { useAppContext } from '~/contexts';

const READY_EVENT = 'build_reply_show_ready';

interface LatestShow {
  showId: number;
  messageId: number;
}

// Lumine's cards arrive a little after the reply they belong to, and go away
// once the creator has written again.
export default function LatestReplyShow({
  buildId,
  latestUserMessageId,
  onSend,
  onShownChange
}: {
  buildId: number;
  latestUserMessageId: number;
  onSend: (message: string) => Promise<boolean> | boolean;
  onShownChange: (card: HTMLElement | null, messageId: number) => void;
}) {
  const loadLatest = useAppContext(
    (v) => v.requestHelpers.loadLatestBuildReplyShow
  );
  const [latest, setLatest] = useState<LatestShow | null>(null);

  useEffect(() => {
    let current = true;
    setLatest(null);
    loadLatest(buildId)
      .then((found: LatestShow | null) => {
        // One that arrived meanwhile is newer than what was loaded.
        if (current && found) setLatest((prev) => prev || found);
      })
      .catch(() => {});
    socket.on(READY_EVENT, onReady);
    return () => {
      current = false;
      socket.off(READY_EVENT, onReady);
    };

    function onReady(ready: any) {
      if (Number(ready?.buildId) !== buildId) return;
      setLatest({
        showId: Number(ready.showId),
        messageId: Number(ready.messageId)
      });
    }
    // Request helpers are stable context actions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildId]);

  if (!latest || latestUserMessageId > latest.messageId) return null;
  return (
    <ReplyShow
      buildId={buildId}
      showId={latest.showId}
      canChoose
      onSend={async (message) => {
        if (!(await onSend(message))) throw new Error('not_sent');
      }}
      onShownChange={(card) => onShownChange(card, latest.messageId)}
    />
  );
}
