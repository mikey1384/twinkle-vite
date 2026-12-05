import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import InvalidPage from '~/components/InvalidPage';
import Loading from '~/components/Loading';
import ReflectionStatShape, {
  REFLECTION_STAT_AXES,
  type ReflectionStatAxis,
  type ReflectionStatAxisShape
} from '~/components/ReflectionStatShape';
import { isLumineHost, isTwinkleNetworkHost } from '~/constants/siteBrand';
import { useAppContext } from '~/contexts';
import TwinkleLogo from '~/containers/App/Header/TwinkleLogo';
import AdminChildSwitcher, { type AdminCandidate } from './AdminChildSwitcher';
import { detectParentLang, PARENT_COPY, type ParentLang } from './copy';
import ParentBetaBar from './ParentBetaBar';
import { useParentBetaGate } from './useParentBetaGate';
import './parentDashboard.css';

const PARENT_SESSION_STORAGE_KEY = 'twinkle-parent-dashboard-session';
const PASS_MANAGE_SESSION_KEY = 'twinkle-pass-manage-session';

interface StoredParentSession {
  token: string;
  expiresAt: number;
  emailMasked: string;
}

type FocusAreaKey =
  | 'building'
  | 'math_puzzles'
  | 'vocab_grammar'
  | 'creative_music_writing';

type CheerKind = 'applause' | 'played_together' | 'proud_note';

interface DashboardPreferences {
  digestLang: ParentLang;
  weeklyDigestEnabled: boolean;
  coPlayRemindersEnabled: boolean;
  focusAreas: FocusAreaKey[];
  quietHoursStartHour: number | null;
  quietHoursEndHour: number | null;
  dailyScreenGoalMinutes: number;
  encouragementBadgeEnabled: boolean;
  updatedAt: number | null;
}

interface DashboardPayload {
  version: string;
  lang: ParentLang;
  generatedAt: number;
  child: {
    userId: number;
    username: string;
    displayInitial: string;
    joinDate: number;
  };
  viewer: {
    accessMode:
      | 'parent_session'
      | 'owner_designated_live'
      | 'owner_preview_simulated';
    canWriteLive: boolean;
    simulatedWrites: boolean;
    parentEmailMasked: string | null;
    ownerAdminUserId: number | null;
    designatedByOwner: boolean;
    linkedChildren: Array<{
      userId: number;
      username: string;
      writeMode: 'live' | 'simulated';
    }>;
  };
  plan: {
    kind:
      | 'lumine_pass_active'
      | 'lumine_pass_trial'
      | 'academy_enrolled'
      | 'grandfathered_legacy'
      | 'free_alumni'
      | 'free_external';
    statusLabel: { ko: string; en: string };
    summary: { ko: string; en: string };
    includedHighlights: Array<{ ko: string; en: string }>;
    graduationNote: { ko: string; en: string } | null;
    trialDaysLeft: number | null;
    nextBillingDate: string | null;
    cancelAtPeriodEnd: boolean;
    includedDomainEligible: boolean;
    termKey: string | null;
    branchKey: string | null;
    billingManageUrl: string;
    upgradeUrl: string;
    arenaExcludedFromPaidOffer: true;
  };
  portfolio: Array<{
    buildId: number;
    title: string;
    thumbnailUrl: string | null;
    playUrl: string;
    hostLabel: string;
    hasCustomDomain: boolean;
    customDomain: string | null;
    versionCount: number;
    uniquePlayers: number;
    updatedAt: number;
    cheersCount: number;
  }>;
  learningSnapshots: {
    alzebra: {
      buildId: number;
      milestonesEarned: number;
      solvesCount: number;
      lastPlayedAt: number | null;
    };
    wordBattle: {
      wordsMasteredTotal: number;
      wordsMastered7d: number;
      recentMasteredWords: string[];
    };
    grammarbles: {
      skillsMastered: number;
      questsCleared: number;
      worldsMastered: number;
    };
    mathLab: {
      buildId: number;
      puzzlesSolved: number;
      persistedSolves: number;
      lastPlayedAt: number | null;
    };
    logicAndArena: {
      nonogramBuildId: number;
      nonogramClears: number;
      arenaEffortSessions: number;
      arenaEffort30d: number;
    };
  };
  weeklyRhythm: {
    activeDays7d: number;
    activeDays28d: number;
    calendar7d: Array<{ date: string; active: boolean }>;
    buildsUpdated14d: number;
    wordsMastered7d: number;
    mathGrammarMilestones7d: number;
  };
  fiveStatGrowth: {
    shape: ReflectionStatAxisShape[];
    leadingAxes: ReflectionStatAxis[];
    activeAxesCount: number;
  };
  concierge: {
    notes: Array<{
      id: number;
      source: 'entry' | 'piece_a_note';
      weekKey: string;
      headline: { ko: string; en: string };
      body: { ko: string; en: string };
      dinnerStarter: { ko: string; en: string };
      featuredBuildIds: number[];
      authorLabel: string;
      publishedAt: number;
      parentReadAt: number | null;
    }>;
    fallbackConversationStarter: {
      ko: string;
      en: string;
      isLiveMentorNote: false;
    };
  };
  controls: {
    preferences: DashboardPreferences;
    recentCheers: Array<{
      id: number;
      buildId: number;
      buildTitle: string;
      cheerKind: CheerKind;
      noteText: string;
      parentDisplayLabel: string;
      lang: ParentLang;
      createdAt: number;
    }>;
  };
  privacyGuarantee: {
    privateChatsExcluded: true;
    privateDmsExcluded: true;
    rawReflectionsExcluded: true;
  };
}

const FOCUS_AREA_KEYS: FocusAreaKey[] = [
  'building',
  'math_puzzles',
  'vocab_grammar',
  'creative_music_writing'
];

const DAILY_GOAL_OPTIONS = [30, 45, 60, 90];

