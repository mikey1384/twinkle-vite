import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import ParentHeader from '~/containers/ParentDashboard/ParentHeader';
import {
  detectSavedParentLang,
  saveParentLang
} from '~/containers/ParentDashboard/parentLang';
import { useAppContext } from '~/contexts';
import { forgetReturn, keepForReturn, takeReturn } from './cardCheck';
import ParentAccountStep from './ParentAccountStep';
import { CONSENT_TEXT, type ConsentSource } from './text';
import '~/containers/ParentDashboard/parentDashboard.css';
import './guardianConsent.css';

// /signup/guardian?token=... : a parent or guardian approves (or declines) a
// child's sign-up (Mikey, 2026-09-27; Korea's PIPA needs a legal guardian's
// consent under 14). No account needed. Opening the page changes nothing (mail
// scanners open links). Approving takes a card or an emailed reply (Mikey,
// 2026-12-24); declining is one press.

interface ConsentView {
  status: 'pending' | 'approved' | 'declined' | 'expired' | 'used';
  childFirstName: string;
  inviteSource: ConsentSource;
  inviterName: string;
  minecraftName?: string;
  expiresAt: number;
}

const ENDED_ICON = {
  approved: 'check',
  used: 'check',
  declined: 'times',
  expired: 'clock'
};

