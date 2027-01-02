import type { ParentLang } from './copy';

// Ordered by what parents care about most: exams and math first (Mikey, 2027-01-02).
export const STARTS = ['arena', 'math', 'words', 'grammar', 'apps', 'chess', 'stories', 'missions'] as const;
export type Start = (typeof STARTS)[number];
// what a child who isn't in the community yet can open
export const LEARNER_STARTS: readonly Start[] = ['arena', 'grammar', 'stories'];

// chapters of /guide (containers/Guide/content.ts)
export const GUIDE_CHAPTERS: Record<Start, string> = {
  words: 'word-master',
  grammar: 'grammarbles',
  missions: 'missions',
  stories: 'ai-story',
  arena: 'arena',
  math: 'math-lab',
  apps: 'build',
  chess: 'chess'
};

export interface StartGuide {
  title: string;
  about: string;
  where: string;
  // the child's own page is different while they are a Learner
  learnerWhere?: string;
  examplesTitle?: string;
  examples?: { en: string; note: string }[];
  // what the parent does; none of it needs English
  help: string[];
}

// The words are ones members really met in Word Battle at levels 1 and 2, and
// the grammar points are the first ones in Quest's Starter Village (checked
// 2027-01-02).
const WORDS: [string, string, string][] = [
  ['cheer', '응원하다', 'to shout support'],
  ['warn', '경고하다', 'to tell about danger'],
  ['seed', '씨앗', 'what a plant grows from'],
  ['route', '길, 경로', 'the way to a place'],
  ['loyal', '의리 있는', 'always on your side'],
  ['honor', '명예', 'great respect']
];
const GRAMMAR: [string, string, string][] = [
  ['Mina’s bag', '누구의 것인지 말하기', 'whose it is'],
  ['an apple', 'a와 an 고르기', 'a or an'],
  ['two boxes', '여러 개일 때', 'more than one'],
  ['There are two cats.', '“~이 있다” 말하기', 'there is, there are']
];
const pick = (rows: [string, string, string][], lang: ParentLang) =>
  rows.map(([en, ko, meaning]) => ({ en, note: lang === 'ko' ? ko : meaning }));

export const TOGETHER: Record<
  ParentLang,
  { where: string; help: string; starts: Record<Start, StartGuide> }
