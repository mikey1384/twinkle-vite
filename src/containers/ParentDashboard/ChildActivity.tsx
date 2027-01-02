import React from 'react';
import type { ParentLang } from './copy';
import ChildShowings from './ChildShowings';
import ExamRecord from './ExamRecord';
import Together from './Together';
import { LEARNER_STARTS, STARTS } from './togetherCopy';
import type { DashboardPayload } from './types';

const DAYS_SHOWN = 4;

const TEXT = {
  ko: {
    title: (name: string) => `${name} 님이 한 활동`,
    today: '오늘',
    yesterday: '어제',
    none: '아직 기록된 활동이 없습니다. 아래에서 하나를 골라 자녀와 함께 시작해 보세요. 활동하면 바로 이곳에 나타납니다.',
    begin: '여기서 시작해 보세요',
    next: '다음에 해 볼 만한 활동',
    missions: '미션 진행',
    missionNames: { basics: '컴퓨터 기초 (Computer Basics)', explore: '트윈클 둘러보기 (Explore Twinkle)', karma: '좋은 카르마 (Good Karma)', lumine: '앱 하나 완성하기 (Take One App All the Way)' } as Record<string, string>,
    missionCount: (done: number, total: number) => (done === total ? '완료' : `${total}단계 중 ${done}단계`),
    where: '자녀가 자기 계정으로 로그인하면 할 수 있습니다.',
    kinds: {
      words: '단어 모으기', wordle: '워들', grammar: '영어 문법', stories: 'AI 스토리 읽기', chess: '체스 퍼즐',
      missions: '미션', videos: '영상 보기', arena: '아레나 문제 풀이', math: '수학'
    } as Record<string, string>,
    count: { words: (n: number) => `${n}개`, stories: (n: number) => `${n}편`, math: (n: number) => `${n}문제` } as Record<string, (n: number) => string>
  },
  en: {
    title: (name: string) => `What ${name} has been doing`,
    today: 'Today',
    yesterday: 'Yesterday',
    none: 'Nothing here yet. Pick one of these and start it together. It shows up here as soon as they do it.',
    begin: 'Where to begin',
    next: 'Worth trying next',
    missions: 'Missions',
    missionNames: { basics: 'Computer Basics', explore: 'Explore Twinkle', karma: 'Good Karma', lumine: 'Take One App All the Way' } as Record<string, string>,
    missionCount: (done: number, total: number) => (done === total ? 'Done' : `${done} of ${total}`),
    where: 'Your child does these signed in to their own account.',
    kinds: {
      words: 'Collected words', wordle: 'Wordle', grammar: 'English grammar', stories: 'Read AI Stories', chess: 'Chess puzzles',
      missions: 'Missions', videos: 'Watched videos', arena: 'Arena questions', math: 'Math'
    } as Record<string, string>,
    count: { words: (n: number) => `${n}`, stories: (n: number) => `${n}`, math: (n: number) => `${n} solved` } as Record<string, (n: number) => string>
  }
};

// The first thing a parent wants to know: what has my child been doing? With
// nothing to show yet, where to begin.
export default function ChildActivity({
  lang,
  dashboard,
  learner
}: {
  lang: ParentLang;
  dashboard: DashboardPayload;
  // not in the community yet: fewer pages to start from
  learner?: boolean;
}) {
  const { activity, child, missions, portfolio, generatedAt } = dashboard;
  // absent while the server doesn't send it yet
  if (!activity) return null;
  const text = TEXT[lang];
  const done = new Set(activity.flatMap(({ kinds }) => kinds.map(({ kind }) => kind)));
  if (dashboard.exams?.length) done.add('arena');
  if (portfolio.length) done.add('apps');
  // the first unfinished mission is the one to do now
  const now = missions?.find(({ done, total }) => done < total);
  const started = missions?.some(({ done }) => done > 0);
  // shown above already, finished or not
  if (started) done.add('missions');
  // watching a video or two is still a child who hasn't started
  const hasStarted = [...done].some((kind) => kind !== 'videos');
  const starts = (learner ? LEARNER_STARTS : STARTS).filter((kind) => !done.has(kind)).slice(0, hasStarted ? 1 : 4);

  return (
    <section className="pd-card pd-activity" aria-labelledby="pd-activity-title">
      <h2 id="pd-activity-title">{text.title(child.username)}</h2>
      {activity.length ? (
        <ul className="pd-activity-days">
          {activity.slice(0, DAYS_SHOWN).map(({ date, kinds }) => (
            <li key={date}>
              <b>{dayName(date)}</b>
              <span>
                {kinds.map(({ kind, count }) => (
                  <span key={kind} className="pd-activity-kind">
                    {text.kinds[kind] || kind}
                    {count ? ` ${text.count[kind]?.(count) ?? count}` : ''}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      ) : dashboard.exams?.length ? null : (
        <p>{text.none}</p>
      )}
      <ChildShowings key={`showing-${child.userId}`} lang={lang} dashboard={dashboard} />
      <ExamRecord key={child.userId} lang={lang} dashboard={dashboard} />
      {missions && started ? (
        <div className="pd-activity-missions">
          <h3>{text.missions}</h3>
          <ul>
            {missions.map(({ key, done, total }) => (
              <li key={key} className={key === now?.key ? 'is-now' : undefined}>
                <b>{text.missionNames[key] || key}</b>
                <progress max={total} value={done} aria-label={text.missionNames[key] || key} />
                <span>{text.missionCount(done, total)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {starts.length ? (
        <>
          <h3>{hasStarted ? text.next : text.begin}</h3>
          <Together lang={lang} starts={starts} learner={learner} />
          <p className="pd-card-note">{text.where}</p>
        </>
      ) : null}
    </section>
  );

  // Korean days, as the server counts them
  function dayName(date: string) {
    const daysAgo = Math.round((Date.parse(new Date((generatedAt + 9 * 3600) * 1000).toISOString().slice(0, 10)) - Date.parse(date)) / 86_400_000);
    if (daysAgo <= 0) return text.today;
    if (daysAgo === 1) return text.yesterday;
    return new Intl.DateTimeFormat(lang === 'ko' ? 'ko-KR' : 'en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(date));
  }
}
