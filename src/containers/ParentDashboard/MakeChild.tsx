import HagwonDetail from '~/containers/ParentDashboard/HagwonDetail';
import React, { useEffect, useRef, useState } from 'react';
import { useAppContext } from '~/contexts';
import type { MadeChild, ParentLink } from './AddChild';
import { BranchSelect, isStudentName, questionError, readBranch, StudentName, TwinkleQuestion, type Branch } from './ChildHagwon';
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
  // the words they had ticked: only for the same words
  agreed?: string;
}
interface Asked {
  firstName: string;
  birthYear: number;
  birthMonth: number;
  email: string;
  replied: boolean;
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
      month: String(kept.month || ''),
      agreed: String(kept.agreed || '')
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
// and agree (with a card or by email for a child under 14), then choose the
// username and password. Nothing they chose is lost on Stripe's page, because it comes first.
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
  const agreedBefore =
    returned === 'left' && draft.agreed === PARENT_AGREEMENT_VERSION;
  const [agreedCollect, setAgreedCollect] = useState(agreedBefore);
  const [agreedGuardian, setAgreedGuardian] = useState(agreedBefore);
  // back from Stripe's page without a card: the other way is said out loud
  const [left, setLeft] = useState(returned === 'left');
  // the email they were sent, while we wait for their reply
  const [asked, setAsked] = useState<Asked | null>(null);
  const waysRef = useRef<HTMLDivElement>(null);
  // what the server says about the username being typed
  const [look, setLook] = useState<{
    name: string;
    taken: boolean;
    free: string[];
  } | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  // what they said while signing up, changeable for each child
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branch, setBranch] = useState('');
  const [detail,setDetail]=useState('');
  const [hagwonName, setHagwonName] = useState('');
  const [hagwonAnswer, setHagwonAnswer] = useState('');
  const [busy, setBusy] = useState<'' | 'card' | 'email' | 'make'>('');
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
      .then(({ approval, opened, checked, asked: waiting }: any) => {
        if (!current) return;
        if (opened?.length) {
          keepDraft(null);
          if (returned) onReturnSeen();
          onOpened(opened);
          return;
        }
        if (!approval) {
          if (checked?.length) onChecked();
          if (waiting && returned !== 'finished') setAsked(waiting);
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

  // is the username free? asked once they pause
  const typed = username.trim();
  useEffect(() => {
    if (!child || typed.length < 3) return;
    let current = true;
    const timer = window.setTimeout(() => {
      helpers
        .lookUpChildUsername(typed)
        .then((answer: any) => {
          if (current && answer?.valid)
            setLook({ name: typed, taken: answer.taken, free: answer.free });
        })
        // making the account still says so
        .catch(() => {});
    }, 400);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed, child]);
  const known = look?.name === typed ? look : null;

  useEffect(() => {
    if (left && !checking) waysRef.current?.scrollIntoView({ block: 'center' });
  }, [left, checking]);

  // the browser's Back button from Stripe brings the form back as it was left
  useEffect(() => {
    function handleShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      asking.current = false;
      keepDraft(null);
      setBusy('');
      setLeft(true);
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
      ) : asked ? (
        renderAsked(asked)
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
          <div className="pd-make-ways" ref={waysRef}>
            {left ? (
              <p className="pd-status-ok" role="status">
                {text.left}
              </p>
            ) : null}
            <h4>{text.waysTitle}</h4>
            {!described ? (
              <p className="pd-card-note">{text.tickFirst}</p>
            ) : null}
            <div className="pd-make-card">
              <h4>
                {text.card.title} <small>({text.minute})</small>
              </h4>
              <p>{text.card.body}</p>
              <button
                type="submit"
                className="pd-btn pd-btn-blue"
                disabled={!!busy || !described}
              >
                {busy === 'card' ? text.card.opening : text.card.button}
              </button>
            </div>
            {email ? (
              <div className="pd-make-card">
                <h4>{text.email.title}</h4>
                <p>{text.email.body(email)}</p>
                <button
                  type="button"
                  className="pd-btn pd-btn-blue"
                  disabled={!!busy || !described}
                  onClick={handleEmail}
                >
                  {busy === 'email' ? text.email.sending : text.email.button}
                </button>
              </div>
            ) : null}
            {renderError()}
          </div>
        ) : (
          renderError()
        )}
        <div className="pd-make-actions">
          {needsCard ? null : (
            <button
              type="submit"
              className="pd-btn pd-btn-blue"
              disabled={!!busy || !described}
            >
              {text.next}
            </button>
          )}
          {renderCancel()}
          {!described && !needsCard ? (
            <p className="pd-card-note">{text.tickFirst}</p>
          ) : null}
        </div>
      </form>
    );
  }

  function renderAsked(sent: Asked) {
    return (
      <div className="pd-make">
        <div className="pd-make-head" role="status">
          <h3>{sent.replied ? text.asked.repliedTitle : text.asked.title}</h3>
          <p>
            {sent.replied
              ? text.asked.repliedBody
              : text.asked.body(sent.firstName, sent.email)}
          </p>
        </div>
        {sent.replied ? null : (
          <div className="pd-make-card">
            <p>{text.asked.replyWith}</p>
            <p>
              <b>{text.asked.quote}</b>
            </p>
            <p className="pd-card-note">{text.asked.spam}</p>
          </div>
        )}
        <div className="pd-make-actions">
          {sent.replied ? null : (
            <button
              type="button"
              className="pd-btn pd-btn-soft"
              onClick={() => {
                setFirstname(sent.firstName);
                setYear(String(sent.birthYear));
                setMonth(String(sent.birthMonth));
                setAsked(null);
              }}
            >
              {text.asked.other}
            </button>
          )}
          {renderCancel(text.asked.close)}
        </div>
      </div>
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
            disabled={!!busy}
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
          <div className="pd-make-look" role="status">
            {known?.taken ? (
              <>
                <p className="pd-status-err">
                  {known.free.length ? text.nameTaken : text.nameTakenOnly}
                </p>
                <div className="pd-make-free">
                  {known.free.map((name) => (
                    <button
                      key={name}
                      type="button"
                      className="pd-btn pd-btn-soft"
                      onClick={() => change(setUsername, name)}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </>
            ) : known ? (
              <p className="pd-status-ok">{text.nameFree}</p>
            ) : null}
          </div>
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
              onChange={(value) => {setDetail('');change(setBranch, value);}}
            />
            <p className="pd-card-note">{HAGWON_COPY[lang].askNote}</p>
            {readBranch(branch) ? (
              <><HagwonDetail branches={branches} picked={branch} knownBirth korean={lang==='ko'} value={detail} onChange={setDetail}/><StudentName id="pd-make-hagwon-name" lang={lang} value={hagwonName} onChange={(value) => change(setHagwonName, value)} /><TwinkleQuestion id="pd-make-hagwon-question" lang={lang} value={hagwonAnswer} onChange={(value) => change(setHagwonAnswer, value)} /></>
            ) : null}
          </div>
        ) : null}
        {renderError()}
        <div className="pd-make-actions">
          <button
            type="submit"
            className="pd-btn pd-btn-blue"
            disabled={!!busy || !ready || !!known?.taken}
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

  function renderCancel(label: string = t.makeCancel) {
    return (
      <button
        type="button"
        className="pd-btn pd-btn-soft"
        disabled={!!busy}
        onClick={() => {
          keepDraft(null);
          if (returned) onReturnSeen();
          onCancel();
        }}
      >
        {label}
      </button>
    );
  }

  function messageOf(err: any) {
    return (err?.code === 'bad_passphrase' && questionError(err.code, lang)) || text.errors[err?.code] || t.makeErrors[err?.code] || t.makeFailed;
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
    setBusy('card');
    setError('');
    try {
      // the way back has no language in it
      saveParentLang(lang);
      keepDraft({
        parentId,
        firstname: next.firstName,
        year,
        month,
        agreed: PARENT_AGREEMENT_VERSION
      });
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
      setBusy('');
      if (err?.code === 'not_needed') {
        setRuling({ born, card: false });
        setChild(next);
      } else {
        setError(messageOf(err));
      }
    }
  }

  async function handleEmail() {
    if (asking.current || !described) return;
    asking.current = true;
    setBusy('email');
    setError('');
    try {
      const { asked: sent } = await helpers.emailChildAgreement({
        firstname: firstname.trim(),
        birthYear: Number(year),
        birthMonth: Number(month),
        agreed: PARENT_AGREEMENT_VERSION,
        language: lang
      });
      setLeft(false);
      setAsked(sent);
      sectionRef.current?.scrollIntoView({ block: 'nearest' });
    } catch (err: any) {
      setError(messageOf(err));
    } finally {
      asking.current = false;
      setBusy('');
    }
  }

  async function handleMake(event: React.FormEvent) {
    event.preventDefault();
    if (asking.current || !ready || !child) return;
    asking.current = true;
    setBusy('make');
    setError('');
    const name = username.trim();
    let links: ParentLink[];
    try {
      ({ links } = await helpers.createChildAccount({
        username: name,
        password,
        hagwonBranch: readBranch(branch), hagwonDetail:detail,
        // left empty it never stops the account: their page asks again
        hagwonName: readBranch(branch) && isStudentName(hagwonName) ? hagwonName.trim() : undefined,
        hagwonPassphrase: readBranch(branch) ? hagwonAnswer.trim() : undefined,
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
      setBusy('');
      return;
    }
    keepDraft(null);
    onMade({ username: name, password }, links);
  }
}