> = {
  ko: {
    where: '여는 곳',
    help: '자녀분과 함께 해 보세요!',
    starts: {
      words: {
        title: '영어 단어: Word Master와 Word Battle',
        about: '궁금한 영어 단어를 찾으면 그 단어를 지키는 몬스터가 나옵니다. 뜻을 묻는 문제를 맞히면 이깁니다. 져도 뜻은 볼 수 있습니다.',
        where: 'Chat 왼쪽 위의 Word Master',
        examplesTitle: '이런 단어를 만납니다',
        examples: pick(WORDS, 'ko'),
        help: [
          '요즘 읽는 책이나 영상에서 모르는 단어 세 개 고르기',
          'Word Master에서 그 단어 찾아보기',
          '저녁에 오늘 이긴 단어 이야기하기'
        ]
      },
      grammar: {
        title: '영어 문법: Grammarbles',
        about: '지도를 따라가며 짧은 문법 문제를 풉니다. 한 곳은 다섯 문제를 맞히면 통과합니다. 틀린 문제는 설명을 본 뒤 다시 나옵니다.',
        where: 'Home 맨 위의 Grammarbles, 그다음 Quest',
        learnerWhere: '로그인하면 보이는 Grammar',
        examplesTitle: '처음에는 이런 것을 배웁니다',
        examples: pick(GRAMMAR, 'ko'),
        help: [
          '첫날은 옆에 앉아 한 곳만 같이 통과해 보기',
          '틀린 문제는 설명 같이 읽기',
          '오늘 배운 것으로 우리 가족에 대한 문장 만들어 보기'
        ]
      },
      missions: {
        title: '미션',
        about: '하나씩 따라 하며 트윈클닷컴을 익히고 보상도 받습니다.',
        where: '자녀가 로그인한 뒤 Missions',
        help: [
          '첫 단계 같이 읽어 보기',
          '한 단계를 마치면 무엇을 했는지 이야기하기'
        ]
      },
      stories: {
        title: 'AI 스토리 읽기',
        about: '수준에 맞는 짧은 영어 이야기를 읽고 문제를 풉니다.',
        where: 'Home 맨 위의 AI Story',
        learnerWhere: '로그인하면 보이는 Stories',
        help: [
          '가장 쉬운 1단계부터 읽어 보기',
          '어떤 이야기였는지 우리말로 이야기하기'
        ]
      },
      arena: {
        title: '모의고사: Arena',
        about: '한자급수, 영어 인증, 내신, SAT 같은 시험을 모의고사로 풀어 봅니다.',
        where: 'Home 맨 위의 Arena',
        learnerWhere: '로그인하면 보이는 Exam practice',
        help: [
          '쉬운 난이도로 짧은 시험 하나 풀어 보기',
          '틀린 문제는 풀이를 같이 보기'
        ]
      },
      math: {
        title: '수학: Math Lab',
        about: '초1부터 고3까지 학년별 퍼즐이 있습니다. 답을 내면 눈으로 보며 이해하는 풀이가 열립니다.',
        where: '자녀가 로그인한 뒤 Math Lab 앱',
        help: [
          '한두 학년 아래 퍼즐 하나 풀어 보기',
          '막히면 힌트 같이 읽기',
          '어떻게 풀었는지 이야기하기'
        ]
      },
      apps: {
        title: '첫 앱 만들기',
        about: '만들고 싶은 게임이나 앱을 Lumine에게 말하면 함께 만들어 줍니다.',
        where: '자녀가 로그인한 뒤 Lumine',
        help: [
          '어떤 게임이 있으면 좋을지 이야기하기',
          '그 이야기를 Lumine에게 그대로 말해 보기',
          '만든 게임을 5분만 같이 해 보기'
        ]
      },
      chess: {
        title: '체스 퍼즐',
        about: '한 수씩 생각하며 퍼즐을 풉니다.',
        where: 'Home 맨 위의 Chess',
        help: [
          '퍼즐 하나 같이 풀어 보기',
          '왜 그 수를 골랐는지 이야기하기'
        ]
      }
    }
  },
  en: {
    where: 'Where',
    help: 'Try these together!',
    starts: {
      words: {
        title: 'English words: Word Master and Word Battle',
        about: 'Your child looks up an English word and meets the monster guarding it. Answering questions about the word beats it. Win or lose, they get to see what it means.',
        where: 'Word Master, at the top left of Chat',
        examplesTitle: 'Words like these',
        examples: pick(WORDS, 'en'),
        help: [
          'Pick three new words from a book or video they like',
          'Look them up in Word Master',
          'At dinner, talk about the words they beat'
        ]
      },
      grammar: {
        title: 'English grammar: Grammarbles',
        about: 'Short grammar questions along a map. Five right answers clear a stop. A missed question is explained, then comes back.',
        where: 'Grammarbles at the top of Home, then Quest',
        learnerWhere: 'Grammar, right after they log in',
        examplesTitle: 'What they learn first',
        examples: pick(GRAMMAR, 'en'),
        help: [
          'Sit together and clear one stop on the first day',
          'Read the explanation together after a miss',
          'Make one sentence about your family with it'
        ]
      },
      missions: {
        title: 'Missions',
        about: 'They learn Twinkle one step at a time and earn rewards.',
        where: 'Missions, once your child is logged in',
        help: [
          'Read the first step together',
          'Talk about what they did when a step is done'
        ]
      },
      stories: {
        title: 'Read an AI Story',
        about: 'A short English story at their level, with questions after it.',
        where: 'AI Story at the top of Home',
        learnerWhere: 'Stories, right after they log in',
        help: [
          'Start with Level 1, the easiest',
          'Talk about what happened in the story'
        ]
      },
      arena: {
        title: 'Mock exams: Arena',
        about: 'Mock versions of real exams: Hanja levels, English certificates, school exams, the SAT and more.',
        where: 'Arena at the top of Home',
        learnerWhere: 'Exam practice, right after they log in',
        help: [
          'Try one short exam on Easy',
          'Look at the missed questions together'
        ]
      },
      math: {
        title: 'Math: Math Lab',
        about: 'Puzzles for every grade from 1 to 12. After an answer, a solution they can see and move opens up.',
        where: 'The Math Lab app, once your child is logged in',
        help: [
          'Try one puzzle a grade or two below their own',
          'Read the hint together when they get stuck',
          'Talk about how they solved it'
        ]
      },
      apps: {
        title: 'Make a first app',
        about: 'They tell Lumine what game or app they want, and build it together.',
        where: 'Lumine, once your child is logged in',
        help: [
          'Talk about a game they wish existed',
          'Tell Lumine about it in the same words',
          'Play it together for five minutes'
        ]
      },
      chess: {
        title: 'Chess puzzles',
        about: 'Think one move at a time and solve the puzzle.',
        where: 'Chess at the top of Home',
        help: [
          'Solve one puzzle together',
          'Talk about why they picked that move'
        ]
      }
    }
  }
};
