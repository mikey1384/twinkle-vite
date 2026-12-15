import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';

// ModalFooter owns the outer frame. Keep the board actions together when
// the surrounding footer wraps, with any error above the whole group.
const actionsClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: calc(8 * var(--px));
  max-width: 100%;
  min-width: 0;

  > div {
    display: grid;
    grid-auto-flow: column;
    gap: inherit;
    flex: 1 1 max-content;
    min-width: 0;
  }

  button {
    min-height: 44px;
    min-width: 44px;
    font-size: calc(14 * var(--px));
    white-space: normal;
    overflow-wrap: anywhere;
  }

  /* Reserve the spinner's space before a move is submitted. */
  .confirm-move {
    min-width: 6em;
  }

  @media (max-width: 640px) {
    &[data-full-row] {
      width: 100%;
      gap: 6px;

      button {
        padding-inline: 4px;
      }

      .confirm-move {
        min-width: 5em;
      }
    }
  }

  @media (max-width: 359px) {
    > div {
      flex-basis: 100%;
      grid-auto-columns: minmax(0, 1fr);
    }
    > div:only-child {
      grid-auto-columns: auto;
    }
  }
`;

const actionProps = { size: 'sm', tone: 'raised' } as const;

export default function GameModalFooter({
  // visibility flags
  showGameEndButton,
  showOfferDraw,
  showCancelMove,
  showDoneButton,
  showHowToPlay,
  // state flags
  drawOfferPending,
  isAbortable,
  gameFinished,
  onOpenConfirmModal,
  onOfferDraw,
  onClose,
  onCancelMove,
  onStartNewGame,
  onDone,
  onHowToPlay,
  doneDisabled,
  actionsDisabled
}: {
  showGameEndButton?: boolean;
  showOfferDraw?: boolean;
  showCancelMove?: boolean;
  showDoneButton?: boolean;
  showHowToPlay?: boolean;
  drawOfferPending?: boolean;
  isAbortable?: boolean;
  gameFinished?: boolean;
  onOpenConfirmModal?: () => void;
  onOfferDraw?: () => void;
  onClose: () => void;
  onCancelMove?: () => void;
  onStartNewGame?: () => void;
  onDone?: () => void | Promise<void>;
  onHowToPlay?: () => void;
  doneDisabled?: boolean;
  actionsDisabled?: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const noop = () => {};

  return (
    <>
      {error && (
        <p
          role="alert"
          style={{
            width: '100%',
            fontSize: 'calc(14 * var(--px))',
            lineHeight: 1.5
          }}
        >
          {error}
        </p>
      )}
      <GameActions>
        {showHowToPlay && (
          <Button
            {...actionProps}
            variant="soft"
            color="neutral"
            onClick={onHowToPlay || noop}
          >
            How to play
          </Button>
        )}
        {showGameEndButton && (
          <Button
            {...actionProps}
            variant={drawOfferPending ? 'outline' : 'danger'}
            color={drawOfferPending ? 'theme' : undefined}
            onClick={onOpenConfirmModal || noop}
            disabled={actionsDisabled || loading}
          >
            {drawOfferPending ? 'Accept draw' : isAbortable ? 'Abort' : 'Resign'}
          </Button>
        )}
        {showOfferDraw && (
          <Button
            {...actionProps}
            variant="outline"
            color="theme"
            onClick={onOfferDraw || noop}
            disabled={actionsDisabled || loading}
          >
            Offer draw
          </Button>
        )}
        <Button {...actionProps} variant="outline" onClick={onClose}>
          Close
        </Button>
        {showCancelMove && (
          <Button
            {...actionProps}
            variant="outline"
            aria-label="Undo move"
            onClick={onCancelMove || noop}
            disabled={actionsDisabled || loading}
          >
            Undo
          </Button>
        )}
        {gameFinished ? (
          <Button
            {...actionProps}
            variant="solid"
            onClick={onStartNewGame || noop}
            disabled={actionsDisabled || loading}
          >
            Start new game
          </Button>
        ) : showDoneButton ? (
          <Button
            {...actionProps}
            variant="solid"
            className="confirm-move"
            loading={loading}
            onClick={handleDone}
            disabled={actionsDisabled || doneDisabled || loading || !onDone}
          >
            Done
          </Button>
        ) : null}
      </GameActions>
    </>
  );

  async function handleDone() {
    if (
      onDone &&
      !actionsDisabled &&
      !doneDisabled &&
      !pending.current &&
      mounted.current
    ) {
      pending.current = true;
      setError('');
      setLoading(true);
      try {
        await onDone();
      } catch {
        if (mounted.current)
          setError(
            'Could not confirm your move. Check the game before trying again.'
          );
      } finally {
        pending.current = false;
        if (mounted.current) setLoading(false);
      }
    }
  }
}

// Four actions break as two pairs, never as three followed by a lone Done.
// The pairs can also wrap earlier for wider text or translated labels.
function GameActions({ children }: { children: React.ReactNode }) {
  const buttons = React.Children.toArray(children);
  const paired = buttons.length === 4;
  return (
    <div
      className={actionsClass}
      data-full-row={buttons.length >= 3 ? '' : undefined}
    >
      <div>{paired ? buttons.slice(0, 2) : buttons}</div>
      {paired && <div>{buttons.slice(2)}</div>}
    </div>
  );
}
