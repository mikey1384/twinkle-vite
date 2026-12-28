import { trackEvent } from '~/helpers/analytics';
import { guardianSessionFromResponse, saveGuardianSession } from '~/helpers/guardianSession';
import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import InvalidPage from '~/components/InvalidPage';
import Loading from '~/components/Loading';
import { isLumineHost, isTwinkleNetworkHost } from '~/constants/siteBrand';
import { useAppContext } from '~/contexts';
import {
  detectPassLang,
  PASS_COPY,
  type PassLang,
  type PassTierKey
} from './copy';
import HagwonQuestion, { type HagwonAnswer } from './HagwonQuestion';
import PassBetaBar from './PassBetaBar';
import PassHeader from './PassHeader';
import { planPrice, sellableTiers, type OfferPlan } from './planPrice';
import { useOffenseBetaGate } from '~/helpers/hooks/useOffenseBetaGate';
import './luminePass.css';

interface ParentPreviewData {
  enrolled: boolean;
  returning: boolean;
  branchWaiting: boolean;
  trialDays: number;
  foundingRemaining: number;
  plans?: OfferPlan[];
  child: {
    userId: number;
    username: string;
    publishedBuildsCount: number;
  };
  subscription: {
    id: number;
    status: string;
    priceTier: PassTierKey;
    trialDaysLeft: number;
    payerEmailMasked: string | null;
  };
}

function isLocalPreviewHost() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
}

