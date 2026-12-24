import React, { useState } from 'react';
import { useAppContext } from '~/contexts';
import type { ParentLink } from './AddChild';
import type { ParentCopy } from './copy';

// What a parent can do for one connected child, under their name.
export default function ChildTools({
  t,
  link,
  children
}: {
  t: ParentCopy;
  link: ParentLink;
  // the button that ends the connection, last in the row
  children: React.ReactNode;
}) {
  const setChildPassword = useAppContext(
    (v) => v.requestHelpers.setChildPassword
  );
  const makeCode = useAppContext((v) => v.requestHelpers.makeOtherParentCode);
  const [open, setOpen] = useState<'' | 'password' | 'invite'>('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  return (
    <>
      {link.hasOtherParent ? <span>{t.inviteOther}</span> : null}
      <span className="pd-stop-row">
        {link.canSetPassword ? (
          <button
            type="button"
            aria-expanded={open === 'password'}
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
      {open === 'password' ? (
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
          <p className="pd-card-note">{t.passNote}</p>
        </form>
      ) : null}
      {open === 'invite' && code ? (
        <div className="pd-child-tool">
          <p>{t.inviteLead}</p>
          <output className="pd-invite-code">{code}</output>
          <p className="pd-card-note">{t.inviteNote}</p>
        </div>
      ) : null}
      {done ? (
        <p className="pd-status-ok" role="status">
          {t.passDone}
        </p>
      ) : null}
      {error ? (
        <p className="pd-status-err" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );

  function toggle(next: 'password' | 'invite') {
    setError('');
    setDone(false);
    setOpen(open === next ? '' : next);
  }

  async function handleInvite() {
    if (open === 'invite') return toggle('invite');
    setBusy(true);
    setError('');
    setDone(false);
    try {
      const made = await makeCode(link.id);
      setCode(made.code);
      setOpen('invite');
    } catch (err: any) {
      setError(
        err?.code === 'has_both_parents' ? t.inviteFull : t.stopFailed
      );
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
      setDone(true);
    } catch (err: any) {
      setError(
        err?.code === 'too_many_tries'
          ? t.passTooMany
          : err?.code === 'own_password'
            ? t.passOwn
            : t.stopFailed
      );
    } finally {
      setBusy(false);
    }
  }
}
