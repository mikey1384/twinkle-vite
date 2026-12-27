import React from 'react';
import QuizSteps from './QuizSteps';
import GuideLine from './GuideLine';
import Tasks, { useOpenTask } from './Tasks';
import FinishStep from './FinishStep';
import type { Chapter, FinishResult } from './api';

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
  onFinish: (answer: any) => Promise<FinishResult>;
}) {
  const { intro, opens, trying } = chapter;
  const locks = chapter.locks && opens;
  const tasks = chapter.tasks || [];
  const openTask = useOpenTask(tasks, `explore-${chapter.key}`);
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
        <QuizSteps
          questions={chapter.questions}
          busy={busy}
          onCheck={(choices) => onFinish({ choices })}
          renderFinish={(answered, check) => (
            <FinishStep chapter={chapter} label="Finish chapter" busy={busy} disabled={!answered} answered={answered} onFinish={check} />
          )}
        />
      ) : chapter.unavailable ? (
        <p>We couldn’t check this chapter just now. Try another one, or come back soon.</p>
      ) : (
        <Tasks tasks={tasks} onOpen={openTask} />
      )}
      {!chapter.questions && (
        <FinishStep chapter={chapter} label="Finish chapter" busy={busy} onOpenTask={openTask} onFinish={() => onFinish({})} />
      )}
    </>
  );
}
