import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import InvalidPage from '~/components/InvalidPage';
import { isLumineHost, isTwinkleNetworkHost } from '~/constants/siteBrand';
import { useAppContext } from '~/contexts';
import { handoffToTwinkleOrigin } from '~/helpers/originHandoff';
import {
  detectPassLang,
  PASS_COPY,
  type PassLang,
  type PassTierKey
} from './copy';
import PassBetaBar, { type OriginPreviewMode } from './PassBetaBar';
import { useOffenseBetaGate } from './useOffenseBetaGate';
import './luminePass.css';

interface OfferPlan {
  tier: PassTierKey;
  billingInterval: 'month' | 'year';
  currency: 'USD';
  amountCents: number;
  taxInclusive: boolean;
  approxKrwLabel: string;
  customDomainUnlock: 'day_1' | 'month_2';
  available: boolean;
  stripePriceConfigured: boolean;
}

interface OfferResponse {
  trialDays: number;
  foundingCap: number;
  foundingRemaining: number;
  plans: OfferPlan[];
  stripeCheckoutReady: boolean;
  missingStripeConfigKeys: string[];
  viewer: {
    userId: number;
    username: string;
    tier: string;
    isGrandfathered: boolean;
    hasPlanEntitlement: boolean;
    canSelfCheckout: boolean;
    purchaserReason: string;
    priorTrialUsed: boolean;
    subscription: {
      id: number;
      status: string;
      priceTier: PassTierKey;
      trialDaysLeft: number;
      trialEndsAt: number | null;
      includedDomainEligible: boolean;
    } | null;
  } | null;
}

function isLocalPreviewHost() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
}

