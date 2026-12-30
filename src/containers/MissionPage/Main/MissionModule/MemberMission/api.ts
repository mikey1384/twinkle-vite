export interface ChapterTask {
  key: string;
  label: string;
  path: string;
  count: number;
  goal: number;
}
export interface QuizQuestion {
  id: string;
  ask: string;
  choices: string[];
  // more than one good answer: they pick them all
  many?: boolean;
}
export interface Chapter {
  key: string;
  title: string;
  feature?: string | null;
  // Explore: its first line, what it opens, and what is open while trying it
  intro?: string;
  opens?: string;
  trying?: string;
  // beating it opens something this member doesn't have yet or earned here
  locks?: boolean;
  // the server could not check its tasks just now
  unavailable?: boolean;
  xp: number;
  coins: number;
  startedAt: number;
  activeAt: number;
  completed: boolean;
  blocked: string;
  tasks?: ChapterTask[];
  page?: any;
  questions?: QuizQuestion[];
  note?: string;
  noteMin?: number;
}
// what a try at finishing a step came back with; '' when it is beaten
export interface FinishResult {
  error: string;
  wrong?: string[];
  hints?: Record<string, string>;
  // the picks that don't belong and why, by question and answer
  odd?: Record<string, Record<number, string>>;
  // the server's count, when a task is still to do
  tasks?: ChapterTask[];
}
export interface KarmaInfo {
  points: number;
  // what they want to open first
  goal: string;
  goals: { key: string; title: string; does: string; karma: number }[];
  ways: { does: string; karma: number }[];
  firstPick: number;
  note: number;
  authorXp: number;
  boost: number;
}
export interface MemberMissionState {
  maker?: MakerMission | null;
  missionType: 'basics' | 'explore' | 'karma' | 'lumine';
  gated: boolean;
  lockedFeatures: string[];
  chapters: Chapter[];
  app?: { id: number; title: string; versionId: number } | null;
  firstVersionId?: number;
  powers?: string[];
  karma?: KarmaInfo;
}

export interface MakerMission {
  proven: boolean;
  app: { id: number; title: string };
  state: 'none' | 'looking' | 'ready' | 'failed';
  look: null | {
    stage: 'playable' | 'launched' | 'growing' | 'polished';
    why: string;
    facts: { versions: number; days: number; players: number; comments: number };
    passed: { key: string; proof: string }[];
  };
  pushes: { title: string; say: string; doneWhen: string; own?: true }[];
  chosen: 0 | 1 | 2 | null;
  goal: {
    state: 'none' | 'judging' | 'ok' | 'small' | 'big' | 'done' | 'unclear' | 'failed';
    text: string;
    say: string;
    left: number;
  };
  chosenAt: number | null;
  looksLeft: number;
  check: {
    state: 'none' | 'checking' | 'met' | 'missing' | 'failed';
    say: string;
    published: boolean;
    left: number;
  };
  claim: { xp: number; coins: number };
}

export type MakerAction =
  | { type: 'look'; buildId: number; wrong?: string }
  | { type: 'goal'; goal: string }
  | { type: 'choose'; index: number }
  | { type: 'check'; note?: string }
  | { type: 'claim' }
  | { type: 'refresh' };

export function launched(app?: { isPublic: boolean | number; publishedArtifactVersionId?: number | null }) {
  return Number(app?.isPublic) === 1 && Number(app?.publishedArtifactVersionId) > 0;
}
