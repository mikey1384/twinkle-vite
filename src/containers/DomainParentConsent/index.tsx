import React, { useEffect, useRef, useState } from 'react';
import { CheckoutSurface, Notice } from '~/components/Build/AppAddress/checkout/ui';
import { useLocation } from 'react-router-dom';
import { useAppContext } from '~/contexts';
import { PARENT_TEXT } from '~/components/Build/AppAddress/text';
import { usd } from '~/components/Build/AppAddress/checkout/model';
import ParentConsentView, {
  ParentLangToggle,
  ParentNotMyChildConfirmView,
  ParentStateView,
  type ParentLangMode,
  type ParentOrderView,
  type RegistrantInput
} from './ParentConsentView';

// /domain/parent#token=… : a parent approves (or declines) their child's
// domain purchase and pays (Stripe Checkout). No account needed; opening the
// page changes nothing, only a button does (mail scanners open links).
// Korean for a Korean browser, both languages when unknown, the 한국어 /
// English switch remembered on this device (the guardian page's pattern).
// The token lives in the #fragment and goes to the API in request bodies
// only, so it never appears in a URL log or a Referer. The page shows the
// order's real state and keeps it fresh while payment or setup is running.
// said in the page's language, whichever is showing
const INCLUDED_GONE = 'included_unavailable';
const LANG_KEY = 'twinkle-guardian-lang';

function initialMode(param: string | null): ParentLangMode {
  if (param === 'ko' || param === 'en') return param;
  try {
    const saved = window.localStorage.getItem(LANG_KEY);
    if (saved === 'ko' || saved === 'en') return saved;
  } catch {
    // fall through
  }
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  if (languages.some((value) => /^ko\b/i.test(String(value || '')))) return 'ko';
  if (languages.some((value) => /^en\b/i.test(String(value || '')))) return 'en';
  return 'both';
}