function readStoredSession(): StoredParentSession | null {
  try {
    for (const key of [PARENT_SESSION_STORAGE_KEY, PASS_MANAGE_SESSION_KEY]) {
      const raw = JSON.parse(window.sessionStorage.getItem(key) || 'null');
      if (
        raw &&
        typeof raw.token === 'string' &&
        Number(raw.expiresAt) * 1000 > Date.now() + 30_000
      ) {
        return raw;
      }
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveStoredSession(session: StoredParentSession | null) {
  try {
    if (session) {
      window.sessionStorage.setItem(
        PARENT_SESSION_STORAGE_KEY,
        JSON.stringify(session)
      );
    } else {
      window.sessionStorage.removeItem(PARENT_SESSION_STORAGE_KEY);
      window.sessionStorage.removeItem(PASS_MANAGE_SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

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

function shortDayLabel(dateStr: string, lang: ParentLang): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return dateStr.slice(5);
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const koDays = ['일', '월', '화', '수', '목', '금', '토'];
  const enDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const idx = dt.getUTCDay();
  return lang === 'ko' ? koDays[idx] : enDays[idx];
}

// Solid Twinkle accents for app covers without a thumbnail (no gradients)
const APP_ACCENTS = ['blue', 'green', 'gold', 'orange'] as const;

function planBadgeClass(kind: DashboardPayload['plan']['kind']): string {
  if (kind === 'academy_enrolled') return 'pd-plan-badge pd-plan-badge-academy';
  if (kind === 'lumine_pass_active' || kind === 'grandfathered_legacy') {
    return 'pd-plan-badge pd-plan-badge-active';
  }
  if (kind === 'lumine_pass_trial') return 'pd-plan-badge pd-plan-badge-trial';
  return 'pd-plan-badge pd-plan-badge-free';
}

// Warm "dinner-table question" surface: a conversation icon + the question.
function DinnerQuestion({ label, text }: { label: string; text: string }) {
  return (
    <div className="pd-dinner-box">
      <span className="pd-dinner-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none">
          <path
            d="M4 6.8C4 5.8 4.8 5 5.8 5h8.4c1 0 1.8.8 1.8 1.8v5.4c0 1-.8 1.8-1.8 1.8H9l-3.4 2.8V14h0c-.9-.1-1.6-.9-1.6-1.8V6.8z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M18.5 9.5h.2c.7 0 1.3.6 1.3 1.3v4.6c0 .7-.6 1.3-1.3 1.3H18v2.2l-2.8-2.2h-3.4"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <div className="pd-dinner-copy">
        <div className="pd-dinner-label">{label}</div>
        <p className="pd-dinner-text">{text}</p>
      </div>
    </div>
  );
}

export default function ParentDashboard({
  onAuthorizedChange
}: { onAuthorizedChange?: (allowed: boolean) => void } = {}) {
  const location = useLocation();
  const navigate = useNavigate();
  const gate = useParentBetaGate(onAuthorizedChange);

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

  const [lang, setLang] = useState<ParentLang>(() =>
    detectParentLang(location.search)
  );
  const [session, setSession] = useState<StoredParentSession | null>(() =>
    readStoredSession()
  );
  const [selectedChildId, setSelectedChildId] = useState<number | null>(() => {
    const raw = new URLSearchParams(location.search).get('childUserId');
    const n = Number(raw || 0);
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  });

  const [exchanging, setExchanging] = useState(false);
  const [loadingView, setLoadingView] = useState(false);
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

  // Co-play / Cheer inline composer state
  const [activeCheerBuildId, setActiveCheerBuildId] = useState<number | null>(
    null
  );
  const [cheerKind, setCheerKind] = useState<CheerKind>('played_together');
  const [cheerNote, setCheerNote] = useState('');
  const [cheerBusy, setCheerBusy] = useState(false);
  const [cheerStatus, setCheerStatus] = useState<{
    buildId: number;
    text: string;
    simulated: boolean;
  } | null>(null);

  // Canonical preferences form draft (syncs strictly from server response, never optimistic!)
  const [prefDraft, setPrefDraft] = useState<DashboardPreferences | null>(null);
  const [prefSaving, setPrefSaving] = useState(false);
  const [prefSavedBanner, setPrefSavedBanner] = useState<{
    text: string;
    simulated: boolean;
  } | null>(null);
  const [readBusyKey, setReadBusyKey] = useState<string | null>(null);
  const [linkExchangeError, setLinkExchangeError] = useState('');

  const mountedRef = useRef(true);
  const fetchSeqRef = useRef(0);
  const searchSeqRef = useRef(0);
  const activeChildIdRef = useRef<number | null>(null);
  const exchangedTokensRef = useRef<Set<string>>(new Set());
  const prevAuthContextRef = useRef<{
    userId: number | null | undefined;
    simulateLoggedOut: boolean;
  }>({ userId: gate.userId, simulateLoggedOut: gate.simulateLoggedOut });
  const t = PARENT_COPY[lang];

  activeChildIdRef.current = dashboard?.child?.userId ?? null;

  const retireParentSession = useCallback((message?: string) => {
    fetchSeqRef.current += 1;
    saveStoredSession(null);
    setSession(null);
    setDashboard(null);
    setAuthenticated(false);
    setPrefDraft(null);
    setSelectedChildId(null);
    setActiveCheerBuildId(null);
    setCheerStatus(null);
    setPrefSavedBanner(null);
    if (message) setError(message);
  }, []);

  const isStage5Origin =
    isTwinkleNetworkHost || isLumineHost || isLocalPreviewHost();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleSelectLang = useCallback((next: ParentLang) => {
    setLang(next);
    try {
      window.localStorage.setItem('twinkle-guardian-lang', next);
    } catch {
      // ignore
    }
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
        if (!mountedRef.current || !res?.sessionToken) return;
        const nextSession: StoredParentSession = {
          token: res.sessionToken,
          expiresAt: Number(res.expiresAt),
          emailMasked: String(res.emailMasked || '')
        };
        saveStoredSession(nextSession);
        setSession(nextSession);
        setLinkExchangeError('');
      })
      .catch((err: any) => {
        if (mountedRef.current) {
          setLinkExchangeError(err?.message || 'Sign-in link expired.');
        }
      })
      .finally(() => {
        if (mountedRef.current) setExchanging(false);
      });
  }, [
    gate.allowed,
    gate.simulateLoggedOut,
    location.pathname,
    location.search,
    navigate,
    pendingHashToken,
    startParentSession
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
      setCheerStatus(null);
      setPrefSavedBanner(null);
      if (contextChanged) {
        saveStoredSession(null);
        setSession(null);
        setSelectedChildId(null);
        setLinkExchangeError('');
      }
    }
  }, [gate.allowed, gate.simulateLoggedOut, gate.userId]);

  // Load canonical dashboard payload from server with sequence guard
  const fetchDashboard = useCallback(async () => {
    if (!gate.allowed || exchanging || pendingHashToken) return;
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
        setAuthenticated(true);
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
      if (err?.code === 'parent_session_invalid') {
        retireParentSession(err?.message || 'Sign-in link expired.');
      } else {
        setError(err?.message || 'Could not load Parent Dashboard.');
      }
    } finally {
      if (mountedRef.current && seq === fetchSeqRef.current) {
        setLoadingView(false);
      }
    }
  }, [
    exchanging,
    gate.allowed,
    gate.simulateLoggedOut,
    lang,
    loadDashboardView,
    pendingHashToken,
    retireParentSession,
    selectedChildId,
    session?.token
  ]);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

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
  }, [designatedByOwner, gate.allowed, gate.simulateLoggedOut, loadAdminCandidates]);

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
    [loadAdminCandidates]
  );

  const handleSelectChild = useCallback((childId: number) => {
    setSelectedChildId(childId);
    setActiveCheerBuildId(null);
    setCheerStatus(null);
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
    fetchSeqRef.current += 1;
    saveStoredSession(null);
    setSession(null);
    setDashboard(null);
    setAuthenticated(false);
    setPrefDraft(null);
    setSelectedChildId(null);
    setPinnedAccounts([]);
    setSearchResults([]);
    setLinkSentMsg('');
  }

  async function handleSubmitCheer(buildId: number) {
    if (!dashboard || cheerBusy) return;
    const targetChildId = dashboard.child.userId;
    setCheerBusy(true);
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
      setCheerStatus({
        buildId,
        text: simulated ? t.cheerSavedSim : t.cheerSavedLive,
        simulated
      });
      setCheerNote('');
      setActiveCheerBuildId(null);
      if (res?.cheer) {
        setDashboard((prev) =>
          prev && prev.child.userId === targetChildId
            ? {
                ...prev,
                portfolio: prev.portfolio.map((app) =>
                  app.buildId === buildId
                    ? { ...app, cheersCount: app.cheersCount + 1 }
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
        setError(err?.message || 'Could not send cheer.');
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
        patch: prefDraft,
        sessionToken: session?.token,
        simulateLoggedOut: gate.simulateLoggedOut
      });
      if (!mountedRef.current || activeChildIdRef.current !== targetChildId) {
        return;
      }
      // Canonical server state ONLY — apply exact server-validated preferences!
      if (res?.preferences) {
        setPrefDraft(res.preferences);
        setDashboard((prev) =>
          prev && prev.child.userId === targetChildId
            ? {
                ...prev,
                controls: {
                  ...prev.controls,
                  preferences: res.preferences
                }
              }
            : prev
        );
      }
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

  const toggleFocusArea = useCallback((area: FocusAreaKey) => {
    setPrefDraft((prev) => {
      if (!prev) return prev;
      const exists = prev.focusAreas.includes(area);
      const next = exists
        ? prev.focusAreas.filter((item) => item !== area)
        : [...prev.focusAreas, area];
      return {
        ...prev,
        focusAreas: next.length > 0 ? next : [area]
      };
    });
  }, []);

  const leadingAxesSet = useMemo(
    () => new Set(dashboard?.fiveStatGrowth?.leadingAxes || []),
    [dashboard?.fiveStatGrowth?.leadingAxes]
  );

  // Strict stealth beta gate: match Piece A by returning null while checking
  // so unauthorized callers never see an extra spinner before <InvalidPage />.
  if (gate.checking) {
    return null;
  }
  if (!gate.allowed) {
    return <InvalidPage />;
  }

  const brandMark = isLumineHost ? 'Lumine' : t.brandTitle;

  return (
    <div className="pd-page">
      <header className="pd-header">
        <div className="pd-shell pd-header-inner">
          <button
            type="button"
            className="pd-brand"
            aria-label={`${brandMark} ${t.brandSub}`}
            onClick={() => navigate(`/parent?lang=${lang}`)}
          >
            <span className="pd-brand-logo">
              <TwinkleLogo
                alwaysVisible
                linkHome={false}
                style={{ width: 'auto', height: 'auto' }}
              />
            </span>
            <span className="pd-brand-divider" aria-hidden="true" />
            <span className="pd-brand-sub">{t.brandSub}</span>
          </button>

          <div className="pd-header-right">
            {authenticated && dashboard ? (
              <nav className="pd-section-nav" aria-label="Parent Home sections">
                <a className="pd-nav-btn" href="#pd-portfolio-heading">
                  {t.navApps}
                </a>
                <a className="pd-nav-btn" href="#pd-fivestat-heading">
                  {t.navGrowth}
                </a>
                <a className="pd-nav-btn" href="#pd-membership">
                  {t.navMembership}
                </a>
              </nav>
            ) : null}
            {session ? (
              <button
                type="button"
                className="pd-nav-btn"
                onClick={handleSignOutParentSession}
              >
                {t.navSignOut}
              </button>
            ) : null}
            <div className="pd-lang-toggle" role="group" aria-label="Language">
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
          </div>
        </div>
      </header>

      {exchanging || (loadingView && !dashboard) ? (
        <div className="pd-shell pd-main">
          <Loading />
        </div>
      ) : !authenticated || !dashboard ? (
        /* Passwordless Parent Sign-In View */
        <main className="pd-shell-narrow pd-signin-wrap">
          <section className="pd-card pd-signin-card">
            <div className="pd-signin-brand">
              <span className="pd-signin-logo">
                <TwinkleLogo
                  alwaysVisible
                  linkHome={false}
                  style={{ width: 'auto', height: 'auto' }}
                />
              </span>
              <span className="pd-signin-eyebrow">{t.signInEyebrow}</span>
            </div>
            <h1 className="pd-signin-title">{t.signInTitle}</h1>
            <p className="pd-sub">{t.signInLead}</p>

            <div className="pd-privacy-banner pd-signin-privacy">
              <span className="pd-privacy-dot" aria-hidden="true" />
              <span>{t.privacyPill}</span>
            </div>

            {linkExchangeError || error ? (
              <div className="pd-status-err" role="alert" style={{ marginTop: 14 }}>
                {linkExchangeError || error}
              </div>
            ) : null}

            {linkSentMsg ? (
              <div
                className="pd-note-card"
                role="status"
                style={{ marginTop: 18 }}
              >
                <h2 className="pd-h2">{t.signInSentTitle}</h2>
                <p className="pd-note-text">{linkSentMsg}</p>
                <p className="pd-sub">{t.signInSentHint}</p>
                <div>
                  <button
                    type="button"
                    className="pd-btn pd-btn-secondary pd-btn-sm"
                    onClick={() => setLinkSentMsg('')}
                  >
                    {t.signInBack}
                  </button>
                </div>
              </div>
            ) : (
              <form className="pd-signin-form" onSubmit={handleSendSignInLink}>
                <label className="pd-pref-label" htmlFor="pd-parent-email">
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
                <div className="pd-save-row">
                  <button
                    type="submit"
                    className="pd-btn pd-btn-primary"
                    disabled={sendingLink}
                  >
                    {sendingLink ? t.signInSending : t.signInSubmit}
                  </button>
                  <a
                    className="pd-btn pd-btn-secondary"
                    href={
                      isStage5Origin
                        ? `/lumine-pass?lang=${lang}`
                        : `https://www.twinkle.network/lumine-pass?lang=${lang}`
                    }
                  >
                    {t.signInOfferCta}
                  </a>
                </div>
              </form>
            )}
          </section>
        </main>
      ) : (
        /* Authenticated Parent Dashboard (Shared Canonical Payload for Parents & Owner Admin) */
        <main className="pd-shell pd-main">
          {dashboard.viewer.designatedByOwner ? (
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

          {error ? (
            <div className="pd-status-err" role="alert">
              {error}
            </div>
          ) : null}

          {/* Hero: Child Identity + Enrolled-Free Academy / Alumni Builder Pass Lifecycle */}
          <section className="pd-hero-grid">
            <div className="pd-card pd-child-card">
              <div>
                <div className="pd-child-head">
                  <div className="pd-avatar" aria-hidden="true">
                    {dashboard.child.displayInitial}
                  </div>
                  <div>
                    <h1 className="pd-child-name">{dashboard.child.username}</h1>
                    <p className="pd-child-sub">
                      {lang === 'ko'
                        ? `${dashboard.child.username}${t.heroSubtitle}`
                        : `${dashboard.child.username}${t.heroSubtitle}`}
                    </p>
                  </div>
                </div>

                {!dashboard.viewer.designatedByOwner &&
                dashboard.viewer.linkedChildren.length > 1 ? (
                  <div
                    className="pd-child-switcher-row"
                    style={{ marginTop: 14 }}
                  >
                    {dashboard.viewer.linkedChildren.map((kid) => (
                      <button
                        key={kid.userId}
                        type="button"
                        className={`pd-preset-chip${
                          kid.userId === dashboard.child.userId
                            ? ' is-active'
                            : ''
                        }`}
                        onClick={() => handleSelectChild(kid.userId)}
                      >
                        {kid.username}
                      </button>
                    ))}
                  </div>
                ) : null}

                <div className="pd-hero-quick-stats">
                  <div className="pd-quick-stat">
                    <span className="pd-quick-stat-val">
                      {dashboard.portfolio.length}
                    </span>
                    <span className="pd-quick-stat-lbl">{t.heroQuickApps}</span>
                  </div>
                  <div className="pd-quick-stat">
                    <span className="pd-quick-stat-val">
                      {dashboard.weeklyRhythm.activeDays7d}/7
                    </span>
                    <span className="pd-quick-stat-lbl">{t.heroQuickActive}</span>
                  </div>
                  <div className="pd-quick-stat">
                    <span className="pd-quick-stat-val">
                      {dashboard.learningSnapshots.wordBattle.wordsMasteredTotal}
                    </span>
                    <span className="pd-quick-stat-lbl">{t.heroQuickWords}</span>
                  </div>
                </div>
              </div>

              <div className="pd-privacy-banner">
                <span className="pd-privacy-dot" aria-hidden="true" />
                <span>{t.privacyPill}</span>
              </div>
            </div>

            <div id="pd-membership" className="pd-card pd-plan-card">
              <div>
                <div className="pd-plan-eyebrow">{t.planSectionLabel}</div>
                <div className={planBadgeClass(dashboard.plan.kind)}>
                  {dashboard.plan.statusLabel[lang]}
                </div>
                <p className="pd-plan-summary">
                  {dashboard.plan.summary[lang]}
                </p>
                {Array.isArray(dashboard.plan.includedHighlights) &&
                dashboard.plan.includedHighlights.length > 0 ? (
                  <ul className="pd-plan-highlights">
                    {dashboard.plan.includedHighlights.map((item, idx) => (
                      <li key={idx}>{item[lang]}</li>
                    ))}
                  </ul>
                ) : null}
                {dashboard.plan.graduationNote ? (
                  <div
                    className="pd-plan-grad-note"
                    style={{ marginTop: 10 }}
                  >
                    {dashboard.plan.graduationNote[lang]}
                  </div>
                ) : null}
              </div>

              <div>
                <div className="pd-plan-actions">
                  {dashboard.plan.kind === 'lumine_pass_active' ||
                  dashboard.plan.kind === 'lumine_pass_trial' ? (
                    <a
                      className="pd-btn pd-btn-primary pd-btn-sm"
                      href={
                        isStage5Origin
                          ? `/billing/manage?lang=${lang}`
                          : appendLangParam(dashboard.plan.billingManageUrl, lang)
                      }
                    >
                      {t.planManageBtn}
                    </a>
                  ) : dashboard.plan.kind === 'academy_enrolled' ||
                    dashboard.plan.kind === 'grandfathered_legacy' ? (
                    <a
                      className="pd-btn pd-btn-secondary pd-btn-sm"
                      href={
                        isStage5Origin
                          ? `/lumine-pass?lang=${lang}`
                          : appendLangParam(dashboard.plan.upgradeUrl, lang)
                      }
                    >
                      {t.planAcademyLearnMoreBtn}
                    </a>
                  ) : (
                    <a
                      className="pd-btn pd-btn-primary pd-btn-sm"
                      href={
                        isStage5Origin
                          ? `/lumine-pass?lang=${lang}`
                          : appendLangParam(dashboard.plan.upgradeUrl, lang)
                      }
                    >
                      {t.planUpgradeBtn}
                    </a>
                  )}
                </div>
                <p className="pd-plan-meta-note" style={{ marginTop: 8 }}>
                  {!isStage5Origin ? `${t.planAcademyOriginNote} ` : ''}
                  {t.planArenaExclusion}
                </p>
              </div>
            </div>
          </section>

          {/* Pillar 1: Playable Kid-Built App Portfolio */}
          <section className="pd-card" aria-labelledby="pd-portfolio-heading">
            <div className="pd-section-head">
              <div>
                <h2 id="pd-portfolio-heading" className="pd-h2">
                  {t.portfolioTitle}
                </h2>
                <p className="pd-sub">{t.portfolioSub}</p>
              </div>
            </div>

            {dashboard.portfolio.length === 0 ? (
              <div className="pd-empty-box">
                <h3>{t.portfolioEmptyTitle}</h3>
                <p>{t.portfolioEmptyBody}</p>
              </div>
            ) : (
              <div className="pd-portfolio-grid">
                {dashboard.portfolio.map((app) => {
                  const cheerOpen = activeCheerBuildId === app.buildId;
                  const statusForCard =
                    cheerStatus?.buildId === app.buildId ? cheerStatus : null;
                  return (
                    <article key={app.buildId} className="pd-app-card">
                      <div
                        className={`pd-app-cover pd-accent-${
                          APP_ACCENTS[app.buildId % APP_ACCENTS.length]
                        }`}
                      >
                        {app.thumbnailUrl ? (
                          <img
                            src={app.thumbnailUrl}
                            alt={app.title}
                            className="pd-app-thumb"
                            loading="lazy"
                          />
                        ) : (
                          <div className="pd-app-badge-art" aria-hidden="true">
                            <span className="pd-app-badge-tile">
                              <svg viewBox="0 0 24 24" fill="none">
                                <rect
                                  x="2.5"
                                  y="6.5"
                                  width="19"
                                  height="11"
                                  rx="5.5"
                                  stroke="currentColor"
                                  strokeWidth="1.8"
                                />
                                <path
                                  d="M7.5 10v4M5.5 12h4"
                                  stroke="currentColor"
                                  strokeWidth="1.8"
                                  strokeLinecap="round"
                                />
                                <circle cx="15.5" cy="11" r="1.2" fill="currentColor" />
                                <circle cx="18" cy="13.2" r="1.2" fill="currentColor" />
                              </svg>
                            </span>
                            <span className="pd-app-badge-initial">
                              {app.title.slice(0, 1).toUpperCase()}
                            </span>
                          </div>
                        )}
                        {app.hasCustomDomain ? (
                          <span className="pd-domain-badge">
                            {t.portfolioCustomDomain}
                          </span>
                        ) : null}
                      </div>

                      <div className="pd-app-body">
                        <h3 className="pd-app-title">{app.title}</h3>
                        <a
                          className="pd-host-link"
                          href={app.playUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {app.hostLabel}
                        </a>
                        <dl className="pd-app-metrics">
                          <div>
                            <dt>
                              {t.portfolioUpdatesLabel}
                            </dt>
                            <dd>v{app.versionCount}</dd>
                          </div>
                          <div>
                            <dt>
                              {lang === 'en' && app.uniquePlayers === 1
                                ? 'player'
                                : t.portfolioPlayersLabel}
                            </dt>
                            <dd>
                              {app.uniquePlayers}
                              {lang === 'ko' ? (
                                <span className="pd-metric-unit">명</span>
                              ) : null}
                            </dd>
                          </div>
                          <div>
                            <dt>
                              {lang === 'en' && app.cheersCount === 1
                                ? 'cheer'
                                : t.portfolioCheersLabel}
                            </dt>
                            <dd>{app.cheersCount}</dd>
                          </div>
                        </dl>
                      </div>

                      <div className="pd-app-actions">
                        <a
                          href={app.playUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="pd-btn pd-btn-play pd-btn-sm"
                        >
                          {t.portfolioPlayBtn}
                        </a>
                        <button
                          type="button"
                          className="pd-btn pd-btn-secondary pd-btn-sm"
                          onClick={() => {
                            setActiveCheerBuildId(cheerOpen ? null : app.buildId);
                            setCheerStatus(null);
                          }}
                        >
                          {t.portfolioCheerBtn}
                        </button>
                      </div>

                      {statusForCard ? (
                        <div
                          style={{ padding: '0 20px 16px' }}
                          className={
                            statusForCard.simulated
                              ? 'pd-status-sim'
                              : 'pd-status-ok'
                          }
                          role="status"
                        >
                          {statusForCard.text}
                        </div>
                      ) : null}

                      {cheerOpen ? (
                        <div className="pd-cheer-drawer">
                          <div className="pd-pref-label">{t.cheerPromptTitle}</div>
                          <div className="pd-cheer-kinds" role="group">
                            {(
                              [
                                ['played_together', t.cheerKindPlayed],
                                ['applause', t.cheerKindApplause],
                                ['proud_note', t.cheerKindProud]
                              ] as const
                            ).map(([kindKey, label]) => (
                              <button
                                key={kindKey}
                                type="button"
                                className="pd-kind-chip"
                                aria-pressed={cheerKind === kindKey}
                                onClick={() => setCheerKind(kindKey)}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            maxLength={240}
                            className="pd-cheer-input"
                            value={cheerNote}
                            onChange={(e) => setCheerNote(e.target.value)}
                            placeholder={t.cheerPlaceholder}
                          />
                          <div className="pd-cheer-row">
                            <button
                              type="button"
                              className="pd-btn pd-btn-primary pd-btn-sm"
                              disabled={cheerBusy}
                              onClick={() => handleSubmitCheer(app.buildId)}
                            >
                              {t.cheerSendBtn}
                            </button>
                            <button
                              type="button"
                              className="pd-btn pd-btn-secondary pd-btn-sm"
                              onClick={() => setActiveCheerBuildId(null)}
                            >
                              {t.cheerCancelBtn}
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Pillar 4: Daily Website Management Concierge Note & Dinner Starter */}
          <section className="pd-card" aria-labelledby="pd-concierge-heading">
            <div className="pd-section-head">
              <div>
                <h2 id="pd-concierge-heading" className="pd-h2">
                  {t.conciergeTitle}
                </h2>
                <p className="pd-sub">{t.conciergeSub}</p>
              </div>
            </div>

            <div className="pd-concierge-body">
              {dashboard.concierge.notes.length > 0 ? (
                dashboard.concierge.notes.slice(0, 3).map((note) => (
                  <article
                    key={`${note.source}-${note.id}`}
                    className="pd-note-card"
                  >
                    <div className="pd-note-meta">
                      <div className="pd-note-author">
                        <span className="pd-note-author-mark" aria-hidden="true">
                          <svg viewBox="0 0 24 24" fill="none">
                            <path
                              d="M5 6.5h14v9H9.5L5 19V6.5z"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                        <span className="pd-note-author-text">
                          <span className="pd-note-author-name">
                            {note.authorLabel}
                          </span>
                          <span className="pd-note-date">{note.weekKey}</span>
                        </span>
                      </div>
                      {note.parentReadAt ? (
                        <span className="pd-status-ok">{t.conciergeReadDone}</span>
                      ) : (
                        <button
                          type="button"
                          className="pd-btn pd-btn-secondary pd-btn-sm"
                          disabled={readBusyKey === `${note.source}-${note.id}`}
                          onClick={() =>
                            handleMarkNoteRead(note.id, note.source)
                          }
                        >
                          {t.conciergeMarkRead}
                        </button>
                      )}
                    </div>
                    <h3 className="pd-note-headline">{note.headline[lang]}</h3>
                    <p className="pd-note-text">{note.body[lang]}</p>
                    {note.dinnerStarter[lang] ? (
                      <DinnerQuestion
                        label={t.conciergeDinnerLabel}
                        text={note.dinnerStarter[lang]}
                      />
                    ) : null}
                  </article>
                ))
              ) : (
                <div className="pd-note-card">
                  <div className="pd-note-meta">
                    <span className="pd-note-author-name">
                      {t.conciergeFallbackBadge}
                    </span>
                  </div>
                  <p className="pd-note-text">{t.conciergeNoLiveNote}</p>
                  <DinnerQuestion
                    label={t.conciergeDinnerLabel}
                    text={dashboard.concierge.fallbackConversationStarter[lang]}
                  />
                </div>
              )}
            </div>
          </section>

          {/* Pillars 2 & 3: 5-Stat Growth Shape + Weekly Rhythm & Learning Snapshots */}
          <section className="pd-growth-grid">
            {/* Pillar 3: 5-Stat Growth Portrait + Weekly Rhythm */}
            <div className="pd-card" aria-labelledby="pd-fivestat-heading">
              <div className="pd-section-head">
                <div>
                  <h2 id="pd-fivestat-heading" className="pd-h2">
                    {t.fiveStatTitle}
                  </h2>
                  <p className="pd-sub">{t.fiveStatSub}</p>
                </div>
              </div>

              <div className="pd-shape-wrap">
                <ReflectionStatShape
                  shape={dashboard.fiveStatGrowth.shape}
                  maxWidth={290}
                />
              </div>

              <div className="pd-stat-legend">
                {REFLECTION_STAT_AXES.map((axis) => {
                  const info = t.statLabels[axis];
                  const isLead = leadingAxesSet.has(axis);
                  return (
                    <div
                      key={axis}
                      className={`pd-stat-item${isLead ? ' is-leading' : ''}`}
                    >
                      <span className="pd-stat-dot" aria-hidden="true" />
                      <span className="pd-stat-text">
                        <strong>{info.name}</strong>
                        <span className="pd-stat-desc">{info.desc}</span>
                      </span>
                      {isLead ? (
                        <span className="pd-stat-lead">{t.statLeadTag}</span>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <div className="pd-rhythm-block">
                <h3 className="pd-h3">
                  {t.rhythmTitle}
                </h3>
                <p className="pd-sub">
                  {t.rhythmActiveDays}:{' '}
                  <strong>
                    {dashboard.weeklyRhythm.activeDays7d} / 7 {t.rhythmDaysUnit}
                  </strong>{' '}
                  · {t.rhythm28dLabel}:{' '}
                  {lang === 'ko'
                    ? `${dashboard.weeklyRhythm.activeDays28d}${t.rhythmDaysUnit}`
                    : `${dashboard.weeklyRhythm.activeDays28d} ${t.rhythmDaysUnit}`}
                </p>

                <div className="pd-rhythm-strip" aria-label={t.rhythmTitle}>
                  {dashboard.weeklyRhythm.calendar7d.map((day) => (
                    <div
                      key={day.date}
                      className={`pd-day-pill${day.active ? ' is-active' : ''}`}
                      title={day.date}
                    >
                      <span>{shortDayLabel(day.date, lang)}</span>
                      <span className="pd-day-mark" aria-hidden="true" />
                    </div>
                  ))}
                </div>

                <div className="pd-rhythm-metrics">
                  <div className="pd-mini-metric">
                    <div className="pd-mini-metric-val">
                      {dashboard.weeklyRhythm.buildsUpdated14d}
                    </div>
                    <div className="pd-mini-metric-lbl">
                      {t.rhythmBuildsLabel}
                    </div>
                  </div>
                  <div className="pd-mini-metric">
                    <div className="pd-mini-metric-val">
                      {dashboard.weeklyRhythm.wordsMastered7d}
                    </div>
                    <div className="pd-mini-metric-lbl">
                      {t.rhythmWordsLabel}
                    </div>
                  </div>
                  <div className="pd-mini-metric">
                    <div className="pd-mini-metric-val">
                      {dashboard.weeklyRhythm.mathGrammarMilestones7d}
                    </div>
                    <div className="pd-mini-metric-lbl">
                      {t.rhythmMilestonesLabel}
                    </div>
                  </div>
                  <div className="pd-mini-metric">
                    <div className="pd-mini-metric-val">
                      {dashboard.portfolio.length}
                    </div>
                    <div className="pd-mini-metric-lbl">{t.heroQuickApps}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Pillar 2: Longitudinal Learning & Curiosity Snapshots */}
            <div className="pd-card" aria-labelledby="pd-learning-heading">
              <div className="pd-section-head">
                <div>
                  <h2 id="pd-learning-heading" className="pd-h2">
                    {t.learningTitle}
                  </h2>
                  <p className="pd-sub">{t.learningSub}</p>
                </div>
              </div>

              <div className="pd-learning-list">
                <div className="pd-learning-tile">
                  <div className="pd-learning-row">
                    <span className="pd-learning-name">{t.alzebraTitle}</span>
                    <span className="pd-learning-num">
                      {dashboard.learningSnapshots.alzebra.milestonesEarned}
                    </span>
                  </div>
                  <div className="pd-learning-meta">
                    {t.alzebraMetric} · {t.alzebraSub}:{' '}
                    {dashboard.learningSnapshots.alzebra.solvesCount}
                  </div>
                </div>

                <div className="pd-learning-tile">
                  <div className="pd-learning-row">
                    <span className="pd-learning-name">{t.wordBattleTitle}</span>
                    <span className="pd-learning-num">
                      {dashboard.learningSnapshots.wordBattle.wordsMasteredTotal}
                    </span>
                  </div>
                  <div className="pd-learning-meta">
                    {t.wordBattleMetric} · {t.wordBattleRecent}: +
                    {dashboard.learningSnapshots.wordBattle.wordsMastered7d}
                  </div>
                  {dashboard.learningSnapshots.wordBattle.recentMasteredWords
                    .length > 0 ? (
                    <div className="pd-word-chips">
                      {dashboard.learningSnapshots.wordBattle.recentMasteredWords.map(
                        (word) => (
                          <span key={word} className="pd-word-chip">
                            {word}
                          </span>
                        )
                      )}
                    </div>
                  ) : null}
                </div>

                <div className="pd-learning-tile">
                  <div className="pd-learning-row">
                    <span className="pd-learning-name">
                      {t.grammarblesTitle}
                    </span>
                    <span className="pd-learning-num">
                      {dashboard.learningSnapshots.grammarbles.skillsMastered}
                    </span>
                  </div>
                  <div className="pd-learning-meta">
                    {t.grammarblesMetric} · {t.grammarblesSub}:{' '}
                    {dashboard.learningSnapshots.grammarbles.questsCleared}
                  </div>
                </div>

                <div className="pd-learning-tile">
                  <div className="pd-learning-row">
                    <span className="pd-learning-name">{t.mathLabTitle}</span>
                    <span className="pd-learning-num">
                      {dashboard.learningSnapshots.mathLab.puzzlesSolved}
                    </span>
                  </div>
                  <div className="pd-learning-meta">
                    {t.mathLabMetric} · {t.mathLabSub}:{' '}
                    {dashboard.learningSnapshots.mathLab.persistedSolves}
                  </div>
                </div>

                <div className="pd-learning-tile">
                  <div className="pd-learning-row">
                    <span className="pd-learning-name">{t.logicTitle}</span>
                    <span className="pd-learning-num">
                      {dashboard.learningSnapshots.logicAndArena.nonogramClears}
                    </span>
                  </div>
                  <div className="pd-learning-meta">
                    {t.logicMetric} · {t.logicSub}:{' '}
                    {
                      dashboard.learningSnapshots.logicAndArena
                        .arenaEffortSessions
                    }
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Pillar 5: Parent Controls & Co-Play */}
          <section className="pd-card" aria-labelledby="pd-controls-heading">
            <div className="pd-section-head">
              <div>
                <h2 id="pd-controls-heading" className="pd-h2">
                  {t.controlsTitle}
                </h2>
                <p className="pd-sub">{t.controlsSub}</p>
              </div>
            </div>

            <div className="pd-controls-grid">
              {prefDraft ? (
                <form className="pd-pref-form" onSubmit={handleSavePreferences}>
                  <div className="pd-pref-group">
                    <span className="pd-pref-label">{t.prefDigestLang}</span>
                    <div className="pd-goal-row pd-seg" role="group">
                      {(['ko', 'en'] as const).map((dl) => (
                        <button
                          key={dl}
                          type="button"
                          className="pd-focus-chip"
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

                  <div className="pd-pref-group">
                    <label className="pd-check-row">
                      <input
                        type="checkbox"
                        checked={prefDraft.weeklyDigestEnabled}
                        onChange={(e) =>
                          setPrefDraft((prev) =>
                            prev
                              ? { ...prev, weeklyDigestEnabled: e.target.checked }
                              : prev
                          )
                        }
                      />
                      <span>{t.prefWeeklyDigest}</span>
                    </label>
                    <label className="pd-check-row">
                      <input
                        type="checkbox"
                        checked={prefDraft.coPlayRemindersEnabled}
                        onChange={(e) =>
                          setPrefDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  coPlayRemindersEnabled: e.target.checked
                                }
                              : prev
                          )
                        }
                      />
                      <span>{t.prefCoPlay}</span>
                    </label>
                    <label className="pd-check-row">
                      <input
                        type="checkbox"
                        checked={prefDraft.encouragementBadgeEnabled}
                        onChange={(e) =>
                          setPrefDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  encouragementBadgeEnabled: e.target.checked
                                }
                              : prev
                          )
                        }
                      />
                      <span>{t.prefCheerBadge}</span>
                    </label>
                  </div>

                  <div className="pd-pref-group">
                    <span className="pd-pref-label">{t.prefFocusAreas}</span>
                    <div className="pd-focus-chips">
                      {FOCUS_AREA_KEYS.map((area) => (
                        <button
                          key={area}
                          type="button"
                          className="pd-focus-chip"
                          aria-pressed={prefDraft.focusAreas.includes(area)}
                          onClick={() => toggleFocusArea(area)}
                        >
                          {t.focusLabels[area]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pd-pref-group">
                    <span className="pd-pref-label">{t.prefDailyGoal}</span>
                    <div className="pd-goal-row pd-seg" role="group">
                      {DAILY_GOAL_OPTIONS.map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          className="pd-focus-chip"
                          aria-pressed={
                            prefDraft.dailyScreenGoalMinutes === mins
                          }
                          onClick={() =>
                            setPrefDraft((prev) =>
                              prev
                                ? { ...prev, dailyScreenGoalMinutes: mins }
                                : prev
                            )
                          }
                        >
                          {mins}
                          {t.prefMinutesUnit}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pd-pref-group">
                    <label className="pd-pref-label" htmlFor="pd-quiet-select">
                      {t.prefQuietHours}
                    </label>
                    <select
                      id="pd-quiet-select"
                      className="pd-select"
                      value={
                        prefDraft.quietHoursStartHour === null
                          ? 'none'
                          : `${prefDraft.quietHoursStartHour}-${prefDraft.quietHoursEndHour ?? 7}`
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'none') {
                          setPrefDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  quietHoursStartHour: null,
                                  quietHoursEndHour: null
                                }
                              : prev
                          );
                        } else {
                          const [s, end] = val.split('-').map(Number);
                          setPrefDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  quietHoursStartHour: s,
                                  quietHoursEndHour: end
                                }
                              : prev
                          );
                        }
                      }}
                    >
                      <option value="none">{t.prefQuietNone}</option>
                      <option value="21-7">21:00 – 07:00</option>
                      <option value="22-7">22:00 – 07:00</option>
                      <option value="20-7">20:00 – 07:00</option>
                      {prefDraft.quietHoursStartHour !== null &&
                      !['21-7', '22-7', '20-7'].includes(
                        `${prefDraft.quietHoursStartHour}-${prefDraft.quietHoursEndHour ?? 7}`
                      ) ? (
                        <option
                          value={`${prefDraft.quietHoursStartHour}-${prefDraft.quietHoursEndHour ?? 7}`}
                        >
                          {String(prefDraft.quietHoursStartHour).padStart(2, '0')}:00 –{' '}
                          {String(prefDraft.quietHoursEndHour ?? 7).padStart(2, '0')}:00
                        </option>
                      ) : null}
                    </select>
                  </div>

                  <div className="pd-save-row">
                    <button
                      type="submit"
                      className="pd-btn pd-btn-primary"
                      disabled={prefSaving}
                    >
                      {prefSaving ? t.prefSaving : t.prefSaveBtn}
                    </button>
                    {prefSavedBanner ? (
                      <span
                        className={
                          prefSavedBanner.simulated
                            ? 'pd-status-sim'
                            : 'pd-status-ok'
                        }
                        role="status"
                      >
                        {prefSavedBanner.text}
                      </span>
                    ) : null}
                  </div>
                </form>
              ) : null}

              <div className="pd-cheers-box">
                <h3>{t.recentCheersTitle}</h3>
                {dashboard.controls.recentCheers.length === 0 ? (
                  <p className="pd-sub">{t.recentCheersEmpty}</p>
                ) : (
                  dashboard.controls.recentCheers.map((ch) => (
                    <div
                      key={`${ch.id}-${ch.createdAt}`}
                      className="pd-cheer-item"
                    >
                      <div className="pd-cheer-item-head">
                        <span>{ch.buildTitle}</span>
                        <span>{ch.parentDisplayLabel}</span>
                      </div>
                      <p className="pd-cheer-item-note">
                        {ch.noteText ||
                          (ch.cheerKind === 'played_together'
                            ? t.cheerKindPlayed
                            : ch.cheerKind === 'applause'
                              ? t.cheerKindApplause
                              : t.cheerKindProud)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* Hard Privacy Wall Footer Guarantee */}
          <footer className="pd-privacy-footer">
            <span className="pd-privacy-badge" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <rect
                  x="5"
                  y="10.5"
                  width="14"
                  height="9.5"
                  rx="2.6"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
                <path
                  d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <circle cx="12" cy="15.2" r="1.3" fill="currentColor" />
              </svg>
            </span>
            <div className="pd-privacy-copy">
              <h3>{t.privacyFooterTitle}</h3>
              <p>{t.privacyFooterBody}</p>
            </div>
          </footer>
        </main>
      )}

      {gate.status?.via !== 'public' ? (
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
