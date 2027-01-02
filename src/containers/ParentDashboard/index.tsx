import { trackEvent } from '~/helpers/analytics';
import { isAnalyticsForegroundActive } from '~/helpers/analyticsActivity';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import InvalidPage from '~/components/InvalidPage';
import Loading from '~/components/Loading';
import { isLumineHost, isTwinkleNetworkHost } from '~/constants/siteBrand';
import { isMikeyOperator } from '~/constants/defaultValues';
import { useAppContext } from '~/contexts';
import { useMyState } from '~/helpers/hooks';
import { handoffToTwinkleOrigin } from '~/helpers/originHandoff';
import TwinkleLogo from '~/containers/App/Header/TwinkleLogo';
import AdminChildSwitcher, { type AdminCandidate } from './AdminChildSwitcher';
import AddChild, {
  MadeNotice,
  type MadeChild,
  inviteErrorText,
  type ParentLink
} from './AddChild';
import type { KeptForChild } from './ChildTools';
import JoinAsParent from './JoinAsParent';
import { openLoginAsChild, openSignupAs } from '~/helpers/signupPasses';
import {
  forgetParentInvite,
  keepParentInvite,
  readChildToMake,
  readParentInvite
} from '~/helpers/parentInvite';
import { chosenParentLang, saveParentLang } from './parentLang';
import AppCover from './AppCover';
import ChildActivity from './ChildActivity';
import ChildSignIn from './ChildSignIn';
import CheerDrawer from './CheerDrawer';
import FeedbackDrawer from './FeedbackDrawer';
import ExploreShowcase from './ExploreShowcase';
import GrowthCard from './GrowthCard';
import AskGuide from '~/containers/Guide/AskGuide';
import MagazineGuide from './MagazineGuide';
import {
  detectParentLang,
  PARENT_COPY,
  type ParentCopy,
  type ParentLang
} from './copy';
import ParentBetaBar from './ParentBetaBar';
import ParentHeader from './ParentHeader';
import StudentsThisWeek from './StudentsThisWeek';
import type {
  CheerKind,
  ConciergeNote,
  DashboardPayload,
  DashboardPreferences,
  StudentsWeek
} from './types';
import { useOffenseBetaGate } from '~/helpers/hooks/useOffenseBetaGate';
import './parentDashboard.css';

import {
  guardianSessionFromResponse,
  readGuardianSession,
  saveGuardianSession as saveStoredSession,
  type GuardianSession as StoredParentSession
} from '~/helpers/guardianSession';

function appendLangParam(rawUrl: string, lang: ParentLang): string {
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    parsed.searchParams.set('lang', lang);
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function isLocalPreviewHost() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
}


function greetingFor(t: ParentCopy, hour: number) {
  if (hour >= 5 && hour < 12) return { text: t.greetMorning, night: false };
  if (hour >= 12 && hour < 18) return { text: t.greetAfternoon, night: false };
  if (hour >= 18) return { text: t.greetEvening, night: true };
  return { text: t.greetLate, night: true };
}

function formatJoinDate(epochSeconds: number, lang: ParentLang) {
  if (!Number.isFinite(epochSeconds) || epochSeconds <= 0) return '';
  try {
    return new Intl.DateTimeFormat(lang === 'ko' ? 'ko-KR' : 'en-US', {
      year: 'numeric',
      month: lang === 'ko' ? 'long' : 'short'
    }).format(new Date(epochSeconds * 1000));
  } catch {
    return '';
  }
}

type PlanTone = 'active' | 'trial' | 'academy' | 'free';

function planPill(
  plan: DashboardPayload['plan'],
  t: ParentCopy
): { label: string; tone: PlanTone } {
  switch (plan.kind) {
    case 'lumine_pass_active':
      return { label: t.planPillActive, tone: 'active' };
    case 'lumine_pass_trial':
      return {
        label:
          typeof plan.trialDaysLeft === 'number' && plan.trialDaysLeft >= 0
            ? `${t.planPillTrial} · ${plan.trialDaysLeft}${
                plan.trialDaysLeft === 1 ? t.planPillDayLeft : t.planPillDaysLeft
              }`
            : t.planPillTrial,
        tone: 'trial'
      };
    case 'academy_enrolled':
      return { label: t.planPillIncluded, tone: 'academy' };
    case 'grandfathered_legacy':
      return { label: t.planPillLegacy, tone: 'active' };
    default:
      return { label: t.planPillFree, tone: 'free' };
  }
}

function samePreferences(a: DashboardPreferences, b: DashboardPreferences) {
  return (
    a.digestLang === b.digestLang &&
    a.weeklyDigestEnabled === b.weeklyDigestEnabled &&
    a.coPlayRemindersEnabled === b.coPlayRemindersEnabled
  );
}

function PlayIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" />
    </svg>
  );
}

function HeartIcon({ color = 'currentColor', size = 15 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true">
      <path d="M12 21s-7.5-4.6-9.6-9.3C1 8.4 3 5 6.4 5c2.1 0 3.6 1.2 4.4 2.5h2.4C14 6.2 15.5 5 17.6 5 21 5 23 8.4 21.6 11.7 19.5 16.4 12 21 12 21z" />
    </svg>
  );
}

function CheckIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m5 12.5 4.5 4.5L19 7.5"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Rounded #fff7ed "dinner-table question" panel with a working Copy button.
function DinnerQuestion({ t, text }: { t: ParentCopy; text: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    []
  );
  useEffect(() => {
    setCopied(false);
  }, [text]);

  async function handleCopy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      }
      setCopied(true);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="pd-dinner">
      <span className="pd-dinner-icon" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 22 22">
          <path
            d="M4 4h14a2 2 0 012 2v8a2 2 0 01-2 2H9l-4 3.5V16H4a2 2 0 01-2-2V6a2 2 0 012-2z"
            fill="#ff8c00"
          />
          <circle cx="7.5" cy="10" r="1.3" fill="#fff" />
          <circle cx="11" cy="10" r="1.3" fill="#fff" />
          <circle cx="14.5" cy="10" r="1.3" fill="#fff" />
        </svg>
      </span>
      <div className="pd-dinner-copy">
        <div className="pd-dinner-label">{t.conciergeDinnerLabel}</div>
        <p className="pd-dinner-text">{text}</p>
        <button
          type="button"
          className={`pd-mini pd-mini-orange${copied ? ' is-done' : ''}`}
          onClick={handleCopy}
        >
          {copied ? (
            <CheckIcon size={14} />
          ) : (
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <rect x="4" y="4" width="8" height="8" rx="2" stroke="currentColor" strokeWidth="1.5" />
              <path d="M2 9.5V3a1 1 0 011-1h6.5" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          )}
          <span aria-live="polite">{copied ? t.conciergeCopied : t.conciergeCopy}</span>
        </button>
      </div>
    </div>
  );
}

function MarkReadButton({
  t,
  note,
  busy,
  onMarkRead
}: {
  t: ParentCopy;
  note: ConciergeNote;
  busy: boolean;
  onMarkRead: (note: ConciergeNote) => void;
}) {
  if (note.parentReadAt) {
    return (
      <span className="pd-mini is-done" role="status">
        <CheckIcon />
        {t.conciergeReadDone}
      </span>
    );
  }
  return (
    <button
      type="button"
      className="pd-mini"
      disabled={busy}
      onClick={() => onMarkRead(note)}
    >
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="6.4" stroke="currentColor" strokeWidth="1.6" />
      </svg>
      {t.conciergeMarkRead}
    </button>
  );
}

