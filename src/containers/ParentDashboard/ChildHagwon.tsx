import HagwonDetail from '~/containers/ParentDashboard/HagwonDetail';
import React, { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import type { ParentLang } from './copy';
import AskBranch, { type Ask } from './AskBranch';
import { branchName, freeDay, HAGWON_COPY, TWINKLE_QUESTION } from './hagwonCopy';

const NONE = 'none';
export interface Branch {
  branchKey: string;
  name: string;
}
interface ChildBranch {
  knownBirth?:boolean;
  branches: Branch[];
  answered: boolean;
  confirmed: string | null;
  waiting: string | null;
  // null while waiting: the branch has no name to look up yet
  studentName?: string | null;
  saysLeft: boolean;
  // in for now: free until then unless the branch confirms
  forNow?: boolean;
  freeUntil?: number | null;
  // that ran out
  freeEnded?: boolean;
  // the Twinkle question is answered already
  passphrase?: boolean;
  notFound: string | null;
  suggested: string | null;
  // the branch hasn't confirmed them and it matters now
  ask?: Ask | null;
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
          {branchName(branch.name, lang)}
        </option>
      ))}
      <option value={NONE}>{text.none}</option>
    </select>
  );
}

/** The name on the hagwon's own list: a parent's typed first name may be anything. */
export function StudentName({
  id,
  lang,
  value,
  onChange
}: {
  id: string;
  lang: ParentLang;
  value: string;
  onChange: (value: string) => void;
}) {
  const text = HAGWON_COPY[lang];
  return (
    <>
      <label className="pd-field-label" htmlFor={id}>
        {text.name}
      </label>
      <input
        id={id}
        className="pd-signin-input"
        value={value}
        maxLength={40}
        autoComplete="off"
        placeholder={text.namePlaceholder}
        aria-describedby={`${id}-note`}
        onChange={(e) => onChange(e.target.value)}
      />
      <p id={`${id}-note`} className="pd-card-note">
        {text.nameNote}
      </p>
    </>
  );
}

/** Only Twinkle families know it. Optional: without it the branch confirms first. */
export function TwinkleQuestion({
  id,
  lang,
  value,
  onChange
}: {
  id: string;
  lang: ParentLang;
  value: string;
  onChange: (value: string) => void;
}) {
  const text = HAGWON_COPY[lang];
  return (
    <>
      <label className="pd-field-label" htmlFor={id}>
        {text.question}
        <br />
        <span lang="en">{TWINKLE_QUESTION}</span>
      </label>
      <input
        id={id}
        className="pd-signin-input"
        value={value}
        maxLength={60}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        aria-describedby={`${id}-note`}
        onChange={(e) => onChange(e.target.value)}
      />
      <p id={`${id}-note`} className="pd-card-note">
        {text.questionNote}
      </p>
    </>
  );
}

/** What went wrong with the answer, or nothing when it was something else. */
export const questionError = (code: unknown, lang: ParentLang) =>
  code === 'bad_passphrase' ? HAGWON_COPY[lang].wrongAnswer : code === 'too_many_tries' ? HAGWON_COPY[lang].tooManyTries : '';

