import { trackEvent } from '~/helpers/analytics';
import { checkoutAnalytics, redirectToCheckout, usePassOffer } from '~/helpers/passAnalytics';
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
import PassBetaBar from './PassBetaBar';
import PassHeader from './PassHeader';
import { useOffenseBetaGate } from '~/helpers/hooks/useOffenseBetaGate';
import './luminePass.css';

interface ParentPreviewData {
  measurementAdultId: number | null;
  trialDays: number;
  foundingRemaining: number;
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
  const gate = useOffenseBetaGate(onAuthorizedChange);

  const loadPreview = useAppContext(
    (v) => v.requestHelpers.loadLuminePassParentPreview
  );
  const startTrial = useAppContext(
    (v) => v.requestHelpers.startLuminePassZeroCardTrial
  );
  const declineRequest = useAppContext(
    (v) => v.requestHelpers.declineLuminePassParentRequest
  );
  const startCheckout = useAppContext(
    (v) => v.requestHelpers.startLuminePassCheckout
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
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [checkoutConsentAccepted, setCheckoutConsentAccepted] = useState(false);
  const [withdrawalAccepted, setWithdrawalAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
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
  }, [gate.allowed, gate.simulateLoggedOut, isAcademyOrigin, loadPreview, saveParentToken, token]);

