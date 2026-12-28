import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';
import InvalidPage from '~/components/InvalidPage';
import Loading from '~/components/Loading';
import SectionPanel from '~/components/SectionPanel';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext } from '~/contexts';
import { timeSince } from '~/helpers/timeStampHelpers';

interface Student {
  userId: number;
  username: string;
  claimedAt: number;
  // in already, on Mikey's word; the branch can still say no
  enrolledAt?: number | null;
  // the name on the hagwon's own list; null until the family gives it
  studentName: string | null;
  firstName: string | null;
  birthYear: number | null;
  parents: string[];
  movingFrom: string | null;
  sameAs: { username: string; by: 'device' | 'email' }[];
}
interface Branch {
  branchKey: string;
  name: string;
  students: Student[];
}
interface Answered {
  branches: Branch[];
  answered: number[];
  changed: number[];
  failed: number[];
}

// A hagwon branch checks its own waiting students, many at once (Mikey,
// 2026-12-28). The server decides whose branch it is; Mikey gets every branch.
export default function HagwonStudents() {
  const loadHagwonStudents = useAppContext(
    (v) => v.requestHelpers.loadHagwonStudents
  );
  const [branches, setBranches] = useState<Branch[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  // kept here: a branch with nobody left has no panel to say it in
  const [done, setDone] = useState('');

  useEffect(() => {
    let canceled = false;
    setFailed(false);
    loadHagwonStudents()
      .then((data: { branches: Branch[] }) => {
        if (!canceled) setBranches(data.branches);
      })
      .catch(() => {
        if (!canceled) setFailed(true);
      });
    return () => {
      canceled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tries]);

  if (failed) {
    return (
      <div className={messageClass} role="alert">
        <p>The list didn’t load.</p>
        <Button variant="soft" onClick={() => setTries((count) => count + 1)}>
          Try again
        </Button>
      </div>
    );
  }
  if (!branches) return <Loading />;
  if (!branches.length) {
    return (
      <InvalidPage
        title="For branch staff only"
        text="This page is for the person who checks students at a Twinkle hagwon branch"
      />
    );
  }
  // with many branches, the ones with nobody waiting are one line at the end
  const waiting = branches.filter(({ students }) => students.length);
  const clear = branches.filter(({ students }) => !students.length);
  return (
    <ErrorBoundary componentPath="Management/HagwonStudents">
      <p className={messageClass} role="status">
        {done ||
          'Confirm the students you know. If Mikey let someone in who isn’t yours, press “Actually, no”.'}
      </p>
      {waiting.map((branch) => (
        <BranchPanel
          key={branch.branchKey}
          branch={branch}
          onAnswered={(next, text) => {
            setDone(`${branch.name}: ${text}`);
            setBranches(next);
          }}
        />
      ))}
      {clear.length ? (
        <p className={messageClass}>
          Nobody is waiting at {clear.map(({ name }) => name).join(', ')}.
        </p>
      ) : null}
    </ErrorBoundary>
  );
}

function BranchPanel({
  branch,
  onAnswered
}: {
  branch: Branch;
  onAnswered: (branches: Branch[], text: string) => void;
}) {
  const answerHagwonStudents = useAppContext(
    (v) => v.requestHelpers.answerHagwonStudents
  );
  // nothing is ticked at the start: a yes opens a teen's whole account
  const [picked, setPicked] = useState<number[]>([]);
  const [notOurs, setNotOurs] = useState(0);
  const [busy, setBusy] = useState<'' | 'yes' | 'no'>('');
  const asking = useRef(false);
  const [failed, setFailed] = useState(false);
  const { students } = branch;
  const chosen = picked.filter((id) =>
    students.some(({ userId }) => userId === id)
  );
  const all = chosen.length === students.length;

  return (
    <SectionPanel title={branch.name} loaded isEmpty={false}>
      <div className={barClass}>
        <span className="count" role={failed ? 'alert' : undefined}>
          {failed
            ? 'That didn’t save. Please try again.'
            : `${students.length} to check`}
        </span>
        <Button
          variant="ghost"
          disabled={Boolean(busy)}
          onClick={() =>
            setPicked(all ? [] : students.map(({ userId }) => userId))
          }
        >
          {all ? 'Clear' : 'Select all'}
        </Button>
        <Button
          color="green"
          variant="solid"
          disabled={Boolean(busy) || !chosen.length}
          loading={busy === 'yes'}
          onClick={() => handleAnswer(chosen, true)}
        >
          {chosen.length
            ? `Confirm ${chosen.length} ${chosen.length === 1 ? 'student' : 'students'}`
            : 'Confirm'}
        </Button>
      </div>
      <ul className={listClass}>
        {students.map((student) => (
          <li key={student.userId}>
            <label>
              <input
                type="checkbox"
                checked={chosen.includes(student.userId)}
                disabled={Boolean(busy)}
                onChange={() =>
                  setPicked((ids) =>
                    ids.includes(student.userId)
                      ? ids.filter((id) => id !== student.userId)
                      : [...ids, student.userId]
                  )
                }
              />
              <span>
                <b>{student.studentName || student.username}</b>
                {student.enrolledAt ? (
                  <small className="in">Mikey said yes for now</small>
                ) : null}
                <small>{describe(student)}</small>
                {student.studentName || student.enrolledAt ? null : (
                  <small className="ask">
                    No Korean name yet. We ask the family for it on their page.
                  </small>
                )}
              </span>
            </label>
            {notOurs === student.userId ? (
              <span className="sure">
                <Button
                  variant="ghost"
                  disabled={Boolean(busy)}
                  onClick={() => setNotOurs(0)}
                >
                  Cancel
                </Button>
                <Button
                  color="rose"
                  variant="solid"
                  loading={busy === 'no'}
                  disabled={Boolean(busy)}
                  onClick={() => handleAnswer([student.userId], false)}
                >
                  {student.enrolledAt ? 'Take it back' : 'Not our student'}
                </Button>
              </span>
            ) : (
              <Button
                variant="ghost"
                color="darkerGray"
                disabled={Boolean(busy)}
                onClick={() => setNotOurs(student.userId)}
              >
                {student.enrolledAt ? 'Actually, no' : 'Not ours'}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </SectionPanel>
  );

  async function handleAnswer(userIds: number[], yes: boolean) {
    if (asking.current || !userIds.length) return;
    asking.current = true;
    setBusy(yes ? 'yes' : 'no');
    setFailed(false);
    try {
      const data: Answered = await answerHagwonStudents({
        branchKey: branch.branchKey,
        userIds,
        yes
      });
      const count = data.answered.length;
      const parts = [
        count
          ? yes
            ? `${count} confirmed.`
            : 'Marked as not your student. They no longer count as a hagwon student.'
          : '',
        data.changed.length
          ? `${data.changed.length} already answered or changed.`
          : '',
        data.failed.length
          ? `${data.failed.length} didn’t save. Please try again.`
          : ''
      ];
      // the others they ticked stay ticked, and so do those to try again
      setPicked((ids) => ids.filter((id) => !userIds.includes(id) || data.failed.includes(id)));
      onAnswered(data.branches, parts.filter(Boolean).join(' '));
    } catch {
      setFailed(true);
    } finally {
      asking.current = false;
      setNotOurs(0);
      setBusy('');
    }
  }
}

function describe({
  studentName,
  username,
  firstName,
  birthYear,
  parents,
  movingFrom,
  sameAs,
  claimedAt
}: Student) {
  return [
    studentName ? username : null,
    // what a parent typed when they made the account; it may not be the real name
    firstName && firstName !== studentName
      ? `parent wrote “${firstName}”`
      : null,
    birthYear ? `born ${birthYear}` : null,
    parents.length ? `parent: ${parents.join(', ')}` : 'no parent connected',
    ...sameAs.map((other) => `same ${other.by} as ${other.username}`),
    movingFrom ? `now at ${movingFrom}` : null,
    `asked ${timeSince(claimedAt)}`
  ]
    .filter(Boolean)
    .join(' · ');
}

const messageClass = css`
  margin: 1.6rem 1.8rem;
  font-size: 1.6rem;
  p {
    margin: 0 0 1rem;
  }
`;
const barClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.8rem;
  .count {
    flex: 1 1 14rem;
    font-size: 1.6rem;
    font-weight: 700;
  }
`;
const listClass = css`
  list-style: none;
  margin: 1rem 0 0;
  padding: 0;
  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    border-top: 1px solid var(--ui-border);
    padding: 0.4rem 0;
  }
  label {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 1.2rem;
    min-height: 56px;
    cursor: pointer;
  }
  label > span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  input {
    flex: none;
    width: 2.2rem;
    height: 2.2rem;
    margin: 0;
    accent-color: #16a34a;
  }
  b {
    display: block;
    font-size: 1.7rem;
  }
  small {
    display: block;
    font-size: 1.35rem;
    line-height: 1.45;
    color: #475569;
  }
  .ask {
    color: #92400e;
  }
  .in {
    font-weight: 700;
    color: #15803d;
  }
  .sure {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.4rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    li {
      align-items: flex-start;
      flex-direction: column;
      gap: 0;
      padding: 0.6rem 0;
    }
    li > button,
    .sure {
      align-self: flex-end;
    }
  }
`;