export const isStudentName = (value: string) => value.trim().length > 1;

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
  const askBranch = useAppContext((v) => v.requestHelpers.askChildBranch);
  const text = HAGWON_COPY[lang];
  const [now, setNow] = useState<ChildBranch | null>(null);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState('');
  const [detail,setDetail]=useState('');
  const [name, setName] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');

  useEffect(() => {
    let current = true;
    load(linkId)
      .then((data: ChildBranch) => {
        if (!current || !data?.branches?.length) return;
        setNow(data);
        setPicked(data.waiting || data.suggested || '');
        setName(data.studentName || '');
      })
      // the rest of the page doesn't need it
      .catch(() => {});
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkId]);

  if (!now) return null;
  const nameOf = (key: string | null) => branchName(now.branches.find((b) => b.branchKey === key)?.name || '', lang);
  const nameMissing = Boolean(now.waiting && now.studentName === null);
  const asking = !now.answered || nameMissing;
  // nothing to check where they are confirmed already
  const needsName = Boolean(readBranch(picked)) && picked !== now.confirmed;
  const status = now.waiting
    ? text.waiting(nameOf(now.waiting))
    : now.saysLeft
      ? text.left(nameOf(now.confirmed))
      : now.confirmed
        ? now.forNow
          ? text.forNow(nameOf(now.confirmed), now.freeUntil ? freeDay(now.freeUntil, lang) : undefined)
          : text.confirmed(nameOf(now.confirmed))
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
          <p className="pd-card-note">{nameMissing && !editing ? text.nameMissing(nameOf(now.waiting)) : text.askNote}</p>
          <div className="pd-code-row">
            <BranchSelect
              id={id}
              lang={lang}
              branches={now.branches}
              value={picked}
              onChange={(value) => {
                setDetail('');setPicked(value);
                setFailed('');
              }}
            />
            {needsName ? null : renderButtons()}
          </div>
          {needsName ? (
            <>
              <StudentName
                id={`${id}-name`}
                lang={lang}
                value={name}
                onChange={(value) => {
                  setName(value);
                  setFailed('');
                }}
              />
              <HagwonDetail branches={now.branches} picked={picked} knownBirth={now.knownBirth} korean={lang==='ko'} value={detail} onChange={setDetail}/>
              {now.passphrase ? null : (
                <TwinkleQuestion
                  id={`${id}-question`}
                  lang={lang}
                  value={answer}
                  onChange={(value) => {
                    setAnswer(value);
                    setFailed('');
                  }}
                />
              )}
              <div className="pd-code-row">{renderButtons()}</div>
            </>
          ) : null}
          {failed ? (
            <p className="pd-status-err" role="alert">
              {failed}
            </p>
          ) : null}
        </form>
      ) : (
        <>
          <p role="status">
            <b>{text.label}</b> {status}
            {now.waiting && !now.ask ? <span className="pd-card-note">{now.freeEnded ? text.freeEnded : learner ? text.waitingNoteLearner : text.waitingNote}</span> : null}
          </p>
          {now.ask ? (
            <AskBranch
              lang={lang}
              ask={now.ask}
              send={async () => {
                const { ask } = await askBranch(linkId);
                setNow((current) => (current ? { ...current, ask } : current));
              }}
            />
          ) : null}
          <button type="button" className="pd-make-change" onClick={handleEdit}>
            {text.change}
          </button>
        </>
      )}
    </div>
  );

  function renderButtons() {
    return (
      <>
        <button type="submit" className="pd-btn pd-btn-blue" disabled={busy || !picked || (needsName && !isStudentName(name))}>
          {text.save}
        </button>
        {editing ? (
          <button type="button" className="pd-btn pd-btn-soft" disabled={busy} onClick={() => setEditing(false)}>
            {text.cancel}
          </button>
        ) : null}
      </>
    );
  }

  function handleEdit() {
    setPicked(now?.waiting || (now?.saysLeft ? NONE : now?.confirmed) || now?.notFound || NONE);
    setName(now?.studentName || '');
    setAnswer('');
    setFailed('');
    setEditing(true);
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    const branchKey = readBranch(picked);
    if (busy || branchKey === undefined || (needsName && !isStudentName(name))) return;
    setBusy(true);
    setFailed('');
    try {
      setNow(await save({ linkId, branchKey, hagwonDetail:detail, studentName: needsName ? name.trim() : undefined, passphrase: needsName && !now?.passphrase ? answer.trim() : undefined }));
      setEditing(false);
    } catch (error: any) {
      setFailed(questionError(error?.code, lang) || text.failed);
    } finally {
      setBusy(false);
    }
  }
}
