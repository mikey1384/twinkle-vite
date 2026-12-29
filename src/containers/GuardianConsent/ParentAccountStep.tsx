import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveParentLang } from '~/containers/ParentDashboard/parentLang';
import { useAppContext } from '~/contexts';
import { setAnalyticsUser, trackEvent } from '~/helpers/analytics';
import { isGuardianConsentHere, openSignupAs } from '~/helpers/signupPasses';
import { useMyState } from '~/helpers/hooks';
import { validateUsername } from '~/helpers/stringHelpers';
import { PARENT_STEP_TEXT } from './parentStepText';

// Right after a parent says yes: their own account in one step (Mikey,
// 2026-12-28). Suggested, never needed: the child's account works either way.
export default function ParentAccountStep({
  token,
  lang,
  childFinished,
  fallback
}: {
  token: string;
  lang: 'ko' | 'en';
  // the child's account exists already
  childFinished: boolean;
  // nothing to offer: the button to the parent page, as before
  fallback: React.ReactNode;
}) {
  const navigate = useNavigate();
  const loadOffer = useAppContext((v) => v.requestHelpers.loadParentOffer);
  const makeAccount = useAppContext(
    (v) => v.requestHelpers.makeApprovedParentAccount
  );
  const onSignup = useAppContext((v) => v.user.actions.onSignup);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const auth = useAppContext((v) => v.requestHelpers.auth);
  const recordLogout = useAppContext((v) => v.requestHelpers.recordLogout);
  const onLogout = useAppContext((v) => v.user.actions.onLogout);
  const sessionInterruption = useAppContext((v) => v.user.state.sessionInterruption);
  const { userId, username: signedInAs } = useMyState();
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const [offer, setOffer] = useState<{
    email: string;
    username: string | null;
    consentId: number;
  } | null>();
  const [open, setOpen] = useState(false);
  const [later, setLater] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  // set at once, so a double press can't ask twice
  const asking = useRef(false);
  const [error, setError] = useState('');
  const t = PARENT_STEP_TEXT[lang];
  // the child is signing up in this very browser: one person at a time
  const childIsHere = !childFinished && Boolean(offer && isGuardianConsentHere(offer.consentId));

  useEffect(() => {
    let current = true;
    loadOffer(token)
      .then((data: any) => current && setOffer(data?.offer || null))
      .catch(() => current && setOffer(null));
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (offer === undefined) return null;
  if (!offer) return <>{fallback}</>;
  if (later) return <p className="gc-parent-later">{t.later}</p>;
  return (
    <section className="gc-parent" aria-labelledby="gc-parent-title">
      <h2 id="gc-parent-title">{t.title}</h2>
      {offer.username ? (
        <>
          <p>{t.hasAccount(offer.username)}</p>
          <button
            type="button"
            className="pd-btn pd-btn-blue"
            onClick={handleLogIn}
          >
            {t.logIn}
          </button>
        </>
      ) : childIsHere ? (
        <p>{t.childFirst}</p>
      ) : (
        <>
          <p>{t.lead}</p>
          {open ? (
            <form className="gc-parent-form" onSubmit={handleSubmit}>
              <p className="gc-parent-email">{t.email(offer.email)}</p>
              <label className="pd-field-label" htmlFor="gc-parent-username">
                {t.username}
              </label>
              <input
                id="gc-parent-username"
                className="pd-signin-input"
                autoFocus
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={19}
                value={username}
                aria-describedby="gc-parent-username-note"
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError('');
                }}
              />
              <p id="gc-parent-username-note" className="pd-card-note">
                {t.usernameNote}
              </p>
              <label className="pd-field-label" htmlFor="gc-parent-password">
                {t.password}
              </label>
              <input
                id="gc-parent-password"
                className="pd-signin-input"
                type="password"
                autoComplete="new-password"
                maxLength={200}
                value={password}
                aria-describedby="gc-parent-password-note"
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
              />
              <p id="gc-parent-password-note" className="pd-card-note">
                {t.passwordNote}
              </p>
              {error && (
                <p className="pd-status-err" role="alert">
                  {t.errors[error] || t.errors.failed}
                </p>
              )}
              <button
                type="submit"
                className="pd-btn pd-btn-blue"
                disabled={
                  busy || !username.trim() || password.trim().length < 5
                }
              >
                {busy ? t.making : t.make}
              </button>
            </form>
          ) : (
            <button
              type="button"
              className="pd-btn pd-btn-blue"
              onClick={() => setOpen(true)}
            >
              {t.make}
            </button>
          )}
        </>
      )}
      <button
        type="button"
        className="gc-parent-skip"
        disabled={busy}
        onClick={() => setLater(true)}
      >
        {t.skip}
      </button>
    </section>
  );

  function handleLogIn() {
    saveParentLang(lang);
    navigate('/parent');
    if (userId && signedInAs === offer?.username) return;
    // someone else is signed in here, perhaps the child
    if (userId) void recordLogout(auth());
    // an old sign-in that ran out would keep the window closed
    if (userId || sessionInterruption) onLogout();
    openSignupAs('parentLogin');
    onOpenSigninModal();
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (asking.current) return;
    if (!validateUsername(username.trim()).isValid) {
      setError('bad_username');
      return;
    }
    asking.current = true;
    setBusy(true);
    setError('');
    try {
      const account = await makeAccount({
        token,
        username: username.trim(),
        password
      });
      // their page opens in the language they read this one in
      saveParentLang(lang);
      onSignup(account);
      onSetUserState({ userId: account.id, newState: account });
      setAnalyticsUser(account);
      trackEvent('sign_up', { method: 'approval', user_type: 'parent' });
      navigate('/parent', { replace: true });
    } catch (err: any) {
      if (err?.code === 'has_account') {
        // made in another tab, or by a second press
        loadOffer(token)
          .then((data: any) => setOffer(data?.offer || null))
          .catch(() => setError('failed'));
      } else setError(err?.code || 'failed');
      asking.current = false;
      setBusy(false);
    }
  }
}
