import React, { useEffect } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { useAppContext, useExploreContext, useKeyContext } from '~/contexts';
import type {
  SavedAICard,
  SavedAICards
} from '~/contexts/Explore/savedAICards';

const rowClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.4rem 6px;
  margin-bottom: 1.2rem;
  font-size: max(1.2rem, 12px);
  color: var(--tw-muted, #475569);
  & button {
    border-radius: 9px;
    @media (pointer: coarse) {
      min-height: 44px;
    }
  }
`;

export default function SaveCardControl({
  card,
  onViewSaved
}: {
  card: SavedAICard;
  onViewSaved: () => void;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const requestSave = useAppContext((v) => v.requestHelpers.requestAICardSave);
  const store: SavedAICards = useExploreContext((v) => v.saved);
  const status = useExploreContext((v) =>
    v.saved.userId === userId ? v.savedCards.status[card.id] : undefined
  );

  useEffect(() => {
    if (userId && store.userId === userId) {
      void store.checkOrChange(requestSave, card);
    }
    // Recheck on opening this card, not on every listing or offer event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, store, card.id]);

  const checking = !!userId && status?.saved === undefined;
  const saved = status?.saved;
  const pending = checking ? !status?.error : !!status?.pending;

  return (
    <div className={rowClass}>
      <Button
        size="sm"
        color="theme"
        variant={saved ? 'soft' : 'outline'}
        tactile
        loading={pending}
        aria-pressed={saved}
        style={{ width: '86px', padding: '0 6px' }}
        title={saved ? 'Remove from saved cards' : 'Save privately'}
        onClick={() => {
          if (!userId) return onOpenSigninModal();
          if (store.userId !== userId) return;
          void store.checkOrChange(
            requestSave,
            card,
            checking ? undefined : !saved
          );
        }}
      >
        {!pending && <Icon icon={saved ? 'bookmark' : ['far', 'bookmark']} />}
        {checking && status?.error ? 'Retry' : saved ? 'Saved' : 'Save'}
      </Button>
      <span title="Only you can see your saves.">
        <Icon icon="lock" /> Private
      </span>
      {saved && (
        <Button
          variant="ghost"
          size="sm"
          color="theme"
          style={{ padding: '0 6px', marginLeft: 'auto' }}
          onClick={onViewSaved}
        >
          View saved
        </Button>
      )}
      {status?.error && (
        <span role="alert" style={{ color: 'var(--tw-danger-ink, #b91c1c)' }}>
          {checking
            ? 'Couldn’t check your saves.'
            : 'Couldn’t update your saves. Try again.'}
        </span>
      )}
    </div>
  );
}
