import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useKeyContext } from '~/contexts';

import Icon from '~/components/Icon';
import {
  movieAccessBlocked,
  useMovies,
  type Catalogue,
  type Movie
} from './api';
import Studio from './Studio';
import Fund from './Fund';
import { ProducerInbox } from './ProducerReview';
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
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, retry] = useState(0);
  const navigate = useNavigate();
  const { list, open, create } = useMovies(userId, id);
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
  return (
    <section className={page}>
      <Link to="/build">← Build Studio</Link>
      <h1>
        <Icon icon="film" /> Movies
      </h1>
      {error && (
        <p role="alert">
          {error} <button onClick={() => retry(attempt + 1)}>Reload</button>
        </p>
      )}
      {!catalog && !error && <p role="status">Opening Studio…</p>}
      {catalog &&
        (!catalog.enabled ? (
          <p>Movies aren’t available for this account yet.</p>
        ) : (
          <>
            <p>
              {catalog.planning
                ? 'Write your shots and plan a movie together.'
                : 'Plan your shots, try different takes and edit a movie together.'}
            </p>
            {!id && <ProducerInbox userId={userId} refreshKey={attempt} />}
            <form onSubmit={makeMovie}>
              <input
                required
                maxLength={100}
                aria-label="Movie title"
                placeholder="Give your movie a title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <button type="submit" disabled={busy || !title.trim()}>
                {busy ? 'Creating…' : 'Create movie'}
              </button>
            </form>
            {catalog.movies.map((m) => (
              <Link
                key={m.buildId}
                className="movie"
                to={'/build/movies/' + m.buildId}
              >
                <strong>{m.title}</strong>
                <span>
                  {m.waiting
                    ? m.waiting === 1
                      ? '1 new take to watch'
                      : m.waiting + ' new takes to watch'
                    : userId === m.ownerId
                      ? 'Your movie'
                      : 'Teammate'}
                </span>
              </Link>
            ))}
          </>
        ))}
    </section>
  );
  async function makeMovie(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await create(title.trim());
      navigate('/build/movies/' + result.movie.buildId);
    } catch {
      setError(
        'Couldn’t confirm creation. Reload your movie list before trying again.'
      );
      setBusy(false);
    }
  }
}
