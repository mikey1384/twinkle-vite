import React, { useState } from 'react';
import { useAppContext } from '~/contexts';
import type { ParentCopy } from './copy';
import ChildTools from './ChildTools';
import MakeChild from './MakeChild';

export interface ParentLink {
  id: number;
  state: 'child' | 'review' | 'active';
  // hidden until the child has said yes
  child: { userId: number; username: string } | null;
  canSetPassword?: boolean;
  hasOtherParent?: boolean;
  canInviteParent?: boolean;
}

export default function AddChild({
  t,
  links,
  grown,
  email,
  onLinks
}: {
  t: ParentCopy;
  links: ParentLink[];
  // children whose connection just ended because they are adults
  grown: string[];
  email: string;
  onLinks: (links: ParentLink[]) => void;
}) {
  const connect = useAppContext((v) => v.requestHelpers.connectChildWithCode);
  const stop = useAppContext((v) => v.requestHelpers.stopParentLink);
  const [stoppingId, setStoppingId] = useState(0);
  const [stopFailed, setStopFailed] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [making, setMaking] = useState(false);
  const [made, setMade] = useState('');
  const [error, setError] = useState('');
  const first = !links.some((link) => link.state === 'active');

  return (
    <section className="pd-card pd-addchild" aria-labelledby="pd-addchild-title">
      <div>
        <h2 id="pd-addchild-title">{first ? t.addTitle : t.addAnotherTitle}</h2>
        <ol className="pd-steps">
          {t.addSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
      <div>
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
        <ul className="pd-waiting" aria-live="polite">
          {links.map((link) => (
            <li key={link.id}>
              <b>{link.child?.username || t.addChildUnnamed}</b>
              <span>
                {stoppingId === link.id
                  ? t.stopAsk
                  : link.state === 'active'
                    ? t.addConnected
                    : link.state === 'child'
                      ? t.addWaitingChild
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
              ) : (
                <ChildTools t={t} link={link}>
                  <button
                    type="button"
                    className="pd-stop"
                    disabled={busy}
                    onClick={() => {
                      setStopFailed(false);
                      setStoppingId(link.id);
                    }}
                  >
                    {link.state === 'active' ? t.stopLink : t.stopRequest}
                  </button>
                </ChildTools>
              )}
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
        {made ? (
          <p className="pd-status-ok" role="status">
            {t.makeDone(made)}
          </p>
        ) : null}
        {!making ? (
          <div className="pd-make-offer">
            <b>{t.makeOffer}</b>
            <button
              type="button"
              className="pd-btn pd-btn-soft"
              onClick={() => {
                setMade('');
                setMaking(true);
              }}
            >
              {t.makeOpen}
            </button>
            {email ? (
              <p className="pd-card-note">{t.addNoAccount(email)}</p>
            ) : null}
          </div>
        ) : null}
      </div>
      {making ? (
        <MakeChild
          t={t}
          onCancel={() => setMaking(false)}
          onMade={(username, next) => {
            setMaking(false);
            setMade(username);
            onLinks(next);
          }}
        />
      ) : null}
    </section>
  );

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
              : t.addFailed
      );
    } finally {
      setBusy(false);
    }
  }
}
