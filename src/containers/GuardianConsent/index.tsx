import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import ParentHeader from '~/containers/ParentDashboard/ParentHeader';
import {
  detectSavedParentLang,
  saveParentLang
} from '~/containers/ParentDashboard/parentLang';
import { useAppContext } from '~/contexts';
import {
  loadPhoneCheck,
  openPhoneCheck,
  takeReturnedCheck
} from './phoneCheck';
import { CONSENT_TEXT, type ConsentSource } from './text';
import '~/containers/ParentDashboard/parentDashboard.css';
import './guardianConsent.css';

// /signup/guardian?token=... : a parent or guardian approves (or declines) a
// child's sign-up (Mikey, 2026-09-27; Korea's PIPA needs a legal guardian's
// consent under 14). No account needed. Opening the page changes nothing (mail
// scanners open links). Approving takes a phone identity check (Mikey,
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
  const [returned] = useState(() => takeReturnedCheck(params));
  const cameBack = params.get('checked') === '1';
  const token = params.get('token') || returned?.token || '';
  const choseDecline = params.get('choice') === 'decline';
  const helpers = useAppContext((v) => v.requestHelpers);
  const [lang, setLang] = useState<'ko' | 'en'>(() => {
    const asked = params.get('lang');
    return asked === 'ko' || asked === 'en' ? asked : detectSavedParentLang();
  });
  const [consent, setConsent] = useState<ConsentView | null>(null);
  // the version of the words to agree to; null: no phone check, a button does it
  const [agreement, setAgreement] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<'' | 'approve' | 'decline'>('');
  const [error, setError] = useState('');
  const [agreedCollect, setAgreedCollect] = useState(false);
  const [agreedGuardian, setAgreedGuardian] = useState(false);
  const t = CONSENT_TEXT[lang];

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!token) {
        if (cameBack) setError('lost');
        setLoading(false);
        return;
      }
      let problem = '';
      if (returned) {
        // reloading must not ask again
        navigate(
          `/signup/guardian?token=${encodeURIComponent(returned.token)}`,
          { replace: true }
        );
        try {
          if (!returned.passed) throw { code: 'not_passed' };
          await helpers.finishGuardianCheck(returned);
        } catch (err: any) {
          problem = err?.code || 'failed';
        }
      }
      try {
        const data = await helpers.loadGuardianConsentReview(token);
        if (cancelled) return;
        setConsent(data.consent as ConsentView | null);
        setAgreement(data.agreement || null);
        if (data.consent?.status === 'pending') {
          setError(problem);
          if (data.agreement) loadPhoneCheck().catch(() => {});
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
    // once per emailed link: coming back from the check only tidies the address
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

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
        onHome={() => navigate('/parent')}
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
            <button
              type="button"
              className="pd-btn pd-btn-soft"
              onClick={() => navigate('/parent')}
            >
              {t.parentPage}
            </button>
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
          {t.agreeRows(fromApp).map(([term, detail]) => (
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
        <div className="gc-actions">
          <button
            type="button"
            className="pd-btn pd-btn-blue"
            disabled={!!busy || (!!agreement && !ready)}
            onClick={agreement ? handlePhoneCheck : () => decide('approve')}
          >
            {busy === 'approve'
              ? t.checking
              : agreement
                ? t.check
                : t.approve}
          </button>
          <button
            type="button"
            className="pd-btn pd-btn-soft"
            disabled={!!busy}
            onClick={() => decide('decline')}
          >
            {t.decline}
          </button>
        </div>
        {agreement && (
          <>
            <p className="pd-card-note">{t.checkNote}</p>
            <details className="gc-no-phone">
              <summary>{t.noPhone}</summary>
              <p>{t.noPhoneBody}</p>
            </details>
          </>
        )}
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
    if (busy) return;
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
      setBusy('');
    }
  }

  async function handlePhoneCheck() {
    if (busy || !agreement) return;
    setBusy('approve');
    setError('');
    try {
      const check = await helpers.startGuardianCheck({
        token,
        agreed: agreement
      });
      const { passed } = await openPhoneCheck(token, check);
      if (!passed) throw { code: 'not_passed' };
      const { consent: view } = await helpers.finishGuardianCheck({
        token,
        checkId: check.checkId
      });
      setConsent(view as ConsentView);
      window.scrollTo(0, 0);
    } catch (err: any) {
      setError(err?.code || 'failed');
    } finally {
      setBusy('');
    }
  }
}
