import { checkoutAnalytics, redirectToCheckout, usePassOffer } from '~/helpers/passAnalytics';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import InvalidPage from '~/components/InvalidPage';
import Loading from '~/components/Loading';
import { isLumineHost, isTwinkleNetworkHost } from '~/constants/siteBrand';
import { useAppContext } from '~/contexts';
import { planPrice, sellableTiers, type OfferPlan } from './planPrice';
import { detectPassLang, PASS_COPY, type PassLang, type PassTierKey } from './copy';
import PassBetaBar from './PassBetaBar';
import PassHeader from './PassHeader';
import { useOffenseBetaGate } from '~/helpers/hooks/useOffenseBetaGate';
import './luminePass.css';

import {
  guardianSessionFromResponse,
  readGuardianSession,
  saveGuardianSession as saveStoredSession,
  type GuardianSession as ManageSession
} from '~/helpers/guardianSession';
import ChargeNotice from './ChargeNotice';

interface ManagedSubscription {
  buyerKind: string;
  userId: number;
  id: number;
  childUsername: string;
  priceTier: string;
  billingInterval: 'month' | 'year';
  status: string;
  trialDaysLeft: number;
  trialEndsAt: number | null;
  firstChargeAt: number | null;
  enrolled: boolean;
  paymentScheduled: boolean;
  currency: 'USD';
  amountCents: number;
  cancelAtPeriodEnd: boolean;
  nextBillingDate: string | null;
  paidCyclesCount: number;
  includedDomainEligible: boolean;
  includedDomainOrderId?: number | null;
  hasStripeCustomer: boolean;
}

function isLocalPreviewHost() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
}

