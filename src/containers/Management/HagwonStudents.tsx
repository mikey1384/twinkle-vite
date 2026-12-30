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

import BranchSheet, { MessageMikey, type Sheet } from './BranchSheet';
import type { Config } from './branchPicker';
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
  sheet?: Sheet;
  branchKey: string;
  name: string;
  students: Student[];
  checkers?: { userId: number; username: string }[];
}
type Place = Pick<Branch, 'branchKey' | 'name'>;
interface Page {
  google?: Config;
  canMessage?: boolean;
  branches: Branch[];
  undoable: Place[];
}
interface Answered extends Page {
  answered: number[];
  changed: number[];
  failed: number[];
}

// A hagwon branch checks its own waiting students, many at once (Mikey,
// 2026-12-28). The server decides whose branch it is; Mikey gets every branch.
export default function HagwonStudents() {
  const loadHagwonStudents = useAppContext((v) => v.requestHelpers.loadHagwonStudents);
  const [page, setPage] = useState<Page | null>(null);
  const [open, setOpen] = useState(() =>
    new URLSearchParams(window.location.search).get('notme')
  );
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  // kept here: a branch with nobody left has no panel to say it in
  const [done, setDone] = useState('');

  useEffect(() => {
    let canceled = false;
    setFailed(false);
    loadHagwonStudents()
      .then((data: Page) => {
        if (!canceled) setPage(data);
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
  if (!page) return <Loading />;
  const { branches, undoable } = page;
  if (!branches.length && !undoable.length) {
    return (
      <>
        <InvalidPage
          title="For branch staff only"
          text="This page is for the person who checks students at a Twinkle hagwon branch"
        />
        {page.canMessage && <MessageMikey />}
      </>
    );
  }
  const empty = branches.filter((b) => !b.students.length && !b.checkers && !b.sheet);
  const ordered = [...branches.filter((b) => !empty.includes(b)), ...undoable].sort(
    (a, b) => a.name.localeCompare(b.name)
  );
  return (
    <ErrorBoundary componentPath="Management/HagwonStudents">
      {branches.length > 0 && (
        <p className={messageClass} role="status">
          {done ||
            'Confirm the students you know. If Mikey let someone in who isn’t yours, press “Actually, no”.'}
        </p>
      )}
      {ordered.map((branch) =>
        !isCurrentBranch(branch) ? (
          <CheckerPanel key={branch.branchKey} branch={branch} onChange={refresh} />
        ) : (
          <React.Fragment key={branch.branchKey}>
            {renderSetup(branch)}
            {branch.students.length ? (
              <BranchPanel
                branch={branch}
                onAnswered={(next, text) => {
                  setDone(`${branch.name}: ${text}`);
                  setPage(next);
                }}
              />
            ) : (
              <p className={messageClass}>Nobody is waiting at {branch.name}.</p>
            )}
          </React.Fragment>
        )
      )}
      {!!empty.length && (
        <p className={messageClass}>
          Nobody is waiting at {empty.map((b) => b.name).join(', ')}.
        </p>
      )}
      {page.canMessage && <MessageMikey />}
    </ErrorBoundary>
  );

  function renderSetup(branch: Branch) {
    const checker = branch.checkers && (
      <CheckerPanel
        branch={branch}
        checkers={branch.checkers}
        open={open === branch.branchKey}
        toggle={setOpen}
        onChange={refresh}
      />
    );
    if (!branch.sheet || !page?.google) return checker;
    return (
      <BranchSheet
        name={branch.name}
        branchKey={branch.branchKey}
        sheet={branch.sheet}
        config={page.google}
        n={branch.students.length}
        refresh={refresh}
      >
        {checker}
      </BranchSheet>
    );
  }

  function refresh(next: Page) {
    setOpen(null);
    setDone('');
    setPage(next);
  }
}

function isCurrentBranch(branch: Place): branch is Branch {
  return 'students' in branch;
}

function CheckerPanel({
  branch,
  checkers,
  open,
  toggle,
  onChange
}: {
  branch: Place;
  checkers?: Branch['checkers'];
  open?: boolean;
  toggle?: (key: string | null) => void;
  onChange: (page: Page) => void;
}) {
  const leave = useAppContext((v) => v.requestHelpers.leaveHagwonBranch);
  const undo = useAppContext((v) => v.requestHelpers.undoLeaveHagwonBranch);
  const [choice, setChoice] = useState<number | 'other' | 'unknown'>();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const panel = useRef<HTMLDivElement>(null);
  const { branchKey } = branch;
  useEffect(() => {
    if (open || !checkers) panel.current?.scrollIntoView({ block: 'nearest' });
  }, [open, checkers]);
  return (
    <div ref={panel} className={`${messageClass} ${checkerClass}`}>
      {!checkers ? (
        <div role="status">
          Done. You won't be asked about {branch.name} students anymore.{' '}
          <Button variant="soft" disabled={busy} onClick={save}>
            Undo
          </Button>
        </div>
      ) : !open ? (
        <Button variant="ghost" onClick={() => toggle?.(branchKey)}>
          I don't do this
        </Button>
      ) : (
        <>
          <p>Checking {branch.name} students isn't my job</p>
          <p>Who does it?</p>
          <div className={barClass}>
            {checkers.map((c) => option(c.userId, c.username))}
            {option('other', 'Someone else…')}
            {option('unknown', "I don't know")}
          </div>
          {choice === 'other' && (
            <input
              aria-label="Name"
              placeholder="Name"
              maxLength={60}
              value={name}
              disabled={busy}
              onChange={(e) => setName(e.target.value)}
            />
          )}
          <div className={barClass}>
            <Button
              variant="solid"
              disabled={busy || !choice || (choice === 'other' && !name.trim())}
              onClick={save}
            >
              Done
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setName('');
                setChoice(undefined);
                setError('');
                toggle?.(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );

  function option(id: NonNullable<typeof choice>, label: string) {
    return (
      <Button
        key={id}
        aria-pressed={choice === id}
        variant={choice === id ? 'solid' : 'soft'}
        disabled={busy}
        onClick={() => setChoice(id)}
      >
        {label}
      </Button>
    );
  }

  async function save() {
    setBusy(true);
    setError('');
    try {
      const who =
        typeof choice === 'number'
          ? { userId: choice }
          : choice === 'other'
            ? { name: name.trim() }
            : null;
      onChange(await (checkers ? leave({ branchKey, who }) : undo(branchKey)));
    } catch (err: any) {
      setError(err.response?.data?.error || 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  }
}

const checkerClass = css`
  overflow-wrap: anywhere;
  button,
  input {
    min-height: 44px;
    max-width: 100%;
    white-space: normal;
  }
  input {
    width: 100%;
    color: inherit;
    background: transparent;
    border: 1px solid var(--ui-border);
    border-radius: 0.8rem;
    padding: 0 1rem;
    font: inherit;
  }
  > div {
    justify-content: flex-start;
    margin: 0.8rem 0;
  }
`;

function BranchPanel({
  branch,
  onAnswered
}: {
  branch: Branch;
  onAnswered: (page: Page, text: string) => void;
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
  const chosen = picked.filter((id) => students.some(({ userId }) => userId === id));
  const all = chosen.length === students.length;

  return (
    <SectionPanel title={branch.name} loaded isEmpty={false}>
      <div className={barClass}>
        <span className="count" role={failed ? 'alert' : undefined}>
          {failed ? 'That didn’t save. Please try again.' : `${students.length} to check`}
        </span>
        <Button
          variant="ghost"
          disabled={Boolean(busy)}
          onClick={() => setPicked(all ? [] : students.map(({ userId }) => userId))}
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
                {branch.sheet?.different.includes(student.userId) && (
                  <small>
                    On your list with another{' '}
                    {branch.sheet.detailKind === 'phone' ? 'phone number' : 'birth year'}
                  </small>
                )}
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
        data.changed.length ? `${data.changed.length} already answered or changed.` : '',
        data.failed.length ? `${data.failed.length} didn’t save. Please try again.` : ''
      ];
      // the others they ticked stay ticked, and so do those to try again
      setPicked((ids) =>
        ids.filter((id) => !userIds.includes(id) || data.failed.includes(id))
      );
      onAnswered(data, parts.filter(Boolean).join(' '));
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
    firstName && firstName !== studentName ? `parent wrote “${firstName}”` : null,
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
  button {
    min-height: 44px;
  }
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
  button {
    min-height: 44px;
  }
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
