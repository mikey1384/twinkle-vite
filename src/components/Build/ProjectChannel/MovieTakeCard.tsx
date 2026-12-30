import React, { useCallback, useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import Icon from '~/components/Icon';
import API from '~/constants/URL';
import { Color } from '~/constants/css';
import { useAppContext, useKeyContext } from '~/contexts';
import { subtleBtnClass } from './styles';

interface TakeCard {
  movieTitle: string;
  shotId: number;
  shot: { number: number; title: string } | null;
  url: string;
}

// A take its owner kept, playing in the movie's Team Chat. The message only
// names it: each viewer asks for a link, which works for some minutes.
export default function MovieTakeCard({
  buildId,
  takeId,
  surface
}: {
  buildId: number;
  takeId: number;
  surface: 'chat' | 'studio';
}) {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const request = useAppContext((v) => v.requestHelpers.movieRequest);
  // Request helpers change every render; loading reads the newest.
  const requestRef = useRef(request);
  requestRef.current = request;
  const video = useRef<HTMLVideoElement>(null);
  const turn = useRef(0);
  const loadedAt = useRef(0);
  // Where to go on once a new link has replaced an old one.
  const resume = useRef<{ at: number; play: boolean } | null>(null);
  const [card, setCard] = useState<TakeCard>();
  const [problem, setProblem] = useState<'' | 'gone' | 'failed'>('');

  const load = useCallback(async () => {
    const mine = ++turn.current;
    setProblem('');
    try {
      const next = await requestRef.current(
        userId,
        `/${buildId}/takes/${takeId}/card`
      );
      if (mine !== turn.current) return;
      if (!next?.url?.startsWith(`/build/movies/${buildId}/takes/${takeId}?`))
        throw new Error('No playback link');
      loadedAt.current = Date.now();
      setCard(next);
    } catch (err: any) {
      if (mine !== turn.current) return;
      setCard(undefined);
      setProblem(
        [403, 404].includes(err?.response?.status) ? 'gone' : 'failed'
      );
    }
  }, [buildId, takeId, userId]);

  useEffect(() => {
    setCard(undefined);
    resume.current = null;
    void load();
    return () => {
      turn.current += 1;
    };
  }, [load]);

  if (problem === 'gone')
    return (
      <p className={noteClass} data-testid={`movie-take-${takeId}`}>
        This take isn’t available any more.
      </p>
    );
  return (
    <div className={cardClass} data-testid={`movie-take-${takeId}`}>
      <div className="film">
        {card ? (
          <>
            <video
              ref={video}
              src={API + card.url + '#t=0.1'}
              controls
              playsInline
              preload="metadata"
              aria-label={card.shot?.title || 'Finished shot'}
              onLoadedMetadata={(e) => {
                const last = resume.current;
                resume.current = null;
                if (!last) return;
                e.currentTarget.currentTime = last.at;
                if (last.play) e.currentTarget.play().catch(() => {});
              }}
              onError={(e) => {
                // An old link has run out: ask for a new one. A new link that
                // fails has another problem.
                if (Date.now() - loadedAt.current < 60000) {
                  setCard(undefined);
                  setProblem('failed');
                  return;
                }
                resume.current = {
                  at: e.currentTarget.currentTime,
                  play: !e.currentTarget.paused
                };
                void load();
              }}
            />
            <span className="ai">AI-generated</span>
          </>
        ) : problem ? (
          <button type="button" className={subtleBtnClass} onClick={load}>
            <Icon icon="redo" />
            Couldn’t load the video. Try again
          </button>
        ) : (
          <span role="status">Loading the video…</span>
        )}
      </div>
      {card ? (
        <div className="about">
          <b>
            {card.shot
              ? `${card.shot.number}. ${card.shot.title}`
              : 'This shot was taken out of the movie'}
          </b>
          {surface === 'chat' ? (
            <button
              type="button"
              className={subtleBtnClass}
              onClick={() =>
                navigate(
                  `/build/movies/${buildId}` +
                    (card.shot ? `?shot=${card.shotId}` : '')
                )
              }
            >
              <Icon icon="film" />
              Open movie
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

const cardClass = css`
  width: 100%;
  max-width: 48rem;
  overflow: hidden;
  border: 1px solid var(--ui-border, #ccd3df);
  border-radius: 12px;
  background: #fff;
  .film {
    position: relative;
    display: grid;
    place-items: center;
    aspect-ratio: 16 / 9;
    background: #0b151c;
    color: #fff;
    font-size: 1.4rem;
  }
  video {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .ai {
    position: absolute;
    top: 0.8rem;
    left: 0.8rem;
    padding: 0.2rem 0.8rem;
    border-radius: 99px;
    background: rgba(0, 0, 0, 0.6);
    font-size: 1.15rem;
    font-weight: 700;
    pointer-events: none;
  }
  .about {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem 1rem;
    padding: 0.9rem 1rem;
    color: ${Color.darkerGray()};
    font-size: 1.45rem;
  }
  .about b {
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;

const noteClass = css`
  margin: 0;
  color: ${Color.darkGray()};
  font-size: 1.4rem;
`;
