import React, { useState } from 'react';
import Quiz from './Quiz';
import GuideLine from './GuideLine';
import Tasks from './Tasks';
import FinishStep from './FinishStep';
import { message } from './styles';
import type { Chapter } from './api';

export default function ExploreChapter({
  chapter,
  justWon,
  busy,
  onFinish
}: {
  chapter: Chapter;
  // the celebration above already says they beat it
  justWon?: boolean;
  busy: boolean;
  onFinish: (answer: any) => Promise<{ error: string; wrong?: string[] }>;
}) {
  const { intro, opens, trying } = chapter;
  const locks = chapter.locks && opens;
  const [choices, setChoices] = useState<Record<string, number>>({});
  const [wrong, setWrong] = useState<string[]>([]);
  const [error, setError] = useState('');
  if (chapter.completed) {
    if (justWon && !locks) return null;
    return (
      <p style={{ margin: 0, fontWeight: 700, color: '#1c6b2d' }}>
        {locks ? `Open for good: ${opens}.` : 'You beat this chapter.'}
      </p>
    );
  }
  return (
    <>
      <GuideLine>{intro}</GuideLine>
      {locks && (
        <p>
          <b>{trying ? 'Open while you try it:' : 'Opens when you beat it:'}</b> {trying || opens}.
          {!trying ? '' : trying === opens ? ' Beat the chapter to keep it.' : ` Beat the chapter to open ${opens}.`}
        </p>
      )}
      {chapter.questions ? (
        <Quiz
          questions={chapter.questions}
          picked={choices}
          wrong={wrong}
          onPick={(id, index) => setChoices((prev) => ({ ...prev, [id]: index }))}
        />
      ) : chapter.unavailable ? (
        <p>We couldn’t check this chapter just now. Try another one, or come back soon.</p>
      ) : (
        <Tasks tasks={chapter.tasks || []} guide={`explore-${chapter.key}`} />
      )}
      <FinishStep
        chapter={chapter}
        label="Finish chapter"
        busy={busy}
        onFinish={async () => {
          const result = await onFinish({ choices });
          setError(result.error);
          setWrong(result.wrong || []);
        }}
      />
      {error && (
        <p className={message} role="alert" style={{ color: '#b3261e' }}>
          {error}
        </p>
      )}
    </>
  );
}
