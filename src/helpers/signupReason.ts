import { getAge } from '~/helpers';
import type { IconProp } from '@fortawesome/fontawesome-svg-core';

// "What brings you to Twinkle?" (Mikey, 2026-12-24): grown-ups say it while
// signing up, or on the birthdate form if they joined earlier. The server
// checks it again (twinkle-api controllers/management/services/signupReason.ts)
// and only the admin who approves birthdates gets to read it.
export interface SignupReason {
  choice: string;
  detail: string;
}

export const SIGNUP_REASON_TITLE = 'What brings you to Twinkle?';
export const SIGNUP_REASON_DETAIL_LIMIT = 200;
const ADULT_AGE = 18;

export const SIGNUP_REASONS: {
  choice: string;
  icon: IconProp;
  title: string;
  // the follow-up question, and how the approval card names its answer
  detailLabel?: string;
  detailName?: string;
  detailRequired?: boolean;
}[] = [
  {
    choice: 'parent',
    icon: 'heart',
    title: "I'm a parent or guardian",
    detailLabel: "Your child's username",
    detailName: "Child's username"
  },
  {
    choice: 'former_student',
    icon: 'user-graduate',
    title: 'I used to be a Twinkle student',
    detailLabel: 'Which branch or teacher?',
    detailName: 'Branch or teacher'
  },
  {
    choice: 'referral',
    icon: 'users',
    title: 'A friend or family member told me',
    detailLabel: 'Who?',
    detailName: 'Who'
  },
  { choice: 'teacher', icon: 'school', title: "I'm a teacher" },
  {
    choice: 'online',
    icon: 'search',
    title: 'I found it online',
    detailLabel: 'Where?',
    detailName: 'Where'
  },
  {
    choice: 'other',
    icon: 'comment',
    title: 'Something else',
    detailLabel: 'Tell us in a sentence',
    detailName: 'In their words',
    detailRequired: true
  }
];

export function asksSignupReason(birthDate?: string | null) {
  if (!birthDate) return false;
  const age = getAge(birthDate);
  // a date field passes through years like 0020 while 2010 is being typed
  return age >= ADULT_AGE && age < 150;
}

export function findSignupReason(choice?: string) {
  return SIGNUP_REASONS.find((reason) => reason.choice === choice);
}

export function isSignupReasonComplete(reason: SignupReason | null) {
  const option = findSignupReason(reason?.choice);
  return (
    !!option &&
    (!option.detailRequired || /[\p{L}\p{N}]/u.test(reason?.detail || ''))
  );
}
