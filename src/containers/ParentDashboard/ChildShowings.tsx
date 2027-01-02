import React, { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import type { ParentLang } from './copy';
import type { DashboardPayload } from './types';

const TEXT = {
  ko: {
    title: '자녀분의 기록을 다른 사람들에게 보여도 될까요?',
    lead: '자녀분이 이름과 프로필 사진을 함께 보이고 싶어 합니다. 허락하시면 누구나 볼 수 있고, 언제든지 그만둘 수 있습니다.',
    yes: '허락하기',
    no: '보이지 않기',
    isYes: '지금 보이고 있습니다.',
    isNo: '보이지 않고 있습니다.',
    failed: '저장하지 못했습니다. 다시 시도해 주세요.'
  },
  en: {
    title: 'May other people see your child’s work?',
    lead: 'Your child wants to show it with their name and profile picture. If you say yes, anyone can see it. You can stop it any time.',
    yes: 'Yes, show it',
    no: 'Don’t show it',
    isYes: 'It’s showing now.',
    isNo: 'It isn’t showing.',
    failed: 'That didn’t save. Please try again.'
  }
};

// A younger child's name goes on work that others see only with a parent's yes.
export default function ChildShowings({
  lang,
  dashboard
}: {
  lang: ParentLang;
  dashboard: DashboardPayload;
}) {
  const answerChildShowing = useAppContext((v) => v.requestHelpers.answerChildShowing);
  const [showings, setShowings] = useState(dashboard.childShowings);
  useEffect(() => setShowings(dashboard.childShowings), [dashboard]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!showings?.length) return null;
  const text = TEXT[lang];

  return (
    <div className="pd-exams">
      <h3>{text.title}</h3>
      <p>{text.lead}</p>
      {showings.map(({ id, subject, title, said }) => (
        <div key={id} className="pd-exams-share">
          <p>
            <b>{subject[lang]}</b>
            <br />
            {title[lang]}
          </p>
          {said === true ? null : (
            <button type="button" disabled={busy} onClick={() => answer(id, true)}>
              {text.yes}
            </button>
          )}
          {said === false ? null : (
            <button type="button" disabled={busy} onClick={() => answer(id, false)}>
              {text.no}
            </button>
          )}
          {said === null ? null : <span>{said ? text.isYes : text.isNo}</span>}
        </div>
      ))}
      <span role="status">{failed ? text.failed : ''}</span>
    </div>
  );

  async function answer(id: number, yes: boolean) {
    setBusy(true);
    setFailed(false);
    try {
      setShowings((await answerChildShowing(dashboard.child.userId, id, yes)).showings);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
}
