import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import InvalidPage from '~/components/InvalidPage';
import { useAppContext } from '~/contexts';
import { detectPassLang, PASS_COPY, type PassLang } from './copy';
import PassBetaBar from './PassBetaBar';
import PassHeader from './PassHeader';
import { useOffenseBetaGate } from '~/helpers/hooks/useOffenseBetaGate';
import './luminePass.css';

interface TermPassStatusResponse {
  userId: number;
  tier: string;
  isGrandfathered: boolean;
  activeTermPass: {
    termKey: string;
    branchKey: string;
    source: string;
    expiresAt: number;
    graceUntil: number;
    inGrace: boolean;
  } | null;
}

export default function TermPass({
  onAuthorizedChange
}: { onAuthorizedChange?: (allowed: boolean) => void } = {}) {
  const location = useLocation();
  const navigate = useNavigate();
  const gate = useOffenseBetaGate(onAuthorizedChange);

  const loadStatus = useAppContext(
    (v) => v.requestHelpers.loadAcademyTermPassStatus
  );
  const redeemCode = useAppContext((v) => v.requestHelpers.redeemAcademyTermPass);

  const [lang, setLang] = useState<PassLang>(() => detectPassLang(location.search));
  const [status, setStatus] = useState<TermPassStatusResponse | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const t = PASS_COPY[lang];

  const handleSelectLang = useCallback((next: PassLang) => {
    setLang(next);
    try {
      window.localStorage.setItem('twinkle-guardian-lang', next);
    } catch {
      // ignore
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!gate.allowed || !gate.userId || gate.simulateLoggedOut) {
      setStatus(null);
      return;
    }
    try {
      const res = await loadStatus();
      if (res && !res.error) setStatus(res as TermPassStatusResponse);
    } catch {
      // ignore
    }
  }, [gate.allowed, gate.simulateLoggedOut, gate.userId, loadStatus]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = code.trim();
    if (!cleaned || busy) return;
    setBusy(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await redeemCode({ code: cleaned });
      if (res?.termPass) {
        setSuccessMsg(`${t.termActiveTitle} (${res.termPass.branchKey} · ${res.termPass.termKey})`);
        setCode('');
        await refresh();
      }
    } catch (err: any) {
      setError(err?.message || 'Could not redeem term pass code.');
    } finally {
      setBusy(false);
    }
  }

  if (gate.checking) return null;

  if (!gate.allowed) return <InvalidPage />;

  return (
    <div className="lp-page" lang={lang}>
      <PassHeader
        lang={lang}
        subLabel={t.termBrandSub}
        onHome={() => navigate('/')}
        onSelectLang={handleSelectLang}
      />

      <main className="lp-shell-narrow lp-section">
        <div className="lp-card">
          <span className="lp-eyebrow">{t.termEyebrow}</span>
          <h1 className="lp-h1 lp-h1-sub">
            {t.termTitle}
          </h1>
          <p className="lp-lead">{t.termSub}</p>

          {error ? <div className="lp-banner lp-banner-error">{error}</div> : null}
          {successMsg ? <div className="lp-banner">{successMsg}</div> : null}

          {status?.activeTermPass ? (
            <div className="lp-banner">
              <strong>{t.termActiveTitle}</strong>
              <div>
                {status.activeTermPass.branchKey} · {status.activeTermPass.termKey}
              </div>
            </div>
          ) : status?.isGrandfathered ? (
            <div className="lp-banner">
              <strong>{t.termGrandfatheredTitle}</strong>
              <div>{t.grandfatheredNote}</div>
            </div>
          ) : null}

          {!gate.userId || gate.simulateLoggedOut ? (
            <div className="lp-banner lp-banner-warm">{t.termSignInPrompt}</div>
          ) : null}

          <form className="lp-form-grid" onSubmit={handleSubmit}>
            <div className="lp-field">
              <label htmlFor="lp-term-code">{t.termCodeLabel}</label>
              <input
                id="lp-term-code"
                type="text"
                required
                className="lp-input"
                placeholder={t.termCodePlaceholder}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <div>
              <button
                type="submit"
                className="lp-btn-primary"
                disabled={busy || !code.trim() || !gate.userId || gate.simulateLoggedOut}
              >
                {busy ? t.btnSending : t.termSubmitBtn}
              </button>
            </div>
          </form>

          <footer className="lp-footer">
            <div>{t.termNoPaymentFooter}</div>
          </footer>
        </div>
      </main>

      {gate.status?.via !== 'public' ? (
        <PassBetaBar
          lang={lang}
          via={gate.status?.via || null}
          isLoggedIn={Boolean(gate.userId)}
          loggedOutPreview={gate.simulateLoggedOut || Boolean(gate.status?.loggedOutPreview)}
          cookieActive={Boolean(gate.status?.cookieActive)}
          busy={gate.busy}
          onSelectLang={handleSelectLang}
          onToggleSimulateLoggedOut={() => void gate.toggleSimulateLoggedOut()}
          onClearCookie={() => void gate.clearBetaCookie()}
        />
      ) : null}
    </div>
  );
}
