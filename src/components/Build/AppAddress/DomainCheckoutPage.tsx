import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AskAgentButton from '~/components/Buttons/AskAgentButton';
import { useAppContext, useKeyContext } from '~/contexts';
import { useUserAssistant } from '~/helpers/assistantVoice';
import { CheckoutAskContext, CheckoutSurface } from './checkout/ui';
import { formatResendCountdown } from './checkout/resendStore';
import { guessCountry, stateOrCity } from './checkout/countries';
import { draftFromPhone, type PhoneDraft } from './checkout/phone';
import { ADDRESS_TEXT, type AddressLang } from './text';
import { isIncludedName } from './checkout/model';
import { refreshDomainProgress, useDomainProgress } from './useDomainProgress';
import {
  addressHost,
  ConnectView,
  FindView,
  IntroView,
  MessageView,
  SearchingView,
  type RenewalView,
  type TypedDomainNotice,
  OrderStatusView,
  OwnerDetailsView,
  ParentRequestView,
  LiveView,
  TakeBackDomainView,
  orderStatusTitle,
  createEmailCodeGuard,
  emptyOwnerDetails,
  normalizeOwnerDetails,
  ownerDetailsProblem,
  shouldRefreshOrderProgress,
  splitRealName,
  type DnsRecordView,
  type DomainIdeaView,
  type DomainOrderView,
  type EmailCheck,
  type MoreIdeasStatus,
  type OwnerDetails
} from './views';

// /build/<id>/domain: the own-web-address checkout as its own page (Mikey
// 11-26: not layered over the Build page, where the preview's music, CPU
// and the page's scroll lock came along). The address chip's "Get your own
// .com", the wand's ?appAddress=… and Stripe's return ?domainOrder=… all
// land here (helpers/appAddressLinks.ts redirects the old /app/<id> forms).
// "Back to your app" and every close return to /build/<id>.
interface AddressInfo {
  enabled: boolean;
  appTitle?: string;
  slug?: string | null;
  url?: string | null;
  lumineUrl?: string | null;
  customDomainsEnabled?: boolean;
  domainSalesEnabled?: boolean;
  domains?: Array<{
    id: number;
    hostname: string;
    status: string;
    source: string;
    statusLine?: string;
    ownedByYou?: boolean;
    canRemove?: boolean;
  }>;
}

type Step =
  | { kind: 'intro' }
  | { kind: 'find' }
  | { kind: 'parent'; idea: DomainIdeaView }
  | { kind: 'owner'; idea: DomainIdeaView }
  | { kind: 'order'; orderId: number }
  | { kind: 'live'; hostname: string }
  // needsAdmin: no verified guardian on record, so the email waits for a check
  | { kind: 'sent'; idea: DomainIdeaView; email: string; needsAdmin: boolean; orderId: number; resendAvailableAt: number }
  | { kind: 'connect'; domainId?: number }
  | { kind: 'take_back'; domainId: number; hostname: string }
  | { kind: 'take_back_unavailable'; hostname?: string; statusLine?: string }
  | null;

const MAX_MORE_IDEA_ROUNDS = 4;

