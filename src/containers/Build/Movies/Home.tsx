import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import Icon from '~/components/Icon';
import {
  approvePrimaryBtnClass,
  askLumineBtnClass,
  openLiveBtnClass
} from '~/components/Build/ProjectChannel/styles';
import StudioHero from '../StudioHero';
import { studioPageClass } from '../List/StudioLayout';
import {
  resolveMovieMediaUrl,
  useMovies,
  type Catalogue,
  type Listed,
  type Movie
} from './api';
import { ProducerInbox } from './ProducerReview';
import { homeClass } from './styles';

export default function Home({
  catalog,
  userId
}: {
  catalog: Catalogue;
  userId: number;
}) {
  const navigate = useNavigate();
  const { create, plan } = useMovies(userId, 0);
  const [naming, setNaming] = useState(false);
  const [title, setTitle] = useState('');
  const [idea, setIdea] = useState('');
  const [busy, setBusy] = useState<'' | 'create' | 'plan'>('');
  const [error, setError] = useState('');
  const here = useRef(true);
  // Answers a second tap before the button has had time to turn off.
  const starting = useRef(false);
  // Kept while the idea stays the same: if an answer got lost on the way,
  // pressing again opens that movie instead of paying for another plan.
  const asked = useRef({ idea: '', requestId: '' });
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  const waiting = catalog.movies.filter((m) => m.waiting);

  return (
    <div className={homeClass}>
      <div className={studioPageClass}>
        <Link className="back" to="/build">
          <Icon icon="arrow-left" /> Build Studio
        </Link>
        <StudioHero
          badgeIcon="film"
          badgeLabel="Lumine Movies"
          title="Movies"
          description={
            catalog.planning
              ? 'Plan a movie one shot at a time, on your own or with friends.'
              : 'Make a movie one shot at a time, on your own or with friends.'
          }
          action={
            <GameCTAButton
              variant="primary"
              size="lg"
              shiny
              icon="plus"
              aria-expanded={naming}
              disabled={Boolean(busy)}
              onClick={() => setNaming(!naming)}
            >
              New Movie
            </GameCTAButton>
          }
        >
          {naming && (
            <form
              className="start"
              onSubmit={(e) => {
                e.preventDefault();
                void start('create', () => create(title.trim()));
              }}
            >
              <label htmlFor="movie-title">Name your movie</label>
              <div>
                <input
                  id="movie-title"
                  autoFocus
                  maxLength={100}
                  placeholder="The Fox and the Sky Fish"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <button
                  type="submit"
                  className={approvePrimaryBtnClass}
                  disabled={Boolean(busy) || !title.trim()}
                >
                  {busy === 'create' ? 'Creating…' : 'Create movie'}
                </button>
              </div>
            </form>
          )}
          {catalog.plan && (
            <form
              className="start"
              onSubmit={(e) => {
                e.preventDefault();
                const words = idea.trim();
                if (asked.current.idea !== words)
                  asked.current = {
                    idea: words,
                    requestId: crypto.randomUUID()
                  };
                void start('plan', () => plan(words, asked.current.requestId));
              }}
            >
              <label htmlFor="movie-idea">
                Got an idea? Lumine can plan the shots.
              </label>
              <div>
                <textarea
                  id="movie-idea"
                  rows={2}
                  maxLength={1000}
                  disabled={busy === 'plan'}
                  placeholder="A little fox finds a giant fish made of stars…"
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                />
                <button
                  type="submit"
                  className={askLumineBtnClass}
                  disabled={Boolean(busy) || !idea.trim()}
                >
                  <Icon icon="sparkles" />
                  {busy === 'plan' ? 'Planning…' : 'Plan my shots'}
                </button>
              </div>
              <small role="status">
                {busy === 'plan'
                  ? 'Lumine is writing your first shots.'
                  : 'Uses a little of your AI Energy. You can change every shot.'}
              </small>
            </form>
          )}
          {error && (
            <p role="alert" className="problem">
              {error}
            </p>
          )}
        </StudioHero>
        <ProducerInbox userId={userId}>
          {waiting.length
            ? waiting.map((m) => (
                <div className="row" key={m.buildId}>
                  <Cover movie={m} />
                  <div>
                    <b>{m.title}</b>
                    <span>
                      {m.waiting === 1
                        ? '1 new take to watch'
                        : m.waiting + ' new takes to watch'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={openLiveBtnClass}
                    onClick={() => navigate('/build/movies/' + m.buildId)}
                  >
                    <Icon icon="play" />
                    Watch
                  </button>
                </div>
              ))
            : null}
        </ProducerInbox>
        <section className="panel">
          <h2>
            <Icon icon="film" /> Your movies
          </h2>
          {catalog.movies.length ? (
            <div className="wall">
              {catalog.movies.map((m) => (
                <Link key={m.buildId} to={'/build/movies/' + m.buildId}>
                  <Cover movie={m} />
                  <b>{m.title}</b>
                  <span>
                    {[progress(m), m.ownerId !== userId && 'Teammate’s movie']
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p>Your first movie will show up here.</p>
          )}
        </section>
      </div>
    </div>
  );

  async function start(
    kind: 'create' | 'plan',
    make: () => Promise<{ movie: Movie }>
  ) {
    if (starting.current) return;
    starting.current = true;
    setBusy(kind);
    setError('');
    try {
      const { movie } = await make();
      if (here.current) navigate('/build/movies/' + movie.buildId);
    } catch (err: any) {
      if (!here.current) return;
      setError(
        err?.response?.data?.error ||
          (kind === 'plan'
            ? 'Couldn’t reach Lumine. Check your connection and try again.'
            : 'Couldn’t confirm creation. Reload the page before trying again.')
      );
      starting.current = false;
      setBusy('');
    }
  }
}

function progress(m: Listed) {
  if (m.shots === undefined) return '';
  if (!m.shots) return 'No shots yet';
  if (m.filmed) return `${m.filmed} of ${m.shots} shots filmed`;
  return m.shots === 1 ? '1 shot planned' : `${m.shots} shots planned`;
}

// The first filmed shot, or how the story opens until there is one.
function Cover({ movie }: { movie: Listed }) {
  const [failed, setFailed] = useState(false);
  const url = resolveMovieMediaUrl(movie.cover || undefined);
  return (
    <i className="cover" aria-hidden="true">
      {url && !failed ? (
        <video
          src={url + '#t=0.1'}
          muted
          playsInline
          preload="metadata"
          tabIndex={-1}
          onError={() => setFailed(true)}
        />
      ) : movie.opening ? (
        <em>{movie.opening}</em>
      ) : (
        <Icon icon="film" />
      )}
    </i>
  );
}
