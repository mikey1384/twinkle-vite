import React, { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import { PASS_COPY, type PassLang } from './copy';

// undefined: not answered yet; null: doesn't go to one; '': goes to one, branch
// not picked yet
export type HagwonAnswer = string | null | undefined;

// Hagwon students are free, so every family is asked before a trial. Naming a
// branch starts nothing: the owner checks it first.
export default function HagwonQuestion({
  lang,
  forSelf = false,
  value,
  onChange
}: {
  lang: PassLang;
  forSelf?: boolean;
  value: HagwonAnswer;
  onChange: (value: HagwonAnswer) => void;
}) {
  const t = PASS_COPY[lang];
  const saysYes = typeof value === 'string';
  const question = forSelf ? t.hagwonQuestionSelf : t.hagwonQuestion;

  return (
    <div className="lp-field">
      <strong className="lp-question">{question}</strong>
      <div className="lp-seg lp-seg-answer" role="group" aria-label={question}>
        <button type="button" aria-pressed={saysYes} onClick={() => onChange(value || '')}>
          {t.hagwonYes}
        </button>
        <button type="button" aria-pressed={value === null} onClick={() => onChange(null)}>
          {t.hagwonNo}
        </button>
      </div>
      {saysYes ? <BranchPicker lang={lang} value={value} onChange={onChange} /> : null}
    </div>
  );
}

export function BranchPicker({
  lang,
  value,
  onChange
}: {
  lang: PassLang;
  value: string;
  onChange: (value: string) => void;
}) {
  const t = PASS_COPY[lang];
  const loadHagwonBranches = useAppContext((v) => v.requestHelpers.loadHagwonBranches);
  const [branches, setBranches] = useState<{ branchKey: string; name: string }[]>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setFailed(false);
    loadHagwonBranches()
      .then((data: any) => {
        if (!current) return;
        if (data?.branches?.length) setBranches(data.branches);
        else setFailed(true);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  if (failed) {
    return (
      <div className="lp-banner lp-banner-error" role="alert">
        {t.branchesFailed}{' '}
        <button type="button" className="lp-btn-secondary" onClick={() => setAttempt(attempt + 1)}>
          {t.branchesRetry}
        </button>
      </div>
    );
  }
  return (
    <>
      <label htmlFor="lp-branch">{t.branchLabel}</label>
      <select
        id="lp-branch"
        className="lp-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="" disabled>
          {t.branchPick}
        </option>
        {branches.map((b) => (
          <option key={b.branchKey} value={b.branchKey}>
            {b.name}
          </option>
        ))}
      </select>
    </>
  );
}
