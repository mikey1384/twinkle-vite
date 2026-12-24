import { getAge } from '~/helpers';
import type { IconProp } from '@fortawesome/fontawesome-svg-core';

// "What brings you to Twinkle?" (Mikey, 2026-12-24): grown-ups say it while
// signing up, or on the birthdate form if they joined earlier. The server
// checks it again (twinkle-api controllers/management/services/signupReason.ts)
// and only the admin who approves birthdates gets to read it.
export interface SignupReason {
  choice: string;
  detail: string;
  // the separate answers `detail` is written from (see `parts` below)
  parts?: Record<string, string>;
}

export const SIGNUP_REASON_TITLE = 'What brings you to Twinkle?';
// the most the server keeps is 450 characters; a former student's three
// answers and their names fit in it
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
  // several short questions instead of one, none required
  partsHint?: string;
  parts?: {
    key: string;
    label: string;
    // how the approval card names it
    name: string;
    limit: number;
    long?: boolean;
  }[];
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
    // Mikey, 2026-12-24: "former students should be able to mention any specific
    // person or teacher they know - and their experience with the website
    // (preferrably their old account usernames)"
    partsHint: 'Any of these helps us recognize you.',
    parts: [
      {
        key: 'username',
        label: 'Your old username',
        name: 'Old username',
        limit: 40
      },
      {
        key: 'person',
        label: 'A teacher or friend who knows you',
        name: 'Knows',
        limit: 80
      },
      {
        key: 'memory',
        label: 'What do you remember about Twinkle?',
        name: 'Remembers',
        limit: 280,
        long: true
      }
    ]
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

// The same rule from a birth month alone, as the server counts it (twinkle-api
// signupLimitedKind: in UTC, and without a day, the last one every month has).
export function isGrownUpBirthMonth(
  birthYear: number,
  birthMonth: number,
  now = Date.now()
) {
  const today = new Date(now);
  const months =
    (today.getUTCFullYear() - birthYear) * 12 +
    (today.getUTCMonth() + 1 - birthMonth) -
    (today.getUTCDate() < 28 ? 1 : 0);
  return months >= ADULT_AGE * 12 && months < 150 * 12;
}

export function findSignupReason(choice?: string) {
  return SIGNUP_REASONS.find((reason) => reason.choice === choice);
}

// One line for the approval card: "Old username: mina05 · Knows: Ms. Lee"
export function reasonFromParts(
  choice: string,
  parts: Record<string, string>
): SignupReason {
  const detail = (findSignupReason(choice)?.parts || [])
    .map(({ key, name }) => {
      const answer = (parts[key] || '')
        // the dot separates the answers, so nobody can type a line of their own
        // (never longer than what was typed: the server has a limit)
        .replace(/\s*·/g, ',')
        .replace(/[\s\p{Cc}]+/gu, ' ')
        .trim();
      return answer ? `${name}: ${answer}` : '';
    })
    .filter(Boolean)
    .join(' · ');
  return { choice, detail, parts };
}

export function isSignupReasonComplete(reason: SignupReason | null) {
  const option = findSignupReason(reason?.choice);
  return (
    !!option &&
    (!option.detailRequired || /[\p{L}\p{N}]/u.test(reason?.detail || ''))
  );
}
