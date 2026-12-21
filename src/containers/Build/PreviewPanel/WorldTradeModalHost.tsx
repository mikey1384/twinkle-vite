import React, { useEffect, useRef, useState } from 'react';
import AICardModal from '~/components/Modals/AICardModal';
import TransactionModal from '~/containers/Chat/Modals/TransactionModal';

export interface WorldTradeModalRequest {
  memberId: number;
  username: string;
  channelId: number;
  pathId: number;
  initialOfferCardId?: number;
  landmarkId?: string;
  landmarkLabel?: string;
}

export interface WorldTradeModalResult {
  status: 'submitted' | 'cancelled';
  channelId?: number;
  pathId?: number;
}

export default function WorldTradeModalHost({
  request,
  onResolve
}: {
  request: WorldTradeModalRequest | null;
  onResolve: (result: WorldTradeModalResult) => void;
}) {
  const [groupObjs, setGroupObjs] = useState<Record<number, any>>({});
  const [cardId, setCardId] = useState(0);
  const completedRef = useRef<WorldTradeModalResult | null>(null);

  useEffect(() => {
    completedRef.current = null;
    setCardId(0);
  }, [request]);

  if (!request) return null;

  return (
    <>
      <TransactionModal
        stayOnPage
        initialOfferCardId={request.initialOfferCardId}
        partner={{ id: request.memberId, username: request.username }}
        channelId={request.channelId || 0}
        currentTransactionId={0}
        groupObjs={groupObjs}
        onSetGroupObjs={setGroupObjs}
        isAICardModalShown={!!cardId}
        onSetAICardModalCardId={setCardId}
        onCompleted={({ channelId, pathId }) => {
          completedRef.current = {
            status: 'submitted',
            ...(channelId ? { channelId } : {}),
            ...(pathId ? { pathId } : {})
          };
        }}
        onHide={() => {
          const outcome = completedRef.current;
          completedRef.current = null;
          if (outcome) {
            onResolve(outcome);
            return;
          }
          onResolve({
            status: 'cancelled',
            ...(request.channelId ? { channelId: request.channelId } : {}),
            ...(request.pathId ? { pathId: request.pathId } : {})
          });
        }}
      />
      {!!cardId && (
        <AICardModal
          cardId={cardId}
          modalOverModal
          onHide={() => setCardId(0)}
        />
      )}
    </>
  );
}
