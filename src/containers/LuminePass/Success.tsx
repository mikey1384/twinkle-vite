import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import InvalidPage from '~/components/InvalidPage';
import Loading from '~/components/Loading';
import { isLumineHost, isTwinkleNetworkHost } from '~/constants/siteBrand';
import { useAppContext } from '~/contexts';
import { detectPassLang, PASS_COPY, type PassLang } from './copy';
import PassHeader from './PassHeader';
import { useOffenseBetaGate } from '~/helpers/hooks/useOffenseBetaGate';
import './luminePass.css';

import { readGuardianSession, saveGuardianSession } from '~/helpers/guardianSession';

const MAX_STATUS_POLLS = 20;

function isLocalPreviewHost() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
}

interface CheckoutStatusResult {
  found: boolean;
  confirmed: boolean;
  childUserId?: number;
  subscription: {
    id: number;
    status: string;
    priceTier: string;
    currency: 'USD';
    amountCents: number;
    includedDomainEligible: boolean;
  } | null;
}

export default function LuminePassSuccess({
  onAuthorizedChange
}: { onAuthorizedChange?: (allowed: boolean) => void } = {}) {
  const location = useLocation();
  const navigate = useNavigate();
  const gate = useOffenseBetaGate(onAuthorizedChange, {
    scope: 'guardian'
  });
  const loadStatus = useAppContext(
    (v) => v.requestHelpers.loadLuminePassCheckoutStatus
  );

  const params = new URLSearchParams(location.search);
  const sessionId = (params.get('session_id') || '').trim();
  const [lang, setLang] = useState<PassLang>(() => detectPassLang(location.search));
  const [state, setState] = useState<CheckoutStatusResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stoppedPolling, setStoppedPolling] = useState(false);
  const attemptsRef = useRef(0);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);

  const t = PASS_COPY[lang];
  const isAcademyOrigin =
    !isTwinkleNetworkHost && !isLumineHost && !isLocalPreviewHost();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!gate.allowed || !isAcademyOrigin) return;
    window.location.replace(
      `https://www.twinkle.network${location.pathname}${location.search}${location.hash}`
    );
  }, [gate.allowed, isAcademyOrigin, location.hash, location.pathname, location.search]);

  const poll = useCallback(
    async (manual = false) => {
      if (!gate.allowed || isAcademyOrigin) return;
      if (!sessionId) {
        if (mountedRef.current) setLoading(false);
        return;
      }
      if (inFlightRef.current) return;
      if (manual) {
        attemptsRef.current = 0;
        setStoppedPolling(false);
      } else if (attemptsRef.current >= MAX_STATUS_POLLS) {
        setStoppedPolling(true);
        return;
      }
      attemptsRef.current += 1;
      inFlightRef.current = true;
      setError('');
      try {
        const session = readGuardianSession(true);
        const res = await loadStatus({
          sessionToken: session?.token,
          sessionId,
          simulateLoggedOut: gate.simulateLoggedOut
        });
        if (!mountedRef.current) return;
        const parsed = res as CheckoutStatusResult;
        if (parsed?.confirmed && parsed.childUserId && session) {
          saveGuardianSession({ ...session, childUserId: parsed.childUserId });
          navigate(`/parent?lang=${lang}`, { replace: true });
          return;
        }
        setState(parsed);
        if (parsed?.confirmed || attemptsRef.current >= MAX_STATUS_POLLS) {
          setStoppedPolling(true);
        }
      } catch (err: any) {
        if (!mountedRef.current) return;
        if (err?.code === 'manage_session_invalid') {
          saveGuardianSession(null);
          navigate(`/billing/manage?lang=${lang}`, { replace: true });
          return;
        }
        setError(err?.message || 'Could not confirm checkout status.');
        // Stop background polling on fatal/4xx errors (user can still retry manually).
        setStoppedPolling(true);
      } finally {
        inFlightRef.current = false;
        if (mountedRef.current) setLoading(false);
      }
    },
    [gate.allowed, gate.simulateLoggedOut, isAcademyOrigin, lang, navigate, sessionId]
  );

  useEffect(() => {
    attemptsRef.current = 0;
    setStoppedPolling(false);
    void poll(false);
  }, [poll]);

  useEffect(() => {
    if (!gate.allowed || isAcademyOrigin || !sessionId || state?.confirmed || stoppedPolling) {
      return;
    }
    const timer = window.setInterval(() => {
      void poll(false);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [gate.allowed, isAcademyOrigin, poll, sessionId, state?.confirmed, stoppedPolling]);

  if (gate.checking) return null;

  if (!gate.allowed) return <InvalidPage />;

  if (isAcademyOrigin) return null;

  return (
    <div className="lp-page" lang={lang}>
      <PassHeader
        lang={lang}
        subLabel={t.brandSub}
        onHome={() => navigate(`/parent?lang=${lang}`)}
        onSelectLang={setLang}
      />

      <main className="lp-shell-narrow lp-section">
        <div className="lp-card">
          {loading ? (
            <>
              <h1 className="lp-h2">{t.successChecking}</h1>
              <Loading />
            </>
          ) : error ? (
            <>
              <div className="lp-banner lp-banner-error">{error}</div>
              <div className="lp-hero-actions">
                <button
                  type="button"
                  className="lp-btn-primary"
                  onClick={() => void poll(true)}
                >
                  {t.successRetryBtn}
                </button>
                <button
                  type="button"
                  className="lp-btn-secondary"
                  onClick={() => navigate(`/billing/manage?lang=${lang}`)}
                >
                  {t.navManage}
                </button>
              </div>
            </>
          ) : state?.confirmed && state.subscription ? (
            <>
              <span className="lp-eyebrow">{t.successEyebrow}</span>
              <h1 className="lp-h1 lp-h1-sub">
                {t.successConfirmedTitle}
              </h1>
              <p className="lp-lead">{t.successConfirmedSub}</p>
              <div className="lp-banner">
                <strong>
                  {t.tierLabels[state.subscription.priceTier] || state.subscription.priceTier} · $
                  {(state.subscription.amountCents / 100).toFixed(2)} USD
                </strong>
                <div>
                  {t.statusLabels[state.subscription.status] || state.subscription.status}
                </div>
              </div>
              <div className="lp-hero-actions">
                <button
                  type="button"
                  className="lp-btn-primary"
                  onClick={() => navigate(`/billing/manage?lang=${lang}`)}
                >
                  {t.navManage}
                </button>
                <button
                  type="button"
                  className="lp-btn-secondary"
                  onClick={() => navigate(`/lumine-pass?lang=${lang}`)}
                >
                  {t.brand}
                </button>
              </div>
            </>
          ) : !sessionId ? (
            <>
              <h1 className="lp-h2">{t.successNoSessionTitle}</h1>
              <p className="lp-lead">{t.successNoSessionSub}</p>
              <div className="lp-hero-actions">
                <button
                  type="button"
                  className="lp-btn-primary"
                  onClick={() => navigate(`/billing/manage?lang=${lang}`)}
                >
                  {t.navManage}
                </button>
                <button
                  type="button"
                  className="lp-btn-secondary"
                  onClick={() => navigate(`/lumine-pass?lang=${lang}`)}
                >
                  {t.brand}
                </button>
              </div>
            </>
          ) : (
            <>
              <h1 className="lp-h2">{t.successPendingTitle}</h1>
              <p className="lp-lead">{t.successPendingSub}</p>
              <button
                type="button"
                className="lp-btn-secondary"
                onClick={() => void poll(true)}
              >
                {t.successRetryBtn}
              </button>
            </>
          )}
          <footer className="lp-footer">
            <div>{t.footerSeller}</div>
          </footer>
        </div>
      </main>
    </div>
  );
}
