import React, { useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { useAppContext } from '~/contexts';

// What each branch's staff did with their check emails, for Mikey only
// (twinkle-api controllers/user/services/branchCheckLink.ts). No student is in
// it, so the copied text can go to the academy.

export interface Staff {
  branchKey: string;
  branch: string;
  userId: number;
  username: string;
  emailOn: boolean;
  waiting: number;
  emails: number;
  lastEmailAt: number | null;
  countedEmails: number;
  opened: number;
  lastOpenedAt: number | null;
  parentAsks: number;
  openedFromAsk: number;
  answeredFromAsk: number;
  picked: number;
  tooLate: number;
  saidNotMe: number;
  yes: number;
  no: number;
  lastAnswerAt: number | null;
  steps: { at: number; what: string; via?: string; phone?: boolean; fromAsk?: boolean }[];
}

const STEP: Record<string, string> = {
  emailed: 'We sent the email',
  parent_asked: 'A parent asked them to confirm',
  opened: 'Opened the list',
  picked: 'Started picking students',
  yes: 'Said yes to a student',
  no: 'Said no to a student',
  not_me: 'Pressed “I don’t do this”',
  sign_in: 'Went to sign in',
  too_late: 'Opened a link that had ended'
};

export default function StaffActivity() {
  const loadHagwonStaffActivity = useAppContext((v) => v.requestHelpers.loadHagwonStaffActivity);
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle');
  const [copied, setCopied] = useState('');

  return (
    <article className={cardClass}>
      <h2>What branch staff did</h2>
      <p className="small">
        <a href="/hagwon-check#sample" target="_blank" rel="noreferrer">
          See the page staff get
        </a>
        {' · '}
        <a href="/hagwon-ask#sample" target="_blank" rel="noreferrer">
          See the page parents get
        </a>
      </p>
      {staff ? (
        <>
          {groups(staff).map(([branch, people]) => (
            <div key={branch}>
              <h3>
                {branch}
                <small>{people[0].waiting ? `${people[0].waiting} waiting for an answer` : 'nobody waiting'}</small>
              </h3>
              {people.map((p) => (
                <details key={p.userId}>
                  <summary>
                    <b>{p.username}</b>
                    <span>{summary(p)}</span>
                  </summary>
                  <ul>
                    {p.steps.length ? (
                      [...p.steps].reverse().map((s, i) => (
                        <li key={i}>
                          {when(s.at)} · {STEP[s.what] || s.what}
                          {s.fromAsk ? ' from the parent’s request' : s.what !== 'emailed' && s.via === 'email' ? ' from our email' : s.via === 'signed_in' ? ' signed in' : ''}
                          {s.phone === undefined ? '' : s.phone ? ' (phone)' : ' (computer)'}
                        </li>
                      ))
                    ) : (
                      <li>Nothing yet</li>
                    )}
                  </ul>
                </details>
              ))}
            </div>
          ))}
          <Button variant="soft" stretch style={{ minHeight: 44 }} onClick={copy}>
            Copy as text (no student names)
          </Button>
          <p role="status">{copied}</p>
        </>
      ) : (
        <>
          <p>Emails, visits and answers, by branch and person. Last 60 days.</p>
          <Button variant="soft" stretch loading={state === 'loading'} style={{ minHeight: 44 }} onClick={load}>
            {state === 'failed' ? 'That didn’t load. Try again' : 'Show'}
          </Button>
        </>
      )}
    </article>
  );

  async function load() {
    setState('loading');
    try {
      setStaff((await loadHagwonStaffActivity()).staff);
      setState('idle');
    } catch {
      setState('failed');
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(asText(staff || []));
      setCopied('Copied.');
    } catch {
      setCopied('Your browser didn’t allow copying.');
    }
  }
}

function groups(staff: Staff[]) {
  const byBranch = new Map<string, Staff[]>();
  for (const p of staff) byBranch.set(p.branch, [...(byBranch.get(p.branch) || []), p]);
  return [...byBranch].sort(([a], [b]) => a.localeCompare(b));
}

const when = (at: number) =>
  new Date(at * 1000).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Seoul' });
const times = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Says what is known and no more: a visit before visits were counted, or an
// email nobody opened the button of, is never "ignored".
export function summary(p: Staff) {
  const answers = p.yes + p.no;
  return [
    p.emails ? `${times(p.emails, 'email')}, last ${when(p.lastEmailAt!)}` : p.emailOn ? 'no email yet' : 'email is off',
    p.opened ? `opened ${times(p.opened, 'time')}` : p.countedEmails ? 'no visit yet' : p.emails ? 'visits weren’t counted yet' : '',
    p.parentAsks ? `${times(p.parentAsks, 'parent request')} (opened ${p.openedFromAsk}, answered ${p.answeredFromAsk})` : '',
    answers ? `${times(answers, 'answer')} (${p.yes} yes, ${p.no} no)` : p.opened ? 'no answer' : '',
    p.saidNotMe ? 'says it’s not their job' : '',
    p.tooLate && !p.opened ? 'came after the link ended' : ''
  ]
    .filter(Boolean)
    .join(' · ');
}

export function asText(staff: Staff[]) {
  return [
    `Student checks by branch, ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'Asia/Seoul' })} (last 60 days)`,
    ...groups(staff).map(([branch, people]) => [`${branch}: ${people[0].waiting} waiting`, ...people.map((p) => `- ${p.username}: ${summary(p)}`)].join('\n'))
  ].join('\n\n');
}

const cardClass = css`
  h3 {
    margin: 20px 0 6px;
    font-size: 18px;
    small {
      margin: 0;
    }
  }
  details {
    border-top: 1px solid var(--tw-line);
  }
  summary span {
    display: block;
    font-size: 15px;
    color: var(--tw-muted);
  }
  ul {
    margin: 0 0 12px;
    padding-left: 20px;
    font-size: 15px;
  }
`;
