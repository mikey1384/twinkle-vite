export type Part = 'magazine' | 'grammar' | 'stories' | 'exams';

export interface LearnerHome {
  parts: Record<Part, boolean>;
  progress: Partial<
    Record<Part, { rounds: number; correct: number; total: number }>
  >;
  // a teen whose parent made the account and hasn't passed the card check
  waitsForParent: boolean;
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
