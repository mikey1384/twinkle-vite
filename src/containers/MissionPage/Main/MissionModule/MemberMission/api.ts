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
  missionType: 'basics' | 'explore' | 'karma' | 'lumine';
  gated: boolean;
  lockedFeatures: string[];
  chapters: Chapter[];
  app?: { id: number; title: string; versionId: number } | null;
  firstVersionId?: number;
  powers?: string[];
  karma?: KarmaInfo;
}