export default function LuminePassParent({
  onAuthorizedChange
}: { onAuthorizedChange?: (allowed: boolean) => void } = {}) {
  const location = useLocation();
  const navigate = useNavigate();
  const gate = useOffenseBetaGate(onAuthorizedChange, {
    scope: 'guardian'
  });

  const loadPreview = useAppContext(
    (v) => v.requestHelpers.loadLuminePassParentPreview
  );
  const startTrial = useAppContext(
    (v) => v.requestHelpers.startLuminePassZeroCardTrial
  );
  const declineRequest = useAppContext(
    (v) => v.requestHelpers.declineLuminePassParentRequest
  );
  // Extract bearer approval token from URL fragment (#token=..., with legacy ?token=
  // fallback) or tab-scoped sessionStorage (so page reload / Stripe cancel return
  // keeps the parent's session intact), and strip it from the URL immediately so
  // it stays out of browser history, CDN logs, and Referer headers.
  const PARENT_TOKEN_STORAGE_KEY = 'twinkle-lp-parent-token';
  const saveParentToken = useCallback((next: string) => {
    try {
      if (next) window.sessionStorage.setItem(PARENT_TOKEN_STORAGE_KEY, next);
      else window.sessionStorage.removeItem(PARENT_TOKEN_STORAGE_KEY);
    } catch {
      // ignore storage failures
    }
  }, []);

  const [token, setToken] = useState<string>(() => {
    const hashParams = new URLSearchParams(String(location.hash || '').replace(/^#/, ''));
    const fromHash = (hashParams.get('token') || '').trim();
    if (fromHash) return fromHash;
    const searchParams = new URLSearchParams(location.search);
    const fromSearch = (searchParams.get('token') || '').trim();
    if (fromSearch) return fromSearch;
    try {
      return (window.sessionStorage.getItem(PARENT_TOKEN_STORAGE_KEY) || '').trim();
    } catch {
      return '';
    }
  });

  const [lang, setLang] = useState<PassLang>(() => detectPassLang(location.search));
  const [preview, setPreview] = useState<ParentPreviewData | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [payerName, setPayerName] = useState('');
  const [selectedTier, setSelectedTier] = useState<PassTierKey>('founding_50');
  const [hagwonBranch, setHagwonBranch] = useState<HagwonAnswer>(undefined);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [needsLink, setNeedsLink] = useState(false);
  const enrolled = preview?.enrolled === true;
  const consentText = enrolled
    ? lang === 'ko'
      ? '이 계정의 보호자이며, 자녀의 공개 작품과 성장 기록을 학부모 홈에서 확인하는 데 동의합니다.'
      : 'I am the guardian of this child and agree to link this email to their published work and progress in Parent Home.'
    : PASS_COPY[lang].consentCheckbox;
  const [busy, setBusy] = useState(false);
  const namesBranch = !enrolled && typeof hagwonBranch === 'string';
  const canSubmit = Boolean(
    token && !busy && preview &&
      (namesBranch ? hagwonBranch : consentAccepted && (enrolled || hagwonBranch === null))
  );
  const [error, setError] = useState('');
  const [declined, setDeclined] = useState(false);

  const t = PASS_COPY[lang];
  const isAcademyOrigin =
    !isTwinkleNetworkHost && !isLumineHost && !isLocalPreviewHost();

  // Redirect off twin-kle.com inside useEffect (never synchronously during render)
  // while preserving #token hash!
  useEffect(() => {
    if (!gate.allowed || !isAcademyOrigin) return;
    window.location.replace(
      `https://www.twinkle.network${location.pathname}${location.search}${location.hash}`
    );
  }, [gate.allowed, isAcademyOrigin, location.hash, location.pathname, location.search]);

  // Strip token from URL hash/query once captured on the Stage5 origin,
  // and always accept a fresh #token=... even if an older token was in state.
  useEffect(() => {
    if (!gate.allowed || isAcademyOrigin) return;
    if (token) saveParentToken(token);
    const hashParams = new URLSearchParams(String(location.hash || '').replace(/^#/, ''));
    const searchParams = new URLSearchParams(location.search);
    const hasHashTok = hashParams.has('token');
    const hasQueryTok = searchParams.has('token');
    if (!hasHashTok && !hasQueryTok) return;
    const nextTok = (hashParams.get('token') || searchParams.get('token') || '').trim();
    if (nextTok && nextTok !== token) {
      saveParentToken(nextTok);
      setDeclined(false);
      setNeedsLink(false);
      setConsentAccepted(false);
      setPayerName('');
      setHagwonBranch(undefined);
      setPreview(null);
      setError('');
      setToken(nextTok);
    }
    if (hasQueryTok) searchParams.delete('token');
    const nextSearch = searchParams.toString();
    navigate(
      {
        pathname: location.pathname,
        search: nextSearch ? `?${nextSearch}` : '',
        hash: ''
      },
      { replace: true }
    );
  }, [
    gate.allowed,
    isAcademyOrigin,
    location.hash,
    location.pathname,
    location.search,
    navigate,
    saveParentToken,
    token
  ]);

  const handleSelectLang = useCallback((next: PassLang) => {
    setLang(next);
    try {
      window.localStorage.setItem('twinkle-guardian-lang', next);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!gate.allowed || !token || isAcademyOrigin) return;
    let cancelled = false;
    setLoadingPreview(true);
    setError('');
    loadPreview({ token, simulateLoggedOut: gate.simulateLoggedOut })
      .then((res: any) => {
        if (cancelled) return;
        setPreview(res as ParentPreviewData);
        setNeedsLink(Boolean(res?.returning));
        const foundingLeft =
          typeof res?.foundingRemaining === 'number' ? res.foundingRemaining : null;
        if (res?.subscription?.priceTier) {
          const preferred = res.subscription.priceTier as PassTierKey;
          setSelectedTier(
            preferred === 'founding_50' && foundingLeft !== null && foundingLeft <= 0
              ? 'standard'
              : preferred
          );
        } else if (foundingLeft !== null && foundingLeft <= 0) {
          setSelectedTier('standard');
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          if (
            err?.code === 'parent_token_not_found' ||
            err?.code === 'parent_token_expired' ||
            err?.code === 'approval_not_valid'
          ) {
            saveParentToken('');
            setNeedsLink(true);
          }
          setError(err?.message || 'Could not load approval details.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPreview(false);
      });
    return () => {
      cancelled = true;
    };
  }, [gate.allowed, gate.simulateLoggedOut, isAcademyOrigin, saveParentToken, token]);

  async function handleStartTrial(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError('');
    try {
      const res = await startTrial({
        token,
        payerName: payerName.trim(),
        lang,
        priceTier: selectedTier,
        consentAccepted,
        freeLink: enrolled,
        hagwonBranch: enrolled ? undefined : hagwonBranch,
        consentCheckboxText: consentText,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      if (res?.branchWaiting) {
        setPreview({ ...preview!, branchWaiting: true });
        return;
      }
      const session = guardianSessionFromResponse(res);
      if (session.childUserId !== preview!.child.userId) {
        throw new Error(lang === 'ko' ? '자녀 계정을 다시 확인해 주세요.' : 'Please check the child account.');
      }
      if (!enrolled && res.idempotent === false && res.subscription) {
        trackEvent('pass_trial_start', {tier: res.subscription.priceTier, audience: gate.audience});
      }
      saveGuardianSession(session);
      saveParentToken('');
      navigate(`/parent?lang=${lang}`, { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Could not start free trial.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDecline(notMyChild: boolean) {
    if (!token || busy) return;
    setBusy(true);
    setError('');
    try {
      await declineRequest({
        token,
        notMyChild,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      saveParentToken('');
      setDeclined(true);
      setConsentAccepted(false);
    } catch (err: any) {
      setError(err?.message || 'Could not decline request.');
    } finally {
      setBusy(false);
    }
  }

  if (gate.checking) return null;

  if (!gate.allowed) return <InvalidPage />;

  if (isAcademyOrigin) return null;

  const subStatus = preview?.subscription?.status || '';
  const isAwaitingParent = subStatus === 'awaiting_parent';
  const returning = needsLink || ['active', 'past_due', 'trial_active', 'trial_ended', 'checkout'].includes(subStatus);
  const firstTier = sellableTiers(preview?.plans, preview?.foundingRemaining ?? null)[0];
  const cost = planPrice(preview?.plans, firstTier, lang);
  const afterTrial =
    preview && !enrolled && !namesBranch && cost.price
      ? t.parentAfterTrial(
          preview.trialDays,
          cost.price,
          cost.fine,
          firstTier === 'founding_50' ? cost.monthly : ''
        )
      : '';
  const parentHome = lang === 'ko' ? '학부모 홈' : 'Parent Home';

  return (
    <div className="lp-page" lang={lang}>
      <PassHeader
        lang={lang}
        subLabel={t.brandSub}
        onHome={() => navigate(`/parent?lang=${lang}`)}
        onSelectLang={handleSelectLang}
      />

      <main className="lp-shell-narrow lp-section">
        <div className="lp-card">
          <span className="lp-eyebrow">{parentHome}</span>
          <h1 className="lp-h1 lp-h1-sub">
            {enrolled
              ? lang === 'ko' ? '무료로 보호자 연결하기' : 'Link your family for free'
              : returning || !preview ? parentHome : t.parentPageTitle}
          </h1>
          {enrolled ? (
            <p className="lp-lead">
              {lang === 'ko'
                ? '트윈클 어학원 재원생은 무료입니다. 체험이나 결제 없이 공개 작품과 성장 기록을 확인하세요.'
                : 'Twinkle Academy enrollment includes free access. See published projects and progress without a trial or payment.'}
            </p>
          ) : preview && !returning ? <p className="lp-lead">{t.parentPageSub}</p> : null}

          {error ? <div className="lp-banner lp-banner-error" role="alert">{error}</div> : null}

          {!token || returning ? (
            <div className="lp-banner lp-banner-warm">
              <p>
                {lang === 'ko'
                  ? '이미 연결하신 보호자라면 인증한 이메일로 새 로그인 링크를 받으세요. 처음 방문하셨다면 자녀가 보낸 최신 링크를 열어 주세요.'
                  : 'Already linked? Request a new sign-in link at your verified email. For first-time access, open the latest invitation from your child.'}
              </p>
              <div className="lp-hero-actions">
                {!enrolled ? (
                  <button type="button" className="lp-btn-primary" onClick={() => navigate(`/billing/manage?lang=${lang}`)}>
                    {t.navManage}
                  </button>
                ) : null}
                <button type="button" className="lp-btn-secondary" onClick={() => navigate(`/parent?lang=${lang}`)}>
                  {parentHome}
                </button>
              </div>
            </div>
          ) : loadingPreview ? (
            <Loading />
          ) : declined ? (
            <div className="lp-banner">{t.parentDeclinedDone}</div>
          ) : preview ? (
            <div className="lp-form-grid">
              <div className="lp-banner">
                <strong>
                  {t.parentChildLabel}: {preview.child.username}
                </strong>
                <div>{t.parentBuildsCount(preview.child.publishedBuildsCount)}</div>
              </div>

              {isAwaitingParent && preview.branchWaiting ? (
                <div className="lp-banner" role="status">
                  <strong>{t.branchWaitingTitle}</strong>
                  <div>{t.branchWaitingBody}</div>
                </div>
              ) : isAwaitingParent ? (
                <form className="lp-form-grid" onSubmit={handleStartTrial}>
                  {!enrolled ? (
                    <HagwonQuestion lang={lang} value={hagwonBranch} onChange={setHagwonBranch} />
                  ) : null}
                  {!namesBranch ? <>
                  <div className="lp-field">
                    <label htmlFor="lp-guardian-name">{t.labelParentName}</label>
                    <input
                      id="lp-guardian-name"
                      type="text"
                      className="lp-input"
                      placeholder={t.placeholderParentName}
                      value={payerName}
                      onChange={(e) => setPayerName(e.target.value)}
                    />
                  </div>
                  <label className="lp-checkbox">
                    <input
                      type="checkbox"
                      checked={consentAccepted}
                      onChange={(e) => setConsentAccepted(e.target.checked)}
                    />
                    <span>{consentText}</span>
                  </label>
                  </> : null}
                  {afterTrial ? <p className="lp-lead" style={{ marginBottom: 0 }}>{afterTrial}</p> : null}
                  <div className="lp-hero-actions">
                    <button
                      type="submit"
                      className="lp-btn-primary"
                      disabled={!canSubmit}
                    >
                      {busy ? t.btnSending : namesBranch ? t.branchSend : enrolled ? parentHome : t.parentStartTrialBtn}
                    </button>
                    <button
                      type="button"
                      className="lp-btn-secondary"
                      disabled={busy}
                      onClick={() => void handleDecline(false)}
                    >
                      {t.parentDeclineBtn}
                    </button>
                  </div>
                  <div>
                    <button
                      type="button"
                      className="lp-btn-danger-ghost"
                      disabled={busy}
                      onClick={() => void handleDecline(true)}
                    >
                      {t.parentNotMyChildBtn}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="lp-banner lp-banner-warm">
                  <strong>{t.statusLabels[subStatus] || subStatus}</strong>
                  <div style={{ marginTop: 6 }}>
                    {subStatus === 'awaiting_admin'
                      ? t.parentLinkPendingReviewBody
                      : t.parentDeclinedDone}
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {!enrolled && preview && !returning ? <div className="lp-exclusion" style={{ marginTop: 22 }}>
            <h3>{t.arenaExclusionTitle}</h3>
            <p>{t.arenaExclusionBody}</p>
          </div> : null}

          <footer className="lp-footer">
            <div>{t.footerSeller}</div>
            {!enrolled && preview && !returning ? <div>{t.footerLegal}</div> : null}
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
