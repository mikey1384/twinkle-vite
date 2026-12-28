import React, { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import type { ParentLang } from './copy';
import { HAGWON_COPY } from './hagwonCopy';

const NONE = 'none';
export interface Branch {
  branchKey: string;
  name: string;
}
interface ChildBranch {
  branches: Branch[];
  answered: boolean;
  confirmed: string | null;
  waiting: string | null;
  saysLeft: boolean;
  notFound: string | null;
  suggested: string | null;
}

export function BranchSelect({
  id,
  lang,
  branches,
  value,
  onChange
}: {
  id: string;
  lang: ParentLang;
  branches: Branch[];
  value: string;
  onChange: (value: string) => void;
}) {
  const text = HAGWON_COPY[lang];
  return (
    <select id={id} className="pd-signin-input" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{text.pick}</option>
      {branches.map((branch) => (
        <option key={branch.branchKey} value={branch.branchKey}>
          {branch.name}
        </option>
      ))}
      <option value={NONE}>{text.none}</option>
    </select>
  );
}

/** What the server is told: undefined when nothing was picked. */
export const readBranch = (value: string) => (value === NONE ? null : value || undefined);

// The Twinkle hagwon one connected child goes to. What a parent picks is
// checked before it counts.
export default function ChildHagwon({
  lang,
  learner,
  linkId
}: {
  lang: ParentLang;
  // a teen before the card check: the branch's yes opens the rest too
  learner?: boolean;
  linkId: number;
}) {
  const load = useAppContext((v) => v.requestHelpers.loadChildHagwon);
  const save = useAppContext((v) => v.requestHelpers.saveChildHagwon);
  const text = HAGWON_COPY[lang];
  const [now, setNow] = useState<ChildBranch | null>(null);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    load(linkId)
      .then((data: ChildBranch) => {
        if (!current || !data?.branches?.length) return;
        setNow(data);
        setPicked(data.suggested || '');
      })
      // the rest of the page doesn't need it
      .catch(() => {});
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkId]);

  if (!now) return null;
  const nameOf = (key: string | null) => now.branches.find((b) => b.branchKey === key)?.name || '';
  const asking = !now.answered;
  const status = now.waiting
    ? text.waiting(nameOf(now.waiting))
    : now.saysLeft
      ? text.left(nameOf(now.confirmed))
      : now.confirmed
        ? text.confirmed(nameOf(now.confirmed))
        : now.notFound
          ? text.notFound(nameOf(now.notFound))
          : text.no;
  const id = `pd-hagwon-${linkId}`;

  return (
    <div className="pd-child-hagwon">
      {asking || editing ? (
        <form className="pd-child-tool" onSubmit={handleSave}>
          <label className="pd-field-label" htmlFor={id}>
            {text.ask}
          </label>
          <p className="pd-card-note">{text.askNote}</p>
          <div className="pd-code-row">
            <BranchSelect
              id={id}
              lang={lang}
              branches={now.branches}
              value={picked}
              onChange={(value) => {
                setPicked(value);
                setFailed(false);
              }}
            />
            <button type="submit" className="pd-btn pd-btn-blue" disabled={busy || !picked}>
              {text.save}
            </button>
            {editing ? (
              <button type="button" className="pd-btn pd-btn-soft" disabled={busy} onClick={() => setEditing(false)}>
                {text.cancel}
              </button>
            ) : null}
          </div>
          {failed ? (
            <p className="pd-status-err" role="alert">
              {text.failed}
            </p>
          ) : null}
        </form>
      ) : (
        <>
          <p role="status">
            <b>{text.label}</b> {status}
            {now.waiting ? <span className="pd-card-note">{learner ? text.waitingNoteLearner : text.waitingNote}</span> : null}
          </p>
          <button type="button" className="pd-make-change" onClick={handleEdit}>
            {text.change}
          </button>
        </>
      )}
    </div>
  );

  function handleEdit() {
    setPicked(now?.waiting || (now?.saysLeft ? NONE : now?.confirmed) || now?.notFound || NONE);
    setFailed(false);
    setEditing(true);
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    const branchKey = readBranch(picked);
    if (busy || branchKey === undefined) return;
    setBusy(true);
    setFailed(false);
    try {
      setNow(await save({ linkId, branchKey }));
      setEditing(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
}
