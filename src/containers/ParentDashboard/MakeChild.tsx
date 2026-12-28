import React, { useEffect, useRef, useState } from 'react';
import { useAppContext } from '~/contexts';
import type { MadeChild, ParentLink } from './AddChild';
import { BranchSelect, isStudentName, readBranch, StudentName, type Branch } from './ChildHagwon';
import { HAGWON_COPY } from './hagwonCopy';
import type { ParentCopy, ParentLang } from './copy';
import { PARENT_AGREEMENT_VERSION, makeChildText } from './makeChildText';
import { saveParentLang } from './parentLang';
import { keepChildToMake, readChildToMake } from '~/helpers/parentInvite';

const thisYear = new Date().getFullYear();
const years = Array.from({ length: 19 }, (_, i) => thisYear - i);
const months = Array.from({ length: 12 }, (_, i) => i + 1);

interface Child {
  // under 14: the approval that passed the card check
  approvalId?: number;
  firstName: string;
  birthYear: number;
  birthMonth: number;
}

// What they typed, kept in this tab while they are on Stripe's page
const DRAFT_KEY = 'twinkle-make-child';
// an older one is not what they are doing now
const DRAFT_LASTS = 60 * 60 * 1000;
interface Draft {
  parentId: number;
  firstname: string;
  year: string;
  month: string;
}
function readDraft(parentId: number): Draft {
  try {
    const kept = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || '{}');
    // another parent on this computer never sees it
    if (kept.parentId !== parentId) throw new Error('not theirs');
    if (!(Date.now() - kept.at < DRAFT_LASTS)) throw new Error('old');
    return {
      parentId,
      firstname: String(kept.firstname || ''),
      year: String(kept.year || ''),
      month: String(kept.month || '')
    };
  } catch {
    keepDraft(null);
    return { parentId, firstname: '', year: '', month: '' };
  }
}
function keepDraft(draft: Draft | null) {
  try {
    if (draft)
      sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ ...draft, at: Date.now() })
      );
    else sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // they type it again
  }
}

// what this device's clock says; the server's answer comes first
function isUnder14(year: number, month: number) {
  const today = new Date();
  return (
    (today.getUTCFullYear() - year) * 12 + today.getUTCMonth() + 1 - month <=
    14 * 12
  );
}

