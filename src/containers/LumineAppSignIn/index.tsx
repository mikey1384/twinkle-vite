import React, { useEffect, useState } from 'react';
import SignInCardView from './SignInCardView';
import AppSignUp from './AppSignUp';
import { SIGNIN_TEXT, signInLang } from './text';
import { setAnalyticsUser, trackEvent } from '~/helpers/analytics';
import { useLocation } from 'react-router-dom';
import { useAppContext, useKeyContext } from '~/contexts';
import { cancelRedirectTarget, codeRedirectTarget, parsedOrigin } from './handBack';
import {
  getStoredAmbassadorAttribution,
  parseAmbassadorParams,
  saveAmbassadorAttribution
} from '~/helpers/ambassadorAttribution';
import { normalizeShareCode } from '~/liteHost/shareCode';

// /lumine-app/signin?app=<id>&origin=<app address>&challenge=…&state=…&return=…
// "Sign in with Twinkle" for a Lumine app on its own address. The member is
// signed in here as usual (or signs in first); this page names the app and
// what it can do, and on Continue asks the API for a one-time code bound to
// the app's own address and one return URL on it. The code goes only to
// what the API returned: postMessage to the API's normalized origin when an
// app window opened this page, otherwise a redirect to the API's bound
// return URL (checked again here by parsed-origin equality). Nothing in the
// query decides where a code goes. Twinkle cookies and sessions never leave
// twin-kle.com.
export default function LumineAppSignIn() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const buildId = Number(params.get('app') || 0);
  const origin = params.get('origin') || '';
  const challenge = params.get('challenge') || '';
  const state = params.get('state') || '';
  const returnUrl = params.get('return') || '';
  // an app account linking Twinkle (the code is traded at app-session/link)
  const link = params.get('link') === '1';
  // standalone campaign code forwarded by the app's host (?r=)
  const shareCode = normalizeShareCode(params.get('r'));
  const parsedAmb = parseAmbassadorParams(location.search);
  const storedAmb = getStoredAmbassadorAttribution();
  useEffect(() => {
    if (parsedAmb.by || parsedAmb.token) {
      saveAmbassadorAttribution({
        code: parsedAmb.by || undefined,
        token: parsedAmb.token || undefined,
        buildId: buildId > 0 ? buildId : undefined
      });
    }
  }, [parsedAmb.by, parsedAmb.token, buildId]);
  // Preserve first-touch attribution atomically: if a stored attribution exists
  // (from localStorage or the first-party cookie), never mix it with a later ?by=.
  const initialReferralCode = storedAmb ? storedAmb.code || '' : parsedAmb.by || '';
  const initialAmbassadorToken = storedAmb ? storedAmb.token || '' : parsedAmb.token || '';
  // A parent, or a grown-up waiting to be let in, has no Twinkle account to
  // bring to an app: like someone signed out, they make one for the app.
  const limited = useKeyContext((v) => !!v.myState.limitedAccountKind);
  const memberId = useKeyContext((v) => v.myState.userId);
  const memberName = useKeyContext((v) => v.myState.username);
  // an account just made beside a signed-in parent's: used here only
  const [made, setMade] = useState<{ id: number; username: string; token: string } | null>(null);
  const userId = made ? made.id : limited ? null : memberId;
  const username = made ? made.username : memberName;
  const onOpenSigninModal = useAppContext((v) => v.user.actions.onOpenSigninModal);
  const onSignup = useAppContext((v) => v.user.actions.onSignup);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const [signingUp, setSigningUp] = useState(false);
  // a new account made here goes straight on to the app (they chose it there)
  const [allowWhenSignedIn, setAllowWhenSignedIn] = useState(false);
  const lang = signInLang();
  const loadAppSigninInfo = useAppContext((v) => v.requestHelpers.loadAppSigninInfo);
  const authorizeAppSignin = useAppContext((v) => v.requestHelpers.authorizeAppSignin);
  const [app, setApp] = useState<{ title: string; ownerUsername: string; thumbnailUrl: string | null } | null>(null);
  const [originAllowed, setOriginAllowed] = useState(false);
  const [accountMode, setAccountMode] = useState<'twinkle' | 'app' | 'both'>('twinkle');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!buildId) return;
    loadAppSigninInfo({ buildId, origin })
      .then((data: any) => {
        setApp(data?.app || null);
        setOriginAllowed(Boolean(data?.originAllowed));
        if (data?.accountMode === 'app' || data?.accountMode === 'both' || data?.accountMode === 'twinkle') {
          setAccountMode(data.accountMode);
        }
      })
      .catch(() => setError('This app isn’t available.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildId, origin]);

  function openerWindow() {
    try {
      return window.opener && !window.opener.closed ? (window.opener as Window) : null;
    } catch {
      return null;
    }
  }

  // Cancel: no code, back to the app (its own origin only).
  function cancel() {
    const opener = openerWindow();
    const normalized = parsedOrigin(origin);
    if (opener && normalized) {
      opener.postMessage({ source: 'lumine-signin', code: null, state }, normalized);
      window.close();
      return;
    }
    const target = cancelRedirectTarget({ origin, returnUrl });
    if (target) window.location.assign(target.toString());
  }

  function deliver(data: { code: string; origin: string; returnUrl: string }) {
    const opener = openerWindow();
    const apiOrigin = parsedOrigin(data?.origin || '');
    if (!apiOrigin || apiOrigin !== parsedOrigin(origin)) {
      throw new Error('This sign-in didn’t come from the app’s own address');
    }
    if (opener) {
      // The browser delivers this only if the opener is on the app's origin.
      opener.postMessage({ source: 'lumine-signin', code: data.code, state }, apiOrigin);
      window.close();
      return;
    }
    const target = codeRedirectTarget({
      requestedOrigin: origin,
      apiOrigin: data.origin,
      apiReturnUrl: data.returnUrl
    });
    if (!target) throw new Error('This sign-in didn’t come from the app’s own address');
    target.hash = `lumine_code=${encodeURIComponent(data.code)}&state=${encodeURIComponent(state)}`;
    window.location.assign(target.toString());
  }

  async function allow() {
    setBusy(true);
    setError('');
    try {
      const data = await authorizeAppSignin({ buildId, origin, codeChallenge: challenge, returnUrl, token: made?.token });
      deliver(data);
    } catch (e: any) {
      setError(e?.message || 'Something went wrong');
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!allowWhenSignedIn || !userId || busy) return;
    setAllowWhenSignedIn(false);
    void allow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowWhenSignedIn, userId]);

  const host = (() => {
    try {
      return new URL(origin).host;
    } catch {
      return '';
    }
  })();
  return (
    <SignInCardView
      app={app}
      host={host}
      originAllowed={originAllowed}
      error={error}
      userId={userId || null}
      username={username || null}
      busy={busy}
      allow={allow}
      handBack={() => cancel()}
      onOpenSigninModal={limited ? undefined : () => onOpenSigninModal()}
      onCreateAccount={accountMode !== 'app' ? () => setSigningUp(true) : undefined}
      link={link}
      signUp={
        signingUp && !userId && app ? (
          <AppSignUp
            key={JSON.stringify([buildId, origin, shareCode])}
            buildId={buildId}
            origin={origin}
            appTitle={app.title}
            lang={lang}
            t={SIGNIN_TEXT[lang]}
            initialReferralCode={initialReferralCode}
            ambassadorToken={initialAmbassadorToken}
            shareCode={shareCode}
            link={link}
            keepSession={limited}
            signin={{ origin, codeChallenge: challenge, returnUrl }}
            onAppAccount={deliver}
            onBack={() => setSigningUp(false)}
            onCreated={(account) => {
              trackEvent('sign_up', { method: 'lumine_app', user_type: 'student' });
              if (limited) {
                setMade(account);
              } else {
                onSignup(account);
                onSetUserState({ userId: account.id, newState: account });
                setAnalyticsUser(account);
              }
              setSigningUp(false);
              setAllowWhenSignedIn(true);
            }}
          />
        ) : null
      }
    />
  );
}