export default function DomainParentConsent() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const hashParams = new URLSearchParams(String(location.hash || '').replace(/^#/, ''));
  const token = hashParams.get('token') || '';
  const initialNotMyChild = params.get('notMyChild') === '1' || hashParams.get('notMyChild') === '1';
  const loadDomainParentOrder = useAppContext((v) => v.requestHelpers.loadDomainParentOrder);
  const decideDomainParentOrder = useAppContext((v) => v.requestHelpers.decideDomainParentOrder);
  const reportDomainParentNotMyChild = useAppContext((v) => v.requestHelpers.reportDomainParentNotMyChild);
  const resumeDomainParentCheckout = useAppContext((v) => v.requestHelpers.resumeDomainParentCheckout);
  const [resume, setResume] = useState<{ state: '' | 'opening' | 'failed'; changed: { oldPriceCents: number; priceCents: number } | null; unavailable: boolean }>({
    state: '',
    changed: null,
    unavailable: false
  });
  const [mode, setMode] = useState<ParentLangMode>(() => initialMode(params.get('lang')));
  const [order, setOrder] = useState<ParentOrderView | null>(null);
  const [done, setDone] = useState<'' | 'approved' | 'declined' | 'not_my_child'>('');
  const [confirmingNotMyChild, setConfirmingNotMyChild] = useState(initialNotMyChild);
  const [submitting, setSubmitting] = useState<'' | 'approve' | 'decline' | 'not_my_child'>('');
  const [error, setError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const decidingRef = useRef(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    let timer = 0;
    async function load() {
      try {
        const data = await loadDomainParentOrder({ token });
        if (cancelled) return;
        setOrder(data?.order || null);
        const status = String(data?.order?.status || '');
        if (['approved', 'approving', 'paid', 'registering', 'registered', 'failed'].includes(status)) {
          timer = window.setTimeout(load, 8000);
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'error');
      }
    }
    void load();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, loadAttempt]);

  async function decide(approve: boolean, registrant?: RegistrantInput, autoRenew?: boolean) {
    // one answer at a time (a second tap waits for the first)
    if (decidingRef.current) return;
    decidingRef.current = true;
    setSubmitting(approve ? 'approve' : 'decline');
    setError('');
    try {
      const result = await decideDomainParentOrder({
        token,
        approve,
        registrant: registrant as unknown as Record<string, string>,
        adultConfirmed: approve,
        autoRenew,
        useIncluded: approve && order?.includedAvailable ? true : undefined,
        lang: mode
      });
      if (approve && result?.checkoutUrl) {
        window.location.assign(result.checkoutUrl);
        return;
      }
      if (result?.included) {
        // no Stripe page to come back from: follow the registration here
        setOrder((prev) => (prev ? { ...prev, included: true } : prev));
        setLoadAttempt((value) => value + 1);
      }
      setDone(approve ? 'approved' : 'declined');
    } catch (e: any) {
      // used elsewhere meanwhile, or the membership changed: show the price
      if (e?.code === 'included_unavailable') {
        setOrder((prev) => (prev ? { ...prev, includedAvailable: false, includedRenews: false } : prev));
        setError(INCLUDED_GONE);
        return;
      }
      setError(e?.message || 'error');
    } finally {
      decidingRef.current = false;
      setSubmitting('');
    }
  }

  async function confirmNotMyChild() {
    if (decidingRef.current) return;
    decidingRef.current = true;
    setSubmitting('not_my_child');
    setError('');
    try {
      await reportDomainParentNotMyChild({ token });
      setConfirmingNotMyChild(false);
      setDone('not_my_child');
    } catch (e: any) {
      setError(e?.message || 'error');
    } finally {
      decidingRef.current = false;
      setSubmitting('');
    }
  }

  // 12-01: back from Stripe without paying: continue the same order
  async function continuePayment() {
    if (resume.state === 'opening') return;
    setResume((r) => ({ ...r, state: 'opening' }));
    try {
      const result = await resumeDomainParentCheckout({ token, acceptPriceCents: resume.changed?.priceCents, lang: mode });
      if (result?.checkoutUrl) {
        window.location.assign(result.checkoutUrl);
        return;
      }
      if (result?.unavailable) setResume({ state: '', changed: null, unavailable: true });
      else if (result?.priceChanged && result.priceCents) {
        setResume({ state: '', changed: { oldPriceCents: Number(result.oldPriceCents || order?.priceCents || 0), priceCents: Number(result.priceCents) }, unavailable: false });
      } else setResume((r) => ({ ...r, state: 'failed' }));
    } catch {
      setResume((r) => ({ ...r, state: 'failed' }));
    }
  }

  const t = PARENT_TEXT[mode === 'both' ? 'ko' : mode];
  const langs: Array<'ko' | 'en'> = mode === 'both' ? ['ko', 'en'] : [mode];
  const bothText = (pick: (copy: (typeof PARENT_TEXT)['en']) => string) =>
    langs.length === 1 ? (
      pick(PARENT_TEXT[langs[0]])
    ) : (
      <>
        {langs.map((lang, index) => (
          <span
            key={lang}
            lang={lang}
            style={index ? { display: 'block', marginTop: 4, opacity: 0.78, fontSize: '0.85em', fontWeight: 500 } : undefined}
          >
            {pick(PARENT_TEXT[lang])}
          </span>
        ))}
      </>
    );
  const status = String(order?.status || '');
  const includedStopped =
    Boolean(order?.included) &&
    (['failed', 'refunded'].includes(status) || (status === 'cancelled' && Boolean(order?.failureReason)));
  const isNotMyChildDone =
    done === 'not_my_child' || (status === 'parent_declined' && order?.failureReason === 'not_my_child');
  const stateMessage: { key?: string; title: React.ReactNode; body: React.ReactNode; verify?: string } | null = !order
    ? null
    : includedStopped
      ? {
          key: 'included-stopped',
          title: t.includedStoppedTitle,
          body: order.failureReason === 'refunded_before_paid' ? t.includedEndedBody : t.includedStoppedBody
        }
    : done === 'approved' && status !== 'live'
      ? {
          key: 'approved',
          title: t.approvedTitle,
          body: (order.included ? t.includedApprovedBody : t.approvedBody)(order.domain),
          verify: order.included ? t.settingUpVerifyNote(order.pricingBasis === 'porkbun') : undefined
        }
      : isNotMyChildDone
        ? {
            key: 'not-my-child',
            title: bothText((copy) => copy.notMyChildDoneTitle),
            body: bothText((copy) => copy.notMyChildDoneBody)
          }
        : done === 'declined' || status === 'parent_declined'
          ? { key: 'declined', title: t.declinedTitle, body: t.declinedBody }
          : ['approved', 'approving'].includes(status) && (order.resumable || resume.unavailable)
            ? resume.unavailable
              ? { key: 'resume', title: t.resumeTitle, body: t.resumeUnavailable(order.domain) }
              : { key: 'resume', title: t.resumeTitle, body: t.resumeBody(order.domain, usd(resume.changed?.priceCents || order.priceCents)) }
          : ['approved', 'approving'].includes(status)
            ? { key: 'paying', title: t.payingTitle, body: t.payingBody }
            : ['paid', 'registering', 'registered', 'needs_support'].includes(status)
              ? { key: 'setting-up', title: order.included ? t.includedSettingUpTitle : t.settingUpTitle, body: t.settingUpBody(order.domain), verify: t.settingUpVerifyNote(order.pricingBasis === 'porkbun') }
              : status === 'live'
                ? { key: 'live', title: t.liveTitle, body: t.liveBody(order.domain), verify: t.settingUpVerifyNote(order.pricingBasis === 'porkbun') }
                : ['failed', 'refunded'].includes(status)
                  ? { key: 'refund', title: t.refundTitle, body: t.refundBody }
                  : status === 'awaiting_parent'
                    ? null
                    : { key: 'expired', title: t.expiredTitle, body: t.expiredBody };
  const changeMode = (next: ParentLangMode) => {
    setMode(next);
    try {
      window.localStorage.setItem(LANG_KEY, next);
    } catch {
      // ignore
    }
  };
  return (
    <CheckoutSurface variant="page" label={t.kicker} topRight={<ParentLangToggle mode={mode} onMode={changeMode} />}>
      {/* Korean breaks between words, never mid-word (12-01) */}
      <div style={{ wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>
      {error && (
        <div style={{ maxWidth: 640, margin: '0 auto 12px', padding: '0 20px' }}>
          <Notice tone="error">{error === INCLUDED_GONE ? bothText((copy) => copy.includedGone) : error}</Notice>
        </div>
      )}
      {stateMessage ? (
        <ParentStateView
          stateKey={stateMessage.key}
          title={stateMessage.title}
          body={stateMessage.body}
          celebrate={status === 'live' || (done === 'approved' && !includedStopped)}
          note={
            stateMessage.verify
              ? stateMessage.verify
              : resume.state === 'failed'
              ? t.resumeFailed
              : resume.changed && stateMessage.key === 'resume'
                ? t.resumePriceChanged(usd(resume.changed.oldPriceCents), usd(resume.changed.priceCents))
                : undefined
          }
          action={
            stateMessage.key === 'resume' && !resume.unavailable
              ? {
                  label: resume.state === 'opening' ? t.resumeOpening : resume.changed ? t.resumePayAt(usd(resume.changed.priceCents)) : t.resumePay,
                  onClick: () => void continuePayment(),
                  disabled: resume.state === 'opening'
                }
              : null
          }
        />
      ) : order && confirmingNotMyChild ? (
        <ParentNotMyChildConfirmView
          order={order}
          mode={mode}
          submitting={submitting === 'not_my_child'}
          onConfirm={() => void confirmNotMyChild()}
          onBack={() => {
            setError('');
            setConfirmingNotMyChild(false);
          }}
        />
      ) : order ? (
        <ParentConsentView
          order={order}
          mode={mode}
          submitting={submitting}
          onApprove={(registrant, autoRenew) => decide(true, registrant, autoRenew)}
          onDecline={() => decide(false)}
          onNotMyChild={() => {
            setError('');
            setConfirmingNotMyChild(true);
          }}
        />
      ) : null}
      </div>
    </CheckoutSurface>
  );
}
