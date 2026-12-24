import type { DashboardPayload } from '~/containers/ParentDashboard/types';

// Twinkle World as a parent's guide: which page explains what. A new issue
// needs its own list.
interface GuidePage {
  page: number;
  ko: string;
  en: string;
  // set when the child has done this lately, so its page comes first
  played?: (learning: DashboardPayload['learningSnapshots']) => boolean;
}

const START: GuidePage[] = [
  { page: 2, ko: '트윈클닷컴 시작하기', en: 'Getting started' },
  { page: 26, ko: '만든 사람이 드리는 편지', en: 'A letter from the maker' },
  { page: 27, ko: '자녀와 나눌 이야기', en: 'What to ask your child' }
];

const PLACES: GuidePage[] = [
  {
    page: 4,
    ko: '수학 모험 Alzebra',
    en: 'Alzebra, the math adventure',
    played: (l) => l.alzebra.solvesCount > 0
  },
  {
    page: 14,
    ko: '영어 단어 Word Master',
    en: 'Word Master, for English words',
    played: (l) => l.wordBattle.wordsMasteredTotal > 0
  },
  {
    page: 8,
    ko: '영문법 Grammarbles',
    en: 'Grammarbles, for grammar',
    played: (l) => l.grammarbles.questsCleared > 0
  },
  {
    page: 12,
    ko: '논리 퍼즐 Nonogram',
    en: 'Nonogram, the logic puzzle',
    played: (l) => l.logicAndArena.nonogramClears > 0
  },
  { page: 6, ko: 'Lumine으로 앱 만들기', en: 'Making apps with Lumine' },
  { page: 24, ko: '하루를 돌아보는 Daily Reflection', en: 'Daily Reflection' }
];

const SHOWN = 6;

/** Six pages: what this child really does first, then where to start. */
export function guidePages(
  learning?: DashboardPayload['learningSnapshots']
): Array<GuidePage & { theirs: boolean }> {
  const theirs = learning
    ? PLACES.filter(({ played }) => played?.(learning))
    : [];
  return [...theirs, ...START, ...PLACES.filter((p) => !theirs.includes(p))]
    .slice(0, SHOWN)
    .map((p) => ({ ...p, theirs: theirs.includes(p) }));
}
