import React, { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import type { ParentLink } from './AddChild';
import ChildAccounts from './ChildAccounts';
import ChildClosing from './ChildClosing';
import ChildHagwon from './ChildHagwon';
import ChildLimits from './ChildLimits';
import ChildSettings from './ChildSettings';
import ChildSignIn from './ChildSignIn';
import { CLOSING_COPY } from './closingCopy';
import type { ParentCopy, ParentLang } from './copy';
import { LIMIT_COPY } from './limitCopy';
import OpenTwinkle from './OpenTwinkle';
import { SETTING_COPY } from './settingCopy';
import ToolRow from './ToolRow';

// The only copy of a password just set, and a code already made. The page keeps
// them, since it redraws when the parent looks at another child.
export interface KeptForChild {
  password?: string;
  code?: string;
}

type Tool = 'limits' | 'chat' | 'pause' | 'password' | 'invite' | 'closing';

// What a parent can do for one connected child, under their name.
export default function ChildTools({
  t,
  lang,
  link,
  kept,
  cardError,
  onKeep,
  onLinks,
  onLogInAsChild,
  children
}: {
  t: ParentCopy;
  lang: ParentLang;
  link: ParentLink;
  kept: KeptForChild;
  // why the card check they came back from didn't pass
  cardError: string;
  onKeep: (kept: KeptForChild) => void;
  onLinks: (links: ParentLink[]) => void;
  onLogInAsChild?: (username: string) => void;
  // the row that ends the connection
  children: React.ReactNode;
}) {
  const setChildPassword = useAppContext(
    (v) => v.requestHelpers.setChildPassword
  );
  const makeCode = useAppContext((v) => v.requestHelpers.makeOtherParentCode);
  const askForProof = useAppContext((v) => v.requestHelpers.askForParentProof);
  const [open, setOpen] = useState<Tool | ''>(link.closing ? 'closing' : '');
  // as it is now: asking or undoing here changes it before the page reloads
  const [closing, setClosing] = useState(link.closing || null);
  const [password, setPassword] = useState('');
  const { code = '', password: done = '' } = kept;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const active = link.state === 'active';
  const closed = active && closing === 'closing';
  // an account being deleted already shows its date and the way back instead
  const proof = active && link.child && link.proof && link.proof !== 'ok' ? link.proof : null;

  // something else on the page changed it
  useEffect(() => setClosing(link.closing || null), [link.closing]);

  // back from a card check that didn't pass: the reason is inside a row, unless
  // a teen's own panel above shows it
  const firstTool: Tool = link.canSetPassword ? 'password' : link.canInviteParent ? 'invite' : 'closing';
  const showCardError = Boolean(proof && cardError && !link.needsCard);
  useEffect(() => {
    if (showCardError) setOpen(firstTool);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showCardError]);

  return (
    <>
      {link.hasOtherParent ? <span>{t.inviteOther}</span> : null}
      {closed ? null : (
        <>
          {link.used === false && link.child ? (
            <ChildSignIn lang={lang} username={link.child.username} learner={link.needsCard} onLogIn={onLogInAsChild} />
          ) : null}
          {(link.needsCard || link.cardAsked) && link.child ? (
            <OpenTwinkle asked={Boolean(link.cardAsked)} lang={lang} childUserId={link.child.userId} cardError={cardError} />
          ) : null}
          {active ? <ChildHagwon lang={lang} learner={link.needsCard} linkId={link.id} /> : null}
        </>
      )}
      <div className="pd-tool-list">
        {/* a closing account can't be signed in to: only its date and the way back stay */}
        {closed ? null : renderTools()}
        {active && (closed || open === 'closing') ? (
          proof && !closing ? renderProof() : <ChildClosing lang={lang} linkId={link.id} onState={setClosing} onCancel={() => setOpen('')} />
        ) : null}
      </div>
      {done ? (
        <p className="pd-status-ok" role="status">
          {t.passDone}
          <span className="pd-new-password">
            {t.passShown}: <b>{done}</b>
          </span>
        </p>
      ) : null}
      {error ? (
        <p className="pd-status-err" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );

  function renderTools() {
    return (
      <>
        {active ? (
          <>
            {renderRow('limits', LIMIT_COPY[lang].open, <ChildLimits t={t} lang={lang} linkId={link.id} />)}
            {renderRow('chat', SETTING_COPY[lang].openChat, <ChildSettings t={t} lang={lang} linkId={link.id} kind="chat" />)}
            {renderRow('pause', SETTING_COPY[lang].pause, <ChildSettings t={t} lang={lang} linkId={link.id} kind="pause" />)}
          </>
        ) : null}
        {link.canSetPassword ? renderRow('password', t.passOpen, proof ? renderProof() : renderPassword()) : null}
        {link.canInviteParent ? (
          <ToolRow label={t.inviteOpen} open={open === 'invite'} disabled={busy} onClick={proof ? () => toggle('invite') : handleInvite}>
            {proof ? (
              renderProof()
            ) : (
              <div className="pd-child-tool">
                <p>{t.inviteLead}</p>
                <output className="pd-invite-code">{code}</output>
                <p className="pd-card-note">{t.inviteNote}</p>
              </div>
            )}
          </ToolRow>
        ) : null}
        {active ? <ChildAccounts lang={lang} linkId={link.id} /> : null}
        {children}
        {/* its panel is drawn by the caller, so asking doesn't load it again */}
        {active ? renderRow('closing', closing ? CLOSING_COPY[lang].see : CLOSING_COPY[lang].open, null, true) : null}
      </>
    );
  }

  function renderProof() {
    return (
      <OpenTwinkle
        proof={proof || undefined}
        lang={lang}
        childUserId={link.child!.userId}
        cardError={cardError}
        onAskUs={async () => onLinks((await askForProof(link.id)).links)}
      />
    );
  }

  function renderRow(tool: Tool, label: string, panel: React.ReactNode, quiet = false) {
    return (
      <ToolRow label={label} open={open === tool} quiet={quiet} disabled={busy} onClick={() => toggle(tool)}>
        {panel}
      </ToolRow>
    );
  }

  function renderPassword() {
    return (
      <form className="pd-child-tool" onSubmit={handlePassword}>
        <label className="pd-field-label" htmlFor={`pd-pass-${link.id}`}>
          {t.passLabel}
        </label>
        <div className="pd-code-row">
          {/* shown as typed: the parent has to pass it on */}
          <input
            id={`pd-pass-${link.id}`}
            className="pd-signin-input"
            value={password}
            aria-invalid={Boolean(error)}
            aria-describedby={`pd-pass-note-${link.id}`}
            maxLength={200}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            onChange={(e) => {
              setPassword(e.target.value);
              setError('');
            }}
          />
          <button
            type="submit"
            className="pd-btn pd-btn-blue"
            disabled={busy || password.trim().length < 5}
          >
            {t.passSubmit}
          </button>
        </div>
        <p id={`pd-pass-note-${link.id}`} className="pd-card-note">
          {t.passNote}
        </p>
      </form>
    );
  }

  function toggle(next: Tool) {
    setError('');
    setOpen(open === next ? '' : next);
  }

  async function handleInvite() {
    // the code they may have passed on already
    if (code) return toggle('invite');
    setBusy(true);
    setError('');
    try {
      const made = await makeCode(link.id);
      onKeep({ code: made.code });
      setOpen('invite');
    } catch (err: any) {
      setError(err?.code === 'has_both_parents' ? t.inviteFull : t.stopFailed);
    } finally {
      setBusy(false);
    }
  }

  async function handlePassword(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await setChildPassword({ linkId: link.id, password });
      setPassword('');
      setOpen('');
      onKeep({ password });
    } catch (err: any) {
      setError(
        err?.code === 'too_many_tries'
          ? t.passTooMany
          : err?.code === 'own_password'
            ? t.passOwn
            : ['bad_password', 'no_email'].includes(err?.code)
              ? t.makeErrors[err.code]
              : t.stopFailed
      );
    } finally {
      setBusy(false);
    }
  }
}