export default function LuminePass({
  onAuthorizedChange
}: { onAuthorizedChange?: (allowed: boolean) => void } = {}) {
  const location = useLocation();
  const navigate = useNavigate();
  const gate = useOffenseBetaGate(onAuthorizedChange);

  const loadOffer = useAppContext((v) => v.requestHelpers.loadLuminePassOffer);
  const requestParentApproval = useAppContext(
    (v) => v.requestHelpers.requestLuminePassParentApproval
  );
  const startZeroCardTrial = useAppContext(
    (v) => v.requestHelpers.startLuminePassZeroCardTrial
  );
  const startCheckout = useAppContext(
    (v) => v.requestHelpers.startLuminePassCheckout
  );

  const [lang, setLang] = useState<PassLang>(() => detectPassLang(location.search));
  const [selectedTier, setSelectedTier] = useState<PassTierKey>('founding_50');
  const [originPreview, setOriginPreview] = useState<OriginPreviewMode>(() =>
    isTwinkleNetworkHost || isLumineHost || isLocalPreviewHost()
      ? 'stage5'
      : 'academy_wall'
  );

  const [offer, setOffer] = useState<OfferResponse | null>(null);
  const [loadingOffer, setLoadingOffer] = useState(false);
  const [parentEmail, setParentEmail] = useState('');
  const [parentName, setParentName] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [checkoutConsentChecked, setCheckoutConsentChecked] = useState(false);
  const [withdrawalChecked, setWithdrawalChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [parentRequestSent, setParentRequestSent] = useState<{
    emailMasked: string;
    awaitingAdmin: boolean;
  } | null>(null);
  const [trialMessage, setTrialMessage] = useState('');
  const trialBoxRef = useRef<HTMLDivElement | null>(null);
  const checkoutBoxRef = useRef<HTMLDivElement | null>(null);

  const t = PASS_COPY[lang];

  const isAcademyWall = useMemo(() => {
    if (originPreview === 'academy_wall') return true;
    return !isTwinkleNetworkHost && !isLumineHost && !isLocalPreviewHost();
  }, [originPreview]);

  const handleSelectLang = useCallback((next: PassLang) => {
    setLang(next);
    try {
      window.localStorage.setItem('twinkle-guardian-lang', next);
    } catch {
      // ignore storage failure
    }
  }, []);

  const refreshOffer = useCallback(async () => {
    if (!gate.allowed || isAcademyWall) return;
    setLoadingOffer(true);
    try {
      const data = await loadOffer({ simulateLoggedOut: gate.simulateLoggedOut });
      if (data && !data.error) {
        setOffer(data as OfferResponse);
        if (Number(data.foundingRemaining) <= 0) {
          setSelectedTier((prev) => (prev === 'founding_50' ? 'standard' : prev));
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Could not load Builder Pass details.');
    } finally {
      setLoadingOffer(false);
    }
  }, [gate.allowed, gate.simulateLoggedOut, isAcademyWall, loadOffer]);

  useEffect(() => {
    void refreshOffer();
  }, [refreshOffer]);

  async function handleAcademyHandoff() {
    const targetPath = `/lumine-pass?lang=${lang}`;
    const handedOff = await handoffToTwinkleOrigin({
      targetOrigin: 'https://www.twinkle.network',
      nextPath: targetPath
    });
    if (!handedOff) {
      window.location.assign(`https://www.twinkle.network${targetPath}`);
    }
  }

  async function handleParentRequest(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setTrialMessage('');
    setParentRequestSent(null);
    setSubmitting(true);
    try {
      const res = await requestParentApproval({
        payerEmail: parentEmail.trim(),
        payerName: parentName.trim(),
        lang,
        priceTier: selectedTier
      });
      if (res?.alreadyActive) {
        setTrialMessage(t.trialBoxAlreadyActiveLead);
        await refreshOffer();
      } else if (res?.subscriptionId) {
        setParentRequestSent({
          emailMasked: String(res.payerEmailMasked || parentEmail.trim()),
          awaitingAdmin: res.status === 'awaiting_admin'
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Could not send parent approval link.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSelfTrial(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setTrialMessage('');
    setSubmitting(true);
    try {
      const res = await startZeroCardTrial({
        payerEmail: parentEmail.trim(),
        payerName: parentName.trim(),
        lang,
        priceTier: selectedTier,
        consentAccepted: consentChecked,
        consentCheckboxText: t.consentCheckbox,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      if (res?.subscription) {
        setTrialMessage(t.parentTrialStartedTitle);
        await refreshOffer();
      }
    } catch (err: any) {
      setError(err?.message || 'Could not start free trial.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDirectUsdCheckout() {
    if (submitting || !offer?.stripeCheckoutReady) return;
    setCheckoutError('');
    setSubmitting(true);
    try {
      const res = await startCheckout({
        priceTier: selectedTier,
        payerEmail: parentEmail.trim() || undefined,
        lang,
        withdrawalNoticeAccepted: withdrawalChecked,
        consentAccepted: checkoutConsentChecked,
        consentCheckboxText: t.consentCheckbox,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      if (res?.checkoutUrl) {
        window.location.assign(res.checkoutUrl);
      }
    } catch (err: any) {
      setCheckoutError(err?.message || 'Could not start USD checkout.');
    } finally {
      setSubmitting(false);
    }
  }

  if (gate.checking) return null;

  if (!gate.allowed) {
    return <InvalidPage />;
  }

  const viewer = gate.simulateLoggedOut ? null : offer?.viewer || null;
  const activeSub = viewer?.subscription || null;
  const isPaidActive =
    activeSub?.status === 'active' || activeSub?.status === 'past_due';
  const isAlreadyActive =
    activeSub?.status === 'trial_active' ||
    activeSub?.status === 'active' ||
    activeSub?.status === 'past_due';
  const foundingRemaining =
    typeof offer?.foundingRemaining === 'number' ? offer.foundingRemaining : null;
  const foundingCap =
    typeof offer?.foundingCap === 'number' ? offer.foundingCap : null;
  const selectedPlanSpec = offer?.plans?.find((p) => p.tier === selectedTier) || null;
  const selectedTierCheckoutReady = Boolean(
    offer?.stripeCheckoutReady &&
      (!selectedPlanSpec ||
        (selectedPlanSpec.available && selectedPlanSpec.stripePriceConfigured))
  );

  return (
    <div className="lp-page">
      <header className="lp-header">
        <div className="lp-shell lp-header-inner">
          <button
            type="button"
            className="lp-brand"
            onClick={() => navigate(`/lumine-pass?lang=${lang}`)}
          >
            <span className="lp-brand-mark">{t.brand}</span>
            <span className="lp-brand-sub">{t.brandSub}</span>
          </button>

          <div className="lp-lang-toggle" role="group" aria-label="Language">
            <button
              type="button"
              aria-pressed={lang === 'ko'}
              onClick={() => handleSelectLang('ko')}
            >
              한국어
            </button>
            <button
              type="button"
              aria-pressed={lang === 'en'}
              onClick={() => handleSelectLang('en')}
            >
              EN
            </button>
          </div>

          <nav className="lp-nav" aria-label="Builder Pass Navigation">
            <button
              type="button"
              className="lp-nav-link"
              onClick={() => navigate(`/showcase?lang=${lang}`)}
            >
              {t.navShowcase}
            </button>
            <button
              type="button"
              className="lp-nav-link"
              onClick={() => navigate(`/billing/manage?lang=${lang}`)}
            >
              {t.navManage}
            </button>
            <button
              type="button"
              className="lp-nav-link"
              onClick={() => navigate(`/term-pass?lang=${lang}`)}
            >
              {t.navTermPass}
            </button>
          </nav>
        </div>
      </header>

      {isAcademyWall ? (
        <main className="lp-shell-narrow lp-section">
          <div className="lp-card">
            <span className="lp-eyebrow">{t.academyWallEyebrow}</span>
            <h1 className="lp-h1" style={{ fontSize: 'clamp(1.5rem, 3.2vw, 2.2rem)' }}>
              {t.academyWallTitle}
            </h1>
            <p className="lp-lead">{t.academyWallBody}</p>
            <div className="lp-hero-actions">
              <button
                type="button"
                className="lp-btn-primary"
                onClick={() => void handleAcademyHandoff()}
              >
                {t.academyWallCta}
              </button>
              <button
                type="button"
                className="lp-btn-secondary"
                onClick={() => navigate(`/term-pass?lang=${lang}`)}
              >
                {t.academyWallTermCta}
              </button>
            </div>
          </div>
        </main>
      ) : (
        <main className="lp-shell">
          <section className="lp-hero">
            <span className="lp-eyebrow">{t.heroEyebrow}</span>
            <h1 className="lp-h1">{t.heroTitle}</h1>
            <p className="lp-lead">{t.heroSub}</p>

            <div className="lp-trust-row">
              <span className="lp-trust-pill">✓ {t.heroBadgeNoCard}</span>
              <span className="lp-trust-pill">✓ {t.heroBadgeDcc}</span>
              <span className="lp-trust-pill">✓ {t.heroBadgePrivacy}</span>
            </div>

            {viewer?.isGrandfathered ? (
              <div className="lp-banner">{t.grandfatheredNote}</div>
            ) : null}

            {activeSub && isAlreadyActive ? (
              <div className="lp-banner">
                <strong>{t.activePassBannerTitle(activeSub.status)}</strong>
                <div>
                  {activeSub.status === 'trial_active'
                    ? t.activePassTrialLeft(activeSub.trialDaysLeft)
                    : `${t.tierLabels[activeSub.priceTier] || activeSub.priceTier} · USD`}
                </div>
              </div>
            ) : null}

            <div className="lp-hero-actions">
              {isPaidActive ? (
                <button
                  type="button"
                  className="lp-btn-primary"
                  onClick={() => navigate(`/billing/manage?lang=${lang}`)}
                >
                  {t.navManage}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="lp-btn-primary"
                    onClick={() => {
                      if (viewer && !viewer.canSelfCheckout && isAlreadyActive) {
                        navigate(`/billing/manage?lang=${lang}`);
                        return;
                      }
                      const target =
                        viewer &&
                        viewer.canSelfCheckout &&
                        (viewer.priorTrialUsed || isAlreadyActive)
                          ? checkoutBoxRef.current || trialBoxRef.current
                          : trialBoxRef.current;
                      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                  >
                    {viewer && !viewer.canSelfCheckout && isAlreadyActive
                      ? t.navManage
                      : viewer && !viewer.canSelfCheckout && viewer.priorTrialUsed
                        ? t.btnSendParentPaidLink
                        : viewer &&
                            viewer.canSelfCheckout &&
                            (viewer.priorTrialUsed || isAlreadyActive)
                          ? t.heroCtaSubscribe
                          : t.heroCtaPrimary}
                  </button>
                  <button
                    type="button"
                    className="lp-btn-secondary"
                    onClick={() => navigate(`/billing/manage?lang=${lang}`)}
                  >
                    {t.heroCtaManage}
                  </button>
                </>
              )}
            </div>
          </section>

          <section className="lp-section">
            <div className="lp-section-head">
              <span className="lp-eyebrow">{t.valueEyebrow}</span>
              <h2 className="lp-h2">{t.valueTitle}</h2>
            </div>
            <div className="lp-pillars">
              {t.pillars.map((pillar) => (
                <article key={pillar.tag} className="lp-pillar-card">
                  <span className="lp-pillar-tag">{pillar.tag}</span>
                  <h3>{pillar.title}</h3>
                  <p>{pillar.body}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="lp-section" id="plans">
            <div className="lp-section-head">
              <span className="lp-eyebrow">{t.pricingEyebrow}</span>
              <h2 className="lp-h2">{t.pricingTitle}</h2>
            </div>

            <div className="lp-banner lp-banner-warm">{t.pricingDccBanner}</div>

            <div className="lp-plans">
              {(['founding_50', 'standard', 'annual'] as PassTierKey[]).map((tierKey) => {
                const copyPlan = t.plans[tierKey];
                const soldOut =
                  tierKey === 'founding_50' &&
                  foundingRemaining !== null &&
                  foundingRemaining <= 0;
                const selected = selectedTier === tierKey;
                return (
                  <button
                    key={tierKey}
                    type="button"
                    disabled={soldOut}
                    aria-pressed={selected}
                    className={`lp-plan-card${selected ? ' is-selected' : ''}`}
                    onClick={() => {
                      setSelectedTier(tierKey);
                      trialBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }}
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
                      {copyPlan.badge}
                    </span>
                    <span className="lp-plan-name">{copyPlan.name}</span>
                    <span className="lp-plan-price-row">
                      <span className="lp-plan-price">{copyPlan.price}</span>
                      <span className="lp-plan-period">{copyPlan.period}</span>
                    </span>
                    <span className="lp-plan-krw">{copyPlan.krw}</span>
                    <span className="lp-plan-note">{copyPlan.domainNote}</span>
                    {tierKey === 'founding_50' &&
                    foundingRemaining !== null &&
                    foundingCap !== null ? (
                      <span className="lp-plan-slots">
                        {soldOut
                          ? t.foundingFull
                          : t.foundingLeft(foundingRemaining, foundingCap)}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            {offer && !offer.stripeCheckoutReady && !loadingOffer ? (
              <div className="lp-banner lp-banner-warm" style={{ marginTop: 16 }}>
                {t.stripePendingNotice}
              </div>
            ) : null}
          </section>

          <section className="lp-section" ref={trialBoxRef} id="start-trial">
            <div className="lp-card">
              <h2 className="lp-h2" style={{ marginTop: 0 }}>
                {viewer && (viewer.priorTrialUsed || isAlreadyActive)
                  ? t.trialBoxUnavailableTitle
                  : t.trialBoxTitle}
              </h2>
              <p className="lp-lead" style={{ marginBottom: 18 }}>
                {!viewer
                  ? t.trialBoxLoggedOutLead
                  : viewer.canSelfCheckout
                    ? isAlreadyActive
                      ? t.trialBoxAlreadyActiveLead
                      : viewer.priorTrialUsed
                        ? t.trialBoxPriorUsedLead
                        : t.trialBoxAdultLead
                    : isAlreadyActive
                      ? t.trialBoxParentAlreadyActiveLead
                      : viewer.priorTrialUsed
                        ? t.trialBoxParentPriorUsedLead
                        : t.trialBoxParentLead}
              </p>

              {error ? <div className="lp-banner lp-banner-error">{error}</div> : null}
              {trialMessage ? <div className="lp-banner">{trialMessage}</div> : null}

              {parentRequestSent ? (
                <div className="lp-banner">
                  <strong>
                    {viewer?.priorTrialUsed ? t.parentPaidLinkReady : t.parentLinkReady}
                  </strong>
                  <div style={{ marginTop: 6 }}>
                    {parentRequestSent.awaitingAdmin
                      ? t.parentLinkPendingReviewBody
                      : viewer?.priorTrialUsed
                        ? t.parentPaidLinkSentBody(parentRequestSent.emailMasked)
                        : t.parentLinkSentBody(parentRequestSent.emailMasked)}
                  </div>
                </div>
              ) : null}

              {viewer && !viewer.canSelfCheckout ? (
                isAlreadyActive ? (
                  <div className="lp-hero-actions">
                    <button
                      type="button"
                      className="lp-btn-secondary"
                      onClick={() => navigate(`/billing/manage?lang=${lang}`)}
                    >
                      {t.navManage}
                    </button>
                  </div>
                ) : (
                  <form className="lp-form-grid" onSubmit={handleParentRequest}>
                    <div className="lp-field">
                      <label htmlFor="lp-parent-email">{t.labelParentEmail}</label>
                      <input
                        id="lp-parent-email"
                        type="email"
                        required
                        className="lp-input"
                        placeholder={t.placeholderParentEmail}
                        value={parentEmail}
                        onChange={(e) => setParentEmail(e.target.value)}
                      />
                    </div>
                    <div className="lp-field">
                      <label htmlFor="lp-parent-name">{t.labelParentName}</label>
                      <input
                        id="lp-parent-name"
                        type="text"
                        className="lp-input"
                        placeholder={t.placeholderParentName}
                        value={parentName}
                        onChange={(e) => setParentName(e.target.value)}
                      />
                    </div>
                    <div>
                      <button
                        type="submit"
                        className="lp-btn-primary"
                        disabled={submitting || !parentEmail.trim()}
                      >
                        {submitting
                          ? t.btnSending
                          : viewer.priorTrialUsed
                            ? t.btnSendParentPaidLink
                            : t.btnSendParentLink}
                      </button>
                    </div>
                  </form>
                )
              ) : viewer && viewer.canSelfCheckout ? (
                !viewer.priorTrialUsed && !isAlreadyActive ? (
                  <form className="lp-form-grid" onSubmit={handleSelfTrial}>
                    <div className="lp-field">
                      <label htmlFor="lp-self-email">{t.labelSelfEmail}</label>
                      <input
                        id="lp-self-email"
                        type="email"
                        required
                        className="lp-input"
                        placeholder={t.placeholderParentEmail}
                        value={parentEmail}
                        onChange={(e) => setParentEmail(e.target.value)}
                      />
                    </div>
                    <label className="lp-checkbox">
                      <input
                        type="checkbox"
                        checked={consentChecked}
                        onChange={(e) => setConsentChecked(e.target.checked)}
                      />
                      <span>{t.consentCheckbox}</span>
                    </label>
                    <div>
                      <button
                        type="submit"
                        className="lp-btn-primary"
                        disabled={submitting || !consentChecked || !parentEmail.trim()}
                      >
                        {submitting ? t.btnSending : t.btnStartSelfTrial}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="lp-hero-actions">
                    <button
                      type="button"
                      className="lp-btn-secondary"
                      onClick={() => navigate(`/billing/manage?lang=${lang}`)}
                    >
                      {t.navManage}
                    </button>
                  </div>
                )
              ) : (
                <div className="lp-hero-actions">
                  <button
                    type="button"
                    className="lp-btn-primary"
                    onClick={() => navigate(`/lumine-pass/parent?lang=${lang}`)}
                  >
                    {t.parentPageTitle}
                  </button>
                  <button
                    type="button"
                    className="lp-btn-secondary"
                    onClick={() => navigate(`/billing/manage?lang=${lang}`)}
                  >
                    {t.navManage}
                  </button>
                </div>
              )}
            </div>

            {viewer && viewer.canSelfCheckout && !isPaidActive ? (
              <div
                className="lp-card"
                ref={checkoutBoxRef}
                id="usd-checkout"
                style={{ marginTop: 20, scrollMarginTop: 84 }}
              >
                <h2 className="lp-h2" style={{ marginTop: 0 }}>
                  {t.checkoutCardTitle}
                </h2>
                <p className="lp-lead" style={{ marginBottom: 14 }}>
                  {t.checkoutCardLead}
                </p>
                <div className="lp-banner">
                  <strong>
                    {t.checkoutSelectedPlanLabel(
                      t.plans[selectedTier].name,
                      t.plans[selectedTier].price,
                      t.plans[selectedTier].period
                    )}
                  </strong>
                </div>
                {offer && !selectedTierCheckoutReady && !loadingOffer ? (
                  <div className="lp-banner lp-banner-warm">{t.stripePendingNotice}</div>
                ) : null}
                {checkoutError ? (
                  <div className="lp-banner lp-banner-error">{checkoutError}</div>
                ) : null}
                <div className="lp-form-grid">
                  <div className="lp-field">
                    <label htmlFor="lp-checkout-email">{t.labelSelfEmail}</label>
                    <input
                      id="lp-checkout-email"
                      type="email"
                      className="lp-input"
                      placeholder={t.placeholderParentEmail}
                      value={parentEmail}
                      onChange={(e) => setParentEmail(e.target.value)}
                    />
                  </div>
                  <label className="lp-checkbox">
                    <input
                      type="checkbox"
                      checked={checkoutConsentChecked}
                      onChange={(e) => setCheckoutConsentChecked(e.target.checked)}
                    />
                    <span>{t.consentCheckbox}</span>
                  </label>
                  <label className="lp-checkbox">
                    <input
                      type="checkbox"
                      checked={withdrawalChecked}
                      onChange={(e) => setWithdrawalChecked(e.target.checked)}
                    />
                    <span>{t.withdrawalCheckbox}</span>
                  </label>
                  <div>
                    <button
                      type="button"
                      className="lp-btn-primary"
                      disabled={
                        submitting ||
                        !selectedTierCheckoutReady ||
                        !withdrawalChecked ||
                        !checkoutConsentChecked
                      }
                      onClick={() => void handleDirectUsdCheckout()}
                    >
                      {submitting ? t.btnSending : t.btnSubscribeUsd}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          <section className="lp-section">
            <div className="lp-section-head">
              <span className="lp-eyebrow">{t.batteryEyebrow}</span>
              <h2 className="lp-h2">{t.batteryTitle}</h2>
              <p className="lp-lead" style={{ marginBottom: 0 }}>
                {t.batterySub}
              </p>
            </div>
            <div className="lp-table-wrap">
              <table className="lp-table">
                <thead>
                  <tr>
                    {t.batteryHeaders.map((header) => (
                      <th key={header}>{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {t.batteryRows.map((row) => (
                    <tr key={row[0]}>
                      <td data-label={t.batteryHeaders[0]}>{row[0]}</td>
                      <td data-label={t.batteryHeaders[1]}>{row[1]}</td>
                      <td data-label={t.batteryHeaders[2]}>{row[2]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="lp-section">
            <div className="lp-exclusion">
              <h3>{t.arenaExclusionTitle}</h3>
              <p>{t.arenaExclusionBody}</p>
            </div>

            <footer className="lp-footer">
              <div>{t.footerSeller}</div>
              <div>{t.footerLegal}</div>
            </footer>
          </section>
        </main>
      )}

      {gate.status?.via !== 'public' ? (
        <PassBetaBar
          lang={lang}
          via={gate.status?.via || null}
          isLoggedIn={Boolean(gate.userId)}
          loggedOutPreview={gate.simulateLoggedOut || Boolean(gate.status?.loggedOutPreview)}
          cookieActive={Boolean(gate.status?.cookieActive)}
          busy={gate.busy}
          originPreview={originPreview}
          onSelectLang={handleSelectLang}
          onSelectOriginPreview={setOriginPreview}
          onToggleSimulateLoggedOut={() => void gate.toggleSimulateLoggedOut()}
          onClearCookie={() => void gate.clearBetaCookie()}
        />
      ) : null}
    </div>
  );
}
