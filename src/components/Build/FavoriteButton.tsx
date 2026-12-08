import React, { useState } from 'react';
import Icon from '~/components/Icon';
import {
  useAppContext,
  useBuildContext,
  useContentContext,
  useKeyContext,
  useViewContext
} from '~/contexts';
import { css, cx } from '@emotion/css';

const buildFavoriteButtonClass = css`
  width: 2.35rem;
  height: 2.35rem;
  flex: 0 0 auto;
  border: 1px solid #cbd5e1;
  border-radius: 9px;
  background: #ffffff;
  color: #334155;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
  cursor: pointer;
  outline: none;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease,
    box-shadow 0.16s ease;

  > svg {
    color: #d97706;
  }

  &:hover {
    border-color: #f59e0b;
    background: #fffbeb;
    color: #92400e;
  }

  &.active {
    background: #fef3c7;
    border-color: #f59e0b;
    color: #92400e;
    box-shadow: 0 1px 2px rgba(217, 119, 6, 0.16);
  }

  &.active:hover {
    background: #fde68a;
  }

  &:disabled {
    cursor: default;
    opacity: 0.66;
  }

  &:focus {
    outline: none;
  }

  &:focus-visible {
    outline: 2px solid #94a3b8;
    outline-offset: 2px;
  }
`;

const smallBuildFavoriteButtonClass = css`
  width: 2.1rem;
  height: 2.1rem;
  border-radius: 7px;
`;

const pillBuildFavoriteButtonClass = css`
  width: auto;
  min-width: 2.75rem;
  height: 2.75rem;
  gap: 0.42rem;
  padding: 0 0.82rem;
  border-radius: 999px;
  font-size: 1.1rem;
  font-weight: 900;
`;

const labelClass = css`
  font-size: 1.1rem;
  font-weight: 900;
`;

export interface BuildFavoriteChange {
  buildId: number;
  favoritedAt: number | null;
  favoriteActivityAt: number | null;
  isFavorited: boolean;
  requestedFavorited: boolean;
  result: any;
}

export default function FavoriteButton({
  buildId,
  className,
  disabled,
  favorited,
  label,
  loading,
  onChange,
  onError,
  onStart,
  preventDefault,
  stopPropagation,
  size = 'md',
  title: buildTitle
}: {
  buildId: number;
  className?: string;
  disabled?: boolean;
  favorited: boolean;
  label?: string;
  loading?: boolean;
  onChange?: (change: BuildFavoriteChange) => void;
  onError?: (
    error: unknown,
    params: { buildId: number; requestedFavorited: boolean }
  ) => void;
  onStart?: (params: { buildId: number; requestedFavorited: boolean }) => void;
  preventDefault?: boolean;
  size?: 'sm' | 'md' | 'pill';
  stopPropagation?: boolean;
  // Label for the tab that favoriting pins. Only needed where the build is
  // not already in the Build context (its stored title is used otherwise).
  title?: string;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const updateBuildFavorite = useAppContext(
    (v) => v.requestHelpers.updateBuildFavorite
  );
  const onUpdateBuildFavorite = useContentContext(
    (v) => v.actions.onUpdateBuildFavorite
  );
  const onPatchBuildSummary = useBuildContext(
    (v) => v.actions.onPatchBuildSummary
  );
  const onInvalidateBuildStudioActivityFeeds = useBuildContext(
    (v) => v.actions.onInvalidateBuildStudioActivityFeeds
  );
  const knownBuildTitle = useBuildContext(
    (v) => v.state.buildsById?.[buildId]?.title
  );
  const onRequestPinBuildApp = useViewContext(
    (v) => v.actions.onRequestPinBuildApp
  );
  const [requestLoading, setRequestLoading] = useState(false);
  const buttonLoading = Boolean(loading || requestLoading);
  const title = favorited ? 'Remove favorite' : 'Add favorite';
  return (
    <button
      type="button"
      className={cx(
        buildFavoriteButtonClass,
        size === 'sm' && smallBuildFavoriteButtonClass,
        size === 'pill' && pillBuildFavoriteButtonClass,
        favorited && 'active',
        className
      )}
      disabled={disabled || buttonLoading}
      title={title}
      aria-label={title}
      aria-pressed={favorited}
      onClick={handleClick}
    >
      <Icon
        icon={buttonLoading ? 'spinner' : favorited ? 'star' : ['far', 'star']}
        pulse={buttonLoading}
      />
      {label ? <span className={labelClass}>{label}</span> : null}
    </button>
  );

  async function handleClick(event: React.MouseEvent<HTMLButtonElement>) {
    if (preventDefault) {
      event.preventDefault();
    }
    if (stopPropagation) {
      event.stopPropagation();
    }
    if (!buildId || disabled || buttonLoading) return;
    if (!userId) {
      onOpenSigninModal();
      return;
    }
    const requestedFavorited = !favorited;
    setRequestLoading(true);
    onStart?.({ buildId, requestedFavorited });
    try {
      const result = await updateBuildFavorite({
        buildId,
        favorited: requestedFavorited
      });
      if (typeof result?.isFavorited !== 'boolean') {
        throw new Error('Favorite response did not include state.');
      }
      const nextState: BuildFavoriteChange = {
        buildId,
        favoritedAt: result.isFavorited
          ? Number(result?.favoritedAt || 0) || null
          : null,
        favoriteActivityAt: result.isFavorited
          ? Number(result?.favoriteActivityAt || result?.favoritedAt || 0) ||
            null
          : null,
        isFavorited: result.isFavorited,
        requestedFavorited,
        result
      };
      onUpdateBuildFavorite(nextState);
      onPatchBuildSummary({
        buildId,
        patch: {
          favoriteActivityAt: nextState.favoriteActivityAt,
          favoriteStateUserId: Number(userId) || null,
          favoritedAt: nextState.favoritedAt,
          isFavorited: nextState.isFavorited
        }
      });
      // Favorite membership feeds the Favorites/All activity scopes; mark the
      // cached feeds stale so the next look refetches from the server.
      onInvalidateBuildStudioActivityFeeds({ userId: Number(userId) || null });
      // A new favorite also pins the app's tab. Removing the favorite leaves
      // the tab alone; unpinning stays the member's own call.
      if (nextState.isFavorited && requestedFavorited) {
        onRequestPinBuildApp(
          String(buildId),
          String(buildTitle || knownBuildTitle || ''),
          userId
        );
      }
      onChange?.(nextState);
    } catch (error) {
      if (onError) {
        onError(error, { buildId, requestedFavorited });
      } else {
        console.error('Failed to update build favorite:', error);
      }
    } finally {
      setRequestLoading(false);
    }
  }
}
