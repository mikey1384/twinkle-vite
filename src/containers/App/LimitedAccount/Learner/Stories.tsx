import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Loading from '~/components/Loading';
import { useAppContext } from '~/contexts';
import ChoiceRound from './ChoiceRound';
import { Head, LevelPicker, messageOf } from './shared';
import type { StartedRound } from './types';

export default function Stories() {
  const loadLearnerStories = useAppContext(
    (v) => v.requestHelpers.loadLearnerStories
  );
  const startLearnerRound = useAppContext(
    (v) => v.requestHelpers.startLearnerRound
  );
  const [level, setLevel] = useState(1);
  const [stories, setStories] = useState<{ id: number; topic: string }[] | null>(null);
  const [round, setRound] = useState<StartedRound | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    setStories(null);
    setError('');
    loadLearnerStories(level)
      .then((data: any) => current && setStories(data.stories))
      .catch((err: any) => {
        if (!current) return;
        setStories([]);
        setError(messageOf(err));
      });
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level]);

  if (round?.story) {
    return (
      <>
        <Head title={capital(round.story.topic)} />
        <article className={text}>
          {round.story.text.split(/\n+/).map((line, i) => (
            <p key={i}>{line}</p>
          ))}
          {round.story.words ? (
            <details>
              <summary>Words in this story</summary>
              {round.story.words.split(/\n+/).map((line, i) => (
                <p key={i}>{withBold(line.replace(/^[-*]\s+/, ''))}</p>
              ))}
            </details>
          ) : null}
        </article>
        {asking ? (
          <ChoiceRound
            round={round}
            againLabel="Read another story"
            onAgain={() => {
              setRound(null);
              setAsking(false);
              window.scrollTo({ top: 0 });
            }}
          />
        ) : (
          <Button color="logoBlue" onClick={() => setAsking(true)}>
            Answer the questions
          </Button>
        )}
      </>
    );
  }
  return (
    <>
      <Head title="Stories" />
      <LevelPicker level={level} disabled={busy} onPick={setLevel} />
      {error && <p role="alert">{error}</p>}
      {!stories && <Loading />}
      {stories && !stories.length && !error && (
        <p>No stories at this level yet. Try another one.</p>
      )}
      <ul className={list}>
        {(stories || []).map((story) => (
          <li key={story.id}>
            <button type="button" disabled={busy} onClick={() => handleOpen(story.id)}>
              {capital(story.topic)}
            </button>
          </li>
        ))}
      </ul>
    </>
  );

  async function handleOpen(storyId: number) {
    setBusy(true);
    setError('');
    try {
      setRound(await startLearnerRound({ part: 'stories', storyId }));
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }
}

const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

function withBold(line: string) {
  return line
    .split(/\*\*(.+?)\*\*/)
    .map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));
}

const text = css`
  max-width: 64rem;
  margin-bottom: 2.4rem;
  p {
    margin: 0 0 1.4rem;
    font-size: 1.8rem;
    line-height: 1.7;
  }
  details {
    border-top: 1px solid var(--ui-border);
    padding-top: 1.2rem;
  }
  summary {
    cursor: pointer;
    font-weight: 700;
    margin-bottom: 1rem;
  }
  details p {
    font-size: 1.6rem;
    margin-bottom: 0.6rem;
  }
`;
const list = css`
  list-style: none;
  margin: 0;
  padding: 0;
  max-width: 64rem;
  li {
    border-top: 1px solid var(--ui-border);
  }
  button {
    width: 100%;
    padding: 1.4rem 0.4rem;
    border: 0;
    background: none;
    font-size: 1.7rem;
    line-height: 1.4;
    text-align: left;
    color: inherit;
    cursor: pointer;
    &:hover {
      color: #418cec;
    }
  }
`;
