import React, { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import type { ParentLang } from './copy';
import type { DashboardPayload, ExamResult } from './types';

const TEXT = {
  ko: {
    title: '모의고사 기록',
    result: ({ answered, total, right }: ExamResult) =>
      answered < total
        ? `${total}문제 중 ${answered}문제를 풀고 ${right}문제를 맞혔습니다.`
        : `${total}문제 중 ${right}문제를 맞혔습니다.`,
    partly: '에세이와 말하기는 넣지 않은 점수입니다.',
    helped: 'AI의 도움을 받으며 풀었습니다.',
    practice: '연습으로 풀었습니다.',
    legend: '초록색은 처음 보는 문제를 혼자 푼 결과입니다. 회색은 연습입니다.',
    together: '자녀분과 함께 해 보세요!',
    missed: (count: number) => `틀린 ${count}문제는 풀이를 같이 보기`,
    harder: '한 단계 어려운 시험지 풀어 보기',
    again: '며칠 뒤에 새 시험지로 한 번 더 풀어 보기',
    share: '공유',
    copied: '링크를 복사했습니다.',
    shared: '링크가 있는 사람은 이 기록을 볼 수 있습니다. 이름은 나오지 않습니다.',
    look: '페이지 보기',
    stop: '공유 그만하기',
    failed: '잠시 뒤에 다시 해 주세요.'
  },
  en: {
    title: 'Mock exams',
    result: ({ answered, total, right }: ExamResult) =>
      answered < total
        ? `Answered ${answered} of ${total} questions and got ${right} right.`
        : `Got ${right} of ${total} questions right.`,
    partly: 'Essays and spoken answers aren’t counted here.',
    helped: 'Taken with help from AI.',
    practice: 'Taken as practice.',
    legend: 'Green is new questions, answered alone. Gray is practice.',
    together: 'Try these together!',
    missed: (count: number) => `Look at the ${count} missed question${count === 1 ? '' : 's'} together`,
    harder: 'Try a harder paper',
    again: 'Try a new paper in a few days',
    share: 'Share',
    copied: 'Link copied.',
    shared: 'Anyone with the link can see these results. No name is shown.',
    look: 'See the page',
    stop: 'Stop sharing',
    failed: 'Please try again in a moment.'
  }
};

// A child's latest mock exams and what to do about them. Sharing is a plain
// button; nothing on the page asks for it (Mikey, 2027-01-02).
export default function ExamRecord({
  lang,
  dashboard
}: {
  lang: ParentLang;
  dashboard: DashboardPayload;
}) {
  const shareChildRecord = useAppContext((v) => v.requestHelpers.shareChildRecord);
  const stopChildShare = useAppContext((v) => v.requestHelpers.stopChildShare);
  const [shared, setShared] = useState(dashboard.examsShared);
  // the page was asked for again: it may have been stopped elsewhere
  useEffect(() => setShared(dashboard.examsShared), [dashboard]);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  const { exams } = dashboard;
  if (!exams?.length) return null;
  const text = TEXT[lang];
  const last = exams[exams.length - 1];
  const missed = last.total - last.right;

  return (
    <div className="pd-exams">
      <h3>{text.title}</h3>
      <ol>
        {exams.map((exam) => (
          <li key={exam.at} className={exam.kind === 'new' ? 'is-new' : undefined}>
            <time>{day(exam.at)}</time>
            <b>{exam.exam[lang]}</b>
            <p>
              {text.result(exam)} {exam.partly ? `${text.partly} ` : ''}
              {exam.kind === 'new' ? null : text[exam.kind]}
            </p>
            <div className="pd-exams-score">
              <progress max={exam.total} value={exam.right} aria-hidden="true" />
              {exam.right}/{exam.total}
            </div>
          </li>
        ))}
      </ol>
      <p className="pd-card-note">{text.legend}</p>
      <div className="pd-exams-together">
        <b>{text.together}</b>
        <ul>
          <li>{missed ? text.missed(missed) : text.harder}</li>
          <li>{text.again}</li>
        </ul>
      </div>
      {shared !== undefined ? (
        <div className="pd-exams-share">
          <button type="button" disabled={busy} onClick={handleShare}>
            {text.share}
          </button>
          {shared ? (
            <>
              <a href={shared[lang]} target="_blank" rel="noreferrer">
                {text.look}
              </a>
              <button type="button" disabled={busy} onClick={handleStop}>
                {text.stop}
              </button>
              <p>{text.shared}</p>
            </>
          ) : null}
          <span role="status">{said}</span>
        </div>
      ) : null}
    </div>
  );

  function day(at: number) {
    return new Intl.DateTimeFormat(lang === 'ko' ? 'ko-KR' : 'en-US', {
      month: 'long',
      day: 'numeric',
      timeZone: 'Asia/Seoul'
    }).format(new Date(at * 1000));
  }

  async function handleShare() {
    setBusy(true);
    setSaid('');
    try {
      const { shared: made } = await shareChildRecord(dashboard.child.userId);
      setShared(made);
      // the link is on the page either way
      await navigator.clipboard
        ?.writeText(made[lang])
        .then(() => setSaid(text.copied), () => undefined);
    } catch {
      setSaid(text.failed);
    } finally {
      setBusy(false);
    }
  }

  async function handleStop() {
    setBusy(true);
    setSaid('');
    try {
      await stopChildShare(dashboard.child.userId);
      setShared(null);
    } catch {
      setSaid(text.failed);
    } finally {
      setBusy(false);
    }
  }
}
