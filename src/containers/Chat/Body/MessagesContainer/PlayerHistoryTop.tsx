import React from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { Color } from '~/constants/css';
import { PLAYER_WORLD_LABELS, playerRegionLabel } from '~/contexts/Chat/playerRooms';
import type { PlayerHistoryState } from '~/contexts/Chat/playerHistoryFeed';
import type { PlayerWorld } from '~/contexts/Chat/worldFrame';

// What stands above the oldest line of a game's chat.
export default function PlayerHistoryTop({
  world,
  history,
  hasOlder,
  isEmpty,
  selectedRegion = '',
  onRetry,
  onClearRegionFilter
}: {
  world: PlayerWorld;
  history: PlayerHistoryState;
  hasOlder: boolean;
  isEmpty: boolean;
  selectedRegion?: string;
  onRetry: () => void;
  onClearRegionFilter?: () => void;
}) {
  const worldLabel = PLAYER_WORLD_LABELS[world];
  const regionLabel = selectedRegion
    ? playerRegionLabel(world, selectedRegion)
    : '';
  const failed = history.status === 'error';
  if (hasOlder && !failed && !history.loadMoreError) return null;

  return (
    <div className={topClass} data-testid="player-history-top">
      {failed ? (
        <div className="history-status" role="status">
          <span>Messages from the game are unavailable.</span>
          <Button
            variant="soft"
            size="sm"
            uppercase={false}
            loading={history.loadingMore}
            onClick={onRetry}
          >
            Try again
          </Button>
        </div>
      ) : hasOlder ? (
        <span className="history-inline-error" role="status">
          Could not load earlier messages. Try again.
        </span>
      ) : !isEmpty ? (
        <p className="history-start-note">
          Beginning of earlier messages from {regionLabel || worldLabel}
        </p>
      ) : selectedRegion ? (
        <div className="history-status" role="status">
          <span>No messages in {regionLabel}.</span>
          {onClearRegionFilter ? (
            <Button
              variant="soft"
              size="sm"
              uppercase={false}
              onClick={onClearRegionFilter}
            >
              Show all regions
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="history-start-note" role="status">
          No messages yet in {worldLabel}. Say hello to start the conversation!
        </p>
      )}
    </div>
  );
}

const topClass = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  padding: 2.4rem 1.2rem 1.2rem;
  overflow-anchor: none;

  .history-status {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 0.7rem;
    padding: 0.8rem 1.2rem;
    border-radius: 8px;
    border: 1px solid var(--tw-line, ${Color.borderGray(0.65)});
    background: var(--tw-surface-2, ${Color.whiteGray()});
    color: var(--tw-muted, ${Color.darkerGray()});
    font-size: max(13px, 1.3rem);
    font-weight: 500;
  }

  .history-inline-error {
    font-size: max(12px, 1.2rem);
    color: var(--tw-muted, ${Color.darkerGray()});
  }

  .history-start-note {
    margin: 0.2rem 0 0.4rem;
    font-size: max(12px, 1.25rem);
    color: var(--tw-muted, ${Color.darkGray()});
    text-align: center;
  }
`;