export default function ParentDashboard({
  onAuthorizedChange,
  onLogout
}: {
  onAuthorizedChange?: (allowed: boolean) => void;
  // given to a signed-in parent account, which has no other way out
  onLogout?: () => void;
} = {}) {
  const location = useLocation();
  const navigate = useNavigate();
  const gate = useOffenseBetaGate(onAuthorizedChange, {
    scope: 'guardian'
  });

  const requestAccessLink = useAppContext(
    (v) => v.requestHelpers.requestParentDashboardLink
  );
  const startParentSession = useAppContext(
    (v) => v.requestHelpers.startParentDashboardSession
  );
  const loadDashboardView = useAppContext(
    (v) => v.requestHelpers.loadParentDashboardView
  );
  const savePreferences = useAppContext(
    (v) => v.requestHelpers.saveParentDashboardPreferences
  );
  const sendCheer = useAppContext(
    (v) => v.requestHelpers.sendParentDashboardCheer
  );
  const markNoteRead = useAppContext(
    (v) => v.requestHelpers.markParentConciergeNoteRead
  );
  const loadAdminCandidates = useAppContext(
    (v) => v.requestHelpers.loadParentDashboardAdminCandidates
  );

  const loadParentLinks = useAppContext(
    (v) => v.requestHelpers.loadParentLinks
  );
  const { limitedAccountKind, verifiedEmail } = useMyState();
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );

  const [lang, setLang] = useState<ParentLang>(() =>
    detectParentLang(location.search)
  );
  const [session, setSession] = useState<StoredParentSession | null>(() =>
    readGuardianSession()
  );
  // a parent account, or one of Mikey's own two accounts seeing the same page
  const isParentAccount = limitedAccountKind === 'parent';
  // (once the server answers with their list), unless he looks as someone else
  const seesAsParent =
    isMikeyOperator(gate.userId) && !gate.simulateLoggedOut && !session;
  const [linksLoaded, setLinksLoaded] = useState(false);
  const actsAsParent = isParentAccount || (seesAsParent && linksLoaded);
  // The plan's extras and its emails are for emailed-link parents. A parent
  // account sees only the membership card, once the server offers it.
  const familyPlanShown = !actsAsParent;
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [newReplies, setNewReplies] = useState(0);
  const openFeedback = useCallback(() => setFeedbackOpen(true), []);
  const closeFeedback = useCallback(() => setFeedbackOpen(false), []);
  const [links, setLinks] = useState<ParentLink[]>([]);
  const [grown, setGrown] = useState<string[]>([]);
  // approved children who are still making their account
  const [finishing, setFinishing] = useState<string[]>([]);
  const [studentsWeek, setStudentsWeek] = useState<StudentsWeek | null>(null);
  // the link their child sent them
  const connectWithCode = useAppContext(
    (v) => v.requestHelpers.connectChildWithCode
  );
  const [inviteCode, setInviteCode] = useState(() => {
    keepParentInvite(location.hash);
    return readParentInvite();
  });
  const [inviteError, setInviteError] = useState('');
  const usingInvite = useRef(false);
  const [makingChild, setMakingChild] = useState(false);
  const [madeChild, setMadeChild] = useState<MadeChild | null>(null);
  // the first child's account: the page changes to their dashboard under the
  // parent's eyes, so what to pass on moves to its top
  const [madeFirst, setMadeFirst] = useState(false);
  const [kept, setKept] = useState<Record<number, KeptForChild>>({});
  const [joinSkipped, setJoinSkipped] = useState(false);
  // Stripe's page comes back to /parent?checked=1 (or 0)
  const checked = new URLSearchParams(location.search).get('checked');
  const returnedFromCard =
    checked === '1' ? 'finished' : checked === '0' ? 'left' : null;
  // the check was for a teen who has an account: it ends under their name
  const checkedChildId = Number(new URLSearchParams(location.search).get('child')) || 0;
  const makingRef = useRef(false);
  makingRef.current = makingChild;
  const dashboardRef = useRef<DashboardPayload | null>(null);
  const [selectedChildId, setSelectedChildId] = useState<number | null>(() => {
    const raw = new URLSearchParams(location.search).get('childUserId');
    const n = Number(raw || 0);
    return Number.isSafeInteger(n) && n > 0 ? n : session?.childUserId ?? null;
  });

  const [exchanging, setExchanging] = useState(false);
  const [loadingView, setLoadingView] = useState(false);
  // their dashboard has been asked for and answered, whatever the answer
  const [viewSettled, setViewSettled] = useState(false);
  const settledOnce = useRef(false);
  settledOnce.current ||= viewSettled;
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [authenticated, setAuthenticated] = useState<boolean>(false);
  const [error, setError] = useState('');

  // Parent magic-link sign-in state
  const [email, setEmail] = useState('');
  const [sendingLink, setSendingLink] = useState(false);
  const [linkSentMsg, setLinkSentMsg] = useState('');

  // Admin "Designate Child" state
  const [pinnedAccounts, setPinnedAccounts] = useState<AdminCandidate[]>([]);
  const [searchResults, setSearchResults] = useState<AdminCandidate[]>([]);
  const [searchingCandidates, setSearchingCandidates] = useState(false);

  // Live Cheer Drawer state (open while activeCheerBuildId is set)
  const [activeCheerBuildId, setActiveCheerBuildId] = useState<number | null>(
    null
  );
  const [cheerKind, setCheerKind] = useState<CheerKind>('played_together');
  const [cheerNote, setCheerNote] = useState('');
  const [cheerBusy, setCheerBusy] = useState(false);
  const [cheerError, setCheerError] = useState('');
  const openCheerBuildIdRef = useRef<number | null>(null);
  const [toast, setToast] = useState<{
    text: string;
    simulated: boolean;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Canonical preferences form draft (syncs strictly from server response, never optimistic!)
  const [prefDraft, setPrefDraft] = useState<DashboardPreferences | null>(null);
  const [prefSaving, setPrefSaving] = useState(false);
  const [prefSavedBanner, setPrefSavedBanner] = useState<{
    text: string;
    simulated: boolean;
  } | null>(null);
  const [readBusyKey, setReadBusyKey] = useState<string | null>(null);
  const [linkExchangeError, setLinkExchangeError] = useState('');
  const openMembershipPage = useAppContext(
    (v) => v.requestHelpers.openLuminePassParentPage
  );
  const [openingPlan, setOpeningPlan] = useState(false);
  const [planNote, setPlanNote] = useState('');

  const mountedRef = useRef(true);
  const fetchSeqRef = useRef(0);
  const searchSeqRef = useRef(0);
  const activeChildIdRef = useRef<number | null>(null);
  const exchangeSeq = useRef(0);
  const exchangedTokensRef = useRef<Set<string>>(new Set());
  const prevAuthContextRef = useRef<{
    userId: number | null | undefined;
    simulateLoggedOut: boolean;
  }>({ userId: gate.userId, simulateLoggedOut: gate.simulateLoggedOut });
  const t = PARENT_COPY[lang];

  activeChildIdRef.current = dashboard?.child?.userId ?? null;
  dashboardRef.current = dashboard;
  openCheerBuildIdRef.current = activeCheerBuildId;

  const retireParentSession = useCallback((message?: string) => {
    fetchSeqRef.current += 1;
    saveStoredSession(null);
    setSession(null);
    setLoadingView(false);
    setDashboard(null);
    setAuthenticated(false);
    setPrefDraft(null);
    setSelectedChildId(null);
    setActiveCheerBuildId(null);
    setCheerNote('');
    setToast(null);
    setPrefSavedBanner(null);
    setFeedbackOpen(false);
    setNewReplies(0);
    if (message) setError(message);
  }, []);
  const endFeedbackSession = useCallback(
    () =>
      retireParentSession(
        lang === 'ko'
          ? '로그인 링크가 만료되었습니다. 새 링크를 받아 주세요.'
          : 'Your sign-in link expired. Please ask for a new one.'
      ),
    [lang, retireParentSession]
  );

  const isStage5Origin =
    isTwinkleNetworkHost || isLumineHost || isLocalPreviewHost();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(
    () => () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    },
    []
  );

  const showToast = useCallback((text: string, simulated: boolean) => {
    setToast({ text, simulated });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const openCheerDrawer = useCallback((buildId: number) => {
    setActiveCheerBuildId(buildId);
    setCheerError('');
    setToast(null);
  }, []);

  const selectCheerApp = useCallback((buildId: number) => {
    setActiveCheerBuildId(buildId);
    setCheerError('');
  }, []);

  const closeCheerDrawer = useCallback(() => {
    setActiveCheerBuildId(null);
  }, []);

  // the sign-in window opens in the language of this page
  function handleJoin(as: 'parent' | 'parentLogin') {
    saveParentLang(lang);
    openSignupAs(as);
    onOpenSigninModal();
  }

  // out of the parent account, and the log in window opens for the child
  function handleLogInAsChild(username: string) {
    saveParentLang(lang);
    onLogout?.();
    openLoginAsChild(username);
    onOpenSigninModal();
  }

  const handleSelectLang = useCallback((next: ParentLang) => {
    setLang(next);
    saveParentLang(next);
  }, []);

  // Exchange 1-time #token=... from email link safely
  const pendingHashToken = useMemo(() => {
    const hash = new URLSearchParams(
      String(location.hash || '').replace(/^#/, '')
    );
    return (hash.get('token') || '').trim();
  }, [location.hash]);

  useEffect(() => {
    if (!gate.allowed) return;
    if (!pendingHashToken || exchangedTokensRef.current.has(pendingHashToken)) {
      return;
    }
    exchangedTokensRef.current.add(pendingHashToken);
    const seq = ++exchangeSeq.current;
    retireParentSession();
    setExchanging(true);
    setLinkExchangeError('');
    setError('');
    navigate(
      { pathname: location.pathname, search: location.search, hash: '' },
      { replace: true }
    );
    startParentSession({
      token: pendingHashToken,
      simulateLoggedOut: gate.simulateLoggedOut
    })
      .then((res: any) => {
        if (!mountedRef.current || exchangeSeq.current !== seq) return;
        const nextSession = guardianSessionFromResponse(res);
        const requestedChildId = Number(new URLSearchParams(location.search).get('childUserId'));
        setSelectedChildId(
          nextSession.childUserId ??
          (Number.isSafeInteger(requestedChildId) && requestedChildId > 0 ? requestedChildId : null)
        );
        saveStoredSession(nextSession);
        setSession(nextSession);
        setLinkExchangeError('');
      })
      .catch((err: any) => {
        if (mountedRef.current && exchangeSeq.current === seq) {
          setLinkExchangeError(err?.message || 'Sign-in link expired.');
        }
      })
      .finally(() => {
        if (mountedRef.current && exchangeSeq.current === seq) setExchanging(false);
      });
  }, [
    gate.allowed,
    gate.simulateLoggedOut,
    location.pathname,
    location.search,
    navigate,
    pendingHashToken,
    retireParentSession
  ]);

  // Clear all cross-user/cross-mode state whenever the signed-in account,
  // simulateLoggedOut toggle, or beta authorization flips.
  useEffect(() => {
    const prev = prevAuthContextRef.current;
    const contextChanged =
      prev.userId !== gate.userId ||
      prev.simulateLoggedOut !== gate.simulateLoggedOut;
    prevAuthContextRef.current = {
      userId: gate.userId,
      simulateLoggedOut: gate.simulateLoggedOut
    };
    if (!gate.allowed || contextChanged) {
      fetchSeqRef.current += 1;
      searchSeqRef.current += 1;
      setDashboard(null);
      setAuthenticated(false);
      setPrefDraft(null);
      setPinnedAccounts([]);
      setSearchResults([]);
      setActiveCheerBuildId(null);
      setToast(null);
      setPrefSavedBanner(null);
      if (contextChanged) {
        // the one they just signed up in
        setLang((current) => chosenParentLang() || current);
        setLinks([]);
        setGrown([]);
        setFinishing([]);
        setStudentsWeek(null);
        setInviteError('');
        setMakingChild(false);
        setMadeChild(null);
        setKept({});
        setLinksLoaded(false);
        setViewSettled(false);
        saveStoredSession(null);
        setSession(null);
        setSelectedChildId(null);
        setFeedbackOpen(false);
        setNewReplies(0);
        setLinkExchangeError('');
      }
    }
  }, [gate.allowed, gate.simulateLoggedOut, gate.userId]);

  // Load canonical dashboard payload from server with sequence guard
  const measuredDashboard = useRef(false);
  const fetchDashboard = useCallback(async () => {
    if (!gate.allowed || exchanging || pendingHashToken) return;
    // a form being filled in stays; loaded once it's done
    if (makingRef.current && !dashboardRef.current) return;
    if (!session?.token && !gate.ownerTools && !isParentAccount) {
      setLoadingView(false);
      return;
    }
    const seq = ++fetchSeqRef.current;
    setLoadingView(true);
    setError('');
    try {
      const res = await loadDashboardView({
        childUserId: selectedChildId ?? undefined,
        lang,
        sessionToken: session?.token,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      if (!mountedRef.current || seq !== fetchSeqRef.current) return;
      if (res?.authenticated && res?.dashboard) {
        if (selectedChildId && res.dashboard.child.userId !== selectedChildId) {
          retireParentSession(lang === 'ko' ? '자녀 계정을 다시 확인해 주세요.' : 'Please check the child account.');
          return;
        }
        setAuthenticated(true);
        if (!measuredDashboard.current && isAnalyticsForegroundActive()) {
          measuredDashboard.current = true;
          trackEvent('onboarding_step', {flow:'parent_dashboard',step:'loaded'});
        }
        setDashboard(res.dashboard);
        setPrefDraft(res.dashboard.controls.preferences);
        setPrefSavedBanner(null);
      } else {
        setAuthenticated(false);
        setDashboard(null);
        setPrefDraft(null);
      }
    } catch (err: any) {
      if (!mountedRef.current || seq !== fetchSeqRef.current) return;
      if (err?.code === 'parent_session_invalid' || err?.status === 403 || err?.status === 404) {
        retireParentSession(
          lang === 'ko'
            ? '로그인 링크가 만료되었습니다. 다시 로그인해 주세요.'
            : err?.message || 'Sign-in link expired.'
        );
      } else {
        setError(
          lang === 'ko'
            ? '학부모 페이지를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'
            : err?.message || 'Could not load Parent Dashboard.'
        );
      }
    } finally {
      if (mountedRef.current && seq === fetchSeqRef.current) {
        setLoadingView(false);
        setViewSettled(true);
      }
    }
  }, [
    exchanging,
    gate.allowed,
    gate.simulateLoggedOut,
    lang,
    gate.ownerTools,
    isParentAccount,
    pendingHashToken,
    retireParentSession,
    selectedChildId,
    session?.token
  ]);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  // Who is connected, and who still has to say yes. Checked again while someone
  // is waiting; the dashboard opens by itself once a child is connected.
  const waitingForChild =
    finishing.length > 0 || links.some((link) => link.state === 'child');
  useEffect(() => {
    if (!isParentAccount && !seesAsParent) return;
    let current = true;
    let retry = 0;
    let tries = 0;
    let loaded = false;
    let asking = false;
    let refused = false;
    const check = () => {
      if (asking) return;
      asking = true;
      window.clearTimeout(retry);
      loadParentLinks()
        .then((res: any) => {
          if (!current || !Array.isArray(res?.links)) return;
          setLinks(res.links);
          setGrown(Array.isArray(res.grown) ? res.grown : []);
          setFinishing(Array.isArray(res.finishing) ? res.finishing : []);
          setStudentsWeek(res.studentsWeek || null);
          loaded = true;
          setLinksLoaded(true);
        })
        .catch((err: any) => {
          // the page works without the list, but someone back from the card page
          // waits for it: asked again, less and less often
          if (!current || waitingForChild || loaded) return;
          // signed out or not theirs: asking again changes nothing
          if ([401, 403, 404].includes(err?.status)) {
            refused = true;
            return;
          }
          tries += 1;
          retry = window.setTimeout(checkIfSeen, Math.min(2000 * tries, 30_000));
        })
        .finally(() => {
          asking = false;
        });
    };
    // a hidden page asks once it is looked at again
    const checkIfSeen = () => {
      if (!loaded && !refused && !document.hidden) check();
    };
    document.addEventListener('visibilitychange', checkIfSeen);
    window.addEventListener('online', checkIfSeen);
    check();
    const timer = waitingForChild
      ? window.setInterval(() => {
          if (!document.hidden) check();
        }, 8000)
      : 0;
    return () => {
      current = false;
      window.clearInterval(timer);
      window.clearTimeout(retry);
      document.removeEventListener('visibilitychange', checkIfSeen);
      window.removeEventListener('online', checkIfSeen);
    };
  }, [gate.userId, isParentAccount, seesAsParent, waitingForChild]);
  useEffect(() => {
    // their dashboard first, so the form isn't redrawn under them
    if (returnedFromCard && !checkedChildId && linksLoaded && viewSettled) setMakingChild(true);
  }, [returnedFromCard, checkedChildId, linksLoaded, viewSettled]);
  // from the email that says their reply was confirmed: on to the username
  const cameToMake = new URLSearchParams(location.search).get('make') === '1';
  useEffect(() => {
    if (cameToMake && isParentAccount && linksLoaded && viewSettled) setMakingChild(true);
  }, [cameToMake, isParentAccount, linksLoaded, viewSettled]);
  // a child under 14 handed their parent the sign-up: their account comes next
  useEffect(() => {
    if (isParentAccount && linksLoaded && !links.length && readChildToMake()) {
      setMakingChild(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isParentAccount, linksLoaded]);
  // the code leaves the address bar, and a link opened later counts too
  useEffect(() => {
    if (!keepParentInvite(location.hash)) return;
    setInviteCode(readParentInvite());
    setInviteError('');
    navigate(`${location.pathname}${location.search}`, { replace: true });
  }, [location.hash, location.pathname, location.search, navigate]);
  useEffect(() => {
    if (!isParentAccount || !linksLoaded || !inviteCode || usingInvite.current)
      return;
    usingInvite.current = true;
    connectWithCode({ code: inviteCode })
      .then((res: any) => {
        done();
        if (mountedRef.current) setLinks(res.links);
      })
      .catch((err: any) => {
        if (mountedRef.current) setInviteError(err?.code || 'failed');
        // no answer: the link still works, so the next visit tries again
        if (!err?.code || err.code === 'too_many_tries') return;
        done();
      })
      .finally(() => {
        usingInvite.current = false;
      });
    function done() {
      forgetParentInvite();
      if (mountedRef.current) setInviteCode('');
    }
  }, [isParentAccount, linksLoaded, inviteCode, connectWithCode]);
  const connectedCount = links.filter((link) => link.state === 'active').length;
  const seenConnectedCount = useRef<number | null>(null);
  useEffect(() => {
    // a form being filled in stays; the page follows once it's done
    if (!linksLoaded) {
      seenConnectedCount.current = null;
      return;
    }
    if (makingChild || connectedCount === seenConnectedCount.current) return;
    const isFirstLook = seenConnectedCount.current === null;
    seenConnectedCount.current = connectedCount;
    // the page's own first load covers what was connected already
    if (isParentAccount && !isFirstLook) void fetchDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectedCount, linksLoaded, makingChild]);

  // Load Owner Admin "Designate Child" presets when viewing as Owner Admin
  const designatedByOwner = Boolean(dashboard?.viewer?.designatedByOwner);
  useEffect(() => {
    if (!gate.allowed || !designatedByOwner || gate.simulateLoggedOut) {
      setPinnedAccounts([]);
      return;
    }
    let cancelled = false;
    loadAdminCandidates({ queryText: '' })
      .then((res: any) => {
        if (!cancelled && Array.isArray(res?.pinnedTestAccounts)) {
          setPinnedAccounts(res.pinnedTestAccounts);
        }
      })
      .catch(() => {
        // ignore if not admin
      });
    return () => {
      cancelled = true;
    };
  }, [designatedByOwner, gate.allowed, gate.simulateLoggedOut]);

  const handleSearchCandidates = useCallback(
    async (q: string) => {
      const seq = ++searchSeqRef.current;
      if (!q) {
        setSearchResults([]);
        setSearchingCandidates(false);
        return;
      }
      setSearchingCandidates(true);
      try {
        const res = await loadAdminCandidates({ queryText: q });
        if (mountedRef.current && seq === searchSeqRef.current) {
          setSearchResults(Array.isArray(res?.matches) ? res.matches : []);
        }
      } catch {
        if (mountedRef.current && seq === searchSeqRef.current) {
          setSearchResults([]);
        }
      } finally {
        if (mountedRef.current && seq === searchSeqRef.current) {
          setSearchingCandidates(false);
        }
      }
    },
    []
  );

  const handleSelectChild = useCallback((childId: number) => {
    if (childId === activeChildIdRef.current) return;
    fetchSeqRef.current += 1;
    setMakingChild(false);
    setDashboard(null);
    setPrefDraft(null);
    setLoadingView(true);
    setCheerNote('');
    setPlanNote('');
    setSelectedChildId(childId);
    setActiveCheerBuildId(null);
    setToast(null);
    setPrefSavedBanner(null);
  }, []);

  async function handleSendSignInLink(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || sendingLink) return;
    setSendingLink(true);
    setError('');
    try {
      const res = await requestAccessLink({
        email: trimmed,
        lang,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      setLinkSentMsg(res?.message?.[lang] || t.signInSentTitle);
    } catch (err: any) {
      setError(err?.message || 'Could not send sign-in link.');
    } finally {
      setSendingLink(false);
    }
  }

  function handleSignOutParentSession() {
    retireParentSession();
    setPinnedAccounts([]);
    setSearchResults([]);
    setLinkSentMsg('');
    setEmail('');
  }

  async function handleSubmitCheer() {
    const buildId = activeCheerBuildId;
    // Read-only simulated preview of a real member: cheers stay off entirely
    if (!dashboard || cheerBusy || buildId === null) return;
    if (dashboard.viewer.simulatedWrites || dashboard.controls.cheersMuted) return;
    const targetChildId = dashboard.child.userId;
    setCheerBusy(true);
    setCheerError('');
    setError('');
    try {
      const res = await sendCheer({
        childUserId: targetChildId,
        buildId,
        cheerKind,
        noteText: cheerNote.trim(),
        lang,
        sessionToken: session?.token,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      if (!mountedRef.current || activeChildIdRef.current !== targetChildId) {
        return;
      }
      const simulated = Boolean(res?.simulated);
      if (!res?.cheer || typeof res.cheersCount !== 'number') {
        throw new Error(lang === 'ko' ? '응원이 전달되었는지 확인하지 못했습니다.' : 'Could not confirm your cheer.');
      }
      showToast(simulated ? t.cheerSavedSim : t.cheerSavedLive, simulated);
      // Close and clear only if the drawer still shows the app just cheered
      if (openCheerBuildIdRef.current === buildId) {
        setCheerNote('');
        setActiveCheerBuildId(null);
      }
      if (res?.cheer) {
        setDashboard((prev) =>
          prev && prev.child.userId === targetChildId
            ? {
                ...prev,
                portfolio: prev.portfolio.map((app) =>
                  app.buildId === buildId
                    ? { ...app, cheersCount: res.cheersCount }
                    : app
                ),
                controls: {
                  ...prev.controls,
                  recentCheers: [
                    res.cheer,
                    ...prev.controls.recentCheers
                  ].slice(0, 10)
                }
              }
            : prev
        );
      }
    } catch (err: any) {
      if (!mountedRef.current) return;
      if (err?.code === 'parent_session_invalid') {
        retireParentSession(err?.message || 'Sign-in link expired.');
      } else {
        const message = err?.message || 'Could not send cheer.';
        // The drawer may be closed while the send is in flight: never drop
        // the failure silently, show it on the page instead
        if (openCheerBuildIdRef.current === buildId) {
          setCheerError(message);
        } else {
          setError(message);
        }
      }
    } finally {
      if (mountedRef.current) setCheerBusy(false);
    }
  }

  async function handleSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    if (!dashboard || !prefDraft || prefSaving) return;
    const targetChildId = dashboard.child.userId;
    setPrefSaving(true);
    setError('');
    setPrefSavedBanner(null);
    try {
      const res = await savePreferences({
        childUserId: targetChildId,
        patch: {
          digestLang: prefDraft.digestLang,
          weeklyDigestEnabled: prefDraft.weeklyDigestEnabled,
          coPlayRemindersEnabled: prefDraft.coPlayRemindersEnabled
        },
        sessionToken: session?.token,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      if (!mountedRef.current || activeChildIdRef.current !== targetChildId) {
        return;
      }
      // Canonical server state ONLY — apply exact server-validated preferences!
      if (!res?.preferences) {
        throw new Error(lang === 'ko' ? '저장되었는지 확인하지 못했습니다.' : 'Could not confirm saved preferences.');
      }
      setPrefDraft(res.preferences);
      setDashboard((prev) =>
        prev && prev.child.userId === targetChildId
          ? {
              ...prev,
              controls: { ...prev.controls, preferences: res.preferences }
            }
          : prev
      );
      const simulated = Boolean(res?.simulated);
      setPrefSavedBanner({
        text: simulated ? t.prefSavedSim : t.prefSavedLive,
        simulated
      });
    } catch (err: any) {
      if (!mountedRef.current) return;
      if (err?.code === 'parent_session_invalid') {
        retireParentSession(err?.message || 'Sign-in link expired.');
      } else {
        setError(err?.message || 'Could not save preferences.');
      }
    } finally {
      if (mountedRef.current) setPrefSaving(false);
    }
  }

  async function handleMarkNoteRead(
    noteId: number,
    source: 'entry' | 'piece_a_note'
  ) {
    if (!dashboard || readBusyKey) return;
    const targetChildId = dashboard.child.userId;
    const busyKey = `${source}-${noteId}`;
    setReadBusyKey(busyKey);
    setError('');
    try {
      const res = await markNoteRead({
        childUserId: targetChildId,
        noteId,
        source,
        sessionToken: session?.token,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      if (!mountedRef.current || activeChildIdRef.current !== targetChildId) {
        return;
      }
      if (typeof res?.parentReadAt === 'number' && res.parentReadAt > 0) {
        const readAt = res.parentReadAt;
        setDashboard((prev) =>
          prev && prev.child.userId === targetChildId
            ? {
                ...prev,
                concierge: {
                  ...prev.concierge,
                  notes: prev.concierge.notes.map((n) =>
                    n.id === noteId && n.source === source
                      ? { ...n, parentReadAt: readAt }
                      : n
                  )
                }
              }
            : prev
        );
      }
    } catch (err: any) {
      if (!mountedRef.current) return;
      if (err?.code === 'parent_session_invalid') {
        retireParentSession(err?.message || 'Sign-in link expired.');
      } else {
        setError(err?.message || 'Could not mark note read.');
      }
    } finally {
      if (mountedRef.current) setReadBusyKey(null);
    }
  }

  const prefsDirty = Boolean(
    prefDraft &&
      dashboard &&
      !samePreferences(prefDraft, dashboard.controls.preferences)
  );

  // Strict stealth beta gate: match Piece A by returning null while checking
  // so unauthorized callers never see an extra spinner before <InvalidPage />.
  if (gate.checking) {
    return null;
  }
  if (!gate.allowed) {
    return <InvalidPage />;
  }

  // Signed out on the main site, this page is where a parent starts. The email
  // link stays for parents who were sent one.
  const showsJoin =
    !isTwinkleNetworkHost &&
    !isLumineHost &&
    !gate.userId &&
    !gate.simulateLoggedOut &&
    !joinSkipped &&
    !linkExchangeError &&
    !error;
  const greeting = greetingFor(t, new Date().getHours());

  // a parent account, or a parent here by the emailed link
  const canGiveFeedback = actsAsParent || Boolean(session?.token && authenticated);
  const feedbackCard = (
    <div className="pd-card pd-feedback-card">
      <div>
        <h3>{t.feedbackCardTitle}</h3>
        <p>{t.feedbackCardBody}</p>
      </div>
      <button type="button" className="pd-btn pd-btn-blue" onClick={openFeedback}>
        {t.feedbackOpen}
      </button>
    </div>
  );
  const addChild = (
    <AddChild
      t={t}
      lang={lang}
      parentId={Number(gate.userId || 0)}
      links={links}
      key={gate.userId}
      grown={grown}
      finishing={finishing}
      // on a full page it stands at the top
      inviteError={dashboard ? '' : inviteError}
      making={makingChild}
      returned={returnedFromCard}
      ready={settledOnce.current}
      checkedChildId={checkedChildId}
      onReturnSeen={() => navigate('/parent', { replace: true })}
      made={madeFirst && dashboard ? null : madeChild}
      kept={kept}
      onKeep={(linkId, next) =>
        setKept((all) => ({ ...all, [linkId]: { ...all[linkId], ...next } }))
      }
      onLogInAsChild={onLogout ? handleLogInAsChild : undefined}
      onMaking={setMakingChild}
      onMade={(made) => {
        setMadeChild(made);
        setMadeFirst(!dashboard);
      }}
      email={isParentAccount ? verifiedEmail || '' : ''}
      onLinks={(next) => {
        setLinks(next);
        // the child on the page may be the one just disconnected
        if (
          selectedChildId &&
          !designatedByOwner &&
          !next.some(
            (link) =>
              link.state === 'active' && link.child?.userId === selectedChildId
          )
        ) {
          setSelectedChildId(null);
        }
      }}
    />
  );

  function billingHref(d: DashboardPayload) {
    return isStage5Origin
      ? `/billing/manage?lang=${lang}&childUserId=${d.child.userId}`
      : appendLangParam(d.plan.billingManageUrl, lang);
  }

  async function handleOpenMembership(childUserId: number) {
    if (openingPlan) return;
    setOpeningPlan(true);
    setPlanNote('');
    try {
      if (!isStage5Origin) {
        // the membership opens on twinkle.network only
        const nextPath = `/parent?lang=${lang}&childUserId=${childUserId}#pd-membership`;
        const targetOrigin = 'https://www.twinkle.network';
        if (!(await handoffToTwinkleOrigin({ targetOrigin, nextPath }))) {
          window.location.assign(`${targetOrigin}${nextPath}`);
        }
        return;
      }
      const result = await openMembershipPage({ childUserId, lang });
      // they moved on to another child or page while it was opening
      if (!mountedRef.current || activeChildIdRef.current !== childUserId) {
        return;
      }
      if (result?.path) navigate(result.path);
      else if (result?.alreadyActive) {
        navigate(`/billing/manage?lang=${lang}&childUserId=${childUserId}`);
      } else setPlanNote(t.planStartChecking);
    } catch {
      if (activeChildIdRef.current === childUserId) {
        setPlanNote(t.planStartError);
      }
    } finally {
      if (mountedRef.current) setOpeningPlan(false);
    }
  }

  function renderDashboard(d: DashboardPayload) {
    const startsPlan = actsAsParent && d.plan.card === 'start';
    const childName = d.child.username;
    const childLink = links.find((link) => link.child?.userId === d.child.userId);
    const unusedLink = links.find(
      (link) => link.used === false && link.child?.userId === d.child.userId
    );
    const pill = planPill(d.plan, t);
    const lastDay = d.weeklyRhythm.calendar7d[d.weeklyRhythm.calendar7d.length - 1];
    const activeToday = Boolean(lastDay?.active);
    const joinLabel = formatJoinDate(d.child.joinDate, lang);
    const hasApps = d.portfolio.length > 0;
    const notes = d.concierge.notes.slice(0, 3);
    const leadNote = notes[0] || null;
    const earlierNotes = notes.slice(1);
    const readOnly = d.viewer.simulatedWrites;

    return (
      <main className="pd-main">
        {error || inviteError ? (
          <div className="pd-shell">
            <div className="pd-status-err" role="alert">
              {error || inviteErrorText(t, inviteError)}
            </div>
          </div>
        ) : null}
        {madeFirst && madeChild ? (
          <div
            className="pd-shell"
            ref={(node) => {
              if (!node || node.dataset.shown) return;
              node.dataset.shown = 'yes';
              node.scrollIntoView({ block: 'center' });
            }}
          >
            <MadeNotice t={t} made={madeChild} />
          </div>
        ) : null}
        {unusedLink?.child ? (
          <div className="pd-shell">
            <ChildSignIn
              lang={lang}
              username={unusedLink.child.username}
              learner={unusedLink.needsCard}
              onLogIn={onLogout ? handleLogInAsChild : undefined}
            />
          </div>
        ) : null}

        {/* ============ Above-the-fold 5/7 Studio Hero ============ */}
        <section className="pd-hero" id="pd-apps" aria-labelledby="pd-hero-title">
          <div className="pd-shell pd-grid12">
            <div className="pd-hero-left">
              <div className="pd-greet">
                <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
                  {greeting.night ? (
                    <path d="M20 5a11 11 0 1 0 7 17A9 9 0 0 1 20 5z" fill="#ffcb32" />
                  ) : (
                    <>
                      <circle cx="16" cy="16" r="7" fill="#ffcb32" />
                      <path
                        d="M16 3v3.5M16 25.5V29M3 16h3.5M25.5 16H29M6.8 6.8l2.5 2.5M22.7 22.7l2.5 2.5M6.8 25.2l2.5-2.5M22.7 9.3l2.5-2.5"
                        stroke="#ffcb32"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                    </>
                  )}
                </svg>
                <span>{greeting.text}</span>
              </div>

              <div className="pd-kid">
                <div className="pd-kid-av" aria-hidden="true">
                  <span>{d.child.displayInitial}</span>
                  {activeToday ? <i className="pd-kid-live" /> : null}
                </div>
                <div className="pd-kid-copy">
                  <b>{childName}</b>
                  <span>
                    {activeToday
                      ? t.kidActiveToday
                      : joinLabel
                        ? `${t.kidMemberSince} ${joinLabel}`
                        : `${childName}${t.heroSubtitle}`}
                  </span>
                </div>
              </div>

              {!d.viewer.designatedByOwner && d.viewer.linkedChildren.length > 1 ? (
                <div className="pd-kid-switch" role="group">
                  {d.viewer.linkedChildren.map((kid) => (
                    <button
                      key={kid.userId}
                      type="button"
                      className="pd-acct"
                      aria-pressed={kid.userId === d.child.userId}
                      onClick={() => handleSelectChild(kid.userId)}
                    >
                      <i className="pd-acct-dot" aria-hidden="true" />
                      {kid.username}
                    </button>
                  ))}
                </div>
              ) : null}

              <h1 id="pd-hero-title" className="pd-hero-title">
                {hasApps ? t.heroTitlePre : t.heroTitleEmptyPre}
                <span className="pd-hero-name">{childName}</span>
                {hasApps ? t.heroTitlePost : t.heroTitleEmptyPost}
              </h1>
              {d.activity ? (
                <ChildActivity lang={lang} dashboard={d} learner={childLink?.needsCard} />
              ) : (
                <p className="pd-hero-sub">{t.heroLead}</p>
              )}

              <div className="pd-stats">
                <div className="pd-stat">
                  <b className="pd-num">{d.portfolio.length}</b>
                  <span>{t.heroQuickApps}</span>
                </div>
                <i className="pd-vr" aria-hidden="true" />
                <div className="pd-stat">
                  <b className="pd-num">
                    {d.weeklyRhythm.activeDays7d}
                    <small>/7</small>
                  </b>
                  <span>{t.heroQuickActive}</span>
                </div>
                <i className="pd-vr" aria-hidden="true" />
                <div className="pd-stat">
                  <b className="pd-num">
                    {d.learningSnapshots.wordBattle.wordsMasteredTotal}
                  </b>
                  <span>{t.heroQuickWords}</span>
                </div>
              </div>

              <div className="pd-trust">
                {familyPlanShown ? (
                <div className="pd-trust-row">
                  <span className="pd-trust-ic is-gold" aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 16 16">
                      <path
                        d="M8 1.5l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.3l-3.8 2 .7-4.3-3.1-3 4.3-.6z"
                        fill="#ffcb32"
                        stroke="#e0a800"
                        strokeWidth="1"
                      />
                    </svg>
                  </span>
                  <span className="pd-trust-text">
                    <i className={`pd-pdot is-${pill.tone}`} aria-hidden="true" />
                    <b>{d.plan.statusLabel[lang]}</b>
                  </span>
                  <a href={d.plan.kind === 'academy_enrolled' ? '#pd-membership' : billingHref(d)}>{t.trustManage}</a>
                </div>
                ) : null}
                <div className="pd-trust-row">
                  <span className="pd-trust-ic is-blue" aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 16 16">
                      <rect x="3" y="7" width="10" height="7.5" rx="2" fill="#418ceb" />
                      <path
                        d="M5.2 7V5.2a2.8 2.8 0 015.6 0V7"
                        stroke="#418ceb"
                        strokeWidth="1.7"
                        fill="none"
                      />
                      <circle cx="8" cy="10.6" r="1.1" fill="#fff" />
                    </svg>
                  </span>
                  <span className="pd-trust-text is-muted">{t.privacyPill}</span>
                </div>
              </div>
            </div>

            <div className="pd-hero-right">
              <div className="pd-shelf-head">
                <h2 id="pd-portfolio-heading">{t.portfolioTitle}</h2>
                <p>{t.portfolioSub}</p>
              </div>

              {hasApps ? (
                <div className="pd-shelf">
                  {d.portfolio.map((app, index) => (
                    <article key={app.buildId} className="pd-card pd-app">
                      <a
                        className="pd-cover"
                        href={app.playUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${t.portfolioPlayAria}: ${app.title}`}
                      >
                        <AppCover
                          title={app.title}
                          thumbnailUrl={app.thumbnailUrl}
                          index={index}
                        />
                        <span className="pd-flag is-left">
                          {app.hasCustomDomain ? (
                            <>
                              <span className="pd-flag-check">
                                <CheckIcon size={11} />
                              </span>
                              {t.portfolioCustomDomain}
                            </>
                          ) : (
                            <>
                              <i className="pd-flag-square" aria-hidden="true" />
                              {t.portfolioLumineApp}
                            </>
                          )}
                        </span>
                        <span className="pd-flag is-right pd-num">
                          <i className="pd-flag-live" aria-hidden="true" />v
                          {app.versionCount}
                        </span>
                      </a>
                      <div className="pd-app-body">
                        <div>
                          <h3 className="pd-app-title">{app.title}</h3>
                          <a
                            className="pd-domain"
                            href={app.playUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              aria-hidden="true"
                            >
                              <circle cx="12" cy="12" r="9" />
                              <path d="M3 12h18M12 3c2.7 3 2.7 15 0 18M12 3c-2.7 3-2.7 15 0 18" />
                            </svg>
                            {app.hostLabel}
                          </a>
                        </div>
                        <dl className="pd-app-stats">
                          <div>
                            <dd className="pd-num">v{app.versionCount}</dd>
                            <dt>{t.portfolioUpdatesLabel}</dt>
                          </div>
                          <i className="pd-vr" aria-hidden="true" />
                          <div>
                            <dd className="pd-num">{app.uniquePlayers}</dd>
                            <dt>
                              {app.uniquePlayers === 1
                                ? t.portfolioPlayerLabel
                                : t.portfolioPlayersLabel}
                            </dt>
                          </div>
                          <i className="pd-vr" aria-hidden="true" />
                          <div>
                            <dd className="pd-num">{app.cheersCount}</dd>
                            <dt>
                              {app.cheersCount === 1
                                ? t.portfolioCheerLabel
                                : t.portfolioCheersLabel}
                            </dt>
                          </div>
                        </dl>
                        <div className="pd-app-actions">
                          <a
                            className="pd-btn pd-btn-green"
                            href={app.playUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <PlayIcon />
                            {t.portfolioPlayBtn}
                          </a>
                          <button
                            type="button"
                            className="pd-btn pd-btn-soft"
                            disabled={d.controls.cheersMuted}
                            onClick={() => openCheerDrawer(app.buildId)}
                          >
                            <HeartIcon color="#ff8c00" />
                            {d.controls.cheersMuted ? t.cheersMuted : t.portfolioCheerBtn}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="pd-card pd-shelf-empty">
                  <span className="pd-shelf-empty-art" aria-hidden="true">
                    <AppCover title="" thumbnailUrl={null} index={2} />
                  </span>
                  <h3>{t.portfolioEmptyTitle}</h3>
                  <p>{t.portfolioEmptyBody}</p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ============ 7/5 Mentor Postcard + Family Membership ============ */}
        <section className="pd-sec" id="pd-membership-sec">
          <div className="pd-shell pd-grid12">
            <article
              className={`pd-card pd-postcard${
                leadNote && !leadNote.parentReadAt ? ' is-unread' : ''
              }`}
              aria-labelledby="pd-concierge-heading"
            >
              <div className="pd-stamp" aria-hidden="true">
                <svg width="38" height="38" viewBox="0 0 40 40">
                  <path
                    d="M20 4l4.5 9.5 10.5 1.3-7.7 7.2 2 10.4L20 27.3l-9.3 5.1 2-10.4L5 14.8l10.5-1.3z"
                    fill="#ff8c00"
                  />
                </svg>
              </div>
              <div className="pd-eyebrow" id="pd-concierge-heading">
                {t.conciergeEyebrow}
              </div>

              {leadNote ? (
                <>
                  <div className="pd-author">
                    <span className="pd-author-av" aria-hidden="true">
                      <svg width="26" height="26" viewBox="0 0 26 26">
                        <circle cx="13" cy="13" r="11" fill="#28b62c" />
                        <path
                          d="M13 6l1.8 3.9 4.2.5-3.1 2.9.8 4.2L13 15.4l-3.7 2.1.8-4.2L7 10.4l4.2-.5z"
                          fill="#fff"
                        />
                      </svg>
                    </span>
                    <div>
                      <b>
                        {leadNote.authorLabel}
                        {!leadNote.parentReadAt ? (
                          <i className="pd-unread" role="img" aria-label={t.conciergeUnread} />
                        ) : null}
                      </b>
                      <span className="pd-num">{leadNote.weekKey}</span>
                    </div>
                  </div>
                  <h3 className="pd-postcard-title">{leadNote.headline[lang]}</h3>
                  <p className="pd-letter">{leadNote.body[lang]}</p>
                  {leadNote.dinnerStarter[lang] ? (
                    <DinnerQuestion t={t} text={leadNote.dinnerStarter[lang]} />
                  ) : null}
                  <div className="pd-post-foot">
                    <span className="pd-sig">{t.conciergeSig}</span>
                    <MarkReadButton
                      t={t}
                      note={leadNote}
                      busy={readBusyKey === `${leadNote.source}-${leadNote.id}`}
                      onMarkRead={(n) => handleMarkNoteRead(n.id, n.source)}
                    />
                  </div>

                  {earlierNotes.length > 0 ? (
                    <div className="pd-earlier">
                      <div className="pd-eyebrow">{t.conciergeEarlier}</div>
                      {earlierNotes.map((note) => (
                        <div key={`${note.source}-${note.id}`} className="pd-earlier-note">
                          <div className="pd-earlier-head">
                            <span className="pd-earlier-meta">
                              <b>{note.headline[lang]}</b>
                              <span className="pd-num">
                                {note.authorLabel} · {note.weekKey}
                              </span>
                            </span>
                            <MarkReadButton
                              t={t}
                              note={note}
                              busy={readBusyKey === `${note.source}-${note.id}`}
                              onMarkRead={(n) => handleMarkNoteRead(n.id, n.source)}
                            />
                          </div>
                          <p>{note.body[lang]}</p>
                          {note.dinnerStarter[lang] ? (
                            <DinnerQuestion t={t} text={note.dinnerStarter[lang]} />
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </>
              ) : (
                <>
                  <div className="pd-author">
                    <span className="pd-author-av" aria-hidden="true">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M5 6.5h14v9H9.5L5 19V6.5z"
                          stroke="#28b62c"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    <div>
                      <b>{t.conciergeFallbackBadge}</b>
                    </div>
                  </div>
                  <p className="pd-letter">{t.conciergeNoLiveNote}</p>
                  <DinnerQuestion
                    t={t}
                    text={d.concierge.fallbackConversationStarter[lang]}
                  />
                </>
              )}
            </article>

            {familyPlanShown || d.plan.card ? (
            <article
              id="pd-membership"
              className="pd-card pd-member"
              aria-labelledby="pd-member-title"
            >
              <div className="pd-eyebrow">{t.planSectionLabel}</div>
              <div className="pd-member-top">
                <span className="pd-pass" aria-hidden="true">
                  <svg width="30" height="30" viewBox="0 0 30 30">
                    <rect x="3" y="7" width="24" height="16" rx="4" fill="#fff" />
                    <rect x="3" y="11" width="24" height="3" fill="#0f172a" />
                    <rect x="6" y="17" width="9" height="2.5" rx="1.2" fill="#418ceb" />
                    <circle cx="22" cy="18.5" r="2.4" fill="#61e265" />
                  </svg>
                </span>
                <div>
                  <h3 id="pd-member-title">
                    {startsPlan ? t.planStartTitle : d.plan.statusLabel[lang]}
                  </h3>
                  <span className={`pd-plan-pill is-${pill.tone}`}>
                    <i aria-hidden="true" />
                    {pill.label}
                  </span>
                </div>
              </div>
              <p className="pd-member-intro">
                {startsPlan ? t.planStartSummary : d.plan.summary[lang]}
              </p>
              {!startsPlan && Array.isArray(d.plan.includedHighlights) &&
              d.plan.includedHighlights.length > 0 ? (
                <ul className="pd-pillars">
                  {d.plan.includedHighlights.map((item, idx) => (
                    <li key={idx}>
                      <span className="pd-chk" aria-hidden="true">
                        <svg width="13" height="13" viewBox="0 0 13 13">
                          <path
                            d="M2.5 6.8l2.6 2.6 5.4-5.6"
                            stroke="#fff"
                            strokeWidth="2.2"
                            fill="none"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                      <span>{item[lang]}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {d.plan.graduationNote ? (
                <p className="pd-grad-note">{d.plan.graduationNote[lang]}</p>
              ) : null}
              {d.plan.nextBillingDate &&
              (d.plan.kind === 'lumine_pass_active' ||
                d.plan.kind === 'lumine_pass_trial') ? (
                <p className="pd-billing-line">
                  {d.plan.cancelAtPeriodEnd
                    ? t.planCancelAtEnd
                    : `${t.planNextBilling} · ${d.plan.nextBillingDate}`}
                </p>
              ) : null}
              {startsPlan ? (
                <div className="pd-member-action">
                  <button
                    type="button"
                    className="pd-btn pd-btn-blue"
                    disabled={openingPlan}
                    onClick={() => handleOpenMembership(d.child.userId)}
                  >
                    {t.planStartBtn}
                  </button>
                  {planNote ? <p role="status">{planNote}</p> : null}
                </div>
              ) : d.plan.kind !== 'academy_enrolled' ? (
                <div className="pd-member-action">
                  <a className="pd-btn pd-btn-blue" href={billingHref(d)}>{t.planManageBtn}</a>
                </div>
              ) : null}
              <p className="pd-footnote">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.2" />
                  <path
                    d="M12 11v5.5M12 7.5v.01"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
                <span>
                  {!isStage5Origin ? `${t.planAcademyOriginNote} ` : ''}
                  {startsPlan ? t.planStartArena : t.planArenaExclusion}
                </span>
              </p>
            </article>
            ) : null}
          </div>
        </section>

        <section className="pd-sec">
          <div className="pd-shell">
            <StudentsThisWeek lang={lang} week={d.studentsWeek} dashboard={d} />
            {actsAsParent ? <AskGuide lang={lang} /> : null}
            <MagazineGuide t={t} lang={lang} learning={d.learningSnapshots} />
          </div>
        </section>

        {/* ============ 5/7 Growth Pentagon + Exploration Showcase ============ */}
        <section className="pd-sec" id="pd-growth" aria-labelledby="pd-fivestat-heading">
          <div className="pd-shell">
            <div className="pd-sec-head">
              <div>
                <div className="pd-eyebrow">{t.growthEyebrow}</div>
                <h2 id="pd-fivestat-heading">{t.fiveStatTitle}</h2>
              </div>
              <p>{t.fiveStatSub}</p>
            </div>
            <div className="pd-grid12">
              <div className="pd-growth-col">
                <GrowthCard
                  t={t}
                  lang={lang}
                  fiveStatGrowth={d.fiveStatGrowth}
                  weeklyRhythm={d.weeklyRhythm}
                  appCount={d.portfolio.length}
                />
              </div>
              <div className="pd-explore-col">
                <ExploreShowcase t={t} snapshots={d.learningSnapshots} />
              </div>
            </div>
          </div>
        </section>

        {/* ============ Parent Controls + Recent Parent Cheers ============ */}
        <section className="pd-sec" id="pd-controls" aria-labelledby="pd-controls-heading">
          <div className="pd-shell">
            <div className="pd-sec-head">
              <div>
                <div className="pd-eyebrow">{t.controlsEyebrow}</div>
                <h2 id="pd-controls-heading">
                  {familyPlanShown ? t.controlsTitle : t.cheersOnlyTitle}
                </h2>
              </div>
              {familyPlanShown ? <p>{t.controlsSub}</p> : null}
            </div>
            <div className="pd-grid12">
              {prefDraft && familyPlanShown ? (
                <form className="pd-card pd-prefs" onSubmit={handleSavePreferences}>
                  <div className="pd-row">
                    <div className="pd-row-text">
                      <h4 id="pd-pref-digest-lang">{t.prefDigestLang}</h4>
                      <p>{t.prefDigestLangDesc}</p>
                    </div>
                    <div className="pd-seg" role="group" aria-labelledby="pd-pref-digest-lang">
                      {(['ko', 'en'] as const).map((dl) => (
                        <button
                          key={dl}
                          type="button"
                          disabled={prefSaving}
                          aria-pressed={prefDraft.digestLang === dl}
                          onClick={() =>
                            setPrefDraft((prev) =>
                              prev ? { ...prev, digestLang: dl } : prev
                            )
                          }
                        >
                          {dl === 'ko' ? '한국어' : 'English'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(
                    [
                      ['weeklyDigestEnabled', t.prefWeeklyDigest],
                      ['coPlayRemindersEnabled', t.prefCoPlay]
                    ] as const
                  ).map(([key, label]) => (
                    <div className="pd-row" key={key}>
                      <div className="pd-row-text">
                        <h4 id={`pd-pref-${key}`}>{label}</h4>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        className="pd-switch"
                        disabled={prefSaving}
                        aria-checked={prefDraft[key]}
                        aria-labelledby={`pd-pref-${key}`}
                        onClick={() =>
                          setPrefDraft((prev) =>
                            prev ? { ...prev, [key]: !prev[key] } : prev
                          )
                        }
                      />
                    </div>
                  ))}

                  <div className="pd-prefs-foot">
                    {prefSavedBanner && !prefsDirty ? (
                      <span
                        className={`pd-save-state${
                          prefSavedBanner.simulated ? ' is-sim' : ''
                        }`}
                        role="status"
                      >
                        <i aria-hidden="true" />
                        {prefSavedBanner.text}
                      </span>
                    ) : (
                      <span
                        className={`pd-save-state${prefsDirty ? ' is-dirty' : ''}`}
                        role="status"
                      >
                        <i aria-hidden="true" />
                        {prefsDirty ? t.prefDirty : t.prefAllSaved}
                      </span>
                    )}
                    <button
                      type="submit"
                      className="pd-btn pd-btn-blue"
                      disabled={prefSaving || !prefsDirty}
                    >
                      <CheckIcon />
                      {prefSaving ? t.prefSaving : t.prefSaveBtn}
                    </button>
                  </div>
                </form>
              ) : null}

              <aside className="pd-card pd-cheers" aria-labelledby="pd-cheers-title">
                <div className="pd-card-h">
                  <h3 id="pd-cheers-title">{t.recentCheersTitle}</h3>
                  <span className="pd-count-pill pd-num">
                    {d.controls.recentCheers.length}
                  </span>
                </div>
                <p className="pd-card-note">{t.recentCheersSub}</p>
                {d.controls.recentCheers.length === 0 ? (
                  <p className="pd-cheers-empty">{t.recentCheersEmpty}</p>
                ) : (
                  <ul className="pd-cheer-list">
                    {d.controls.recentCheers.map((ch) => (
                      <li key={`${ch.id}-${ch.createdAt}`} className="pd-cheer">
                        <div className="pd-cheer-app">
                          <HeartIcon color="#ff8c00" size={12} />
                          {ch.buildTitle}
                        </div>
                        <p className="pd-cheer-note">
                          {ch.noteText ||
                            (ch.cheerKind === 'played_together'
                              ? t.cheerKindPlayed
                              : ch.cheerKind === 'applause'
                                ? t.cheerKindApplause
                                : t.cheerKindProud)}
                        </p>
                        {ch.reply ? (
                          <p className="pd-cheer-note">
                            <strong>{childName} · </strong>{ch.reply === 'thanks' ? t.replyThanks : t.replyPlay}
                          </p>
                        ) : null}
                        <div className="pd-cheer-by">
                          <span className="pd-p-av" aria-hidden="true">
                            {(ch.parentDisplayLabel || '·').slice(0, 1).toUpperCase()}
                          </span>
                          {ch.parentDisplayLabel}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {d.controls.cheersMuted ? <p>{t.cheersMuted}</p> : hasApps ? (
                  <button
                    type="button"
                    className="pd-btn pd-btn-orange pd-cheers-send"
                    onClick={() => openCheerDrawer(d.portfolio[0].buildId)}
                  >
                    <HeartIcon color="#fff" />
                    {t.recentCheersSend}
                  </button>
                ) : null}
              </aside>
            </div>

            {actsAsParent ? addChild : null}
            {canGiveFeedback ? feedbackCard : null}

            {/* Hard Privacy Wall footer */}
            <footer className="pd-priv">
              <span className="pd-priv-ico" aria-hidden="true">
                <svg width="34" height="34" viewBox="0 0 26 26">
                  <path
                    d="M13 2.5 21 5.6v6c0 5-3.4 9-8 10.4-4.6-1.4-8-5.4-8-10.4v-6z"
                    fill="#28b62c"
                  />
                  <rect x="9.2" y="11" width="7.6" height="6" rx="1.6" fill="#fff" />
                  <path
                    d="M10.7 11V9.6a2.3 2.3 0 0 1 4.6 0V11"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="1.4"
                  />
                </svg>
              </span>
              <div>
                <h2>{t.privacyFooterTitle}</h2>
                <p>{t.privacyFooterBody}</p>
              </div>
            </footer>
          </div>
        </section>

        <CheerDrawer
          t={t}
          open={!d.controls.cheersMuted && d.portfolio.some((app) => app.buildId === activeCheerBuildId)}
          childName={childName}
          apps={d.portfolio}
          activeBuildId={activeCheerBuildId}
          cheerKind={cheerKind}
          cheerNote={cheerNote}
          busy={cheerBusy}
          readOnly={readOnly}
          onSelectApp={selectCheerApp}
          error={cheerError}
          onSelectKind={setCheerKind}
          onChangeNote={setCheerNote}
          onSubmit={handleSubmitCheer}
          onClose={closeCheerDrawer}
        />
      </main>
    );
  }

  return (
    <div className="pd-page" lang={lang}>
      {authenticated && dashboard?.viewer.designatedByOwner ? (
        <AdminChildSwitcher
          lang={lang}
          currentChildId={dashboard.child.userId}
          currentChildUsername={dashboard.child.username}
          simulatedWrites={dashboard.viewer.simulatedWrites}
          pinnedAccounts={pinnedAccounts}
          searchResults={searchResults}
          searching={searchingCandidates}
          onSelectChild={handleSelectChild}
          onSearch={handleSearchCandidates}
        />
      ) : null}

      <ParentHeader
        lang={lang}
        onSelectLang={handleSelectLang}
        onHome={() => {
          setJoinSkipped(false);
          navigate(`/parent?lang=${lang}`);
        }}
        links={
          authenticated && dashboard ? (
            <nav className="pd-links" aria-label={t.navSectionsLabel}>
              <a href="#pd-apps">{t.navApps}</a>
              <a href="#pd-growth">{t.navGrowth}</a>
              {familyPlanShown ? (
                <a href="#pd-membership">{t.navMembership}</a>
              ) : null}
            </nav>
          ) : null
        }
        newReplies={newReplies}
        onFeedback={canGiveFeedback ? openFeedback : undefined}
        onSignOut={
          session || onLogout
            ? onLogout || handleSignOutParentSession
            : undefined
        }
      />

      {pendingHashToken || exchanging || (loadingView &&
        !dashboard &&
        !(isParentAccount && linksLoaded && !connectedCount)) ? (
        <div className="pd-shell pd-loading">
          <Loading />
        </div>
      ) : isParentAccount && (!authenticated || !dashboard) ? (
        <main className="pd-shell pd-family">
          {error ? (
            <div className="pd-status-err" role="alert">
              {error}
            </div>
          ) : null}
          {addChild}
          <StudentsThisWeek lang={lang} week={studentsWeek} />
          {actsAsParent ? <AskGuide lang={lang} /> : null}
          <MagazineGuide t={t} lang={lang} />
          {feedbackCard}
        </main>
      ) : (!authenticated || !dashboard) && showsJoin ? (
        <JoinAsParent
          t={t}
          lang={lang}
          invited={Boolean(inviteCode)}
          onJoin={() => {
            handleJoin('parent');
          }}
          onLogIn={() => handleJoin('parentLogin')}
          onUseEmailLink={() => setJoinSkipped(true)}
        />
      ) : !authenticated || !dashboard ? (
        /* Passwordless Parent Sign-In View */
        <main className="pd-shell-narrow pd-signin-wrap">
          <section className="pd-card pd-signin-card" aria-labelledby="pd-signin-title">
            <div className="pd-signin-brand">
              <span className="pd-signin-logo">
                <TwinkleLogo
                  alwaysVisible
                  linkHome={false}
                  style={{ width: 'auto', height: 'auto' }}
                />
              </span>
              <span className="pd-eyebrow">{t.signInEyebrow}</span>
            </div>
            <h1 id="pd-signin-title" className="pd-signin-title">
              {t.signInTitle}
            </h1>
            <p className="pd-signin-lead">{t.signInLead}</p>

            <div className="pd-trust pd-signin-trust">
              <div className="pd-trust-row">
                <span className="pd-trust-ic is-blue" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 16 16">
                    <rect x="3" y="7" width="10" height="7.5" rx="2" fill="#418ceb" />
                    <path
                      d="M5.2 7V5.2a2.8 2.8 0 015.6 0V7"
                      stroke="#418ceb"
                      strokeWidth="1.7"
                      fill="none"
                    />
                    <circle cx="8" cy="10.6" r="1.1" fill="#fff" />
                  </svg>
                </span>
                <span className="pd-trust-text is-muted">{t.privacyPill}</span>
              </div>
            </div>

            {linkExchangeError || error ? (
              <div className="pd-status-err" role="alert">
                {linkExchangeError || error}
              </div>
            ) : null}

            {linkSentMsg ? (
              <div className="pd-signin-sent" role="status">
                <h2>{t.signInSentTitle}</h2>
                <p>{linkSentMsg}</p>
                <p className="pd-signin-hint">{t.signInSentHint}</p>
                <div>
                  <button
                    type="button"
                    className="pd-btn pd-btn-soft"
                    onClick={() => setLinkSentMsg('')}
                  >
                    {t.signInBack}
                  </button>
                </div>
              </div>
            ) : (
              <form className="pd-signin-form" onSubmit={handleSendSignInLink}>
                <label className="pd-field-label" htmlFor="pd-parent-email">
                  {t.signInEmailLabel}
                </label>
                <input
                  id="pd-parent-email"
                  type="email"
                  required
                  className="pd-signin-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.signInEmailPlaceholder}
                />
                <div className="pd-signin-actions">
                  <button
                    type="submit"
                    className="pd-btn pd-btn-blue"
                    disabled={sendingLink}
                  >
                    {sendingLink ? t.signInSending : t.signInSubmit}
                  </button>
                  {gate.status?.via === 'public' || gate.ownerTools ? <a
                    className="pd-btn pd-btn-soft"
                    href={
                      isStage5Origin
                        ? `/lumine-pass?lang=${lang}`
                        : `https://www.twinkle.network/lumine-pass?lang=${lang}`
                    }
                  >
                    {t.signInOfferCta}
                  </a> : null}
                </div>
              </form>
            )}
          </section>
        </main>
      ) : (
        renderDashboard(dashboard)
      )}

      {canGiveFeedback ? (
        <FeedbackDrawer
          // another parent on the same page starts empty
          key={session?.token || gate.userId}
          t={t}
          lang={lang}
          open={feedbackOpen}
          sessionToken={session?.token}
          onNewReplies={setNewReplies}
          onSessionEnded={endFeedbackSession}
          onClose={closeFeedback}
        />
      ) : null}

      <div className={`pd-toast${toast ? ' is-show' : ''}`} role="status" aria-live="polite">
        {toast ? (
          <>
            <i className={toast.simulated ? 'is-sim' : ''} aria-hidden="true">
              <CheckIcon size={13} />
            </i>
            <span>{toast.text}</span>
          </>
        ) : null}
      </div>

      {gate.ownerTools ? (
        <ParentBetaBar
          lang={lang}
          via={gate.status?.via || null}
          isLoggedIn={Boolean(gate.userId)}
          loggedOutPreview={gate.simulateLoggedOut}
          cookieActive={Boolean(gate.status?.cookieActive)}
          busy={gate.busy}
          onSelectLang={handleSelectLang}
          onToggleSimulateLoggedOut={gate.toggleSimulateLoggedOut}
          onClearCookie={gate.clearBetaCookie}
        />
      ) : null}
    </div>
  );
}
