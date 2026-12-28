import React, { useState } from 'react';
import { useAppContext } from '~/contexts';
import type { ParentLink } from './AddChild';
import ChildAccounts from './ChildAccounts';
import ChildHagwon from './ChildHagwon';
import ChildLimits from './ChildLimits';
import ChildSettings from './ChildSettings';
import ChildSignIn from './ChildSignIn';
import type { ParentCopy, ParentLang } from './copy';
import { LIMIT_COPY } from './limitCopy';
import OpenTwinkle from './OpenTwinkle';
import { SETTING_COPY } from './settingCopy';

// The only copy of a password just set, and a code already made. The page keeps
// them, since it redraws when the parent looks at another child.
export interface KeptForChild {
  password?: string;
  code?: string;
}

// What a parent can do for one connected child, under their name.
export default function ChildTools({
  t,
  lang,
  link,
  kept,
  cardError,
  onKeep,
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
  onLogInAsChild?: (username: string) => void;
  // the button that ends the connection, last in the row
  children: React.ReactNode;
}) {
  const setChildPassword = useAppContext(
    (v) => v.requestHelpers.setChildPassword
  );
  const makeCode = useAppContext((v) => v.requestHelpers.makeOtherParentCode);
  const [open, setOpen] = useState<'' | 'limits' | 'chat' | 'pause' | 'password' | 'invite'>('');
  const [password, setPassword] = useState('');
  const { code = '', password: done = '' } = kept;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  return (
    <>
      {link.hasOtherParent ? <span>{t.inviteOther}</span> : null}
      {link.used === false && link.child ? (
        <ChildSignIn lang={lang} username={link.child.username} learner={link.needsCard} onLogIn={onLogInAsChild} />
      ) : null}
      {(link.needsCard || link.cardAsked) && link.child ? (
        <OpenTwinkle asked={Boolean(link.cardAsked)} lang={lang} childUserId={link.child.userId} cardError={cardError} />
      ) : null}
      {link.state === 'active' ? <ChildHagwon lang={lang} learner={link.needsCard} linkId={link.id} /> : null}
      {link.state === 'active' ? <ChildAccounts lang={lang} linkId={link.id} /> : null}
      <span className="pd-stop-row">
        {link.state === 'active' ? (
          <button
            type="button"
            aria-expanded={open === 'limits'}
            disabled={busy}
            onClick={() => toggle('limits')}
          >
            {LIMIT_COPY[lang].open}
          </button>
        ) : null}
        {link.state === 'active'
          ? (['chat', 'pause'] as const).map((kind) => (
              <button key={kind} type="button" aria-expanded={open === kind} disabled={busy} onClick={() => toggle(kind)}>
                {kind === 'chat' ? SETTING_COPY[lang].openChat : SETTING_COPY[lang].pause}
              </button>
            ))
          : null}
        {link.canSetPassword ? (
          <button
            type="button"
            aria-expanded={open === 'password'}
            disabled={busy}
            onClick={() => toggle('password')}
          >
            {t.passOpen}
          </button>
        ) : null}
        {link.canInviteParent ? (
          <button
            type="button"
            aria-expanded={open === 'invite'}
            disabled={busy}
            onClick={handleInvite}
          >
            {t.inviteOpen}
          </button>
        ) : null}
        {children}
      </span>
      {open === 'limits' && link.state === 'active' ? <ChildLimits t={t} lang={lang} linkId={link.id} /> : null}
      {(open === 'chat' || open === 'pause') && link.state === 'active' ? <ChildSettings key={open} t={t} lang={lang} linkId={link.id} kind={open} /> : null}
      {open === 'password' && link.canSetPassword ? (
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
      ) : null}
      {open === 'invite' && link.canInviteParent ? (
        <div className="pd-child-tool">
          <p>{t.inviteLead}</p>
          <output className="pd-invite-code">{code}</output>
          <p className="pd-card-note">{t.inviteNote}</p>
        </div>
      ) : null}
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

  function toggle(next: 'limits' | 'chat' | 'pause' | 'password' | 'invite') {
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
