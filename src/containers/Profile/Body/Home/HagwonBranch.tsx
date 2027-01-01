import { freeDay, TWINKLE_QUESTION } from '~/containers/ParentDashboard/hagwonCopy';
import HagwonDetail from '~/containers/ParentDashboard/HagwonDetail';
import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext } from '~/contexts';

interface OwnBranch {
  knownBirth?:boolean;
  branches: { branchKey: string; name: string }[];
  answered: boolean;
  confirmed: string | null;
  waiting: string | null;
  studentName?: string | null;
  saysLeft: boolean;
  forNow?: boolean;
  freeUntil?: number | null;
  freeEnded?: boolean;
  passphrase?: boolean;
  suggested: string | null;
}

const NONE = 'none';

// A student's own hagwon branch, on their own profile and seen by nobody else.
// What they pick is checked before it counts.
export default function HagwonBranch() {
  const loadHagwonBranch = useAppContext(
    (v) => v.requestHelpers.loadHagwonBranch
  );
  const saveHagwonBranch = useAppContext(
    (v) => v.requestHelpers.saveHagwonBranch
  );
  const [own, setOwn] = useState<OwnBranch | null>(null);
  const [picked, setPicked] = useState('');
  const [detail,setDetail]=useState('');
  const [name, setName] = useState('');
  const [answer, setAnswer] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data: OwnBranch = await loadHagwonBranch();
        if (!cancelled && data?.branches?.length) setOwn(data);
      } catch {
        // the rest of the profile doesn't need it
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!own) return null;
  const nameOf = (key: string | null) =>
    own.branches.find((b) => b.branchKey === key)?.name || '';
  const nameMissing = !!own.waiting && own.studentName === null;
  // nothing to check where they are confirmed already
  const needsName = !!picked && picked !== NONE && picked !== own.confirmed;
  const status = nameMissing
    ? `Add your Korean name so ${nameOf(own.waiting)} can find you on their list.`
    : own.waiting
      ? `${nameOf(own.waiting)}. We're checking with the branch.${own.freeEnded ? ' Free access has ended for now. Your account is still here, and it’s free again once the branch confirms.' : ''}`
      : own.saysLeft
        ? `${nameOf(own.confirmed)}. You said you don't go anymore. We're checking.`
        : own.confirmed
          ? own.forNow
            ? own.freeUntil
              ? `${nameOf(own.confirmed)}. Free until ${freeDay(own.freeUntil, 'en')}. It stays free once your branch confirms.`
              : `${nameOf(own.confirmed)}. We're checking with the branch.`
            : `${nameOf(own.confirmed)}. Confirmed.`
          : own.answered
            ? "You don't go to one."
            : 'Do you go to a Twinkle hagwon? Tell us which branch.';

  return (
    <section className={cardClass} aria-label="My hagwon branch" data-twinkle-guide="profile-hagwon">
      <div className={topClass}>
        <div>
          <h3>My hagwon branch</h3>
          <p>{status}</p>
          <p className="private">Only you and your branch can see this.</p>
        </div>
        {!editing && (
          <Button variant="soft" onClick={handleEdit}>
            {nameMissing ? 'Add name' : own.answered ? 'Change' : 'Choose'}
          </Button>
        )}
      </div>
      {editing && (
        <>
          <label htmlFor="hagwon-branch">Branch</label>
          <select
            autoFocus
            id="hagwon-branch"
            value={picked}
            onChange={(event) => {setDetail('');setPicked(event.target.value);}}
          >
            <option value="" disabled>
              Pick one
            </option>
            {own.branches.map((b) => (
              <option key={b.branchKey} value={b.branchKey}>
                {b.name}
              </option>
            ))}
            <option value={NONE}>I don't go to a Twinkle hagwon</option>
          </select>
          {needsName && (
            <>
              <label htmlFor="hagwon-name">Your Korean name</label>
              <input
                id="hagwon-name"
                value={name}
                maxLength={40}
                autoComplete="off"
                placeholder="예: 김민지"
                onChange={(event) => setName(event.target.value)}
              />
              <HagwonDetail branches={own.branches} picked={picked} knownBirth={own.knownBirth} value={detail} onChange={setDetail}/>
              <p className="private">
                The name on your hagwon’s list. We delete it when you leave the branch.
              </p>
              {!own.passphrase && (
                <>
                  <label htmlFor="hagwon-question">{TWINKLE_QUESTION}</label>
                  <input
                    id="hagwon-question"
                    value={answer}
                    maxLength={60}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    onChange={(event) => {
                      setAnswer(event.target.value);
                      setFailed('');
                    }}
                  />
                  <p className="private">
                    Twinkle students know this. Leave it empty if you don’t: free access then starts once your branch confirms.
                  </p>
                </>
              )}
            </>
          )}
          {failed && (
            <p role="alert" className="error">
              {failed}
            </p>
          )}
          <div className={buttonsClass}>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button
              color="logoBlue"
              disabled={
                !picked || saving || (needsName && name.trim().length < 2)
              }
              loading={saving}
              onClick={handleSave}
            >
              Save
            </Button>
          </div>
        </>
      )}
    </section>
  );

  function handleEdit() {
    if (!own) return;
    setPicked(
      own.waiting ||
        (own.saysLeft ? NONE : own.confirmed) ||
        (own.answered ? NONE : own.suggested || '')
    );
    setName(own.studentName || '');
    setAnswer('');
    setFailed('');
    setEditing(true);
  }

  async function handleSave() {
    if (saving || !picked || (needsName && name.trim().length < 2)) return;
    setSaving(true);
    setFailed('');
    try {
      setOwn(
        await saveHagwonBranch(
          picked === NONE ? null : picked,
          needsName ? name.trim() : undefined, detail,
          needsName && !own?.passphrase ? answer.trim() : undefined
        )
      );
      setEditing(false);
    } catch (error: any) {
      setFailed(
        ['bad_passphrase', 'too_many_tries'].includes(error?.code) ? error.message : "That didn't save. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }
}

const cardClass = css`
  margin-bottom: 1.5rem;
  padding: 1.6rem 2rem;
  border: 1px solid var(--ui-border);
  border-radius: 12px;
  background: #fff;
  h3 {
    margin: 0 0 0.4rem;
    font-size: 1.7rem;
  }
  p {
    margin: 0;
    font-size: 1.5rem;
    line-height: 1.5;
  }
  .private {
    font-size: 1.3rem;
    color: #64748b;
  }
  .error {
    margin-top: 0.8rem;
    color: #b3341f;
  }
  label {
    display: block;
    margin: 1.4rem 0 0.5rem;
    font-size: 1.4rem;
    font-weight: 700;
  }
  select,
  input {
    width: 100%;
    max-width: 36rem;
    min-height: 44px;
    padding: 0.8rem 1rem;
    border: 1px solid #94a3b8;
    border-radius: 10px;
    background: #fff;
    color: inherit;
    font: inherit;
    font-size: 1.6rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    margin: 0 1rem 1.5rem;
    padding: 1.4rem;
  }
`;
const topClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
`;
const buttonsClass = css`
  display: flex;
  justify-content: flex-end;
  gap: 0.8rem;
  margin-top: 1.4rem;
`;
