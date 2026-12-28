import React from 'react';
import type { ParentLang } from './copy';
import type { DashboardPayload } from './types';

const DAYS_SHOWN = 4;
// what a new child can start with, in this order
const STARTS = ['missions', 'words', 'grammar', 'stories', 'apps', 'chess'] as const;
type Start = (typeof STARTS)[number];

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
      missions: '미션', videos: '영상 보기', arena: '아레나 문제 풀이'
    } as Record<string, string>,
    count: { words: (n: number) => `${n}개`, stories: (n: number) => `${n}편` } as Record<string, (n: number) => string>,
    starts: {
      missions: ['미션', '하나씩 따라 하며 트윈클닷컴을 익히고 보상도 받습니다. 처음이라면 여기서 시작하는 것이 가장 좋습니다.'],
      words: ['단어 모으기', '새로운 영어 단어를 찾아 자기 단어장에 모읍니다.'],
      grammar: ['영어 문법', '짧은 문법 문제를 게임처럼 풉니다.'],
      stories: ['AI 스토리 읽기', '수준에 맞는 짧은 영어 이야기를 읽고 문제를 풉니다.'],
      apps: ['첫 앱 만들기', '만들고 싶은 게임이나 앱을 Lumine에게 말하면 함께 만들어 줍니다.'],
      chess: ['체스 퍼즐', '한 수씩 생각하며 퍼즐을 풉니다.']
    } as Record<Start, [string, string]>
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
      missions: 'Missions', videos: 'Watched videos', arena: 'Arena questions'
    } as Record<string, string>,
    count: { words: (n: number) => `${n}`, stories: (n: number) => `${n}` } as Record<string, (n: number) => string>,
    starts: {
      missions: ['Missions', 'They learn Twinkle one step at a time and earn rewards. The best place to start for someone new.'],
      words: ['Collect words', 'Find new English words and keep them in their own collection.'],
      grammar: ['English grammar', 'Short grammar questions that play like a game.'],
      stories: ['Read an AI Story', 'A short English story at their level, with questions after it.'],
      apps: ['Make a first app', 'They tell Lumine what game or app they want, and build it together.'],
      chess: ['Chess puzzles', 'Think one move at a time and solve the puzzle.']
    } as Record<Start, [string, string]>
  }
};

// The first thing a parent wants to know: what has my child been doing? With
// nothing to show yet, where to begin.
export default function ChildActivity({ lang, dashboard }: { lang: ParentLang; dashboard: DashboardPayload }) {
  const { activity, child, missions, portfolio, generatedAt } = dashboard;
  // absent while the server doesn't send it yet
  if (!activity) return null;
  const text = TEXT[lang];
  const done = new Set(activity.flatMap(({ kinds }) => kinds.map(({ kind }) => kind)));
  if (portfolio.length) done.add('apps');
  // the first unfinished mission is the one to do now
  const now = missions?.find(({ done, total }) => done < total);
  const started = missions?.some(({ done }) => done > 0);
  // while there is one, it is the suggestion
  if (now && started) done.add('missions');
  const starts = STARTS.filter((kind) => !done.has(kind)).slice(0, activity.length ? 1 : 3);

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
      ) : (
        <p>{text.none}</p>
      )}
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
          <h3>{activity.length ? text.next : text.begin}</h3>
          <ol className="pd-activity-starts">
            {starts.map((kind) => (
              <li key={kind}>
                <b>{text.starts[kind][0]}</b>
                <span>{text.starts[kind][1]}</span>
              </li>
            ))}
          </ol>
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
