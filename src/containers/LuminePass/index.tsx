import { trackEvent } from '~/helpers/analytics';
import { checkoutAnalytics, redirectToCheckout, usePassOffer } from '~/helpers/passAnalytics';
import { withCampaign } from '~/helpers/analyticsCampaign';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import InvalidPage from '~/components/InvalidPage';
import LumineCliSetupModal from '~/components/LumineCliHighlight/SetupModal';
import { LUMINE_MCP_CONNECTIONS_PATH } from '~/components/LumineCliHighlight/commands';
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
import PassFooter from './PassFooter';
import PassHeader from './PassHeader';
import {
  AcademyIcon,
  CheckIcon,
  ConnectLinkIcon,
  GrowthPentagon,
  InfoIcon,
  LockIcon,
  MembershipBadgeIcon,
  MentorIcon,
  NoCardIcon,
  PillarDomainArt,
  PillarNotesArt,
  PillarPlayArt,
  PillarPrivacyArt,
  PlayIcon,
  PlusIcon,
  ShieldIcon,
  SkyDashCover,
  SparkIcon,
  StarIcon,
  SwitchIcon,
  TickIcon
} from './passVisuals';
import { useOffenseBetaGate } from '~/helpers/hooks/useOffenseBetaGate';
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
  const [openFaq, setOpenFaq] = useState<number[]>([]);
  const [byoModalOpen, setByoModalOpen] = useState(false);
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
        const foundingSpec = Array.isArray(data.plans)
          ? data.plans.find((p: { tier?: string }) => p?.tier === 'founding_50')
          : null;
        const foundingUnavailable = Boolean(
          foundingSpec && (!foundingSpec.available || !foundingSpec.stripePriceConfigured)
        );
        if (Number(data.foundingRemaining) <= 0 || foundingUnavailable) {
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

  const audience = gate.audience;
  const plan = offer?.plans.find(p => p.tier === selectedTier && p.available);
  usePassOffer(selectedTier, gate.allowed && !gate.checking && !isAcademyWall && plan ? plan.amountCents / 100 : null, audience);

  async function handleAcademyHandoff() {
    const targetPath = withCampaign(`/lumine-pass?lang=${lang}`);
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
        trackEvent('pass_parent_request', {tier: selectedTier, audience});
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
        if (res.idempotent === false) trackEvent('pass_trial_start', {tier: res.subscription.priceTier, audience: gate.audience});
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
        analytics: await checkoutAnalytics(Boolean(offer?.viewer?.canSelfCheckout && gate.userId === offer.viewer.userId) && !gate.simulateLoggedOut, lang),
        priceTier: selectedTier,
        payerEmail: parentEmail.trim() || undefined,
        lang,
        withdrawalNoticeAccepted: withdrawalChecked,
        consentAccepted: checkoutConsentChecked,
        consentCheckboxText: t.consentCheckbox,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      if (res?.checkoutUrl) {
        redirectToCheckout(res, 'self', gate.audience);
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
  const selectedPlanSpec = offer?.plans?.find((p) => p.tier === selectedTier) || null;
  const selectedTierCheckoutReady = Boolean(
    offer?.stripeCheckoutReady &&
      (!selectedPlanSpec ||
        (selectedPlanSpec.available && selectedPlanSpec.stripePriceConfigured))
  );

  const foundingSoldOut = foundingRemaining !== null && foundingRemaining <= 0;
  const billingPeriod: 'month' | 'year' = selectedTier === 'annual' ? 'year' : 'month';
  const displayPlan = t.plans[selectedTier];

  // One canonical primary action shared by the hero, the membership card and
  // the closing card, so every "start" button routes the same way.
  const primaryGoesToManage = Boolean(
    isPaidActive || (viewer && !viewer.canSelfCheckout && isAlreadyActive)
  );
  const primaryCtaLabel = primaryGoesToManage
    ? t.navManage
    : viewer && !viewer.canSelfCheckout && viewer.priorTrialUsed
      ? t.btnSendParentPaidLink
      : viewer && viewer.canSelfCheckout && (viewer.priorTrialUsed || isAlreadyActive)
        ? t.heroCtaSubscribe
        : t.heroCtaPrimary;
  const primaryCtaIsTrial = primaryCtaLabel === t.heroCtaPrimary;

  function handlePrimaryCta() {
    if (primaryGoesToManage) {
      navigate(`/billing/manage?lang=${lang}`);
      return;
    }
    const target =
      viewer && viewer.canSelfCheckout && (viewer.priorTrialUsed || isAlreadyActive)
        ? checkoutBoxRef.current || trialBoxRef.current
        : trialBoxRef.current;
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function scrollToSection(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function selectBillingPeriod(period: 'month' | 'year') {
    if (period === 'year') {
      setSelectedTier('annual');
    } else {
      // Founding price while it is genuinely purchasable; otherwise the $29 plan.
      const foundingSpec = offer?.plans?.find((p) => p.tier === 'founding_50') || null;
      const foundingUnavailable = Boolean(
        foundingSpec && (!foundingSpec.available || !foundingSpec.stripePriceConfigured)
      );
      setSelectedTier(foundingSoldOut || foundingUnavailable ? 'standard' : 'founding_50');
    }
  }

  function renderPrimaryLabel() {
    return primaryCtaIsTrial ? (
      <span>
        {primaryCtaLabel} <small>{t.heroCtaPrimaryNote}</small>
      </span>
    ) : (
      <span>{primaryCtaLabel}</span>
    );
  }

  const headerLinks = isAcademyWall
    ? []
    : [
        { key: 'plans', label: t.navPlans, onClick: () => scrollToSection('plans') },
        { key: 'included', label: t.navIncluded, onClick: () => scrollToSection('included') },
        { key: 'faq', label: t.navFaq, onClick: () => scrollToSection('faq') }
      ];

  return (
    <div className="lp-page" lang={lang}>
      <PassHeader
        lang={lang}
        subLabel={t.brandSub}
        links={headerLinks}
        onHome={() => {
          navigate(`/lumine-pass?lang=${lang}`);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          document.getElementById('App')?.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectLang={handleSelectLang}
      />

      {isAcademyWall ? (
        <main className="lp-shell-narrow lp-section">
          <div className="lp-card">
            <span className="lp-eyebrow">{t.academyWallEyebrow}</span>
            <h1 className="lp-h1 lp-h1-sub">{t.academyWallTitle}</h1>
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
        <main>
          {/* Hero */}
          <section className="lp-hero">
            <div className="lp-shell lp-hero-grid">
              <div className="lp-hero-left">
                <div className="lp-kicker">
                  <span className="lp-kicker-badge">
                    <MembershipBadgeIcon />
                  </span>
                  <span>{t.heroEyebrow}</span>
                </div>
                <h1 className="lp-h1">
                  {t.heroTitleParts.map((part, index) => (
                    <span
                      key={index}
                      className={
                        part.tone === 'blue'
                          ? 'lp-hl-blue'
                          : part.tone === 'green'
                            ? 'lp-hl-green'
                            : undefined
                      }
                    >
                      {part.text}
                    </span>
                  ))}
                </h1>
                <p className="lp-hero-sub">{t.heroSub}</p>

                {viewer?.isGrandfathered ? (
                  <div className="lp-banner">{t.grandfatheredNote}</div>
                ) : null}

                {activeSub && isAlreadyActive ? (
                  <div className="lp-banner">
                    <strong>{t.activePassBannerTitle(activeSub.status)}</strong>
                    <div>
                      {activeSub.status === 'trial_active'
                        ? t.activePassTrialLeft(activeSub.trialDaysLeft)
                        : t.tierLabels[activeSub.priceTier] || activeSub.priceTier}
                    </div>
                  </div>
                ) : null}

                <div className="lp-cta-row">
                  <button type="button" className="lp-btn-primary lp-btn-lg" onClick={handlePrimaryCta}>
                    {primaryCtaIsTrial ? <StarIcon /> : null}
                    {renderPrimaryLabel()}
                  </button>
                  {!isPaidActive ? (
                    <button
                      type="button"
                      className="lp-btn-secondary lp-btn-lg"
                      onClick={() => navigate(`/billing/manage?lang=${lang}`)}
                    >
                      {t.heroCtaManage}
                    </button>
                  ) : null}
                </div>

                <div className="lp-trustbar">
                  <span>
                    <NoCardIcon />
                    {t.trustNoCard}
                  </span>
                  <i className="lp-trust-dot" aria-hidden="true" />
                  <span>
                    <TickIcon />
                    {t.trustNoAutoCharge}
                  </span>
                  <i className="lp-trust-dot" aria-hidden="true" />
                  <span>
                    <LockIcon />
                    {t.trustPrivacy}
                  </span>
                </div>
              </div>

              <div className="lp-hero-right">
                <div className="lp-card lp-peek" aria-label={t.peekTitle}>
                  <div className="lp-peek-head">
                    <b>
                      <i className="lp-live" aria-hidden="true" />
                      {t.peekTitle}
                    </b>
                    <span className="lp-tag">{t.peekSample}</span>
                  </div>
                  <div className="lp-peek-game">
                    <div className="lp-peek-cover">
                      <SkyDashCover />
                      <span className="lp-bubble">
                        {t.peekBubble}
                        <small>{t.peekBubbleBy}</small>
                      </span>
                    </div>
                    <div className="lp-peek-info">
                      <div>
                        <h3>SkyDash Adventure</h3>
                        <span className="lp-peek-domain">skydash.app</span>
                      </div>
                      <div className="lp-peers">
                        <span className="lp-avatars" aria-hidden="true">
                          <i style={{ background: '#418ceb' }}>J</i>
                          <i style={{ background: '#ff8c00' }}>M</i>
                          <i style={{ background: '#28b62c' }}>S</i>
                          <i style={{ background: '#ffcb32', color: '#422006' }}>H</i>
                        </span>
                        <span>
                          <b>38</b> {t.peekPeers}
                        </span>
                      </div>
                      <span className="lp-peek-play" aria-hidden="true">
                        <PlayIcon />
                        {t.peekPlay}
                      </span>
                    </div>
                  </div>
                  <div className="lp-peek-row">
                    <div className="lp-note">
                      <div className="lp-note-by">
                        <span className="lp-note-av" aria-hidden="true">
                          <MentorIcon />
                        </span>
                        <div>
                          <b>{t.peekNoteTitle}</b>
                          <span>{t.peekNoteBy}</span>
                        </div>
                      </div>
                      <p>{t.peekNote}</p>
                      <div className="lp-dq">
                        <div className="lp-dq-label">{t.peekQuestionLabel}</div>
                        <div className="lp-dq-text">{t.peekQuestion}</div>
                      </div>
                    </div>
                    <div className="lp-penta">
                      <span className="lp-penta-title">{t.peekPentaTitle}</span>
                      <span className="lp-penta-sub">{t.peekPentaSub}</span>
                      <GrowthPentagon axes={t.pentaAxes} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Membership paths */}
          <section className="lp-section" id="plans">
            <div className="lp-shell">
              <div className="lp-section-head">
                <div>
                  <span className="lp-eyebrow">{t.plansEyebrow}</span>
                  <h2 className="lp-h2">{t.plansTitle}</h2>
                </div>
                <p>{t.plansSub}</p>
              </div>

              <div className="lp-paths">
                <article className="lp-card lp-path">
                  <div className="lp-path-top">
                    <span className="lp-path-ico is-blue" aria-hidden="true">
                      <AcademyIcon />
                    </span>
                    <div>
                      <h3>{t.academyPlanTitle}</h3>
                      <span className="lp-path-who">{t.academyPlanWho}</span>
                    </div>
                  </div>
                  <div className="lp-price">
                    <b>{t.academyPlanPrice}</b>
                    <span className="lp-tag is-blue">{t.academyPlanFree}</span>
                  </div>
                  <p className="lp-path-desc">{t.academyPlanDesc}</p>
                  <ul className="lp-checks">
                    <li>
                      <CheckIcon tone="blue" />
                      <span>{t.featureCommunity}</span>
                    </li>
                    <li>
                      <CheckIcon tone="blue" />
                      <span>{t.featureStudio}</span>
                    </li>
                    <li>
                      <CheckIcon tone="blue" />
                      <span>{t.featureHome}</span>
                    </li>
                    <li>
                      <CheckIcon tone="blue" />
                      <span>{t.featureNotes}</span>
                    </li>
                  </ul>
                  <div className="lp-path-foot">
                    <button
                      type="button"
                      className="lp-btn-secondary"
                      onClick={() => navigate(`/term-pass?lang=${lang}`)}
                    >
                      {t.academyPlanCta}
                    </button>
                    <div className="lp-footnote">
                      <InfoIcon />
                      <span>{t.academyPlanFoot}</span>
                    </div>
                  </div>
                </article>

                <article className="lp-card lp-path is-featured">
                  <div className="lp-path-top">
                    <span className="lp-path-ico is-gold" aria-hidden="true">
                      <SparkIcon />
                    </span>
                    <div>
                      <h3>{t.memberPlanTitle}</h3>
                      <span className="lp-path-who">{t.memberPlanWho}</span>
                    </div>
                  </div>
                  <div className="lp-billing">
                    <div className="lp-price">
                      <b>{displayPlan.price}</b>
                      <span>{displayPlan.period}</span>
                      {selectedTier === 'founding_50' ? (
                        <span className="lp-tag is-gold">
                          {foundingRemaining !== null
                            ? t.foundingTag(foundingRemaining)
                            : displayPlan.badge}
                        </span>
                      ) : selectedTier === 'annual' ? (
                        <span className="lp-tag is-gold">{t.yearlySaveTag}</span>
                      ) : null}
                    </div>
                    <div className="lp-seg" role="group" aria-label={t.billingAria}>
                      <button
                        type="button"
                        aria-pressed={billingPeriod === 'month'}
                        onClick={() => selectBillingPeriod('month')}
                      >
                        {t.billingMonthly}
                      </button>
                      <button
                        type="button"
                        aria-pressed={billingPeriod === 'year'}
                        onClick={() => selectBillingPeriod('year')}
                      >
                        {t.billingYearly}
                      </button>
                    </div>
                  </div>
                  <p className="lp-price-fine">
                    {displayPlan.krw} · {displayPlan.domainNote}
                  </p>
                  <p className="lp-path-desc">{t.memberPlanDesc}</p>
                  <ul className="lp-checks">
                    <li>
                      <CheckIcon />
                      <span>{t.featureCommunity}</span>
                    </li>
                    <li>
                      <CheckIcon />
                      <span>{t.featureStudio}</span>
                    </li>
                    <li>
                      <CheckIcon />
                      <span>{t.featureDomain}</span>
                    </li>
                    <li>
                      <CheckIcon />
                      <span>{t.featureHome}</span>
                    </li>
                    <li>
                      <CheckIcon />
                      <span>{t.featureNotes}</span>
                    </li>
                    <li>
                      <CheckIcon />
                      <span>{t.featureKeep}</span>
                    </li>
                  </ul>
                  <div className="lp-path-foot">
                    <button
                      type="button"
                      className="lp-btn-primary lp-btn-block"
                      onClick={handlePrimaryCta}
                    >
                      {renderPrimaryLabel()}
                    </button>
                    <div className="lp-trialline">
                      <TickIcon color="#1f8f23" size={14} />
                      <span>{t.memberPlanTrialLine}</span>
                    </div>
                    {offer && !offer.stripeCheckoutReady && !loadingOffer ? (
                      <div className="lp-banner lp-banner-warm">{t.stripePendingNotice}</div>
                    ) : null}
                    <div className="lp-footnote">
                      <InfoIcon />
                      <span>{t.memberPlanArenaFoot}</span>
                    </div>
                  </div>
                </article>
              </div>

              <div className="lp-switchline">
                <span className="lp-switch-ico" aria-hidden="true">
                  <SwitchIcon />
                </span>
                <div>
                  <b>{t.switchTitle}</b>
                  <span>{t.switchBody}</span>
                </div>
              </div>

              <article
                className="lp-card lp-byo"
                aria-label={t.byoTitle}
                data-testid="lumine-pass-byo-callout"
              >
                <span className="lp-byo-ico" aria-hidden="true">
                  <ConnectLinkIcon />
                </span>
                <div className="lp-byo-body">
                  <div className="lp-byo-tags">
                    <span className="lp-tag is-green">{t.byoFreeTag}</span>
                    <span className="lp-tag is-blue">{t.byoModeTag}</span>
                  </div>
                  <h3>{t.byoTitle}</h3>
                  <p>{t.byoBody}</p>
                </div>
                <div className="lp-byo-actions">
                  <button
                    type="button"
                    className="lp-btn-blue"
                    onClick={() => setByoModalOpen(true)}
                  >
                    {t.byoCtaSetup}
                  </button>
                  <a
                    href={LUMINE_MCP_CONNECTIONS_PATH}
                    className="lp-btn-secondary"
                    onClick={(event) => {
                      if (
                        event.metaKey ||
                        event.ctrlKey ||
                        event.shiftKey ||
                        event.altKey ||
                        event.button !== 0
                      ) {
                        return;
                      }
                      event.preventDefault();
                      navigate(LUMINE_MCP_CONNECTIONS_PATH);
                    }}
                  >
                    {t.byoCtaManage}
                  </a>
                </div>
              </article>
            </div>
          </section>

          {/* Start: trial / parent approval / checkout (canonical server flows) */}
          <section className="lp-section" ref={trialBoxRef} id="start-trial">
            <div className="lp-shell lp-start-grid">
              <div className="lp-card">
                <span className="lp-eyebrow">{t.trialEyebrow}</span>
                <h2 className="lp-h2 lp-h2-card">
                  {viewer && (viewer.priorTrialUsed || isAlreadyActive)
                    ? t.trialBoxUnavailableTitle
                    : t.trialBoxTitle}
                </h2>
                <p className="lp-lead">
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
                    <div>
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
                <div className="lp-card" ref={checkoutBoxRef} id="usd-checkout">
                  <h2 className="lp-h2 lp-h2-card">{t.checkoutCardTitle}</h2>
                  <p className="lp-lead">{t.checkoutCardLead}</p>
                  <div className="lp-banner">
                    <strong>
                      {t.checkoutSelectedPlanLabel(
                        t.plans[selectedTier].name,
                        t.plans[selectedTier].price,
                        t.plans[selectedTier].period
                      )}
                    </strong>
                    <div>{t.pricingDccBanner}</div>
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
            </div>
          </section>

          {/* What's included */}
          <section className="lp-section" id="included">
            <div className="lp-shell">
              <div className="lp-section-head">
                <div>
                  <span className="lp-eyebrow">{t.pillarsEyebrow}</span>
                  <h2 className="lp-h2">{t.pillarsTitle}</h2>
                </div>
                <p>{t.pillarsSub}</p>
              </div>
              <div className="lp-pillars">
                <article className="lp-card lp-pillar">
                  <div className="lp-pillar-art">
                    <PillarPlayArt />
                  </div>
                  <div className="lp-pillar-body">
                    <h3>{t.pillarPlayTitle}</h3>
                    <p>{t.pillarPlayBody}</p>
                  </div>
                </article>
                <article className="lp-card lp-pillar">
                  <div className="lp-pillar-art">
                    <PillarNotesArt />
                  </div>
                  <div className="lp-pillar-body">
                    <h3>{t.pillarNotesTitle}</h3>
                    <p>{t.pillarNotesBody}</p>
                  </div>
                </article>
                <article className="lp-card lp-pillar">
                  <div className="lp-pillar-art">
                    <PillarPrivacyArt
                      youLabel={t.pillarPrivacyYou}
                      privateLabel={t.pillarPrivacyPrivate}
                    />
                  </div>
                  <div className="lp-pillar-body">
                    <h3>{t.pillarPrivacyTitle}</h3>
                    <p>{t.pillarPrivacyBody}</p>
                  </div>
                </article>
                <article className="lp-card lp-pillar">
                  <div className="lp-pillar-art">
                    <PillarDomainArt />
                  </div>
                  <div className="lp-pillar-body">
                    <h3>{t.pillarDomainTitle}</h3>
                    <p>{t.pillarDomainBody}</p>
                  </div>
                </article>
              </div>
            </div>
          </section>

          {/* Stewardship */}
          <section className="lp-section lp-section-tight">
            <div className="lp-shell">
              <div className="lp-card lp-steward">
                <span className="lp-steward-ico" aria-hidden="true">
                  <ShieldIcon />
                </span>
                <div>
                  <h2>{t.stewardTitle}</h2>
                  <p>
                    {t.stewardLead}
                    <b>{t.stewardStrong}</b>
                    {t.stewardTail}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* FAQ */}
          <section className="lp-section" id="faq">
            <div className="lp-shell lp-faq-grid">
              <div className="lp-faq-aside">
                <span className="lp-eyebrow">{t.faqEyebrow}</span>
                <h2 className="lp-h2">{t.faqTitle}</h2>
                <p>{t.faqSub}</p>
              </div>
              <div className="lp-card lp-faq">
                {t.faq.map((item, index) => {
                  const open = openFaq.includes(index);
                  return (
                    <div key={item.q} className={`lp-qa${open ? ' is-open' : ''}`}>
                      <button
                        type="button"
                        id={`lp-faq-q${index}`}
                        aria-expanded={open}
                        aria-controls={`lp-faq-a${index}`}
                        onClick={() =>
                          setOpenFaq((prev) =>
                            prev.includes(index)
                              ? prev.filter((i) => i !== index)
                              : [...prev, index]
                          )
                        }
                      >
                        <span>{item.q}</span>
                        <span className="lp-qa-pm" aria-hidden="true">
                          <PlusIcon />
                        </span>
                      </button>
                      <div
                        className="lp-qa-ans"
                        id={`lp-faq-a${index}`}
                        role="region"
                        aria-labelledby={`lp-faq-q${index}`}
                      >
                        <div>
                          <p>{item.a}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Closing CTA + footer */}
          <section className="lp-section lp-section-tight">
            <div className="lp-shell">
              <div className="lp-card lp-endcta">
                <div>
                  <h2>{t.endTitle}</h2>
                  <p>{t.endSub}</p>
                </div>
                <div className="lp-endcta-acts">
                  <button type="button" className="lp-btn-primary" onClick={handlePrimaryCta}>
                    {primaryCtaIsTrial ? t.endCta : primaryCtaLabel}
                  </button>
                  <button
                    type="button"
                    className="lp-btn-secondary"
                    onClick={() => navigate(`/showcase?lang=${lang}`)}
                  >
                    {t.endShowcase}
                  </button>
                </div>
              </div>
              <PassFooter t={t} />
            </div>
          </section>
        </main>
      )}

      {byoModalOpen ? (
        <LumineCliSetupModal
          lang={lang}
          onHide={() => setByoModalOpen(false)}
        />
      ) : null}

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
