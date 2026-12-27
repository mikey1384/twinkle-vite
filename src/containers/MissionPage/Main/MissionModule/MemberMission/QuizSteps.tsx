import React, { useRef, useState } from 'react';
import { css, keyframes } from '@emotion/css';
import Button from '~/components/Button';
import Quiz from './Quiz';
import StepBar from './StepBar';
import StepGuide from './StepGuide';
import { message } from './styles';
import { glideToPart } from './glide';
import type { FinishResult, QuizQuestion } from './api';

const slideIn = keyframes`
  from { opacity: 0; transform: translateX(2.4rem); }
`;

// Questions one at a time: each is checked before the next one shows (Mikey,
// 12-27: all at once is too much for kids). The server checks them all every
// time, so the last right answer finishes the step.
export default function QuizSteps({
  questions,
  partsBefore = 0,
  busy,
  onCheck,
  renderFinish
}: {
  questions: QuizQuestion[];
  // screens of this step that came first: the bar counts them too
  partsBefore?: number;
  busy: boolean;
  onCheck: (choices: Record<string, number | number[]>) => Promise<FinishResult>;
  // the last question's own button
  renderFinish?: (answered: boolean, check: () => Promise<void>) => React.ReactNode;
}) {
  const [at, setAt] = useState(0);
  const [picks, setPicks] = useState<Record<string, number[]>>({});
  const [hint, setHint] = useState('');
  const [error, setError] = useState('');
  const [guiding, setGuiding] = useState(false);
  const [odd, setOdd] = useState<Record<number, string>>({});
  // their answers are new since the last check
  const [changed, setChanged] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const question = questions[at];
  if (!question) return null;
  const picked = picks[question.id] || [];
  const answered = picked.length > 0;
  // everything marked as not belonging is out again
  const tookOut = !!question.many && Object.keys(odd).length > 0 && !picked.some((index) => index in odd);
  return (
    <div ref={boxRef} tabIndex={-1} style={{ outline: 'none', scrollMarginTop: '7rem' }}>
      <StepBar name={partsBefore ? 'Part' : 'Question'} at={partsBefore + at} total={partsBefore + questions.length} />
      <div
        key={question.id}
        className={css`
          animation: ${slideIn} 0.3s ease-out;
          @media (prefers-reduced-motion: reduce) {
            animation: none;
          }
        `}
      >
        <Quiz
          question={question}
          picked={picked}
          odd={odd}
          onPick={(index) => {
            const next = !question.many ? [index] : picked.includes(index) ? picked.filter((one) => one !== index) : [...picked, index];
            setPicks((prev) => ({ ...prev, [question.id]: next }));
            setChanged(true);
            setError('');
          }}
        />
      </div>
      {guiding ? (
        <StepGuide
          target={`quiz-${question.id}`}
          line={error || (tookOut ? 'Now check it again.' : hint)}
          button="Check it"
          disabled={!changed || !answered}
          busy={busy}
          onPress={check}
        />
      ) : renderFinish && at === questions.length - 1 ? (
        renderFinish(answered, check)
      ) : (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button color="logoBlue" variant="solid" size="lg" loading={busy} disabled={!answered} onClick={check}>
            Check it
          </Button>
        </div>
      )}
      {error && !guiding && (
        <p className={message} role="alert" style={{ color: '#b3261e' }}>
          {error}
        </p>
      )}
    </div>
  );

  async function check() {
    const choices = Object.fromEntries(
      questions.flatMap(({ id, many }) => (picks[id]?.length ? [[id, many ? picks[id] : picks[id][0]]] : []))
    );
    const { error: failed, wrong, hints, odd: oddPicks } = await onCheck(choices);
    // beaten, or the check didn't get through
    if (!wrong?.length) return setError(failed);
    setError('');
    setChanged(false);
    if (wrong.includes(question.id)) {
      const notThese = oddPicks?.[question.id] || (question.many ? {} : { [picked[0]]: '' });
      const count = Object.values(notThese).filter(Boolean).length;
      setOdd(notThese);
      // without a hint for each, the message is about the first wrong one
      setHint(
        count
          ? `So close! ${count > 1 ? 'The orange ones don’t' : 'The orange one doesn’t'} belong. Press ${count > 1 ? 'them' : 'it'} to take ${count > 1 ? 'them' : 'it'} out, then check again.`
          : hints?.[question.id] || (wrong[0] === question.id && failed) || 'Think about this one again.'
      );
      return setGuiding(true);
    }
    // this one is right: on to the first one still open
    setHint('');
    setOdd({});
    setGuiding(false);
    setAt(Math.max(0, questions.findIndex(({ id }) => wrong.includes(id))));
    boxRef.current?.focus({ preventScroll: true });
    glideToPart(boxRef.current);
  }
}