  async function handleStartTrial(e: React.FormEvent) {
    e.preventDefault();
    if (!token || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await startTrial({
        token,
        payerName: payerName.trim(),
        lang,
        priceTier: selectedTier,
        consentAccepted,
        consentCheckboxText: t.consentCheckbox,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      if (res?.subscription) {
        if (res.idempotent === false) trackEvent('pass_trial_start', {tier: res.subscription.priceTier, audience: gate.audience});
        setPreview((prev) =>
          prev
            ? {
                ...prev,
                subscription: {
                  ...prev.subscription,
                  ...res.subscription
                }
              }
            : prev
        );
      }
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
    } catch (err: any) {
      setError(err?.message || 'Could not decline request.');
    } finally {
      setBusy(false);
    }
  }

  async function handleUsdCheckout() {
    if (!token || busy || !checkoutConsentAccepted || !withdrawalAccepted) return;
    setBusy(true);
    setError('');
    try {
      const res = await startCheckout({
        analytics: await checkoutAnalytics(Boolean(gate.userId && gate.userId === preview?.measurementAdultId && gate.userId !== preview?.child.userId) && !gate.simulateLoggedOut, lang),
        parentToken: token,
        priceTier: selectedTier,
        lang,
        withdrawalNoticeAccepted: withdrawalAccepted,
        consentAccepted: checkoutConsentAccepted,
        consentCheckboxText: t.consentCheckbox,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      if (res?.checkoutUrl) {
        redirectToCheckout(res, 'guardian', gate.audience);
      }
    } catch (err: any) {
      setError(err?.message || 'Could not open USD Stripe Checkout.');
    } finally {
      setBusy(false);
    }
  }

  const offerRendered = gate.allowed && !gate.checking && !isAcademyOrigin && token && !loadingPreview && !declined && preview && ['trial_active','trial_ended','checkout'].includes(preview.subscription.status) && (selectedTier !== 'founding_50' || preview.foundingRemaining > 0);
  usePassOffer(selectedTier, offerRendered ? Number(t.plans[selectedTier].price.slice(1)) : null, gate.audience);

  if (gate.checking) return null;

  if (!gate.allowed) return <InvalidPage />;

  if (isAcademyOrigin) return null;

  const subStatus = preview?.subscription?.status || '';
  const canUpgradeToUsd =
    subStatus === 'trial_active' || subStatus === 'trial_ended' || subStatus === 'checkout';
  const isAlreadySubscribed = subStatus === 'active' || subStatus === 'past_due';
  const isAwaitingParent = subStatus === 'awaiting_parent';

  return (
    <div className="lp-page" lang={lang}>
      <PassHeader
        lang={lang}
        subLabel={t.brandSub}
        onHome={() => navigate(`/lumine-pass?lang=${lang}`)}
        onSelectLang={handleSelectLang}
      />

      <main className="lp-shell-narrow lp-section">
        <div className="lp-card">
          <span className="lp-eyebrow">{t.heroEyebrow}</span>
          <h1 className="lp-h1 lp-h1-sub">
            {t.parentPageTitle}
          </h1>
          <p className="lp-lead">{t.parentPageSub}</p>

          {error ? <div className="lp-banner lp-banner-error">{error}</div> : null}

          {!token ? (
            <div className="lp-banner lp-banner-warm">
              <strong>{t.parentNoTokenTitle}</strong>
              <p style={{ margin: '6px 0 12px' }}>{t.parentNoTokenBody}</p>
              <button
                type="button"
                className="lp-btn-primary"
                onClick={() => navigate(`/lumine-pass?lang=${lang}`)}
              >
                {t.heroCtaPrimary}
              </button>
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

              {canUpgradeToUsd ? (
                <>
                  <div className="lp-banner">
                    <strong>
                      {subStatus === 'trial_active'
                        ? t.parentTrialStartedTitle
                        : t.statusLabels[subStatus] || t.checkoutCardTitle}
                    </strong>
                    <div>
                      {subStatus === 'trial_active'
                        ? t.parentTrialStartedBody
                        : t.checkoutCardLead}
                    </div>
                  </div>
                  <div className="lp-banner lp-banner-warm">{t.pricingDccBanner}</div>
                  <div className="lp-plans" style={{ gridTemplateColumns: '1fr' }}>
                    {(['founding_50', 'standard', 'annual'] as PassTierKey[]).map(
                      (tierKey) => {
                        const p = t.plans[tierKey];
                        const soldOut =
                          tierKey === 'founding_50' &&
                          typeof preview.foundingRemaining === 'number' &&
                          preview.foundingRemaining <= 0;
                        return (
                          <button
                            key={tierKey}
                            type="button"
                            disabled={soldOut}
                            aria-pressed={selectedTier === tierKey}
                            className={`lp-plan-card${
                              selectedTier === tierKey ? ' is-selected' : ''
                            }`}
                            onClick={() => setSelectedTier(tierKey)}
                          >
                            <span
                              className={`lp-plan-badge${
                                tierKey === 'founding_50'
                                  ? ' is-founding'
                                  : tierKey === 'annual'
                                    ? ' is-annual'
                                    : ''
                              }`}
                            >
                              {p.badge}
                            </span>
                            <span className="lp-plan-name">{p.name}</span>
                            <span className="lp-plan-price-row">
                              <span className="lp-plan-price">{p.price}</span>
                              <span className="lp-plan-period">{p.period}</span>
                            </span>
                            <span className="lp-plan-krw">{p.krw}</span>
                            <span className="lp-plan-note">{p.domainNote}</span>
                            {tierKey === 'founding_50' &&
                            typeof preview.foundingRemaining === 'number' ? (
                              <span className="lp-plan-slots">
                                {soldOut
                                  ? t.foundingFull
                                  : t.foundingLeft(preview.foundingRemaining, 50)}
                              </span>
                            ) : null}
                          </button>
                        );
                      }
                    )}
                  </div>
                  <label className="lp-checkbox">
                    <input
                      type="checkbox"
                      checked={checkoutConsentAccepted}
                      onChange={(e) => setCheckoutConsentAccepted(e.target.checked)}
                    />
                    <span>{t.consentCheckbox}</span>
                  </label>
                  <label className="lp-checkbox">
                    <input
                      type="checkbox"
                      checked={withdrawalAccepted}
                      onChange={(e) => setWithdrawalAccepted(e.target.checked)}
                    />
                    <span>{t.withdrawalCheckbox}</span>
                  </label>
                  <div className="lp-hero-actions">
                    <button
                      type="button"
                      className="lp-btn-primary"
                      disabled={busy || !checkoutConsentAccepted || !withdrawalAccepted}
                      onClick={() => void handleUsdCheckout()}
                    >
                      {busy ? t.btnSending : t.btnSubscribeUsd}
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
              ) : isAlreadySubscribed ? (
                <>
                  <div className="lp-banner">
                    <strong>{t.activePassBannerTitle(subStatus)}</strong>
                    <div>
                      {t.tierLabels[preview.subscription.priceTier] ||
                        preview.subscription.priceTier}{' '}
                      · {t.statusLabels[subStatus] || subStatus}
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
                  </div>
                </>
              ) : isAwaitingParent ? (
                <form className="lp-form-grid" onSubmit={handleStartTrial}>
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
                    <span>{t.consentCheckbox}</span>
                  </label>
                  <div className="lp-hero-actions">
                    <button
                      type="submit"
                      className="lp-btn-primary"
                      disabled={busy || !consentAccepted}
                    >
                      {busy ? t.btnSending : t.parentStartTrialBtn}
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

          <div className="lp-exclusion" style={{ marginTop: 22 }}>
            <h3>{t.arenaExclusionTitle}</h3>
            <p>{t.arenaExclusionBody}</p>
          </div>

          <footer className="lp-footer">
            <div>{t.footerSeller}</div>
            <div>{t.footerLegal}</div>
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
