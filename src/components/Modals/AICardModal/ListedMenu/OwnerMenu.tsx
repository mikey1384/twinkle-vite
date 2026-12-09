import React, { useState } from 'react';
import Button from '~/components/Button';
import { useAppContext, useChatContext } from '~/contexts';

export default function OwnerMenu({
  cardId,
  style
}: {
  cardId: number;
  style?: React.CSSProperties;
}) {
  const [delisting, setDelisting] = useState(false);
  const delistAICard = useAppContext((v) => v.requestHelpers.delistAICard);
  const onListAICard = useChatContext((v) => v.actions.onListAICard);
  const onRemoveListedAICard = useChatContext(
    (v) => v.actions.onRemoveListedAICard
  );

  return (
    <div
      style={{
        width: '100%',
        minWidth: 0,
        maxWidth: '100%',
        boxSizing: 'border-box',
        overflowWrap: 'anywhere',
        display: 'flex',
        justifyContent: 'center',
        flexDirection: 'column',
        alignItems: 'center',
        ...style
      }}
    >
      <Button
        variant="danger"
        stretch
        icon="redo"
        loading={delisting}
        onClick={handleCancelListing}
      >
        Cancel listing
      </Button>
    </div>
  );

  async function handleCancelListing() {
    try {
      setDelisting(true);
      const result = await delistAICard(cardId);
      if (result?.success && Number(result?.card?.id) === Number(cardId)) {
        onRemoveListedAICard(cardId);
        onListAICard({ card: result.card });
      }
    } catch (error) {
      console.error(error);
    } finally {
      setDelisting(false);
    }
  }
}
