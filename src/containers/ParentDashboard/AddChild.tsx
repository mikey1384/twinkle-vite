import React, { useEffect, useRef, useState } from 'react';
import { useAppContext } from '~/contexts';
import type { ParentCopy, ParentLang } from './copy';
import ToolRow from './ToolRow';
import ChildTools, { type KeptForChild } from './ChildTools';
import MakeChild from './MakeChild';
import { makeChildText } from './makeChildText';
import { checkedText, openedText, provenText } from './OpenTwinkle';

export interface ParentLink {
  id: number;
  state: 'child' | 'review' | 'active';
  // hidden until the child has said yes
  child: { userId: number; username: string } | null;
  // a teen this parent made: only the learning pages until the card check
  needsCard?: boolean;
  // we asked for a card check before connecting them
  cardAsked?: boolean;
  canSetPassword?: boolean;
  hasOtherParent?: boolean;
  // the account is being deleted, or somebody asked for that
  closing?: 'asked' | 'closing' | 'review' | null;
  // false: nobody has used this child's account yet
  used?: boolean;
  canInviteParent?: boolean;
  // a new password, deleting the account and inviting a parent wait for 'ok'
  proof?: 'ok' | 'needed' | 'asked' | 'no';
}

export interface MadeChild {
  username: string;
  password: string;
}

export function MadeNotice({ t, made }: { t: ParentCopy; made: MadeChild }) {
  return (
    <p className="pd-status-ok" role="status">
      {t.makeDone(made.username)}
      <span className="pd-new-password">
        {t.makeUsername}: <b>{made.username}</b>
        <br />
        {t.passShown}: <b>{made.password}</b>
      </span>
    </p>
  );
}

// a parent's link from their child didn't work
export function inviteErrorText(t: ParentCopy, code: string) {
  const known: Record<string, string> = {
    too_many_children: t.addTooManyChildren,
    has_both_parents: t.inviteFull,
    wrong_code: t.inviteLinkOld,
    too_many_tries: t.addTooMany
  };
  return known[code] || t.addFailed;
}

