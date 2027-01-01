import React, { useState } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import { Color } from '~/constants/css';
import { useAppContext } from '~/contexts';
import BuildMessageCard from './BuildMessageCard';

interface ShotRequest {
  id: number;
  title: string;
  prompt: string;
  characters?: string[];
}

// A member's movie has shots waiting for the producer. One card per movie: the
// server reads again which shots wait on every chat load.
export default function MovieShotRequestCard({
  request,
  myId,
  sender
}: {
  request?: {
    buildId: number;
    movieTitle: string;
    shots: ShotRequest[];
    lastStatus?: string | null;
  } | null;
  myId: number;
  sender: { id: number; username: string; profileTheme?: string | null };
}) {
  const navigate = useNavigate();
  const send = useAppContext((v) => v.requestHelpers.movieRequest);
  const [returned, setReturned] = useState<number[]>([]);
  const [writing, setWriting] = useState<number>();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!request) return <span>This movie isn’t available any more.</span>;
  const mine = Number(sender.id) === Number(myId);
  const shots = request.shots.filter((s) => !returned.includes(s.id));
  // What became of the last shot, once none is waiting.
  const ended = shots.length
    ? null
    : request.shots.length
      ? 'returned'
      : request.lastStatus;
  // The producer's page lists only waiting shots, so it would be empty.
  const canOpen = mine || (ended !== 'withdrawn' && ended !== 'returned');
  return (
    <BuildMessageCard
      bannerIcon="film"
      themeName={sender.profileTheme}
      bannerText={
        shots.length > 1
          ? shots.length + ' shots are waiting' + (mine ? '' : ' for you')
          : shots.length
            ? 'A shot is waiting' + (mine ? '' : ' for you')
            : endedText()
      }
      title={request.movieTitle}
      actions={
        canOpen ? (
          <GameCTAButton
            variant="logoBlue"
            size="md"
            icon="film"
            onClick={() =>
              navigate(
                mine
                  ? '/build/movies/' + request.buildId
                  : shots.length
                    ? '/build/movies?proposal=' + shots[0].id
                    : '/build/movies'
              )
            }
          >
            Open it
          </GameCTAButton>
        ) : null
      }
    >
      {ended === 'withdrawn' && !mine ? (
        <p className={noteClass}>If they send it again, you’ll see it here.</p>
      ) : null}
      {shots.map((shot) => (
        <div key={shot.id} className={shotClass}>
          <b>{shot.title}</b>
          <p>{shot.prompt}</p>
          {shot.characters?.length ? (
            <small>With {shot.characters.join(' and ')}</small>
          ) : null}
          {mine ? null : writing === shot.id ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void sendBack(shot.id);
              }}
            >
              <input
                autoFocus
                maxLength={400}
                aria-label="Note for the writer"
                placeholder="What should they change?"
                value={note}
                disabled={busy}
                onChange={(event) => setNote(event.target.value)}
              />
              <button type="submit" disabled={busy || !note.trim()}>
                {busy ? 'Sending…' : 'Send'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setWriting(undefined)}
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setNote('');
                setError('');
                setWriting(shot.id);
              }}
            >
              Send it back with a note
            </button>
          )}
        </div>
      ))}
      {error ? (
        <div role="alert" className={errorClass}>
          {error}
        </div>
      ) : null}
    </BuildMessageCard>
  );

  function endedText() {
    if (ended === 'withdrawn')
      return (mine ? 'You' : sender.username) + ' took this shot back';
    if (ended === 'returned')
      return (mine ? 'The producer' : 'You') + ' sent this shot back';
    if (ended === 'approved')
      return (mine ? 'The producer' : 'You') + ' approved this shot';
    return 'No shots are waiting now';
  }

  async function sendBack(id: number) {
    if (busy || !request) return;
    setBusy(true);
    setError('');
    try {
      await send(myId, `/${request.buildId}/proposals/${id}`, 'post', {
        action: 'return',
        note
      });
      setReturned((all) => [...all, id]);
      setWriting(undefined);
    } catch (err: any) {
      setError(
        err?.response?.data?.error || 'That didn’t go through. Try again.'
      );
    } finally {
      setBusy(false);
    }
  }
}

const shotClass = css`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
  border: 1px solid ${Color.logoBlue(0.18)};
  border-radius: 10px;
  background: ${Color.logoBlue(0.07)};
  color: ${Color.darkerGray()};
  padding: 0.85rem 0.95rem;
  font-size: 1.5rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
  p {
    margin: 0;
    white-space: pre-wrap;
  }
  form {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    width: 100%;
  }
  input {
    flex: 1 1 16rem;
    min-width: 0;
    font-size: 1.6rem;
    padding: 0.6rem 0.8rem;
    border-radius: 8px;
    border: 1px solid var(--ui-border, #ccd3df);
  }
  button {
    min-height: 4rem;
    padding: 0.6rem 1.1rem;
    border-radius: 8px;
    border: 1px solid var(--ui-border, #ccd3df);
    background: #fff;
    color: ${Color.darkerGray()};
    font-size: 1.5rem;
    font-weight: 700;
    cursor: pointer;
    &:disabled {
      opacity: 0.6;
      cursor: default;
    }
  }
`;

const noteClass = css`
  margin: 0;
  color: ${Color.darkerGray()};
  font-size: 1.5rem;
  line-height: 1.45;
`;

const errorClass = css`
  color: ${Color.rose()};
  font-size: 1.5rem;
  font-weight: 700;
`;
