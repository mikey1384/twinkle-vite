import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import InvalidPage from '~/components/InvalidPage';
import { useAppContext } from '~/contexts';
import { detectPassLang, PASS_COPY, type PassLang } from './copy';
import { BranchPicker } from './HagwonQuestion';
import PassBetaBar from './PassBetaBar';
import PassHeader from './PassHeader';
import { useOffenseBetaGate } from '~/helpers/hooks/useOffenseBetaGate';
import './luminePass.css';

interface OwnBranch {
  branches: { branchKey: string; name: string }[];
  confirmed: string | null;
  waiting: string | null;
  // in for now: the branch hasn't confirmed them
  forNow?: boolean;
}

// Hagwon students are free. The family names a branch and the owner confirms it.
export default function HagwonBranchPage({
  onAuthorizedChange
}: { onAuthorizedChange?: (allowed: boolean) => void } = {}) {
  const location = useLocation();
  const navigate = useNavigate();
  const gate = useOffenseBetaGate(onAuthorizedChange, { scope: 'pass' });

  const loadHagwonBranch = useAppContext((v) => v.requestHelpers.loadHagwonBranch);
  const saveHagwonBranch = useAppContext((v) => v.requestHelpers.saveHagwonBranch);

  const [lang, setLang] = useState<PassLang>(() => detectPassLang(location.search));
  const [own, setOwn] = useState<OwnBranch | null>(null);
  const [picked, setPicked] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const t = PASS_COPY[lang];
  const signedIn = Boolean(gate.userId) && !gate.simulateLoggedOut;

  const handleSelectLang = useCallback((next: PassLang) => {
    setLang(next);
    try {
      window.localStorage.setItem('twinkle-guardian-lang', next);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let current = true;
    setOwn(null);
    setLoaded(false);
    setPicked('');
    if (gate.allowed && signedIn) {
      loadHagwonBranch()
        .then((data: OwnBranch) => {
          // an answer sent meanwhile is newer
          if (current) setOwn((sent) => sent || data);
        })
        .catch(() => {
          // the picker below still works
        })
        .finally(() => {
          if (current) setLoaded(true);
        });
    }
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate.allowed, signedIn, gate.userId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!picked || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      setOwn(await saveHagwonBranch(picked));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const nameOf = (key: string) => own?.branches.find((b) => b.branchKey === key)?.name || '';

  if (gate.checking) return null;

  if (!gate.allowed) return <InvalidPage />;

  return (
    <div className="lp-page" lang={lang}>
      <PassHeader
        lang={lang}
        subLabel={t.branchBrandSub}
        onHome={() => navigate('/')}
        onSelectLang={handleSelectLang}
      />

      <main className="lp-shell-narrow lp-section">
        <div className="lp-card">
          <span className="lp-eyebrow">{t.branchEyebrow}</span>
          <h1 className="lp-h1 lp-h1-sub">
            {t.branchTitle}
          </h1>
          <p className="lp-lead">{t.branchSub}</p>

          {failed ? (
            <div className="lp-banner lp-banner-error" role="alert">{t.branchSaveFailed}</div>
          ) : null}

          {!signedIn ? (
            <div className="lp-banner lp-banner-warm">{t.branchSignInPrompt}</div>
          ) : !loaded ? null : own?.waiting || (own?.forNow && own.confirmed) ? (
            <div className="lp-banner" role="status">
              <strong>
                {nameOf(own.waiting || own.confirmed || '')} · {t.branchWaitingTitle}
              </strong>
              <div>{t.branchWaitingBody}</div>
            </div>
          ) : own?.confirmed ? (
            <div className="lp-banner" role="status">
              <strong>{t.branchConfirmed(nameOf(own.confirmed))}</strong>
            </div>
          ) : (
            <form className="lp-form-grid" onSubmit={handleSubmit}>
              <div className="lp-field">
                <BranchPicker lang={lang} value={picked} onChange={setPicked} />
              </div>
              <div>
                <button type="submit" className="lp-btn-primary" disabled={busy || !picked}>
                  {busy ? t.btnSending : t.branchSend}
                </button>
              </div>
            </form>
          )}

          <footer className="lp-footer">
            <div>{t.branchNoPaymentFooter}</div>
          </footer>
        </div>
      </main>

      {gate.ownerTools ? (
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