export default function BillingManage({
  onAuthorizedChange
}: { onAuthorizedChange?: (allowed: boolean) => void } = {}) {
  const location = useLocation();
  const navigate = useNavigate();
  const gate = useOffenseBetaGate(onAuthorizedChange, {
    scope: 'guardian'
  });

  const requestLink = useAppContext(
    (v) => v.requestHelpers.requestLuminePassManageLink
  );
  const startSession = useAppContext(
    (v) => v.requestHelpers.startLuminePassManageSession
  );
  const loadSummary = useAppContext(
    (v) => v.requestHelpers.loadLuminePassManageSummary
  );
  const openPortal = useAppContext(
    (v) => v.requestHelpers.openLuminePassBillingPortal
  );
  const startCheckout = useAppContext(
    (v) => v.requestHelpers.startLuminePassCheckout
  );

  const [lang, setLang] = useState<PassLang>(() => detectPassLang(location.search));
  const [session, setSession] = useState<ManageSession | null>(() => readGuardianSession(true));
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [exchanging, setExchanging] = useState(false);
  const [measurementAdultId, setMeasurementAdultId] = useState<number | null>(null);
  const [subs, setSubs] = useState<ManagedSubscription[] | null>(null);
  const [foundingRemaining, setFoundingRemaining] = useState<number | null>(null);
  const [stripeCheckoutReady, setStripeCheckoutReady] = useState<boolean>(false);
  const [error, setError] = useState('');
  const [portalBusyId, setPortalBusyId] = useState(0);
  const [upgradeSubId, setUpgradeSubId] = useState<number | null>(null);
  const [plans, setPlans] = useState<OfferPlan[]>([]);
  const [upgradeTier, setUpgradeTier] = useState<PassTierKey>('founding_50');
  const [upgradeConsent, setUpgradeConsent] = useState(false);
  const [upgradeWithdrawal, setUpgradeWithdrawal] = useState(false);
  const [upgradeBusy, setUpgradeBusy] = useState(false);
  const mountedRef = useRef(true);
  const exchangedTokensRef = useRef<Set<string>>(new Set());
  const exchangeSeq = useRef(0);
  const pendingToken = new URLSearchParams(location.hash.slice(1)).get('token')?.trim();

  const requestedChildId = Number(new URLSearchParams(location.search).get('childUserId'));
  const t = PASS_COPY[lang];
  const isAcademyOrigin =
    !isTwinkleNetworkHost && !isLumineHost && !isLocalPreviewHost();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleSelectLang = useCallback((next: PassLang) => {
    setLang(next);
    try {
      window.localStorage.setItem('twinkle-guardian-lang', next);
    } catch {
      // ignore
    }
  }, []);

  // Redirect off twin-kle.com in effect (never during render) while preserving #token hash!
  useEffect(() => {
    if (!gate.allowed || !isAcademyOrigin) return;
    window.location.replace(
      `https://www.twinkle.network${location.pathname}${location.search}${location.hash}`
    );
  }, [gate.allowed, isAcademyOrigin, location.hash, location.pathname, location.search]);

  // Exchange 1-time #token=... link from email safely:
  // - Track exchanged tokens in a ref so React StrictMode double-invoke or
  //   location.hash stripping NEVER cancels/drops the in-flight exchange or
  //   leaves the parent stuck on <Loading />.
  // - Depend on location.hash so opening a fresh #token=... while already on
  //   /billing/manage exchanges cleanly.
  useEffect(() => {
    if (!gate.allowed || isAcademyOrigin) return;
    const rawToken = pendingToken;
    if (!rawToken || exchangedTokensRef.current.has(rawToken)) return;
    exchangedTokensRef.current.add(rawToken);
    const seq = ++exchangeSeq.current;
    setExchanging(true);
    saveStoredSession(null);
    setSession(null);
    setSubs(null);
    setSentTo('');
    setUpgradeSubId(null);
    setError('');
    navigate(
      { pathname: location.pathname, search: location.search, hash: '' },
      { replace: true }
    );
    startSession({ token: rawToken, simulateLoggedOut: gate.simulateLoggedOut })
      .then((res: any) => {
        if (!mountedRef.current || exchangeSeq.current !== seq) return;
        const next = guardianSessionFromResponse(res);
        saveStoredSession(next);
        setSession(next);
      })
      .catch((err: any) => {
        if (mountedRef.current && exchangeSeq.current === seq) setError(err?.message || 'Sign-in link expired.');
      })
      .finally(() => {
        if (mountedRef.current && exchangeSeq.current === seq) setExchanging(false);
      });
  }, [
    gate.allowed,
    gate.simulateLoggedOut,
    isAcademyOrigin,
    pendingToken,
    location.pathname,
    location.search,
    navigate
  ]);

  // Load canonical subscriptions for verified email session (or owner beta user)
  useEffect(() => {
    if (!gate.allowed || isAcademyOrigin) return;
    if (exchanging || pendingToken || (!session && (!gate.ownerTools || !gate.userId || gate.simulateLoggedOut))) {
      setSubs(null);
      return;
    }
    let cancelled = false;
    loadSummary({
      sessionToken: session?.token,
      simulateLoggedOut: gate.simulateLoggedOut
    })
      .then((res: any) => {
        if (!cancelled) {
          setMeasurementAdultId(res?.measurementAdultId || null);
          const rows: ManagedSubscription[] = Array.isArray(res?.subscriptions) ? res.subscriptions : [];
          setSubs(requestedChildId ? rows.filter((row) => row.userId === requestedChildId) : rows);
          if (typeof res?.foundingRemaining === 'number') {
            setFoundingRemaining(res.foundingRemaining);
          }
          if (Array.isArray(res?.plans)) setPlans(res.plans);
          if (typeof res?.stripeCheckoutReady === 'boolean') {
            setStripeCheckoutReady(res.stripeCheckoutReady);
          }
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setSubs(null);
          if (err?.code === 'manage_session_invalid' || err?.status === 403 || err?.status === 404) {
            saveStoredSession(null);
            setSession(null);
            setSubs(null);
          } else {
            setError(err?.message || 'Failed to load billing summary.');
          }
        }
      });
    return () => {
      cancelled = true;
    };
  }, [gate.allowed, gate.simulateLoggedOut, gate.userId, gate.ownerTools, isAcademyOrigin, exchanging, pendingToken, session, requestedChildId]);

  async function handleSendLink(e: React.FormEvent) {
    e.preventDefault();
    const target = email.trim();
    if (!target || busy) return;
    setBusy(true);
    setSentTo('');
    setError('');
    try {
      await requestLink({
        email: target,
        lang,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      setSentTo(target);
    } catch (err: any) {
      setError(err?.message || 'Could not send sign-in link.');
    } finally {
      setBusy(false);
    }
  }

  async function handleOpenPortal(subId: number) {
    if (!session || portalBusyId) return;
    setPortalBusyId(subId);
    setError('');
    try {
      const res = await openPortal({
        sessionToken: session.token,
        subscriptionId: subId,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      if (res?.url) {
        window.location.assign(res.url);
      }
    } catch (err: any) {
      if (err?.code === 'manage_session_invalid') {
        saveStoredSession(null);
        setSession(null);
        setSubs(null);
      }
      setError(err?.message || 'Could not open Stripe Billing Portal.');
    } finally {
      setPortalBusyId(0);
    }
  }

  async function handleUpgradeCheckout(subId: number) {
    if (
      !session ||
      upgradeBusy ||
      !stripeCheckoutReady ||
      !upgradeConsent ||
      !upgradeWithdrawal
    ) {
      return;
    }
    const sub = subs?.find((s) => s.id === subId);
    if (!sub || sub.enrolled || sub.paymentScheduled) return;
    setUpgradeBusy(true);
    setError('');
    try {
      const res = await startCheckout({
        analytics: await checkoutAnalytics(Boolean(gate.userId && measurementAdultId === gate.userId &&
          subs?.some(s => s.id === subId && (s.buyerKind === 'self' || s.userId !== gate.userId))) && !gate.simulateLoggedOut, lang),
        subscriptionId: subId,
        manageSessionToken: session.token,
        firstChargeAt: sub.firstChargeAt || undefined,
        priceTier: upgradeTier,
        lang,
        withdrawalNoticeAccepted: upgradeWithdrawal,
        consentAccepted: upgradeConsent,
        consentCheckboxText: t.consentCheckbox,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      if (res?.checkoutUrl) {
        redirectToCheckout(res, 'upgrade', gate.audience);
      }
    } catch (err: any) {
      if (err?.code === 'manage_session_invalid') {
        saveStoredSession(null);
        setSession(null);
        setSubs(null);
      }
      setError(
        err?.code === 'academy_waiting'
          ? `${t.branchWaitingTitle}. ${t.branchWaitingBody}`
          : err?.code === 'academy_visits' && lang === 'ko'
          ? '자녀가 트윈클 어학원에 다니는 것으로 보입니다. 재원생에게는 멤버십이 무료로 제공되므로 결제하지 않았습니다. 다니는 지점을 알려 주시면 확인해 드리겠습니다. 이미 퇴원하셨다면 마지막 수업 약 두 달 뒤부터 가입하실 수 있습니다.'
          : err?.message || 'Could not start USD Stripe Checkout.'
      );
    } finally {
      setUpgradeBusy(false);
    }
  }

  const offerRendered = gate.allowed && !gate.checking && !isAcademyOrigin && session && stripeCheckoutReady && upgradeSubId && subs?.some(s => s.id === upgradeSubId) && (upgradeTier !== 'founding_50' || foundingRemaining !== 0);
  usePassOffer(upgradeTier, offerRendered ? planPrice(plans, upgradeTier, lang).dollars : null, gate.audience);

  if (gate.checking) return null;

  if (!gate.allowed) return <InvalidPage />;

  if (isAcademyOrigin) return null;

  return (
    <div className="lp-page" lang={lang}>
      <PassHeader
        lang={lang}
        subLabel={t.brandSub}
        links={[
          {
            key: 'home',
            label: lang === 'ko' ? '학부모 홈' : 'Parent Home',
            onClick: () => navigate(`/parent?lang=${lang}`)
          }
        ]}
        onHome={() => navigate(`/parent?lang=${lang}`)}
        onSelectLang={handleSelectLang}
      />

      <main className="lp-shell-narrow lp-section">
        <div className="lp-card">
          <span className="lp-eyebrow">{t.manageEyebrow}</span>
          <h1 className="lp-h1 lp-h1-sub">
            {t.manageTitle}
          </h1>
          {!session ? <p className="lp-lead">{t.manageSub}</p> : null}

          {error ? <div className="lp-banner lp-banner-error" role="alert">{error}</div> : null}

          {exchanging || pendingToken ? (
            <Loading />
          ) : (
            <div className="lp-form-grid">
              {session ? (
                <div className="lp-session-row">
                  <span className="lp-trust-pill">{session.emailMasked}</span>
                  <button
                    type="button"
                    className="lp-btn-secondary"
                    onClick={() => {
                      saveStoredSession(null);
                      setSession(null);
                      setSubs(null);
                    }}
                  >
                    {t.manageSignOut}
                  </button>
                </div>
              ) : null}

              {session || (subs !== null && subs.length > 0 && gate.userId && !gate.simulateLoggedOut) ? (
                subs === null ? (
                  error ? null : <Loading />
                ) : subs.length === 0 ? (
                  <div className="lp-banner lp-banner-warm">{t.manageNoSubs}</div>
                ) : (
                  <div className="lp-sub-list">
                    {subs.map((sub) => (
                      <article key={sub.id} className="lp-sub-card">
                        <div className="lp-sub-top">
                          <div>
                            <strong>{t.brand} · {sub.childUsername}</strong>
                            <div style={{ fontSize: '1rem', color: 'var(--lp-muted)' }}>
                              {t.tierLabels[sub.priceTier] || sub.priceTier} · $
                              {(sub.amountCents / 100).toFixed(2)} USD /{' '}
                              {t.intervalLabels[sub.billingInterval] || sub.billingInterval}
                            </div>
                          </div>
                          <span
                            className={`lp-status-chip${
                              sub.status === 'past_due' || sub.cancelAtPeriodEnd
                                ? ' is-warn'
                                : sub.status === 'canceled' || sub.status === 'trial_ended'
                                  ? ' is-muted'
                                  : ''
                            }`}
                          >
                            {sub.cancelAtPeriodEnd
                              ? lang === 'ko'
                                ? '해지 예정'
                                : 'Cancels at period end'
                              : t.statusLabels[sub.status] || sub.status}
                          </span>
                        </div>

                        <div className="lp-meta-grid">
                          <div className="lp-meta-item">
                            <span>
                              {sub.cancelAtPeriodEnd
                                ? lang === 'ko'
                                  ? '구독 종료 예정일 (자동 갱신 없음)'
                                  : "Ends on (won't renew)"
                                : lang === 'ko'
                                  ? '무료 체험 / 갱신'
                                  : 'Trial / Renewal'}
                            </span>
                            <b>
                              {sub.status === 'trial_active' && !sub.paymentScheduled
                                ? t.activePassTrialLeft(sub.trialDaysLeft)
                                : sub.nextBillingDate || '—'}
                            </b>
                          </div>
                          <div className="lp-meta-item">
                            <span>{lang === 'ko' ? '포함 맞춤 도메인' : 'Included Domain'}</span>
                            <b>
                              {sub.includedDomainOrderId
                                ? lang === 'ko'
                                  ? '사용함'
                                  : 'Used'
                                : sub.includedDomainEligible
                                ? sub.buyerKind === 'self'
                                  ? lang === 'ko'
                                    ? '.app 또는 .com 1개, 첫 1년 무료. 앱의 주소 화면에서 고르실 수 있습니다.'
                                    : 'One .app or .com, free for its first year. Pick it on your app’s address page.'
                                  : lang === 'ko'
                                  ? '.app 또는 .com 1개, 첫 1년 무료. 자녀가 앱의 주소 화면에서 고르면 이메일로 확인을 요청드립니다.'
                                  : 'One .app or .com, free for its first year. Your child picks it on their app’s address page, and we email you to approve.'
                                : lang === 'ko'
                                  ? '2개월차 갱신 시 제공'
                                  : 'Unlocks in month 2'}
                            </b>
                          </div>
                        </div>

                        {sub.enrolled ? (
                          <div className="lp-banner">
                            {lang === 'ko'
                              ? '트윈클 어학원 재원생에게는 무료로 제공됩니다.'
                              : 'Your Twinkle Academy enrollment includes free access.'}
                          </div>
                        ) : null}
                        {sub.firstChargeAt && !sub.enrolled && upgradeSubId !== sub.id ? (
                          <ChargeNotice lang={lang} subscription={sub} />
                        ) : null}
                        {session &&
                        sub.hasStripeCustomer &&
                        (sub.paymentScheduled || sub.status === 'active' || sub.status === 'past_due') ? (
                          <div>
                            <button
                              type="button"
                              className="lp-btn-primary"
                              disabled={portalBusyId === sub.id}
                              onClick={() => void handleOpenPortal(sub.id)}
                            >
                              {portalBusyId === sub.id ? t.btnSending : t.manageOpenPortalBtn}
                            </button>
                          </div>
                        ) : (
                          <>
                            {sub.status === 'trial_active' && !sub.paymentScheduled && !sub.enrolled ? (
                              <div className="lp-banner" style={{ margin: 0 }}>
                                {t.manageTrialNoCardNote}
                              </div>
                            ) : null}
                            {session && !sub.enrolled && !sub.paymentScheduled &&
                            (sub.status === 'trial_active' ||
                              sub.status === 'trial_ended' ||
                              sub.status === 'checkout' ||
                              sub.status === 'expired' ||
                              sub.status === 'canceled' ||
                              sub.status === 'refunded') ? (
                              upgradeSubId === sub.id ? (
                                <div className="lp-form-grid" style={{ marginTop: 10 }}>
                                  <div className="lp-banner" style={{ margin: 0 }}>
                                    {t.pricingDccBanner}
                                  </div>
                                  <div className="lp-plans" style={{ gridTemplateColumns: '1fr' }}>
                                    {sellableTiers(plans, foundingRemaining).map(
                                      (tierKey) => {
                                        const p = t.plans[tierKey];
                                        const cost = planPrice(plans, tierKey, lang);
                                        const soldOut =
                                          tierKey === 'founding_50' &&
                                          foundingRemaining !== null &&
                                          foundingRemaining <= 0;
                                        return (
                                          <button
                                            key={tierKey}
                                            type="button"
                                            disabled={soldOut}
                                            aria-pressed={upgradeTier === tierKey}
                                            className={`lp-plan-card${
                                              upgradeTier === tierKey ? ' is-selected' : ''
                                            }`}
                                            onClick={() => setUpgradeTier(tierKey)}
                                          >
                                            <span className="lp-plan-name">{p.name}</span>
                                            <span className="lp-plan-price-row">
                                              <span className="lp-plan-price">{cost.price}</span>
                                              <span className="lp-plan-period">{p.period}</span>
                                            </span>
                                            <span className="lp-plan-krw">{cost.fine}</span>
                                            {tierKey === 'founding_50' && cost.price ? (
                                              <span className="lp-plan-note">
                                                {t.foundingKeep(cost.price, planPrice(plans, 'standard', lang).price)}
                                              </span>
                                            ) : null}
                                            <span className="lp-plan-note">{p.domainNote}</span>
                                            {tierKey === 'founding_50' &&
                                            foundingRemaining !== null ? (
                                              <span className="lp-plan-slots">
                                                {soldOut
                                                  ? t.foundingFull
                                                  : t.foundingLeft(foundingRemaining, 50)}
                                              </span>
                                            ) : null}
                                          </button>
                                        );
                                      }
                                    )}
                                  </div>
                                  {sub.firstChargeAt ? (
                                    <ChargeNotice lang={lang} subscription={sub} />
                                  ) : null}
                                  {!stripeCheckoutReady ? (
                                    <div className="lp-banner lp-banner-warm" style={{ margin: 0 }}>
                                      {t.stripePendingNotice}
                                    </div>
                                  ) : null}
                                  <label className="lp-checkbox">
                                    <input
                                      type="checkbox"
                                      checked={upgradeConsent}
                                      onChange={(e) => setUpgradeConsent(e.target.checked)}
                                    />
                                    <span>{t.consentCheckbox}</span>
                                  </label>
                                  <label className="lp-checkbox">
                                    <input
                                      type="checkbox"
                                      checked={upgradeWithdrawal}
                                      onChange={(e) => setUpgradeWithdrawal(e.target.checked)}
                                    />
                                    <span>{t.withdrawalCheckbox}</span>
                                  </label>
                                  <div className="lp-hero-actions">
                                    <button
                                      type="button"
                                      className="lp-btn-primary"
                                      disabled={
                                        upgradeBusy ||
                                        !stripeCheckoutReady ||
                                        !upgradeConsent ||
                                        !upgradeWithdrawal
                                      }
                                      onClick={() => void handleUpgradeCheckout(sub.id)}
                                    >
                                      {upgradeBusy ? t.btnSending : t.btnSubscribeUsd}
                                    </button>
                                    <button
                                      type="button"
                                      className="lp-btn-secondary"
                                      onClick={() => setUpgradeSubId(null)}
                                    >
                                      {lang === 'ko' ? '닫기' : 'Close'}
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="lp-hero-actions" style={{ marginTop: 8 }}>
                                  <button
                                    type="button"
                                    className="lp-btn-primary"
                                    onClick={() => {
                                      const preferred: PassTierKey =
                                        sub.priceTier === 'founding_50' ||
                                        sub.priceTier === 'standard' ||
                                        sub.priceTier === 'annual'
                                          ? sub.priceTier
                                          : 'founding_50';
                                      const offered = sellableTiers(plans, foundingRemaining);
                                      setUpgradeSubId(sub.id);
                                      setUpgradeTier(
                                        offered.includes(preferred) ? preferred : offered[0]
                                      );
                                      setUpgradeConsent(false);
                                      setUpgradeWithdrawal(false);
                                    }}
                                  >
                                    {t.heroCtaSubscribe}
                                  </button>
                                  {sub.hasStripeCustomer ? (
                                    <button
                                      type="button"
                                      className="lp-btn-secondary"
                                      disabled={portalBusyId === sub.id}
                                      onClick={() => void handleOpenPortal(sub.id)}
                                    >
                                      {portalBusyId === sub.id
                                        ? t.btnSending
                                        : t.manageOpenPortalBtn}
                                    </button>
                                  ) : null}
                                </div>
                              )
                            ) : null}
                          </>
                        )}
                      </article>
                    ))}
                  </div>
                )
              ) : null}

              {/* Always allow 1-time email sign-in when no verified billing email session exists,
                  so signed-in adults or parents on a child's browser can always authenticate for 1-click Stripe portal. */}
              {!session ? (
                <form className="lp-form-grid" onSubmit={handleSendLink}>
                  {sentTo ? (
                    <div className="lp-banner">{t.manageLinkSent(sentTo)}</div>
                  ) : null}
                  <div className="lp-field">
                    <label htmlFor="lp-manage-email">{t.manageEmailLabel}</label>
                    <input
                      id="lp-manage-email"
                      type="email"
                      required
                      className="lp-input"
                      placeholder={t.placeholderParentEmail}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="lp-hero-actions">
                    <button
                      type="submit"
                      className="lp-btn-primary"
                      disabled={busy || !email.trim()}
                    >
                      {busy ? t.btnSending : t.manageSendLinkBtn}
                    </button>
                    <button
                      type="button"
                      className="lp-btn-secondary"
                      onClick={() => navigate(`/domains/manage?lang=${lang}`)}
                    >
                      {t.manageDomainLink}
                    </button>
                  </div>
                </form>
              ) : (
                <div>
                  <button
                    type="button"
                    className="lp-btn-secondary"
                    onClick={() => navigate(`/domains/manage?lang=${lang}`)}
                  >
                    {t.manageDomainLink}
                  </button>
                </div>
              )}
            </div>
          )}

          <footer className="lp-footer">
            <div>{t.footerSeller}</div>
            <div>{t.footerLegal}</div>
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