export default function GuardianConsentPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useMemo(
    () => new URLSearchParams(location.search),
    [location.search]
  );
  const [returned] = useState(() => takeReturn(params));
  const token = params.get('token') || returned?.token || '';
  const choseDecline = params.get('choice') === 'decline';
  const helpers = useAppContext((v) => v.requestHelpers);
  const [lang, setLang] = useState<'ko' | 'en'>(() => {
    const asked = params.get('lang');
    return asked === 'ko' || asked === 'en' ? asked : detectSavedParentLang();
  });
  const [consent, setConsent] = useState<ConsentView | null>(null);
  // the version of the words to agree to; null: a button is enough
  const [agreement, setAgreement] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<'' | 'approve' | 'decline'>('');
  // set at once, so a double press can't send two answers
  const answering = useRef(false);
  const [error, setError] = useState('');
  const [agreedCollect, setAgreedCollect] = useState(false);
  const [agreedGuardian, setAgreedGuardian] = useState(false);
  const t = CONSENT_TEXT[lang];

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!token) {
        if (returned) setError('lost');
        setLoading(false);
        return;
      }
      let problem = '';
      let confirmed: ConsentView | null = null;
      if (returned?.token) {
        if (returned.finished) {
          try {
            const data = await helpers.finishGuardianCheck(returned.token);
            confirmed = data.consent as ConsentView;
          } catch (err: any) {
            problem = err?.code || 'failed';
          }
        }
        // no answer yet (a lost connection, Stripe away): the address stays, so
        // reloading asks again
        if (!cancelled && problem !== 'failed' && problem !== 'unavailable') {
          forgetReturn();
          navigate(
            `/signup/guardian?token=${encodeURIComponent(returned.token)}&lang=${lang}`,
            { replace: true }
          );
        }
      }
      if (confirmed) {
        if (!cancelled) {
          setConsent(confirmed);
          setLoading(false);
        }
        return;
      }
      try {
        const data = await helpers.loadGuardianConsentReview(token);
        if (cancelled) return;
        setConsent(data.consent as ConsentView | null);
        setAgreement(data.agreement || null);
        if (data.consent?.status === 'pending') {
          setError(problem);
        }
      } catch {
        if (!cancelled) setError('failed');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // once per emailed link: coming back from Stripe only tidies the address
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // the browser's Back button from Stripe brings this page back as it was left
  useEffect(() => {
    function handleShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      answering.current = false;
      setBusy('');
    }
    window.addEventListener('pageshow', handleShow);
    return () => window.removeEventListener('pageshow', handleShow);
  }, []);

  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = previous;
    };
  }, [lang]);

  const errorText = error && (t.errors[error] || t.error);

  return (
    <div className="pd-page" lang={lang}>
      <ParentHeader
        lang={lang}
        onSelectLang={(next) => {
          setLang(next);
          saveParentLang(next);
        }}
        onHome={() => navigate(`/parent?lang=${lang}`)}
      />
      <main className="pd-shell-narrow gc-main">
        <section className="pd-card gc-card" aria-live="polite">
          {renderBody()}
        </section>
      </main>
    </div>
  );

  function renderBody() {
    if (loading) return <Loading />;
    if (!consent) {
      const [title, body] = errorText ? [errorText, ''] : t.invalid;
      return (
        <div className="gc-ended">
          <h1>{title}</h1>
          {body && <p>{body}</p>}
        </div>
      );
    }
    if (consent.status !== 'pending') {
      const [title, body] = t.ended[consent.status];
      const approved =
        consent.status === 'approved' || consent.status === 'used';
      return (
        <div className="gc-ended">
          <span
            className={`gc-badge${approved ? ' gc-badge-yes' : ''}`}
            aria-hidden="true"
          >
            <Icon icon={ENDED_ICON[consent.status]} />
          </span>
          <h1>{title}</h1>
          <p>{body}</p>
          {approved && consent.inviteSource !== 'app-account' && (
            <ParentAccountStep
              token={token}
              lang={lang}
              childFinished={consent.status === 'used'}
              fallback={
                <button
                  type="button"
                  className="pd-btn pd-btn-soft"
                  onClick={() => navigate(`/parent?lang=${lang}`)}
                >
                  {t.parentPage}
                </button>
              }
            />
          )}
        </div>
      );
    }
    const source = consent.inviteSource;
    const fromApp = source === 'app' || source === 'app-account';
    const ready = agreedCollect && agreedGuardian;
    return (
      <>
        <p className="gc-kicker">{t.kicker}</p>
        <h1>
          {(source === 'app-account' ? t.appAccountTitle : t.title)(
            consent.childFirstName
          )}
        </h1>
        <p>
          {t.intro}{' '}
          {(t.from[source] || t.from.guest)(
            consent.inviterName,
            consent.minecraftName
          )}
        </p>
        <h2>{t.whatTitle}</h2>
        <p>
          {t.whatBody}{' '}
          <a href={`/parent?lang=${lang}`} target="_blank" rel="noopener">
            {t.learnMore}
          </a>
        </p>
        <h2>{t.agreeTitle}</h2>
        <dl className="gc-terms">
          {t
            .agreeRows(fromApp, source === 'app-account')
            .map(([term, detail]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{detail}</dd>
              </div>
            ))}
        </dl>
        <a href="/privacy" target="_blank" rel="noopener">
          {t.privacyLink}
        </a>
        {choseDecline && <p className="pd-status-ok">{t.declineHint}</p>}
        {agreement && (
          <div className="pd-make-consent gc-checks">
            <label>
              <input
                type="checkbox"
                checked={agreedCollect}
                onChange={(e) => setAgreedCollect(e.target.checked)}
              />
              <span>{t.agreeCollect}</span>
            </label>
            <label>
              <input
                type="checkbox"
                checked={agreedGuardian}
                onChange={(e) => setAgreedGuardian(e.target.checked)}
              />
              <span>{t.agreeGuardian}</span>
            </label>
          </div>
        )}
        {errorText && (
          <p className="pd-status-err" role="alert">
            {errorText}
          </p>
        )}
        {agreement ? (
          <>
            <h2>{t.waysTitle}</h2>
            <div className="gc-way">
              <h3>{t.card.title}</h3>
              <p>{t.card.body}</p>
              <button
                type="button"
                className="pd-btn pd-btn-blue"
                disabled={!!busy || !ready}
                onClick={handleCard}
              >
                {busy === 'approve' ? t.card.opening : t.card.button}
              </button>
              {!ready && <p className="gc-hint">{t.tickFirst}</p>}
            </div>
            <div className="gc-way">
              <h3>{t.email.title}</h3>
              <p>{t.email.body}</p>
              <p className="gc-quote">{t.email.quote}</p>
              <p>{t.email.after}</p>
            </div>
          </>
        ) : (
          <button
            type="button"
            className="pd-btn pd-btn-blue"
            disabled={!!busy}
            onClick={() => decide('approve')}
          >
            {t.approve}
          </button>
        )}
        <button
          type="button"
          className="pd-btn pd-btn-soft"
          disabled={!!busy}
          onClick={() => decide('decline')}
        >
          {t.decline}
        </button>
        <p className="pd-card-note">
          {t.expiresOn(
            new Date(consent.expiresAt * 1000).toLocaleDateString(
              lang === 'ko' ? 'ko-KR' : 'en-US',
              { year: 'numeric', month: 'long', day: 'numeric' }
            )
          )}
        </p>
      </>
    );
  }

  async function decide(decision: 'approve' | 'decline') {
    if (answering.current) return;
    answering.current = true;
    setBusy(decision);
    setError('');
    try {
      const { consent: view } = await helpers.decideGuardianConsent({
        token,
        decision
      });
      setConsent(view as ConsentView);
    } catch (err: any) {
      setError(err?.code || 'failed');
    } finally {
      answering.current = false;
      setBusy('');
    }
  }

  async function handleCard() {
    if (answering.current || !agreement) return;
    answering.current = true;
    setBusy('approve');
    setError('');
    try {
      if (!keepForReturn(token)) throw { code: 'unavailable' };
      // the way back has no language in it
      saveParentLang(lang);
      const { url } = await helpers.startGuardianCheck({
        token,
        agreed: agreement,
        language: lang
      });
      // stays busy until Stripe's page takes over
      window.location.assign(url);
    } catch (err: any) {
      setError(err?.code || 'failed');
      answering.current = false;
      setBusy('');
    }
  }
}