export default function AddChild({
  t,
  lang,
  parentId,
  links,
  grown,
  finishing,
  inviteError,
  email,
  making,
  returned,
  ready,
  checkedChildId,
  onReturnSeen,
  made,
  kept,
  onKeep,
  onLogInAsChild,
  onMaking,
  onMade,
  onLinks
}: {
  t: ParentCopy;
  lang: ParentLang;
  parentId: number;
  links: ParentLink[];
  // children whose connection just ended because they are adults
  grown: string[];
  // approved, and still making their account: they appear here by themselves
  finishing: string[];
  // why the link their child sent didn't work
  inviteError: string;
  email: string;
  // making an account, and the one just made: kept by the page, which redraws
  // this section when the first child is connected
  making: boolean;
  // back from the card check of an account being made
  returned: 'finished' | 'left' | null;
  // the page won't redraw this section any more, so an answer isn't lost
  ready: boolean;
  // the check was for this child, who has an account
  checkedChildId: number;
  onReturnSeen: () => void;
  made: MadeChild | null;
  kept: Record<number, KeptForChild>;
  onKeep: (linkId: number, kept: KeptForChild) => void;
  onLogInAsChild?: (username: string) => void;
  onMaking: (making: boolean) => void;
  onMade: (made: MadeChild) => void;
  onLinks: (links: ParentLink[]) => void;
}) {
  const connect = useAppContext((v) => v.requestHelpers.connectChildWithCode);
  const askByName = useAppContext((v) => v.requestHelpers.connectChildByName);
  const stop = useAppContext((v) => v.requestHelpers.stopParentLink);
  const loadLinks = useAppContext((v) => v.requestHelpers.loadParentLinks);
  const finishCheck = useAppContext((v) => v.requestHelpers.finishChildCheck);
  const [opened, setOpened] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const [proven, setProven] = useState(false);
  const [cardError, setCardError] = useState({ childUserId: 0, code: '' });
  // no answer about their card yet: they can ask again
  const [unanswered, setUnanswered] = useState<'' | 'unanswered' | 'waitAMinute'>('');
  const [tries, setTries] = useState(0);
  const [stoppingId, setStoppingId] = useState(0);
  const [stopFailed, setStopFailed] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const [busy, setBusy] = useState(false);
  const openRef = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState('');
  const first = !links.some((link) => link.state === 'active');
  // nothing sent yet: making the child's account comes before the code
  const starting = !links.length;

  useEffect(() => {
    if (!ready || !returned || !checkedChildId) return;
    let current = true;
    let answered = true;
    setUnanswered('');
    finishCheck({ returned, childUserId: checkedChildId })
      .then((done: any) => {
        if (!current) return;
        if (done.opened?.length) showOpened(done.opened);
        if (done.checked?.length) showChecked();
        if (returned === 'finished' && !done.opened?.length && !done.checked?.length) showProven();
      })
      .catch((err: any) => {
        if (!current || returned !== 'finished') return;
        answered = Boolean(err?.code) && !['unavailable', 'failed', 'too_many'].includes(err.code);
        if (!answered) return setUnanswered(err?.code === 'too_many' ? 'waitAMinute' : 'unanswered');
        setCardError({ childUserId: checkedChildId, code: err.code });
      })
      // no answer yet: the address stays, so a reload asks again too
      .finally(() => current && answered && onReturnSeen());
    return () => {
      current = false;
    };
    // once, on the way back
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkedChildId, ready, tries]);

  return (
    <section
      className="pd-card pd-addchild"
      aria-labelledby="pd-addchild-title"
    >
      <div>
        <h2 id="pd-addchild-title">
          {starting
            ? finishing.length
              ? t.finishTitle
              : t.startTitle
            : first ? t.addTitle : t.addAnotherTitle}
        </h2>
        {starting ? (
          <>
            <p>
              {finishing.length
                ? t.finishLead(finishing.join(', '))
                : t.startLead}
            </p>
            {making || finishing.length ? null : renderMake('pd-btn-blue')}
          </>
        ) : (
          <p>{t.nameLead}</p>
        )}
        {inviteError ? (
          <p className="pd-status-err" role="alert">
            {inviteErrorText(t, inviteError)}
          </p>
        ) : null}
      </div>
      <div>
        {starting ? (
          <>
            <h3>{t.startHasAccount}</h3>
          </>
        ) : null}
        <form className="pd-signin-form" onSubmit={submitName}>
          <label className="pd-field-label" htmlFor="pd-child-name">
            {t.nameLabel}
          </label>
          <div className="pd-code-row">
            <input
              id="pd-child-name"
              className="pd-signin-input"
              value={name}
              maxLength={60}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={Boolean(nameError)}
              aria-describedby="pd-child-name-note"
              onChange={(e) => {
                setName(e.target.value);
                setNameError('');
              }}
            />
            <button
              type="submit"
              className="pd-btn pd-btn-blue"
              disabled={busy || !name.trim()}
            >
              {t.nameSubmit}
            </button>
          </div>
          {nameError ? (
            <p id="pd-child-name-note" className="pd-status-err" role="alert">
              {nameError}
            </p>
          ) : (
            <p id="pd-child-name-note" className="pd-card-note">
              {t.nameNote}
            </p>
          )}
        </form>
        <details className="pd-by-code">
          <summary>{t.codeInstead}</summary>
          {renderSteps()}
          <form className="pd-signin-form" onSubmit={submit}>
            <label className="pd-field-label" htmlFor="pd-child-code">
              {t.addCodeLabel}
            </label>
            <div className="pd-code-row">
              <input
                id="pd-child-code"
                className="pd-signin-input pd-code-input"
                value={code}
                maxLength={12}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="ABCD-2345"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'pd-child-code-error' : undefined}
                onChange={(e) => {
                  setCode(e.target.value);
                  setError('');
                }}
              />
              <button
                type="submit"
                className="pd-btn pd-btn-blue"
                disabled={busy || !code.trim()}
              >
                {busy ? t.addBusy : t.addSubmit}
              </button>
            </div>
            {error ? (
              <p id="pd-child-code-error" className="pd-status-err" role="alert">
                {error}
              </p>
            ) : null}
          </form>
        </details>
        <ul className="pd-waiting">
          {links.map((link) => (
            <li key={link.id}>
              <b>{link.child?.username || t.addChildUnnamed}</b>
              <span aria-live="polite">
                {stoppingId === link.id
                  ? t.stopAsk
                  : link.state === 'active'
                    ? t.addConnected
                    : link.state === 'child'
                      ? t.addWaitingChild
                      : link.cardAsked
                        ? null
                        : t.addWaitingUs}
              </span>
              {stoppingId === link.id ? (
                <span className="pd-stop-row">
                  <button type="button" disabled={busy} onClick={handleStop}>
                    {t.stopYes}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setStoppingId(0)}
                  >
                    {t.stopNo}
                  </button>
                </span>
              ) : null}
              {/* stays while they decide, so a code or password isn't lost */}
              <div hidden={stoppingId === link.id}>
                <ChildTools
                  t={t}
                  lang={lang}
                  link={link}
                  kept={kept[link.id] || {}}
                  cardError={link.child?.userId === cardError.childUserId ? cardError.code : ''}
                  onKeep={(next) => onKeep(link.id, next)}
                  onLinks={onLinks}
                  onLogInAsChild={onLogInAsChild}
                >
                  <ToolRow
                    label={link.state === 'active' ? t.stopLink : t.stopRequest}
                    quiet
                    disabled={busy}
                    onClick={() => {
                      setStopFailed(false);
                      setStoppingId(link.id);
                    }}
                  />
                </ChildTools>
              </div>
            </li>
          ))}
        </ul>
        {stopFailed ? (
          <p className="pd-status-err" role="alert">
            {t.stopFailed}
          </p>
        ) : null}
        {grown.map((username) => (
          <p className="pd-status-ok" key={username}>
            {t.grownUp(username)}
          </p>
        ))}
        {unanswered ? (
          <div className="pd-child-tool">
            <p className="pd-status-err" role="alert">
              {makeChildText(lang)[unanswered]}
            </p>
            <button type="button" className="pd-btn pd-btn-blue" onClick={() => setTries((n) => n + 1)}>
              {makeChildText(lang).checkAgain}
            </button>
          </div>
        ) : null}
        {checked ? (
          <p className="pd-status-ok" role="status">
            {checkedText(lang)}
          </p>
        ) : null}
        {proven ? (
          <p className="pd-status-ok" role="status">
            {provenText(lang)}
          </p>
        ) : null}
        {opened.length ? (
          <p className="pd-status-ok" role="status">
            {openedText(lang, opened)}
          </p>
        ) : null}
        {made ? <MadeNotice t={t} made={made} /> : null}
        {!making && !starting ? (
          <div className="pd-make-offer">
            <b>{t.makeOffer}</b>
            {renderMake('pd-btn-soft')}
          </div>
        ) : null}
      </div>
      {making ? (
        <MakeChild
          t={t}
          lang={lang}
          parentId={parentId}
          email={email}
          returned={returned}
          onReturnSeen={onReturnSeen}
          onCancel={() => {
            onMaking(false);
            // back to the button that opened it
            window.setTimeout(() => openRef.current?.focus());
          }}
          onOpened={(names) => {
            onMaking(false);
            showOpened(names);
          }}
          onChecked={showChecked}
          onMade={(child, next) => {
            onMaking(false);
            onMade(child);
            if (Array.isArray(next)) onLinks(next);
          }}
        />
      ) : null}
    </section>
  );

  function renderSteps() {
    return (
      <ol className="pd-steps">
        {t.addSteps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    );
  }

  function renderMake(look: string) {
    return (
      <>
        <button
          type="button"
          className={`pd-btn ${look}`}
          ref={openRef}
          onClick={() => onMaking(true)}
        >
          {t.makeOpen}
        </button>
        {email ? (
          <p className="pd-card-note">{t.addNoAccount(email)}</p>
        ) : null}
      </>
    );
  }

  function showOpened(names: string[]) {
    setOpened(names);
    reloadLinks();
  }

  function showChecked() {
    setChecked(true);
    reloadLinks();
  }

  // the card was for a child they are connected to already
  function showProven() {
    loadLinks()
      .then(({ links }: any) => {
        onLinks(links);
        const proof = links.find((link: ParentLink) => link.child?.userId === checkedChildId)?.proof;
        setProven(proof === 'ok');
        // an older approval answered for a card that didn't pass
        if (proof && proof !== 'ok') setCardError({ childUserId: checkedChildId, code: 'not_passed' });
      })
      .catch(() => {});
  }

  function reloadLinks() {
    loadLinks()
      .then(({ links }: any) => onLinks(links))
      .catch(() => {});
  }

  async function handleStop() {
    setBusy(true);
    try {
      const { links } = await stop(stoppingId);
      onLinks(links);
    } catch {
      setStopFailed(true);
    } finally {
      setStoppingId(0);
      setBusy(false);
    }
  }

  async function submitName(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    setNameError('');
    try {
      const { links } = await askByName({ name });
      onLinks(links);
      setName('');
    } catch (err: any) {
      const known: Record<string, string> = {
        wrong_name: t.nameWrong,
        said_no: t.nameSaidNo,
        too_many_tries: t.addTooMany,
        too_many_children: t.addTooManyChildren,
        has_both_parents: t.inviteFull
      };
      setNameError(known[err?.code] || t.addFailed);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !code.trim()) return;
    setBusy(true);
    setError('');
    try {
      const { links } = await connect({ code });
      onLinks(links);
      setCode('');
    } catch (err: any) {
      setError(
        err?.code === 'too_many_tries'
          ? t.addTooMany
          : err?.code === 'too_many_children'
            ? t.addTooManyChildren
            : err?.code === 'wrong_code'
              ? t.addWrong
              : err?.code === 'has_both_parents'
                ? t.inviteFull
                : t.addFailed
      );
    } finally {
      setBusy(false);
    }
  }
}
