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
}
export interface Chapter {
  key: string;
  title: string;
  feature?: string | null;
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
export interface MemberMissionState {
  missionType: 'basics' | 'explore' | 'lumine';
  gated: boolean;
  lockedFeatures: string[];
  chapters: Chapter[];
  app?: { id: number; title: string; versionId: number } | null;
  firstVersionId?: number;
  powers?: string[];
}