// A parent makes their child's account, in two steps: they say who the child is
// and agree (with a card for a child under 14), then choose the username and
// password. Nothing they chose is lost on Stripe's page, because it comes first.
// The approval is kept by the server, so they can come back to it.
export default function MakeChild({
  t,
  lang,
  parentId,
  email,
  // back from Stripe's page: whether they went through with it
  returned,
  onReturnSeen,
  onCancel,
  onOpened,
  onChecked,
  onMade
}: {
  t: ParentCopy;
  lang: ParentLang;
  parentId: number;
  email: string;
  returned: 'finished' | 'left' | null;
  onReturnSeen: () => void;
  onCancel: () => void;
  // the check was for a teen who has an account already
  onOpened: (usernames: string[]) => void;
  // the check was one we asked for before connecting them
  onChecked: () => void;
  onMade: (child: MadeChild, links: ParentLink[]) => void;
}) {
  const helpers = useAppContext((v) => v.requestHelpers);
  const text = makeChildText(lang);
  const [checking, setChecking] = useState(true);
  // we couldn't ask whether they have an approval. Without knowing, the form
  // would ask for a card they may have given already.
  const [unanswered, setUnanswered] = useState(false);
  const [child, setChild] = useState<Child | null>(null);
  const [draft] = useState(() => {
    const kept = readDraft(parentId);
    // what the child said of their birthday before handing this over
    const said = readChildToMake();
    return said && !kept.year
      ? { ...kept, year: String(said.year), month: String(said.month) }
      : kept;
  });
  useEffect(() => keepChildToMake(null), []);
  const [firstname, setFirstname] = useState(draft.firstname);
  const [year, setYear] = useState(draft.year);
  const [month, setMonth] = useState(draft.month);
  const [agreedCollect, setAgreedCollect] = useState(false);
  const [agreedGuardian, setAgreedGuardian] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  // what they said while signing up, changeable for each child
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branch, setBranch] = useState('');
  const [hagwonName, setHagwonName] = useState('');
  const [busy, setBusy] = useState(false);
  // set at once, so a double press can't ask twice
  const asking = useRef(false);
  // what the server said about this birth month, where the clocks disagree
  const [ruling, setRuling] = useState<{ born: string; card: boolean } | null>(
    null
  );
  const [error, setError] = useState('');
  const sectionRef = useRef<HTMLDivElement>(null);
  const born = year && month ? `${year}-${month}` : '';
  const needsCard =
    Boolean(born) &&
    (ruling?.born === born ? ruling.card : isUnder14(+year, +month));
  const described =
    firstname.trim() && year && month && agreedCollect && agreedGuardian;
  const ready = username.trim() && password.trim().length >= 5;

  useEffect(() => {
    if (!checking) return;
    let current = true;
    let answered = true;
    if (returned) sectionRef.current?.scrollIntoView({ block: 'start' });
    helpers
      .finishChildCheck({ returned })
      .then(({ approval, opened, checked }: any) => {
        if (!current) return;
        if (opened?.length) {
          keepDraft(null);
          if (returned) onReturnSeen();
          onOpened(opened);
          return;
        }
        if (!approval) {
          if (checked?.length) onChecked();
          return;
        }
        setFirstname('');
        setYear('');
        setMonth('');
        setChild({ ...approval, approvalId: approval.id });
      })
      .catch((err: any) => {
        if (!current) return;
        answered =
          Boolean(err?.code) &&
          !['unavailable', 'failed', 'too_many'].includes(err.code);
        if (!answered) {
          setError(
            err?.code === 'too_many'
              ? text.waitAMinute
              : returned === 'finished'
                ? text.unanswered
                : text.notLoaded
          );
        } else if (returned === 'finished') {
          // only they are told; a check left open is not news
          setError(messageOf(err));
        }
      })
      .finally(() => {
        if (!current) return;
        setChecking(false);
        setUnanswered(!answered);
        // no answer yet: the address stays, so a reload asks again too
        if (!answered) return;
        keepDraft(null);
        if (returned) onReturnSeen();
      });
    return () => {
      current = false;
    };
    // when the form opens, and when they press to ask again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checking]);

  useEffect(() => {
    let current = true;
    Promise.all([
      helpers.loadHagwonBranches(),
      helpers.loadSignupHagwonAnswer().catch(() => null)
    ])
      .then(([list, said]: any[]) => {
        if (!current) return;
        setBranches(list?.branches || []);
        setBranch((picked) => picked || said?.branchKey || (said?.answered ? 'none' : ''));
      })
      // they can still add it later, under the child's name
      .catch(() => {});
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the browser's Back button from Stripe brings the form back as it was left
  useEffect(() => {
    function handleShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      asking.current = false;
      keepDraft(null);
      setBusy(false);
    }
    window.addEventListener('pageshow', handleShow);
    return () => window.removeEventListener('pageshow', handleShow);
  }, []);

  return (
    <div className="pd-make-wrap" ref={sectionRef}>
      {checking ? (
        <p className="pd-card-note" role="status">
          {text.checking}
        </p>
      ) : unanswered ? (
        <div className="pd-make">
          {renderError()}
          <div className="pd-make-actions">
            <button
              type="button"
              className="pd-btn pd-btn-blue"
              onClick={() => {
                setError('');
                setChecking(true);
              }}
            >
              {text.checkAgain}
            </button>
            {renderCancel()}
          </div>
        </div>
      ) : child ? (
        renderAccount(child)
      ) : (
        renderChild()
      )}
    </div>
  );

  function renderChild() {
    return (
      <form className="pd-make" onSubmit={handleAgree}>
        <div className="pd-make-head">
          <p className="pd-make-step">{text.step(1)}</p>
          <h3>{t.makeTitle}</h3>
          <p>{t.makeLead}</p>
        </div>
        <div className="pd-make-field">
          <label className="pd-field-label" htmlFor="pd-make-name">
            {t.makeName}
          </label>
          <input
            id="pd-make-name"
            autoFocus
            className="pd-signin-input"
            value={firstname}
            maxLength={40}
            autoComplete="off"
            onChange={(e) => change(setFirstname, e.target.value)}
          />
        </div>
        <div className="pd-make-field" role="group" aria-label={t.makeBorn}>
          <span className="pd-field-label">{t.makeBorn}</span>
          <div className="pd-code-row">
            <select
              className="pd-signin-input"
              aria-label={t.makeYear}
              value={year}
              onChange={(e) => change(setYear, e.target.value)}
            >
              <option value="">{t.makeYear}</option>
              {years.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
            <select
              className="pd-signin-input"
              aria-label={t.makeMonth}
              value={month}
              onChange={(e) => change(setMonth, e.target.value)}
            >
              <option value="">{t.makeMonth}</option>
              {months.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="pd-make-agree">
          <h4>{text.agreeTitle}</h4>
          <dl>
            {text.rows.map(([term, detail]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{detail}</dd>
              </div>
            ))}
          </dl>
          <a href="/privacy" target="_blank" rel="noreferrer">
            {t.makePrivacy}
          </a>
        </div>
        <div className="pd-make-consent">
          <label>
            <input
              type="checkbox"
              checked={agreedCollect}
              onChange={(e) => change(setAgreedCollect, e.target.checked)}
            />
            <span>{text.agreeCollect}</span>
          </label>
          <label>
            <input
              type="checkbox"
              checked={agreedGuardian}
              onChange={(e) => change(setAgreedGuardian, e.target.checked)}
            />
            <span>{text.agreeGuardian}</span>
          </label>
        </div>
        {needsCard ? (
          <div className="pd-make-card">
            <h4>{text.card.title}</h4>
            <p>{text.card.body}</p>
            {email ? (
              <p className="pd-card-note">{text.noCard(email)}</p>
            ) : null}
          </div>
        ) : null}
        {renderError()}
        <div className="pd-make-actions">
          <button
            type="submit"
            className="pd-btn pd-btn-blue"
            disabled={busy || !described}
          >
            {!needsCard
              ? text.next
              : busy
                ? text.card.opening
                : text.card.button}
          </button>
          {renderCancel()}
          {!described ? <p className="pd-card-note">{text.tickFirst}</p> : null}
        </div>
      </form>
    );
  }

  function renderAccount(made: Child) {
    return (
      <form className="pd-make" onSubmit={handleMake}>
        <div className="pd-make-head">
          <p className="pd-make-step">{text.step(2)}</p>
          <h3>{t.makeTitle}</h3>
          <p>{text.accountLead}</p>
        </div>
        <div className="pd-make-who">
          <div>
            {made.approvalId ? <span>{text.confirmed}</span> : null}
            <b>{text.child(made.firstName, made.birthYear, made.birthMonth)}</b>
          </div>
          <button
            type="button"
            className="pd-make-change"
            disabled={busy}
            onClick={() => {
              setError('');
              setChild(null);
            }}
          >
            {text.change}
          </button>
        </div>
        <div className="pd-make-field">
          <label className="pd-field-label" htmlFor="pd-make-username">
            {t.makeUsername}
          </label>
          <input
            id="pd-make-username"
            className="pd-signin-input"
            value={username}
            maxLength={19}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-describedby="pd-make-username-hint"
            onChange={(e) => change(setUsername, e.target.value)}
          />
          <p id="pd-make-username-hint" className="pd-card-note">
            {t.makeUsernameHint}
          </p>
        </div>
        <div className="pd-make-field">
          <label className="pd-field-label" htmlFor="pd-make-password">
            {t.makePassword}
          </label>
          {/* shown as typed: the parent has to pass it on */}
          <input
            id="pd-make-password"
            className="pd-signin-input"
            value={password}
            maxLength={200}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            onChange={(e) => change(setPassword, e.target.value)}
          />
        </div>
        {branches.length ? (
          <div className="pd-make-field">
            <label className="pd-field-label" htmlFor="pd-make-hagwon">
              {HAGWON_COPY[lang].ask}
            </label>
            <BranchSelect
              id="pd-make-hagwon"
              lang={lang}
              branches={branches}
              value={branch}
              onChange={(value) => change(setBranch, value)}
            />
            <p className="pd-card-note">{HAGWON_COPY[lang].askNote}</p>
            {readBranch(branch) ? (
              <StudentName id="pd-make-hagwon-name" lang={lang} value={hagwonName} onChange={(value) => change(setHagwonName, value)} />
            ) : null}
          </div>
        ) : null}
        {renderError()}
        <div className="pd-make-actions">
          <button
            type="submit"
            className="pd-btn pd-btn-blue"
            disabled={busy || !ready}
          >
            {busy ? t.makeBusy : t.makeSubmit}
          </button>
          {renderCancel()}
        </div>
      </form>
    );
  }

  function renderError() {
    return error ? (
      <p className="pd-status-err" role="alert">
        {error}
      </p>
    ) : null;
  }

  function renderCancel() {
    return (
      <button
        type="button"
        className="pd-btn pd-btn-soft"
        disabled={busy}
        onClick={() => {
          keepDraft(null);
          if (returned) onReturnSeen();
          onCancel();
        }}
      >
        {t.makeCancel}
      </button>
    );
  }

  function messageOf(err: any) {
    return text.errors[err?.code] || t.makeErrors[err?.code] || t.makeFailed;
  }

  function change<T>(set: (value: T) => void, value: T) {
    set(value);
    setError('');
  }

  async function handleAgree(event: React.FormEvent) {
    event.preventDefault();
    if (asking.current || !described) return;
    const next = {
      firstName: firstname.trim(),
      birthYear: Number(year),
      birthMonth: Number(month)
    };
    if (!needsCard) {
      setChild(next);
      return;
    }
    asking.current = true;
    setBusy(true);
    setError('');
    try {
      // the way back has no language in it
      saveParentLang(lang);
      keepDraft({ parentId, firstname: next.firstName, year, month });
      const { url } = await helpers.startChildCheck({
        firstname: next.firstName,
        birthYear: next.birthYear,
        birthMonth: next.birthMonth,
        agreed: PARENT_AGREEMENT_VERSION,
        language: lang
      });
      // stays busy until Stripe's page takes over
      window.location.assign(url);
    } catch (err: any) {
      keepDraft(null);
      asking.current = false;
      setBusy(false);
      if (err?.code === 'not_needed') {
        setRuling({ born, card: false });
        setChild(next);
      } else {
        setError(messageOf(err));
      }
    }
  }

  async function handleMake(event: React.FormEvent) {
    event.preventDefault();
    if (asking.current || !ready || !child) return;
    asking.current = true;
    setBusy(true);
    setError('');
    const name = username.trim();
    let links: ParentLink[];
    try {
      ({ links } = await helpers.createChildAccount({
        username: name,
        password,
        hagwonBranch: readBranch(branch),
        // left empty it never stops the account: their page asks again
        hagwonName: readBranch(branch) && isStudentName(hagwonName) ? hagwonName.trim() : undefined,
        ...(child.approvalId
          ? { approvalId: child.approvalId }
          : {
              firstname: child.firstName,
              birthYear: child.birthYear,
              birthMonth: child.birthMonth,
              agreed: PARENT_AGREEMENT_VERSION
            })
      }));
    } catch (err: any) {
      setError(messageOf(err));
      if (err?.code === 'check_required') {
        if (!child.approvalId) setRuling({ born, card: true });
        setChild(null);
      }
      asking.current = false;
      setBusy(false);
      return;
    }
    keepDraft(null);
    onMade({ username: name, password }, links);
  }
}
