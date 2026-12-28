import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Loading from '~/components/Loading';
import { PaperItem } from '~/containers/Arena/BattleRunner';
import { asPaperItem, type DrillItem } from '~/containers/Arena/Drill';
import { typeLabel } from '~/containers/Arena/typeLabels';
import type { ArenaItem } from '~/containers/Arena/types';
import { ANSWER_FLUSH_EVENT } from '~/containers/Arena/useAnswerFlush';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext } from '~/contexts';
import { Head, messageOf, toTop } from './shared';

interface Exam {
  key: string;
  name: string;
  nameEn: string;
  types: string[];
}
interface ExamRound {
  roundId: number;
  total: number;
  exam: {
    name: string;
    language: 'en' | 'ko';
    optionMarkers?: 'letters' | 'circled';
    layout?: 'problem' | null;
  };
  items: DrillItem[];
}
interface Result {
  correct: boolean;
  key: number | string;
  review: ArenaItem['review'];
  partialCredit?: ArenaItem['partialCredit'];
  done: boolean;
  score: number;
}

// Five questions of one kind from an exam, marked one by one. The question
// itself is drawn as in the Arena.
export default function Exams() {
  const loadLearnerExams = useAppContext((v) => v.requestHelpers.loadLearnerExams);
  const startLearnerRound = useAppContext((v) => v.requestHelpers.startLearnerRound);
  const answerLearnerRound = useAppContext((v) => v.requestHelpers.answerLearnerRound);
  const [exams, setExams] = useState<Exam[] | null>(null);
  const [examKey, setExamKey] = useState('');
  const [round, setRound] = useState<ExamRound | null>(null);
  const [index, setIndex] = useState(0);
  const [marked, setMarked] = useState<number | string | null>(null);
  // what handleCheck reads: a typed answer arrives as it is pressed
  const markedRef = useRef<number | string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const exam = exams?.find(({ key }) => key === examKey);

  useEffect(() => {
    let current = true;
    loadLearnerExams()
      .then((data: any) => current && setExams(data.exams))
      .catch((err: any) => {
        if (!current) return;
        setExams([]);
        setError(messageOf(err));
      });
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (round && score !== null) {
    return (
      <>
        <Head title={round.exam.name} />
        <h2 role="status">
          {score} of {round.total} right
        </h2>
        <Button color="logoBlue" onClick={() => setRound(null)}>
          Practise more
        </Button>
      </>
    );
  }
  if (round) {
    const item = round.items[index];
    return (
      <>
        <Head title={round.exam.name} />
        <p>
          {typeLabel(item.type)}, question {index + 1} of {round.total}
        </p>
        <div className={paper}>
          <PaperItem
            key={item.itemId}
            item={asPaperItem(item, false, result)}
            passage={item.passage}
            marked={marked}
            finished={!!result}
            reviewLang={round.exam.language}
            audioControls
            allPointTags={false}
            letters={round.exam.optionMarkers === 'letters'}
            problemLayout={round.exam.layout === 'problem'}
            onMark={(value) => !result && !busy && mark(value)}
          />
        </div>
        {error && <p role="alert">{error}</p>}
        <div className={actions}>
          {result ? (
            <>
              <b role="status">{result.correct ? 'Right!' : 'Not this time.'}</b>
              <Button color="logoBlue" onClick={handleNext}>
                {result.done ? 'See how I did' : 'Next'}
              </Button>
            </>
          ) : (
            <Button
              color="logoBlue"
              loading={busy}
              disabled={busy || (!item.typed && (marked === null || marked === ''))}
              onClick={handleCheck}
            >
              Check
            </Button>
          )}
        </div>
      </>
    );
  }
  return (
    <>
      <Head title="Exam practice" />
      {!exams && <Loading />}
      {exams?.length ? (
        <label className={picker}>
          <span>Exam</span>
          <select value={examKey} onChange={(e) => setExamKey(e.target.value)}>
            <option value="">Pick an exam</option>
            {exams.map((one) => (
              <option key={one.key} value={one.key}>
                {one.name === one.nameEn ? one.name : `${one.name} (${one.nameEn})`}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {error && <p role="alert">{error}</p>}
      {exam && (
        <div className={types}>
          {exam.types.map((type) => (
            <Button
              key={type}
              variant="outline"
              color="logoBlue"
              disabled={busy}
              onClick={() => handleStart(type)}
            >
              {typeLabel(type)}
            </Button>
          ))}
        </div>
      )}
    </>
  );

  function mark(value: number | string | null) {
    markedRef.current = value;
    setMarked(value);
  }

  async function handleStart(type: string) {
    setBusy(true);
    setError('');
    try {
      const started = await startLearnerRound({ part: 'exams', examKey, type });
      setIndex(0);
      mark(null);
      setResult(null);
      setScore(null);
      setRound(started);
      toTop();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCheck() {
    if (!round || busy) return;
    // a typed answer is still in its box
    window.dispatchEvent(new Event(ANSWER_FLUSH_EVENT));
    const answer = markedRef.current;
    if (answer === null || answer === '') return;
    setBusy(true);
    setError('');
    try {
      setResult(await answerLearnerRound({ roundId: round.roundId, index, answer }));
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  function handleNext() {
    toTop();
    if (result?.done) {
      setScore(result.score);
      return;
    }
    setResult(null);
    mark(null);
    setIndex((i) => i + 1);
  }
}

const paper = css`
  padding: 2rem 2.4rem;
  border: 1px solid var(--ui-border);
  border-radius: 1rem;
  background: #fff;
  margin-bottom: 1.6rem;
  font-family: 'Arena Old Hangul', 'Noto Serif KR', 'Nanum Myeongjo', serif;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.4rem;
  }
`;
const actions = css`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 1.2rem;
`;
const picker = css`
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  max-width: 48rem;
  margin-bottom: 2rem;
  span {
    font-weight: 700;
  }
  select {
    width: 100%;
    padding: 1rem;
    border: 1px solid var(--ui-border);
    border-radius: 0.8rem;
    background: #fff;
    font-size: 1.6rem;
  }
`;
const types = css`
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
`;
