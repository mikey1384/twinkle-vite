import HagwonDetail from '~/containers/ParentDashboard/HagwonDetail';
import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Loading from '~/components/Loading';
import { branchName, TWINKLE_QUESTION } from '~/containers/ParentDashboard/hagwonCopy';
import { useAppContext } from '~/contexts';
import ChoiceRow from '../ChoiceRow';
import focusOnMount from '../focusOnMount';
import StepHeading from '../StepHeading';
import { choiceListClass, errorClass, noteClass, stepClass } from './stepStyles';

// Members under 18: do they go to a Twinkle hagwon, and which branch (Mikey,
// 2026-12-24). Only what they say: it is checked later and changes nothing
// about joining, so a branch list that won't load lets them go on.
export default function HagwonQuestion({
  isStudent,
  forChild,
  korean,
  saidYes,
  branch,
  typedName = '',
  onYes,
  onBranch,
  onAnswer
}: {
  // already said they are a Twinkle student: only the branch is asked
  isStudent: boolean;
  // a parent answers for their child, in Korean or English
  forChild?: boolean;
  korean?: boolean;
  saidYes: boolean;
  // picked, and their Korean name comes next. A parent gives the name with the
  // child's own account.
  branch: string;
  typedName?: string;
  onYes: () => void;
  onBranch: (branchKey: string) => void;
  // null: they don't go to one; undefined: not answered
  onAnswer: (branchKey: string | null | undefined, studentName?: string,detail?:string, passphrase?: string) => void;
}) {
  const loadHagwonBranches = useAppContext(
    (v) => v.requestHelpers.loadHagwonBranches
  );
  const verifyPassphrase = useAppContext((v) => v.requestHelpers.verifyPassphrase);
  const [answer, setAnswer] = useState('');
  const [checking, setChecking] = useState(false);
  const [wrong, setWrong] = useState('');
  const [branches, setBranches] = useState<
    { branchKey: string; name: string }[] | null
  >(null);
  const [failed, setFailed] = useState(false);
  const [detail,setDetail]=useState('');
  const [name, setName] = useState(typedName);
  const text = korean ? KOREAN : forChild ? PARENT : STUDENT;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await loadHagwonBranches();
        if (cancelled) return;
        if (data?.branches?.length) setBranches(data.branches);
        else setFailed(true);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isStudent && !saidYes) {
    return (
      <div className={stepClass}>
        <StepHeading title={text.ask}>{text.askNote}</StepHeading>
        <div className={choiceListClass}>
          <ChoiceRow icon="school" title={text.yes} onClick={onYes} />
          <ChoiceRow icon="rocket" title={text.no} onClick={() => onAnswer(null)} />
        </div>
      </div>
    );
  }
  if (branch) {
    return (
      <form
        className={stepClass}
        onSubmit={handleSubmit}
      >
        <StepHeading title="What’s your Korean name?">
          The name on your hagwon’s list, so your branch can find you. Only your branch’s checkers and the Twinkle owner see it. We delete it when you leave.
        </StepHeading>
        <input
          className={nameClass}
          aria-label="Your Korean name"
          value={name}
          maxLength={40}
          autoComplete="off"
          autoFocus
          placeholder="예: 김민지"
          onChange={(event) => setName(event.target.value)}
        />
        <HagwonDetail branches={branches} picked={branch} knownBirth korean={korean} value={detail} onChange={setDetail}/>
        {/* a Twinkle student under 14 has answered it already */}
        {isStudent ? null : (
          <>
            <label className={questionClass} htmlFor="hagwon-question">{TWINKLE_QUESTION}</label>
            <input
              id="hagwon-question"
              className={nameClass}
              value={answer}
              maxLength={60}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby="hagwon-question-note"
              onChange={(event) => {
                setAnswer(event.target.value);
                setWrong('');
              }}
            />
            {wrong ? (
              <p id="hagwon-question-note" role="alert" className={errorClass}>{wrong}</p>
            ) : (
              <p id="hagwon-question-note" className={noteClass}>
                Twinkle students know this. Leave it empty if you don’t: free access then starts once your branch confirms.
              </p>
            )}
          </>
        )}
        <Button type="submit" size="lg" stretch loading={checking} disabled={checking || name.trim().length < 2}>
          Continue
        </Button>
        <Button variant="ghost" color="theme" onClick={() => {setDetail('');onBranch('');}}>
          Pick another branch
        </Button>
      </form>
    );
  }
  if (failed) {
    return (
      <div className={stepClass}>
        <StepHeading title={text.which}>
          {text.failed}
        </StepHeading>
        <Button
          size="lg"
          stretch
          buttonRef={focusOnMount}
          onClick={() => onAnswer(undefined)}
        >
          {text.next}
        </Button>
      </div>
    );
  }
  return (
    <div className={stepClass}>
      <StepHeading title={text.which} />
      {branches ? (
        <div className={gridClass}>
          {branches.map((b, index) => (
            <Button
              key={b.branchKey}
              buttonRef={index === 0 ? focusOnMount : undefined}
              variant="outline"
              color="neutral"
              tone="raised"
              size="lg"
              stretch
              onClick={() => (forChild ? onAnswer(b.branchKey) : onBranch(b.branchKey))}
            >
              {branchName(b.name, korean ? 'ko' : 'en')}
            </Button>
          ))}
        </div>
      ) : (
        <Loading />
      )}
      <Button
        variant="ghost"
        color="theme"
        onClick={() => onAnswer(isStudent ? undefined : null)}
      >
        {isStudent ? 'My branch isn’t here' : text.none}
      </Button>
    </div>
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const given = isStudent ? '' : answer.trim();
    if (checking || name.trim().length < 2) return;
    if (given) {
      setChecking(true);
      try {
        if (!(await verifyPassphrase(given))) {
          setWrong('That isn’t the answer. Try again, or leave it empty.');
          return;
        }
      } catch {
        setWrong('We couldn’t check that. Try again in a minute, or leave it empty.');
        return;
      } finally {
        setChecking(false);
      }
    }
    onAnswer(branch, name.trim(), detail, given || undefined);
  }
}

const STUDENT = {
  ask: 'Do you go to a Twinkle hagwon?',
  askNote: '',
  yes: 'Yes',
  no: 'No',
  which: 'Which branch?',
  failed: "The list didn't load. You can add your branch later on your profile.",
  next: 'Continue',
  none: 'I don’t go to one'
};
const PARENT = {
  ...STUDENT,
  ask: 'Does your child go to a Twinkle hagwon?',
  askNote: 'Hagwon students use everything for free.',
  failed: "The list didn't load. You can add the branch later on your parent page.",
  none: 'My child doesn’t go to one'
};
const KOREAN = {
  ask: '자녀가 트윈클 학원에 다니나요?',
  askNote: '학원에 다니는 학생은 모든 기능을 무료로 이용합니다.',
  yes: '네, 다닙니다',
  no: '아니요',
  which: '어느 지점인가요?',
  failed: '지점 목록을 불러오지 못했습니다. 나중에 학부모 페이지에서 알려 주셔도 됩니다.',
  next: '계속하기',
  none: '트윈클 학원에 다니지 않습니다'
};

const nameClass = css`
  width: 100%;
  min-height: 48px;
  padding: calc(10 * var(--px)) calc(14 * var(--px));
  border: 1px solid #94a3b8;
  border-radius: 10px;
  background: #fff;
  color: inherit;
  font: inherit;
  font-size: max(16px, calc(17 * var(--px)));
`;
const questionClass = css`
  font-size: max(16px, calc(17 * var(--px)));
  font-weight: 700;
`;
const gridClass = css`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: calc(10 * var(--px));
`;