// Language preference for the parent approval email only (Korean parents
// receive Korean-friendly approval emails). Maker UI on twin-kle.com stays in
// English (audit D7).
// "WorldCup.com", "https://www.worldcup.com/" -> "worldcup.com"; a bare name -> null
function typedDomain(input: string) {
  const host = input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/[/?#].*$/, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(host) ? host : null;
}

function parentEmailLang(): AddressLang {
  try {
    return /^ko\b/i.test(document.documentElement.lang || navigator.language) ? 'ko' : 'en';
  } catch {
    return 'en';
  }
}

export function parseCheckoutLang(search: string): AddressLang | undefined {
  const value = new URLSearchParams(search).get('lang')?.trim().toLowerCase();
  if (value === 'en' || value === 'ko') return value;
  return undefined;
}

export default function DomainCheckoutPage({ buildId }: { buildId: number }) {
  const loadBuild = useAppContext((v) => v.requestHelpers.loadBuild);
  const loadAppAddress = useAppContext((v) => v.requestHelpers.loadAppAddress);
  const loadDomainIdeas = useAppContext((v) => v.requestHelpers.loadDomainIdeas);
  const searchDomains = useAppContext((v) => v.requestHelpers.searchDomains);
  const startDomainOrder = useAppContext((v) => v.requestHelpers.startDomainOrder);
  const loadDomainPurchase = useAppContext((v) => v.requestHelpers.loadDomainPurchase);
  const startSelfDomainOrder = useAppContext((v) => v.requestHelpers.startSelfDomainOrder);
  const resendParentEmail = useAppContext((v) => v.requestHelpers.resendParentEmail);
  const loadSavedRegistrant = useAppContext((v) => v.requestHelpers.loadSavedRegistrant);
  const forgetSavedRegistrant = useAppContext((v) => v.requestHelpers.forgetSavedRegistrant);
  const loadDomainOrder = useAppContext((v) => v.requestHelpers.loadDomainOrder);
  const confirmDomainVerification = useAppContext((v) => v.requestHelpers.confirmDomainVerification);
  const resumeDomainCheckout = useAppContext((v) => v.requestHelpers.resumeDomainCheckout);
  const loadDomainStatus = useAppContext((v) => v.requestHelpers.loadDomainStatus);
  const addAppDomain = useAppContext((v) => v.requestHelpers.addAppDomain);
  const removeAppDomain = useAppContext((v) => v.requestHelpers.removeAppDomain);
  const loadAppDomainConnect = useAppContext((v) => v.requestHelpers.loadAppDomainConnect);
  const checkAppDomain = useAppContext((v) => v.requestHelpers.checkAppDomain);
  const loadPurchaseAccountEmail = useAppContext((v) => v.requestHelpers.loadPurchaseAccountEmail);
  const requestPurchaseEmailCode = useAppContext((v) => v.requestHelpers.requestPurchaseEmailCode);
  const verifyPurchaseEmailCode = useAppContext((v) => v.requestHelpers.verifyPurchaseEmailCode);
  const userId = useKeyContext((v) => v.myState.userId);
  const sessionLoaded = useAppContext((v) => v.user.state.loaded);
  const onOpenSigninModal = useAppContext((v) => v.user.actions.onOpenSigninModal);
  const realName = useKeyContext((v) => v.myState.realName);
  const verifiedEmail = useKeyContext((v) => v.myState.verifiedEmail);
  const assistant = useUserAssistant(userId);
  const location = useLocation();
  const navigate = useNavigate();
  // Maker checkout on twin-kle.com is English unless ?lang=ko is explicitly chosen.
  // Always send the active UI language so confirmation and lifecycle emails match
  // what the buyer actually saw on screen.
  const explicitCheckoutLang = parseCheckoutLang(location.search);
  const checkoutLang: AddressLang = explicitCheckoutLang ?? 'en';
  const t = ADDRESS_TEXT[checkoutLang];
  const appPath = `/build/${buildId}`;

  const [app, setApp] = useState<{ title: string; isOwner: boolean } | null>(null);
  const [info, setInfo] = useState<AddressInfo | null>(null);
  const [step, setStep] = useState<Step>(null);
  // "Send the email again" on the sent screen (the server paces it)
  const [sentResend, setSentResend] = useState<'idle' | 'sending' | 'sent' | 'wait' | 'failed'>('idle');
  const [, setResendTick] = useState(0);
  const sentResendAt = step?.kind === 'sent' ? step.resendAvailableAt : 0;
  useEffect(() => {
    if (!sentResendAt || sentResendAt <= Date.now()) return;
    const timer = window.setInterval(() => {
      setResendTick((value) => value + 1);
      if (Date.now() >= sentResendAt) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sentResendAt]);
  const [query, setQuery] = useState('');
  const [ideaRounds, setIdeaRounds] = useState<DomainIdeaView[][]>([]);
  const ideas = ideaRounds.flat();
  const ideaRoundsRef = useRef(ideaRounds);
  ideaRoundsRef.current = ideaRounds;
  const [searchBusy, setSearchBusy] = useState<{ until: number; onRetry: () => void } | null>(null);
  const [searchPartial, setSearchPartial] = useState(false);
  // a full address the member typed that can't be bought here (Mikey 11-29)
  const [typedNotice, setTypedNotice] = useState<TypedDomainNotice | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadingMoreRef = useRef(false);
  const [moreStatus, setMoreStatus] = useState<MoreIdeasStatus>('idle');
  const [moreRoundsCount, setMoreRoundsCount] = useState(0);
  const [takeBackBusy, setTakeBackBusy] = useState(false);
  const [takeBackDone, setTakeBackDone] = useState(false);
  const [takeBackError, setTakeBackError] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [hostname, setHostname] = useState('');
  const [connect, setConnect] = useState<{
    providerName: string | null;
    providerSteps: string[];
    domainConnectUrl: string | null;
    records: DnsRecordView[];
    status: 'waiting' | 'checking' | 'securing' | 'connected';
  } | null>(null);
  const [error, setError] = useState('');
  // Buying here: open for this member? who pays? (server decides)
  const [purchase, setPurchase] = useState<{
    open: boolean;
    buyer?: 'self' | 'parent';
    renews?: boolean;
    includedAvailable?: boolean;
    includedRenews?: boolean;
  } | null>(null);
  // yearly auto-renew (on by default): the adult buyer's choice, or a kid's
  // request that the parent's page starts with
  const [autoRenew, setAutoRenew] = useState(true);
  // later years of an included address: only with a clear yes
  // for the one name (and price) it was turned on for
  const [includedRenewFor, setIncludedRenewFor] = useState('');
  const [owner, setOwner] = useState<OwnerDetails>(() => emptyOwnerDetails(guessCountry()));
  // the phone as typed; owner.phone is the E.164 number made from it
  const [ownerPhone, setOwnerPhone] = useState<PhoneDraft>(() => ({ country: owner.country, national: '' }));
  const [ownerAgreed, setOwnerAgreed] = useState(false);
  // the member's saved details (their own, from their last purchase)
  const [savedDetails, setSavedDetails] = useState<'saved' | 'none' | 'forgotten'>('none');
  const savedAskedRef = useRef(false);
  const ownerRef = useRef(owner);
  ownerRef.current = owner;
  const ownerPhoneRef = useRef(ownerPhone);
  ownerPhoneRef.current = ownerPhone;
  const savedDetailsRef = useRef(savedDetails);
  savedDetailsRef.current = savedDetails;
  const ownerEditedRef = useRef(false);
  const [forgettingSaved, setForgettingSaved] = useState(false);
  const [paying, setPaying] = useState(false);
  const [ownerProblem, setOwnerProblem] = useState('');
  const [order, setOrder] = useState<DomainOrderView | null>(null);
  const [confirmedEmailOrderId, setConfirmedEmailOrderId] = useState(0);
  // The owner's email is confirmed before payment: the verified Twinkle
  // email needs nothing; any other gets a one-time code, whose answer is a
  // short-lived token the order start sends along (the server checks it).
  const [accountEmail, setAccountEmail] = useState<string | null | undefined>(undefined);
  const [emailToken, setEmailToken] = useState<{ email: string; token: string } | null>(null);
  const [codeSentTo, setCodeSentTo] = useState('');
  const [codeSending, setCodeSending] = useState(false);
  const [codeVerifying, setCodeVerifying] = useState(false);
  const [codeProblem, setCodeProblem] = useState('');

  // An adult buying for their own app: their name and verified email from
  // their Twinkle profile start filled in (they can change them). Only
  // empty fields are filled, once the profile is known. Saved details take
  // precedence when present. Never on the parent's page (a different person).
  useEffect(() => {
    if (!realName && !verifiedEmail) return;
    if (ownerEditedRef.current || savedDetailsRef.current === 'saved') return;
    setOwner((prev) => {
      const names = splitRealName(String(realName || ''));
      const next = {
        ...prev,
        firstName: prev.firstName || prev.lastName ? prev.firstName : names.firstName,
        lastName: prev.firstName || prev.lastName ? prev.lastName : names.lastName,
        email: prev.email || String(verifiedEmail || '').trim()
      };
      if (next.firstName === prev.firstName && next.lastName === prev.lastName && next.email === prev.email) {
        return prev;
      }
      ownerRef.current = next;
      return next;
    });
  }, [realName, verifiedEmail]);

  // Each request belongs to the screen that sent it: a reply that comes back
  // after the member left the page or moved on is dropped (no late Stripe
  // redirect, no screen jumping).
  const stepRef = useRef<Step>(null);
  stepRef.current = step;
  const flowGenRef = useRef(0);
  const inFlightRef = useRef<Record<string, boolean>>({});
  useEffect(
    () => () => {
      flowGenRef.current += 1;
    },
    []
  );
  function claimRequest(name: string) {
    if (inFlightRef.current[name]) return null;
    inFlightRef.current[name] = true;
    const gen = flowGenRef.current;
    const from = stepRef.current;
    return {
      current: () => flowGenRef.current === gen && stepRef.current === from,
      release: () => {
        inFlightRef.current[name] = false;
      }
    };
  }

  const [cancelledReturn] = useState(() => new URLSearchParams(location.search).get('cancelled') === '1');
  const startedRef = useRef(false);
  const [returnOrderId] = useState(() => Number(new URLSearchParams(location.search).get('domainOrder') || 0));
  const [manageDomainId] = useState(() => Number(new URLSearchParams(location.search).get('manageDomain') || 0));
  const [fromBuildId] = useState(() => Number(new URLSearchParams(location.search).get('fromBuild') || 0));
  const hasReturnOrder = Number.isSafeInteger(returnOrderId) && returnOrderId > 0;
  const hasManageDomain = Number.isSafeInteger(manageDomainId) && manageDomainId > 0;
  const hasFromBuild = Number.isSafeInteger(fromBuildId) && fromBuildId > 0;
  const hasOwnerBypass = hasReturnOrder || hasManageDomain;
  // Leaving replaces the checkout's history entry, so the browser's Back
  // from the editor doesn't reopen the checkout (or Stripe's return).
  // When opened from another app's menu (e.g. managing a domain on a transferred
  // app), return to that originating app or /build rather than stranding on a
  // private/deleted transferred build.
  function closeFlow() {
    flowGenRef.current += 1;
    if (hasFromBuild) {
      navigate(`/build/${fromBuildId}`, { replace: true });
      return;
    }
    if (hasManageDomain && !app?.isOwner) {
      navigate('/build', { replace: true });
      return;
    }
    navigate(appPath, { replace: true });
  }
  useEffect(() => {
    if (startedRef.current || !userId || !Number.isSafeInteger(returnOrderId) || returnOrderId <= 0) return;
    startedRef.current = true;
    setStep({ kind: 'order', orderId: returnOrderId });
  }, [userId, returnOrderId]);

  // The app and its address; only the owner buys for it. Transient failures
  // are retried, then shown as an error with Try again: a hiccup is never read
  // as "not the owner" or "hosting off" (that would send the member back to
  // the editor and lose Stripe's ?domainOrder return). Deterministic access
  // denials / missing builds redirect instead of trapping on a fake timeout.
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  useEffect(() => {
    // wait for the signed-in member (the page can load before them)
    if (!userId) return;
    let cancelled = false;
    const isDeterministicClientError = (err: unknown) => {
      const status = Number((err as any)?.status || (err as any)?.response?.status || 0);
      return status >= 400 && status < 500 && status !== 408 && status !== 429;
    };
    const withRetry = async <R,>(run: () => Promise<R>) => {
      for (let attempt = 0; ; attempt += 1) {
        try {
          return await run();
        } catch (err) {
          if (cancelled || attempt >= 2 || isDeterministicClientError(err)) throw err;
          await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
        }
      }
    };
    setLoadFailed(false);
    Promise.all([
      withRetry(() => loadBuild(buildId)).catch((err) => {
        if (hasOwnerBypass && isDeterministicClientError(err)) return { build: null };
        throw err;
      }),
      withRetry(() => loadAppAddress({ buildId }))
    ]).then(
      ([data, address]: any[]) => {
        if (cancelled) return;
        if (!data || typeof data !== 'object') {
          setLoadFailed(true);
          return;
        }
        const access = data.access as { kind?: string; runtimePath?: string } | undefined;
        const build = data.build;
        const resolvedTitle = String(build?.title || address?.appTitle || '');
        if (access?.kind === 'redirect-runtime' && access.runtimePath) {
          if (!startedRef.current && !hasOwnerBypass) {
            navigate(access.runtimePath, { replace: true });
            return;
          }
          // Former domain owner inspecting an order or reclaiming a domain on a transferred app.
          setApp({ title: resolvedTitle, isOwner: false });
          setInfo(address || { enabled: false });
          return;
        }
        if (!build) {
          if (!startedRef.current && !hasOwnerBypass) {
            navigate(appPath, { replace: true });
            return;
          }
          setApp({ title: resolvedTitle, isOwner: false });
          setInfo(address || { enabled: false });
          return;
        }
        setApp({ title: resolvedTitle, isOwner: Number(build.userId) === Number(userId) });
        setInfo(address || { enabled: false });
      },
      (err: any) => {
        if (cancelled) return;
        const status = Number(err?.status || err?.response?.status || 0);
        if (status === 403 || status === 404) {
          if (hasManageDomain && !startedRef.current) {
            startedRef.current = true;
            setApp({ title: '', isOwner: false });
            setStep({ kind: 'take_back_unavailable' });
            return;
          }
          if (!startedRef.current && !hasOwnerBypass) navigate(appPath, { replace: true });
          return;
        }
        setLoadFailed(true);
      }
    );
    return () => {
      cancelled = true;
    };
    // request helpers are stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildId, userId, loadAttempt]);

  useEffect(() => {
    if (startedRef.current || !app || !info) return;
    if (hasManageDomain) {
      const target = (info.domains || []).find(
        (d) => Number(d.id) === manageDomainId && d.ownedByYou
      );
      startedRef.current = true;
      if (target && target.canRemove) {
        setTakeBackDone(false);
        setTakeBackError('');
        setStep({ kind: 'take_back', domainId: target.id, hostname: target.hostname });
        return;
      }
      setStep({
        kind: 'take_back_unavailable',
        ...(target ? { hostname: target.hostname, statusLine: target.statusLine } : {})
      });
      return;
    }
    if (!app.isOwner || !info.enabled || !info.url) {
      navigate(appPath, { replace: true });
      return;
    }
    startedRef.current = true;
    const params = new URLSearchParams(location.search);
    const screen = params.get('appAddress') || '';
    if (['find', 'buy', 'connect', 'status'].includes(screen)) {
      void openFromWand(screen, String(params.get('domain') || '').toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 253));
      return;
    }
    // "Get your own .com" already says what this is: open the search with the
    // app's name searched. The explainer is only for when buying is closed
    // (openFromWand falls back to it then).
    void openFromWand('find', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app, info]);

  async function openFromWand(screen: string, domain: string) {
    // Like claimRequest: a reply that arrives after the member left (or
    // moved to another screen) changes nothing.
    const gen = flowGenRef.current;
    const startStep = stepRef.current;
    const still = (expected: Step = startStep) => flowGenRef.current === gen && stepRef.current === expected;
    setError('');
    if (screen === 'connect') {
      if (!info?.customDomainsEnabled) {
        openOwnFlow();
        return;
      }
      setHostname(domain);
      setConnect(null);
      setStep({ kind: 'connect' });
      return;
    }
    if (screen === 'status') {
      // the named address (bought or connected), else the newest one
      const status = await loadDomainStatus({ buildId, hostname: domain || undefined }).catch(() => null);
      if (!still()) return;
      const row = status?.domains?.[0];
      if (row && row.source === 'own' && row.status !== 'live' && info?.customDomainsEnabled) {
        setHostname(row.hostname);
        await showConnectSetup(row.id, () => still());
        return;
      }
      if (row && row.status === 'live') {
        setStep({ kind: 'live', hostname: row.hostname });
        return;
      }
      if (status?.order?.orderId) {
        setStep({ kind: 'order', orderId: status.order.orderId });
        return;
      }
      openOwnFlow();
      return;
    }
    const purchaseInfo = purchase || (await loadDomainPurchase({ buildId }).catch(() => ({ open: false })));
    if (!still()) return;
    setPurchase(purchaseInfo);
    if (!purchaseInfo?.open || !info?.domainSalesEnabled) {
      // buying here is closed: connecting your own still works
      setStep({ kind: 'intro' });
      return;
    }
    const label = domain.replace(/\.[a-z.]+$/, '') || app?.title || '';
    // The box stays empty when the ideas come from the app itself (Mikey
    // 11-29): the best match is already picked, and a pre-filled box reads as
    // taken, so members don't see they can type their own. Only a member who
    // arrived asking for a specific domain sees it there.
    setQuery(domain ? label : '');
    const findStep: Step = { kind: 'find' };
    // the ref moves now: the search reply can arrive before the next render
    stepRef.current = findStep;
    setStep(findStep);
    if (screen === 'find' && !domain) {
      void loadIdeas();
      return;
    }
    setLoading(true);
    try {
      const data = await searchDomains({ q: label });
      if (!still(findStep)) return;
      const found = (data?.results || []).filter((row: any) => row.available && row.price).map((row: any) => row.price);
      setIdeaRounds(found.length ? [found] : []);
      setMoreStatus('idle');
      setMoreRoundsCount(0);
      const exact = found.find((idea: DomainIdeaView) => idea.domain === domain);
      if (screen === 'buy' && exact) {
        setOwnerProblem('');
        setStep(purchaseInfo.buyer === 'self' ? { kind: 'owner', idea: exact } : { kind: 'parent', idea: exact });
      } else if (screen === 'buy') {
        setError(t.notAvailableHere(domain));
      }
    } finally {
      setLoading(false);
    }
  }

  // While an order is being set up, ask again every 5 s (each ask may move
  // it forward on the server); stop once it is live or refunded. A failed
  // read keeps the order id: it shows (with Check again) and is retried by
  // itself, a little later each time.
  const orderId = step?.kind === 'order' ? step.orderId : 0;
  const activeOrderIdRef = useRef(orderId);
  activeOrderIdRef.current = orderId;
  const progress = useDomainProgress(buildId, Boolean(orderId), orderId);
  const [orderLookupError, setOrderLookupError] = useState('');
  const [orderAttempt, setOrderAttempt] = useState(0);
  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    let timer = 0;
    let failures = 0;
    let lastStatus = '';
    let lastStage = '';
    async function poll() {
      try {
        const data = await loadDomainOrder({ buildId, orderId });
        if (cancelled) return;
        if (!data?.order) throw new Error(t.orderLookupBody);
        failures = 0;
        setOrderLookupError('');
        const changed = shouldRefreshOrderProgress({
          orderAttempt,
          lastStatus,
          lastStage,
          nextOrder: data.order
        });
        lastStatus = data.order.status;
        lastStage = data.order.stage;
        setOrder(data.order);
        if (changed) refreshDomainProgress(buildId, orderId);
        if (data.order.stage === 'live') return;
        // keep asking while payment or setup is still going (a webhook can
        // land after the buyer is back from Stripe)
        if (['paying', 'setting_up', 'refunding'].includes(data.order.stage)) timer = window.setTimeout(poll, 5000);
      } catch (e: any) {
        if (cancelled) return;
        failures += 1;
        setOrderLookupError(e?.message || t.orderLookupBody);
        if (failures < 6) timer = window.setTimeout(poll, 5000 * failures);
      }
    }
    void poll();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, buildId, orderAttempt]);

  useEffect(() => {
    if (step?.kind !== 'intro' || purchase) return;
    let cancelled = false;
    loadDomainPurchase({ buildId })
      .then((data: any) => {
        if (!cancelled) setPurchase(data || { open: false });
      })
      .catch(() => {
        if (!cancelled) setPurchase({ open: false });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step?.kind, purchase, buildId]);

  function openOwnFlow() {
    setError('');
    setStep({ kind: 'intro' });
  }

  // An adult buyer's saved details prefill every step once, taking precedence
  // over profile prefill when present (never over what they already typed in
  // this checkout, or after choosing Don't save).
  useEffect(() => {
    if (purchase?.buyer !== 'self' || savedAskedRef.current) return;
    let cancelled = false;
    savedAskedRef.current = true;
    loadSavedRegistrant()
      .then((data: any) => {
        if (cancelled) return;
        const saved = data?.saved?.registrant;
        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
        if (
          ownerEditedRef.current ||
          ownerPhoneRef.current.national.trim().length > 0 ||
          savedDetailsRef.current !== 'none' ||
          inFlightRef.current.forget
        ) {
          return;
        }
        const filled = normalizeOwnerDetails(saved, ownerRef.current.country);
        const phoneDraft = draftFromPhone(filled.phone, filled.country);
        ownerRef.current = filled;
        ownerPhoneRef.current = phoneDraft;
        savedDetailsRef.current = 'saved';
        setOwner(filled);
        setOwnerPhone(phoneDraft);
        setSavedDetails('saved');
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (savedDetailsRef.current === 'none') savedAskedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [purchase?.buyer]);

  function updateOwnerDetails(next: React.SetStateAction<OwnerDetails>) {
    ownerEditedRef.current = true;
    setOwner((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      ownerRef.current = resolved;
      return resolved;
    });
  }

  function updateOwnerPhone(next: PhoneDraft) {
    ownerEditedRef.current = true;
    ownerPhoneRef.current = next;
    setOwnerPhone(next);
  }

  async function forgetOrSkipSaved() {
    if (inFlightRef.current.pay || inFlightRef.current.forget) return;
    setOwnerProblem('');
    if (savedDetailsRef.current === 'saved') {
      const request = claimRequest('forget');
      if (!request) return;
      setForgettingSaved(true);
      try {
        await forgetSavedRegistrant();
        savedDetailsRef.current = 'forgotten';
        setSavedDetails('forgotten');
        if (request.current()) setOwnerProblem('');
      } catch {
        if (request.current()) setOwnerProblem(t.forgetFailed);
        return;
      } finally {
        request.release();
        setForgettingSaved(false);
      }
      return;
    }
    savedDetailsRef.current = 'forgotten';
    setSavedDetails('forgotten');
  }

  // a kid's request always goes to the parent, whose page says what's included
  function included(idea: { domain: string }) {
    return purchase?.buyer === 'self' && Boolean(purchase.includedAvailable) && isIncludedName(idea.domain);
  }

  async function payAsOwner(idea: DomainIdeaView) {
    if (inFlightRef.current.forget) return;
    const problem = ownerDetailsProblem(t, owner);
    if (problem) {
      setOwnerProblem(problem);
      return;
    }
    // one hand-off to Stripe at a time, for exactly the details on screen
    const request = claimRequest('pay');
    if (!request) return;
    const registrant = { ...owner, phone: owner.phone.trim(), state: stateOrCity(owner.country, owner.state, owner.city) };
    const typedEmail = registrant.email.trim().toLowerCase();
    setOwnerProblem('');
    setPaying(true);
    try {
      const result = await startSelfDomainOrder({
        buildId,
        domain: idea.domain,
        registrant,
        agreed: ownerAgreed,
        priceCents: idea.priceCents,
        saveDetails: savedDetailsRef.current !== 'forgotten',
        autoRenew: included(idea) ? includedRenewFor === idea.domain : purchase?.renews ? autoRenew : undefined,
        useIncluded: included(idea) || undefined,
        emailToken: emailToken && emailToken.email === typedEmail ? emailToken.token : undefined,
        lang: checkoutLang
      });
      // Leaving the check screen (Back, leaving the page) cancels the
      // hand-off; the same server order opens again from Continue to payment.
      if (!request.current()) return;
      if (result?.checkoutUrl) {
        window.location.assign(result.checkoutUrl);
        return;
      }
      if (result?.included && result.orderId) {
        setPurchase((prev) => (prev ? { ...prev, includedAvailable: false } : prev));
        setOrder(null);
        setStep({ kind: 'order', orderId: Number(result.orderId) });
        refreshDomainProgress(buildId);
        return;
      }
      setOwnerProblem(t.whyOther(idea.domain));
    } catch (e: any) {
      if (!request.current()) return;
      // used elsewhere meanwhile, or the membership changed: show what's true now
      // (a price they haven't agreed to, so nothing stays ticked or turned on)
      if (e?.code === 'included_unavailable') {
        setPurchase((prev) => (prev ? { ...prev, includedAvailable: false } : prev));
        setAutoRenew(false);
        setIncludedRenewFor('');
        setOwnerAgreed(false);
      }
      // the code's token expired (or account email is no longer verified): confirm again
      if (e?.code === 'email_unverified') {
        setAccountEmail(null);
        setEmailToken(null);
        setCodeSentTo('');
        setCodeProblem('');
      }
      setOwnerProblem(e?.code === 'included_unavailable' ? t.includedGone : e?.message || '');
    } finally {
      request.release();
      setPaying(false);
    }
  }

  const ownerEmail = owner.email.trim().toLowerCase();
  const ownerEmailRef = useRef(ownerEmail);
  ownerEmailRef.current = ownerEmail;
  const [emailCodeGuard] = useState(createEmailCodeGuard);
  const prevOwnerEmailRef = useRef(ownerEmail);
  useEffect(() => {
    if (prevOwnerEmailRef.current === ownerEmail) return;
    prevOwnerEmailRef.current = ownerEmail;
    emailCodeGuard.invalidate();
    setCodeSending(false);
    setCodeVerifying(false);
    setCodeProblem('');
  }, [emailCodeGuard, ownerEmail]);
  useEffect(
    () => () => {
      emailCodeGuard.invalidate();
    },
    [emailCodeGuard]
  );

  const emailCheck: EmailCheck = {
    verified: Boolean(ownerEmail) && (ownerEmail === accountEmail || emailToken?.email === ownerEmail),
    sentTo: codeSentTo,
    sending: codeSending,
    verifying: codeVerifying,
    problem: codeProblem,
    async onSend() {
      const gen = emailCodeGuard.beginSend();
      if (gen === null) return;
      const email = ownerEmailRef.current;
      setCodeSending(true);
      setCodeVerifying(false);
      setCodeProblem('');
      try {
        const result = await requestPurchaseEmailCode({ email, lang: checkoutLang });
        if (!emailCodeGuard.isCurrent(gen)) return;
        if (result?.status === 'already_verified') setAccountEmail(email);
        else setCodeSentTo(email);
      } catch (e: any) {
        if (!emailCodeGuard.isCurrent(gen)) return;
        setCodeProblem(e?.message || '');
      } finally {
        emailCodeGuard.endSend(gen);
        if (emailCodeGuard.isCurrent(gen)) setCodeSending(false);
      }
    },
    async onVerify(code: string) {
      const gen = emailCodeGuard.beginVerify();
      if (gen === null) return;
      const email = ownerEmailRef.current;
      setCodeVerifying(true);
      setCodeProblem('');
      try {
        const result = await verifyPurchaseEmailCode({ email, code });
        if (!emailCodeGuard.isCurrent(gen)) return;
        if (result?.token) setEmailToken({ email, token: result.token });
      } catch (e: any) {
        if (!emailCodeGuard.isCurrent(gen)) return;
        setCodeProblem(e?.message || '');
        if (e?.code === 'code_expired' || e?.code === 'code_attempts') setCodeSentTo('');
      } finally {
        emailCodeGuard.endVerify(gen);
        if (emailCodeGuard.isCurrent(gen)) setCodeVerifying(false);
      }
    }
  };

  // The verified Twinkle email, once, when adult buying or the owner's steps
  // open: it prefills an empty email box (never over saved details or what
  // was typed) and lets the saved-details fast path know the email is already
  // confirmed. Transient failures leave accountEmail undefined so reopening retries.
  const needsAccountEmail = accountEmail === undefined;
  useEffect(() => {
    if ((step?.kind !== 'owner' && purchase?.buyer !== 'self') || !needsAccountEmail) return;
    let cancelled = false;
    loadPurchaseAccountEmail()
      .then((data: any) => {
        if (cancelled) return;
        const email = typeof data?.email === 'string' ? data.email.trim().toLowerCase() : null;
        setAccountEmail(email);
        if (email) {
          setOwner((prev) => {
            if (prev.email.trim()) return prev;
            const next = { ...prev, email };
            ownerRef.current = next;
            return next;
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step?.kind, purchase?.buyer, userId, needsAccountEmail]);

  // 12-01: a busy search (Porkbun's limits) waits and offers a retry; a few
  // unchecked names are mentioned quietly; nothing says "Something went wrong"
  function searchTrouble(e: any, retry: () => void) {
    if (e?.code === 'search_busy') {
      setSearchBusy({ until: Date.now() + Number(e.retryAfterSeconds || 5) * 1000, onRetry: retry });
      setError('');
    } else {
      setError(t.searchFailed);
    }
  }

  async function loadIdeas({ more = false, hint = '' } = {}) {
    if (more) {
      if (loadingMoreRef.current || moreRoundsCount >= MAX_MORE_IDEA_ROUNDS || moreStatus === 'limit') return;
      loadingMoreRef.current = true;
      setLoadingMore(true);
      setMoreStatus('idle');
      setSearchBusy(null);
      const gen = flowGenRef.current;
      const existing = ideaRoundsRef.current.flat();
      const existingSet = new Set(existing.map((idea) => idea.domain.toLowerCase()));
      try {
        const data = await loadDomainIdeas({
          buildId,
          more: '1',
          hint: hint || undefined,
          exclude: existing.length ? existing.map((idea) => idea.domain).join(',') : undefined
        });
        if (flowGenRef.current !== gen) return;
        const incoming: DomainIdeaView[] = Array.isArray(data?.ideas) ? data.ideas : [];
        const fresh = incoming.filter((idea) => !existingSet.has(String(idea.domain || '').toLowerCase()));
        setSearchPartial(Boolean(data?.partial));
        if (fresh.length > 0) {
          setIdeaRounds((prev) => [...prev, fresh]);
          setMoreRoundsCount((count) => count + 1);
          setMoreStatus('idle');
        } else {
          setMoreStatus('empty');
        }
      } catch (e: any) {
        if (flowGenRef.current !== gen) return;
        const status = Number(e?.status || e?.response?.status || 0);
        if (e?.code === 'idea_limit_reached' || status === 429) {
          setMoreStatus('limit');
        } else if (e?.code === 'search_busy') {
          searchTrouble(e, () => void loadIdeas({ more: true, hint }));
        } else {
          setMoreStatus('error');
        }
      } finally {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
      return;
    }
    setLoading(true);
    setError('');
    setSearchBusy(null);
    setMoreStatus('idle');
    setMoreRoundsCount(0);
    try {
      const data = await loadDomainIdeas({ buildId, hint: hint || undefined });
      const initial: DomainIdeaView[] = Array.isArray(data?.ideas) ? data.ideas : [];
      setIdeaRounds(initial.length ? [initial] : []);
      setSearchPartial(Boolean(data?.partial));
    } catch (e: any) {
      searchTrouble(e, () => void loadIdeas({ more: false, hint }));
    } finally {
      setLoading(false);
    }
  }

  async function search() {
    if (!query.trim()) return;
    setLoading(true);
    setTypedNotice(null);
    setError('');
    setSearchBusy(null);
    setMoreStatus('idle');
    setMoreRoundsCount(0);
    try {
      const data = await searchDomains({ q: query });
      setSearchPartial(Boolean(data?.partial));
      const rows: any[] = data?.results || [];
      const found: DomainIdeaView[] = rows.filter((row) => row.available && row.price).map((row) => row.price);
      // A full address typed in: say plainly when it can't be had, and put it
      // first (picked) when it can.
      const typed = typedDomain(query);
      if (typed) {
        const row = rows.find((entry) => String(entry.domain).toLowerCase() === typed);
        if (!row) setTypedNotice({ domain: typed, reason: 'notOffered' });
        else if (!row.available || !row.price) setTypedNotice({ domain: typed, reason: 'taken' });
        else {
          found.sort((a, b) => (a.domain === typed ? -1 : b.domain === typed ? 1 : 0));
          for (const item of found) {
            if (item.domain === typed) item.best = true;
          }
        }
      }
      setIdeaRounds(found.length ? [found] : []);
    } catch (e: any) {
      searchTrouble(e, () => void search());
    } finally {
      setLoading(false);
    }
  }

  async function sendToParent(idea: DomainIdeaView) {
    const request = claimRequest('parent');
    if (!request) return;
    setSending(true);
    try {
      const result = await startDomainOrder({
        buildId,
        domain: idea.domain,
        parentEmail,
        lang: parentEmailLang(),
        // the price on screen, so the API can refuse a quote that has since
        // changed (that check is coming on the API side; today it keeps its
        // own quote, which the parent reviews before paying)
        priceCents: idea.priceCents,
        // the kid's request; the parent's page starts with it
        autoRenew: purchase?.renews ? autoRenew : undefined
      });
      if (request.current()) {
        setStep({
          kind: 'sent',
          idea,
          email: parentEmail.trim(),
          needsAdmin: Boolean(result?.needsAdmin),
          orderId: Number(result?.orderId || 0),
          resendAvailableAt: Number(result?.resendAvailableAt || 0) * 1000
        });
      }
    } catch (e: any) {
      if (request.current()) setError(e?.message || '');
    } finally {
      request.release();
      setSending(false);
    }
  }

  async function showConnectSetup(domainId: number, stillCurrent: () => boolean = () => true) {
    const how = await loadAppDomainConnect({ buildId, domainId });
    if (!stillCurrent()) return;
    setConnect({
      providerName: how?.provider?.name || how?.domainConnect?.providerName || null,
      providerSteps: how?.provider?.steps || how?.instructions?.plainSteps || [],
      domainConnectUrl: how?.domainConnect?.applyUrl || null,
      records: how?.instructions?.records || [],
      status: 'waiting'
    });
    setStep({ kind: 'connect', domainId });
  }

  async function startConnect() {
    const request = claimRequest('connect');
    if (!request) return;
    setError('');
    try {
      const added = await addAppDomain({ buildId, hostname });
      if (!request.current()) return;
      await showConnectSetup(added.domainId, request.current);
    } catch (e: any) {
      if (request.current()) setError(e?.message || '');
    } finally {
      request.release();
    }
  }

  async function checkConnect(domainId?: number) {
    if (!domainId || !connect) return;
    setConnect({ ...connect, status: 'checking' });
    try {
      const result = await checkAppDomain({ buildId, domainId });
      setConnect({
        ...connect,
        status: result?.status === 'live' ? 'connected' : result?.status === 'issuing' ? 'securing' : 'waiting'
      });
    } catch {
      setConnect({ ...connect, status: 'waiting' });
    }
  }

  // Re-check every 20 s while the connect screen is open (turns green by
  // itself once the member's settings reach us).
  useConnectPolling(step, connect?.status, checkConnect);

  const appTitle = app?.title || '';
  const freeUrl = info?.lumineUrl || info?.url || '';
  const freeHost = freeUrl ? addressHost(freeUrl) : '';
  const askContext = (label: string, excerpt: string) => ({
    kind: 'page',
    id: buildId,
    label,
    path: `/build/${buildId}/domain`,
    excerpt: `App web address screen for "${appTitle}". Free address: ${freeHost}. ${excerpt}`.slice(0, 600)
  });
  const renewalView: RenewalView = !purchase?.renews
    ? { mode: 'off' }
    : purchase.buyer === 'self'
      ? { mode: 'self', on: autoRenew, onChange: setAutoRenew }
      : { mode: 'request', on: autoRenew, onChange: setAutoRenew };
  const renewalFor = (idea: { domain: string }): RenewalView =>
    !included(idea)
      ? renewalView
      : purchase?.includedRenews
        ? {
            mode: 'self',
            included: true,
            on: includedRenewFor === idea.domain,
            onChange: (on) => setIncludedRenewFor(on ? idea.domain : '')
          }
        : { mode: 'off', included: true };
  // One Ask button per step, attached to the companion's tip (Mikey 11-29).
  const help = (label: string, excerpt: string) => (
    <AskAgentButton showLabelOnMobile label={t.askHelp} context={askContext(label, excerpt)} />
  );
  const stepAsk = (() => {
    if (!step || !userId) return null;
    switch (step.kind) {
      case 'intro':
        return <AskAgentButton showLabelOnMobile context={askContext('getting my own web address', 'Step: what a domain is.')} />;
      case 'find':
        return (
          <AskAgentButton
            showLabelOnMobile
            label={t.askIdeas}
            context={askContext(
              'ideas for my app’s web address',
              `Step: choosing a name. Shown: ${ideas
                .slice(0, 6)
                .map((idea) => `${idea.domain} $${(idea.priceCents / 100).toFixed(2)}`)
                .join(', ')}.`
            )}
          />
        );
      case 'parent':
        return help('asking my parent for my app’s web address', `Step: sending ${step.idea.domain} to a parent to approve and pay.`);
      case 'owner':
        return help(
          'buying my app’s web address',
          `Step: entering the owner's details for ${step.idea.domain} (the owner is the domain's legal owner), ${
            included(step.idea)
              ? `then registering it. The first year is included with their Family Membership, so nothing is paid now. Auto-renew from the second year: ${includedRenewFor === step.idea.domain ? 'on' : 'off'}`
              : `then paying on Stripe. Auto-renew: ${autoRenew ? 'on' : 'off'}`
          }.`
        );
      case 'sent':
        return help('waiting for my parent', `Step: ${step.idea.domain} was sent to a parent; waiting for them to approve and pay.`);
      case 'order':
        return help('my web address order', `Step: order ${step.orderId}, status ${order?.status || 'loading'}, stage ${order?.stage || 'unknown'}.`);
      case 'live':
        return help('my new web address', `Step: ${step.hostname} is live.`);
      case 'connect':
        return help(
          'connecting my domain',
          `Step: connecting ${hostname || 'a domain bought elsewhere'}. Provider: ${connect?.providerName || 'unknown'}. Status: ${connect?.status || 'not started'}.`
        );
      default:
        return null;
    }
  })();
  const pageTitle = !step
    ? t.introTitle
    : step.kind === 'owner'
      ? t.ownerTitle(step.idea.domain)
      : step.kind === 'order' && order
        ? orderStatusTitle(t, order)
        : step.kind === 'live'
          ? t.liveTitle(step.hostname)
          : step.kind === 'connect'
            ? t.connectTitle
            : step.kind === 'take_back'
              ? t.takeBackTitle(step.hostname)
              : step.kind === 'take_back_unavailable'
                ? step.hostname || t.takeBackGoneTitle
                : step.kind === 'parent'
                ? t.parentTitle
                : t.introTitle;
  // the share sheet, or the link copied (true) where there's none
  const shareAddress = async (url: string) => {
    if (navigator.share) {
      await navigator.share({ title: appTitle, url }).catch(() => {});
      return false;
    }
    return Boolean(await navigator.clipboard?.writeText(url).then(() => true, () => false));
  };

  return (
    <CheckoutSurface variant="page" label={pageTitle} onClose={closeFlow} closeLabel={t.backToApp}>
      <CheckoutAskContext.Provider value={stepAsk}>
      {!step && !userId && sessionLoaded && (
        <MessageView
          t={t}
          assistant={assistant}
          stepKey="sign-in"
          title={t.signInTitle}
          body={t.signInBody}
          primaryLabel={t.signIn}
          onPrimary={() => onOpenSigninModal()}
          secondaryLabel={t.backToApp}
          onSecondary={closeFlow}
        />
      )}
      {!step && loadFailed && (
        <MessageView
          t={t}
          assistant={assistant}
          stepKey="load-failed"
          title={t.pageLoadTitle}
          tip={t.tipOops}
          body={t.pageLoadBody}
          primaryLabel={t.tryAgain}
          onPrimary={() => setLoadAttempt((value) => value + 1)}
          secondaryLabel={t.backToApp}
          onSecondary={closeFlow}
        />
      )}
      {!step && !loadFailed && (userId || !sessionLoaded) && <SearchingView t={t} assistant={assistant} stepKey="loading" caption={t.searchingApp} onClose={closeFlow} />}
      {step?.kind === 'intro' && (
        <IntroView
          t={t}
          assistant={assistant}
          error={error}
          freeHost={freeHost}
          onFind={
            purchase?.open && info?.domainSalesEnabled
              ? () => {
                  setError('');
                  setStep({ kind: 'find' });
                  if (!ideas.length) void loadIdeas();
                }
              : undefined
          }
          onHaveOne={info?.customDomainsEnabled ? () => setStep({ kind: 'connect' }) : undefined}
          onClose={closeFlow}
        />
      )}
      {step?.kind === 'find' && (
        <FindView
          t={t}
          assistant={assistant}
          error={error}
          freeHost={freeHost}
          query={query}
          ideas={ideas}
          ideaRounds={ideaRounds}
          loading={loading}
          loadingMore={loadingMore}
          moreStatus={moreStatus}
          canLoadMore={moreRoundsCount < MAX_MORE_IDEA_ROUNDS}
          forParent={purchase?.buyer !== 'self'}
          typedNotice={typedNotice}
          buyerKnown={Boolean(purchase?.buyer)}
          onQuery={setQuery}
          onSearch={search}
          onBuy={(idea) => {
            setError('');
            setOwnerProblem('');
            // agreed for one name and its price only
            setOwnerAgreed(false);
            setStep(purchase?.buyer === 'self' ? { kind: 'owner', idea } : { kind: 'parent', idea });
          }}
          onUseOwn={info?.customDomainsEnabled ? () => setStep({ kind: 'connect' }) : undefined}
          onMoreIdeas={() => void loadIdeas({ more: true })}
          renewalFor={renewalFor}
          busy={searchBusy}
          partial={searchPartial}
        />
      )}
      {step?.kind === 'parent' && (
        <ParentRequestView
          t={t}
          assistant={assistant}
          error={error}
          idea={step.idea}
          email={parentEmail}
          sending={sending}
          onEmail={setParentEmail}
          onSend={() => sendToParent(step.idea)}
          onBack={() => setStep({ kind: 'find' })}
          renewal={renewalView}
        />
      )}
      {step?.kind === 'owner' && (
        <OwnerDetailsView
          t={t}
          assistant={assistant}
          error={error}
          idea={step.idea}
          details={owner}
          agreed={ownerAgreed}
          renewal={renewalFor(step.idea)}
          busy={paying}
          forgetting={forgettingSaved}
          problem={ownerProblem}
          onDetails={updateOwnerDetails}
          phoneDraft={ownerPhone}
          onPhoneDraft={updateOwnerPhone}
          onAgree={setOwnerAgreed}
          onPay={() => void payAsOwner(step.idea)}
          emailCheck={emailCheck}
          onBack={() => setStep({ kind: 'find' })}
          // saved details: straight to the check screen, Edit links (once email is confirmed)
          startPage={savedDetails === 'saved' && !ownerDetailsProblem(t, owner) && emailCheck.verified ? 3 : 0}
          saved={savedDetails}
          onSavedChoice={() => void forgetOrSkipSaved()}
        />
      )}
      {step?.kind === 'order' &&
        (order ? (
          <OrderStatusView
            t={t}
            assistant={assistant}
            order={order}
            cancelledReturn={cancelledReturn}
            refreshError={orderLookupError ? t.refreshFailed : ''}
            confirmedNote={confirmedEmailOrderId === step.orderId ? t.confirmEmailSuccess(order.domain) : ''}
            progress={progress && progress.orderId === step.orderId ? progress : null}
            buildId={buildId}
            appTitle={hasFromBuild ? '' : appTitle}
            onOpen={() => window.open(`https://${order.domain}`, '_blank', 'noopener,noreferrer')}
            onShare={() => shareAddress(`https://${order.domain}`)}
            onConfirmVerification={async () => {
              const targetOrderId = step.orderId;
              try {
                const result = await confirmDomainVerification({ buildId, orderId: targetOrderId });
                if (activeOrderIdRef.current !== targetOrderId) return { confirmed: false };
                if (result?.status === 'verified') {
                  if (result.order) {
                    setOrder(result.order);
                  } else {
                    setOrderAttempt((value) => value + 1);
                  }
                  setConfirmedEmailOrderId(targetOrderId);
                  refreshDomainProgress(buildId);
                  return { confirmed: true };
                }
                return { confirmed: false, error: t.confirmEmailError };
              } catch (e: any) {
                if (activeOrderIdRef.current !== targetOrderId) return { confirmed: false };
                const status = Number(e?.status || 0);
                if (status === 409) {
                  setOrderAttempt((value) => value + 1);
                  refreshDomainProgress(buildId);
                }
                const message =
                  status >= 400 && status < 500 && checkoutLang === 'en' && typeof e?.message === 'string' && e.message.trim()
                    ? e.message.trim()
                    : t.confirmEmailError;
                return { confirmed: false, error: message };
              }
            }}
            onTryAgain={() => {
              setOrder(null);
              // an included address that couldn't be registered is theirs again: ask anew
              setPurchase(null);
              navigate(
                explicitCheckoutLang
                  ? `/build/${buildId}/domain?lang=${explicitCheckoutLang}`
                  : `/build/${buildId}/domain`,
                { replace: true }
              );
              openOwnFlow();
            }}
            onResume={async (acceptPriceCents?: number) => {
              const result = await resumeDomainCheckout({ buildId, orderId: step.orderId, acceptPriceCents, lang: checkoutLang });
              if (result?.checkoutUrl) window.location.assign(result.checkoutUrl);
              return result;
            }}
            onClose={closeFlow}
          />
        ) : orderLookupError ? (
          <MessageView
            t={t}
            assistant={assistant}
            stepKey="order-lookup-failed"
            title={t.orderLookupTitle}
            tip={t.tipOops}
            body={t.orderLookupBody}
            note={orderLookupError}
            noteTone="error"
            primaryLabel={t.checkAgain}
            onPrimary={() => {
              setOrderLookupError('');
              setOrderAttempt((value) => value + 1);
            }}
            secondaryLabel={t.backToApp}
            onSecondary={closeFlow}
          />
        ) : (
          <SearchingView t={t} assistant={assistant} stepKey="order-loading" caption={t.searchingOrder} onClose={closeFlow} />
        ))}
      {step?.kind === 'live' && (
        <LiveView
          t={t}
          assistant={assistant}
          domain={step.hostname}
          onOpen={() => window.open(`https://${step.hostname}`, '_blank', 'noopener,noreferrer')}
          onShare={() => shareAddress(`https://${step.hostname}`)}
          onDone={closeFlow}
        />
      )}
      {step?.kind === 'sent' && (
        <MessageView
          t={t}
          assistant={assistant}
          stepKey="sent"
          title={step.needsAdmin ? t.checkingTitle : t.sentTitle}
          tip={step.needsAdmin ? t.tipChecking : t.tipSent}
          body={step.needsAdmin ? t.checkingBody(step.email) : t.sentBodyEmailed(step.email, step.idea.domain)}
          note={
            sentResend === 'sent' ? t.parentResent : sentResend === 'wait' ? t.resendWait : sentResend === 'failed' ? t.resendFailed : undefined
          }
          secondaryLabel={
            step.needsAdmin || !step.orderId
              ? undefined
              : sentResend === 'sending'
                ? t.resending
                : step.resendAvailableAt > Date.now()
                  ? `${t.parentSendAgain} (${formatResendCountdown(step.resendAvailableAt - Date.now())})`
                  : t.parentSendAgain
          }
          onSecondary={() => {
            if (step.resendAvailableAt > Date.now() || sentResend === 'sending') return;
            setSentResend('sending');
            resendParentEmail({ buildId, orderId: step.orderId })
              .then((data: any) => {
                setSentResend('sent');
                setStep({ ...step, resendAvailableAt: Number(data?.resendAvailableAt || 0) * 1000 });
              })
              .catch((error: any) => {
                setSentResend(error?.status === 429 ? 'wait' : 'failed');
                if (error?.resendAvailableAt) setStep({ ...step, resendAvailableAt: Number(error.resendAvailableAt) * 1000 });
              });
          }}
          primaryLabel={t.done}
          onPrimary={closeFlow}
        />
      )}
      {step?.kind === 'take_back' && (
        <TakeBackDomainView
          t={t}
          assistant={assistant}
          domain={step.hostname}
          appTitle={appTitle}
          busy={takeBackBusy}
          done={takeBackDone}
          error={takeBackError}
          onConfirm={async () => {
            if (takeBackBusy) return;
            setTakeBackBusy(true);
            setTakeBackError('');
            try {
              await removeAppDomain({ buildId, domainId: step.domainId });
              refreshDomainProgress(buildId);
              setTakeBackDone(true);
            } catch (e: any) {
              setTakeBackError(e?.message || t.actionFailed);
            } finally {
              setTakeBackBusy(false);
            }
          }}
          onCancel={closeFlow}
        />
      )}
      {step?.kind === 'take_back_unavailable' && (
        <MessageView
          t={t}
          assistant={assistant}
          stepKey="take-back-unavailable"
          title={step.hostname || t.takeBackGoneTitle}
          body={
            step.hostname
              ? step.statusLine || t.takeBackNotRemovableBody
              : t.takeBackGoneBody
          }
          primaryLabel={t.backToApp}
          onPrimary={closeFlow}
        />
      )}
      {step?.kind === 'connect' && (
        <ConnectView
          t={t}
          assistant={assistant}
          error={error}
          hostname={hostname}
          onHostname={setHostname}
          onConnect={startConnect}
          onClose={closeFlow}
          stage={connect ? 'setup' : 'enter'}
          providerName={connect?.providerName || null}
          providerSteps={connect?.providerSteps || []}
          domainConnectUrl={connect?.domainConnectUrl || null}
          records={connect?.records || []}
          status={connect?.status || 'waiting'}
          onCheck={() => checkConnect(step.domainId)}
        />
      )}
      </CheckoutAskContext.Provider>
    </CheckoutSurface>
  );
}

function useConnectPolling(step: Step, status: string | undefined, check: (domainId?: number) => void) {
  const domainId = step?.kind === 'connect' ? step.domainId : undefined;
  useEffect(() => {
    if (!domainId || status === 'connected') return;
    const timer = window.setInterval(() => check(domainId), 20_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [domainId, status]);
}
