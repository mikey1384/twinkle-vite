import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import { useKeyContext } from '~/contexts';
import { movieAccessBlocked, useMovies } from './api';

export default function MovieEntry() {
  const userId = useKeyContext((v) => v.myState.userId);
  const banned = useKeyContext((v) => movieAccessBlocked(v.myState.banned));
  const navigate = useNavigate();
  const { list } = useMovies(userId, 0);
  const [allowed, setAllowed] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    if (userId && !banned)
      void list()
        .then(({ enabled }) => {
          if (active) setAllowed(enabled ? userId : null);
        })
        .catch(() => {
          if (active) setAllowed(null);
        });
    return () => {
      active = false;
    };
    // Request helpers are account-bound. Restart only when that identity or view changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, banned]);
  return userId && !banned && allowed === userId ? (
    <GameCTAButton
      variant="neutral"
      size="lg"
      icon="film"
      onClick={() => navigate('/build/movies')}
    >
      Movies
    </GameCTAButton>
  ) : null;
}
