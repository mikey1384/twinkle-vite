import React, { useRef, useState } from 'react';
import Quiz from './Quiz';
import GuideLine from './GuideLine';
import Tasks from './Tasks';
import FinishStep from './FinishStep';
import { message } from './styles';
import { glide } from './glide';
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
  onFinish: (answer: any) => Promise<{ error: string; wrong?: string[]; hints?: Record<string, string> }>;
}) {
  const { intro, opens, trying } = chapter;
  const locks = chapter.locks && opens;
  const [choices, setChoices] = useState<Record<string, number[]>>({});
  const [hints, setHints] = useState<Record<string, string>>({});
  const quizRef = useRef<HTMLDivElement | null>(null);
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
        <div ref={quizRef}>
          <Quiz
            questions={chapter.questions}
            picked={choices}
            wrong={wrong}
            hints={hints}
            onPick={(id, index) => {
              setChoices((prev) => {
                const mine = prev[id] || [];
                return { ...prev, [id]: mine.includes(index) ? mine.filter((one) => one !== index) : [...mine, index] };
              });
              setWrong((prev) => prev.filter((one) => one !== id));
              setError('');
            }}
          />
        </div>
      ) : chapter.unavailable ? (
        <p>We couldn’t check this chapter just now. Try another one, or come back soon.</p>
      ) : (
        <Tasks tasks={chapter.tasks || []} guide={`explore-${chapter.key}`} />
      )}
      <FinishStep
        chapter={chapter}
        label="Finish chapter"
        busy={busy}
        answered={!!chapter.questions?.length && chapter.questions.every(({ id }) => choices[id]?.length)}
        onFinish={async () => {
          const result = await onFinish({ choices });
          setError(result.error);
          setWrong(result.wrong || []);
          setHints(result.hints || {});
          // bring them to the first question that needs another look
          const first = quizRef.current?.querySelector<HTMLElement>(`[data-question="${result.wrong?.[0]}"]`);
          if (first) glide(first, 'start');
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
