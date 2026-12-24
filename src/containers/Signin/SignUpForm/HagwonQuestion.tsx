import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Loading from '~/components/Loading';
import { useAppContext } from '~/contexts';
import ChoiceRow from '../ChoiceRow';
import focusOnMount from '../focusOnMount';
import StepHeading from '../StepHeading';
import { choiceListClass, stepClass } from './stepStyles';

// Members under 18: do they go to a Twinkle hagwon, and which branch (Mikey,
// 2026-12-24). Only what they say: it is checked later and changes nothing
// about joining, so a branch list that won't load lets them go on.
export default function HagwonQuestion({
  isStudent,
  saidYes,
  onYes,
  onAnswer
}: {
  // already said they are a Twinkle student: only the branch is asked
  isStudent: boolean;
  saidYes: boolean;
  onYes: () => void;
  // null: they don't go to one; undefined: not answered
  onAnswer: (branchKey: string | null | undefined) => void;
}) {
  const loadHagwonBranches = useAppContext(
    (v) => v.requestHelpers.loadHagwonBranches
  );
  const [branches, setBranches] = useState<
    { branchKey: string; name: string }[] | null
  >(null);
  const [failed, setFailed] = useState(false);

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
        <StepHeading title="Do you go to a Twinkle hagwon?" />
        <div className={choiceListClass}>
          <ChoiceRow icon="school" title="Yes" onClick={onYes} />
          <ChoiceRow icon="rocket" title="No" onClick={() => onAnswer(null)} />
        </div>
      </div>
    );
  }
  if (failed) {
    return (
      <div className={stepClass}>
        <StepHeading title="Which branch?">
          The list didn't load. You can add your branch later on your profile.
        </StepHeading>
        <Button
          size="lg"
          stretch
          buttonRef={focusOnMount}
          onClick={() => onAnswer(undefined)}
        >
          Continue
        </Button>
      </div>
    );
  }
  return (
    <div className={stepClass}>
      <StepHeading title="Which branch?" />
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
              onClick={() => onAnswer(b.branchKey)}
            >
              {b.name}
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
        {isStudent ? 'My branch isn’t here' : 'I don’t go to one'}
      </Button>
    </div>
  );
}

const gridClass = css`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: calc(10 * var(--px));
`;
