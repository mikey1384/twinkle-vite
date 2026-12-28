export type Part = 'magazine' | 'grammar' | 'stories' | 'exams';

export interface LearnerHome {
  parts: Record<Part, boolean>;
  progress: Partial<
    Record<Part, { rounds: number; correct: number; total: number }>
  >;
  // a teen whose parent made the account and hasn't passed the card check
  waitsForParent: boolean;
  // may they build an app of their own
  app?: boolean;
  // why they are here and what Mikey answered; null when they aren't asked
  notes?: LearnerNotes | null;
}

export type LearnerNoteKind = 'parent' | 'teacher' | 'build' | 'other';

// how their one app stands (server: helpers/learnerApp.ts)
export interface LearnerAppState {
  open: boolean;
  // Mikey closed building for this person
  closed?: boolean;
  batteryLeft?: number;
  app?: {
    title: string;
    versionId: number | null;
    playUrl: string | null;
    // Mikey has this version
    shown: boolean;
    run: { working: boolean; stopped: boolean; failed: boolean } | null;
    messages: { id: number; from: 'me' | 'lumine'; text: string }[];
  } | null;
}

export interface LearnerNotes {
  items: {
    id: number;
    kind: LearnerNoteKind;
    text: string;
    createdAt: number;
    read: boolean;
    reply: string;
  }[];
  newReplies: number;
  // an answer reaches them by email too
  byEmail: boolean;
}

export interface ChoiceQuestion {
  question: string;
  choices: string[];
}

export interface StartedRound {
  roundId: number;
  total: number;
  questions?: ChoiceQuestion[];
  story?: { topic: string; text: string; words: string };
}
