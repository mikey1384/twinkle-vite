import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useKeyContext } from '~/contexts';
import {
  movieAccessBlocked,
  useMovies,
  type Catalogue,
  type Movie
} from './api';
import Studio from './Studio';
import Fund from './Fund';
import Home from './Home';
import { page } from './styles';

export default function Movies({ funding = false }: { funding?: boolean }) {
  const userId = useKeyContext((v) => v.myState.userId);
  const banned = useKeyContext((v) => movieAccessBlocked(v.myState.banned));
  const { movieId } = useParams();
  const id = Number(movieId || 0);
  if (!userId || banned || (movieId && (!Number.isSafeInteger(id) || id < 1)))
    return (
      <div className={page}>
        <Link to="/build">Back to Build Studio</Link>
        <p>
          {funding
            ? 'Sign in with an eligible account to see this production fund.'
            : 'This workspace isn’t available. Sign in with a team account to open your movies.'}
        </p>
      </div>
    );
  if (funding) return <Fund key={userId + ':' + id} userId={userId} id={id} />;
  return <Workspace key={userId + ':' + id} userId={userId} id={id} />;
}

function Workspace({ userId, id }: { userId: number; id: number }) {
  const [movie, setMovie] = useState<Movie>();
  const [catalog, setCatalog] = useState<Catalogue>();
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);
  const { list, open } = useMovies(userId, id);
  useEffect(() => {
    let active = true;
    setError('');
    const pending = id
      ? open().then((r) => active && setMovie(r.movie))
      : list().then((r) => active && setCatalog(r));
    void pending.catch(() => {
      if (active)
        setError(
          'Couldn’t open this workspace. Check your connection and team access.'
        );
    });
    return () => {
      active = false;
    };
    // Request helpers are account-bound. Restart only when that identity or view changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, userId, attempt]);
  if (movie) return <Studio initial={movie} userId={userId} />;
  if (id || !catalog)
    return (
      <section className={page}>
        <Link to={id ? '/build/movies' : '/build'}>
          ← {id ? 'Movies' : 'Build Studio'}
        </Link>
        {error ? (
          <p role="alert">
            {error} <button onClick={() => retry(attempt + 1)}>Reload</button>
          </p>
        ) : (
          <p role="status">{id ? 'Opening your movie…' : 'Opening Movies…'}</p>
        )}
      </section>
    );
  if (!catalog.enabled)
    return (
      <section className={page}>
        <Link to="/build">← Build Studio</Link>
        <p>Movies aren’t available for this account yet.</p>
      </section>
    );
  return <Home key={attempt} catalog={catalog} userId={userId} />;
}
