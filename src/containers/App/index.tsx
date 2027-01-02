import { writingProvenance, type WritingActivity } from '~/helpers/hooks/useWritingProvenance';
import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  Suspense,
  useCallback
} from 'react';
import { buildPreviewFrameSrc } from '~/helpers/buildPreviewOriginHelpers';
import { isLuminePreviewCaptureContext } from '~/helpers/luminePreviewCapture';
import Header from './Header';
import FeatureGate from './FeatureGate';
import LimitedAccount from './LimitedAccount';
import ChildLimitPage, { ChatOffPage, ChildLimitNote } from './ChildLimit';
import { useChildLimit } from './ChildLimit/useChildLimit';
import SocketManager, { CaptureSocketIdentity } from './SocketManager';
import DailyPictureNotifications from './DailyPictureNotifications';
import PostedLinkGuard from '~/components/PostedLinkGuard';
import KarmaGainNotifications from './KarmaGainNotifications';
import UnplayableVideoPrompt from './UnplayableVideoPrompt';
import LumineRunNotifications from './LumineRunNotifications';
import AppXpDayNotifications from './AppXpDayNotifications';
import OnboardingNavTracker from './OnboardingNavTracker';
import InvalidPage from '~/components/InvalidPage';
import ConnectParentNext from './ConnectParentNext';
import LazyModalFallback from '~/components/Modals/LazyModalFallback';
import { LazyDailyRewardModal } from '~/components/Modals/DailyRewardModal/lazy';
import Loading from '~/components/Loading';
import ErrorBoundary from '~/components/ErrorBoundary';
import API_URL from '~/constants/URL';
import {
  matchPath,
  Navigate,
  useLocation,
  useNavigate,
  Routes,
  Route
} from 'react-router-dom';
import {
  appAddressIntentPath,
  isCheckoutPagePath,
  isLuminePassPagePath,
  isParentDashboardPagePath,
  isShowcasePagePath
} from '~/helpers/appAddressLinks';
import { GUIDE_PHONE_MENU_EVENT } from '~/helpers/guidePhoneMenu';
import { newspaperRedirectPath } from '~/helpers/newspaperLinks';
import { Color, mobileMaxWidth } from '~/constants/css';
import {
  APP_SHELL_HEADER_OFFSET_STYLE,
  APP_SHELL_KEYBOARD_INSET_STYLE
} from '~/constants/appShell';
import {
  CHAT_ID_BASE_NUMBER,
  GENERAL_CHAT_ID,
  localStorageKeys,
  ZERO_TWINKLE_ID,
  CIEL_TWINKLE_ID,
  DEFAULT_PROFILE_THEME,
  isWebsiteAgentEnabledFor,
  isMikeyOperator
} from '~/constants/defaultValues';
import WebsiteAgentSpotlight from './WebsiteAgentSpotlight';
import WandSpotlightHost from './WandSpotlightHost';
import { resetAssistantDock } from './AssistantDock/dockState';
import { resetAssistantConversations } from './AssistantDock/conversationStore';
import QuickAskHost from './QuickAsk/Host';
import { closeQuickAsk } from './QuickAsk/state';
import {
  aiVoiceSession,
  endAiVoiceCall,
  resetVoiceDeliveries
} from '~/helpers/aiVoiceCall';
import { getPeerVoiceSnapshot, hangupPeerVoiceCall, resetPeerVoiceCallForAccountChange } from '~/helpers/peerVoiceCall';
import MinecraftVouchLink from './MinecraftVouchLink';
import { stripClientUpdateReloadParam } from '~/helpers/clientUpdate';
import { css } from '@emotion/css';
import { Global } from '@emotion/react';
import { pauseSocket, socket } from '~/constants/sockets/api';
import { emitLatestState } from '~/helpers/socketStateEmit';
import { relayChatMessage } from '~/helpers/chatMessageSend';
import { addEvent, removeEvent } from '~/helpers/listenerHelpers';
import {
  clearAnalyticsUser,
  setAnalyticsUser,
  trackEvent,
  trackPageView
} from '~/helpers/analytics';
import {
  createAnalyticsPageViewController,
  getAnalyticsPath
} from '~/helpers/analyticsPageViews';
import { getConfirmedAnalyticsUserId } from '~/helpers/analyticsIdentity';
import { linkMagazineMember, observeMagazineRoute } from '~/helpers/twinkleWorld';
import { observeMagazineReturnHistory } from '~/containers/Magazine/returnNavigation';
import { useAppNavigationType } from '~/helpers/hooks/useAppNavigationType';
import { startPausingOffscreenAnimations } from '~/helpers/pauseOffscreenAnimations';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';
import {
  navigateToChatWithPendingChessModal,
  navigateToChatWithPendingOmokModal
} from '~/helpers/pendingChessModalNavigation';
import { subscribeWorldModalRequests } from '~/helpers/worldModalBridge';
import {
  adoptRejectedAuthSessionStorageEvent,
  getStoredItem,
  hasExplicitAuthLogoutMarker,
  hasRejectedAuthSessionMarker,
  isExplicitAuthLogoutStorageEvent,
  readAuthToken,
  setStoredItem
} from '~/helpers/userDataHelpers';
import { createSessionInterruption } from '~/helpers/sessionInterruption';
import {
  browserReportsOffline,
  markBrowserNetworkReachable
} from '~/helpers/browserNetwork';
import { finalizeEmoji, generateFileName } from '~/helpers/stringHelpers';
import { useMyState } from '~/helpers/hooks';
import {
  buildTodayStatsFromResponse,
  buildTodayStatsForNextDay,
  getSectionFromPathname,
  toValidNextDayTimeStamp
} from '~/helpers';
import {
  chatPushAutoEnrollEligible,
  setupChatPushBestEffort,
  setChatNotificationsOff
} from '~/helpers/desktopNotifications';
import { v1 as uuidv1 } from 'uuid';
import type { UploadCompletionMeta } from '~/types';
import {
  useAppContext,
  useManagementContext,
  useHomeContext,
  useContentContext,
  useExploreContext,
  useProfileContext,
  useInputContext,
  useViewContext,
  useNotiContext,
  useChatContext,
  useChessContext,
  useMissionContext,
  KeyContext
} from '~/contexts';
import { useToast } from '~/contexts/Toast';
import { restoreFailedPost } from '~/containers/Home/TopMenu/InputPanel/restoreFailedPost';
import { startNewPostDraft } from '~/containers/Home/TopMenu/InputPanel/InputModal/SubjectInput/usePostDrafts';
import { uploadPostThumbnail } from '~/helpers/videoHelpers';
import { useRootTheme } from '~/theme/RootThemeProvider';
import useOrientationReflow from './hooks/useOrientationReflow';
import useAppShellHeaderOffset from './hooks/useAppShellHeaderOffset';
import useMobileKeyboardInset from './hooks/useMobileKeyboardInset';
import useChatMobileKeyboardRestore from './hooks/useChatMobileKeyboardRestore';
import useAccountAssistantSync from './hooks/useAccountAssistantSync';
import usePhoneLandscape from '~/helpers/hooks/usePhoneLandscape';
import { useOwnerTraceRoute } from '~/helpers/hooks/useOwnerTrace';
import { usePublicDocument } from '~/helpers/hooks/usePublicDocument';
import { useKoreanDay } from '~/helpers/koreanCounts';
import { uiLang } from '~/ko';
import { useUiLang } from '~/ko/useUiLang';
import { useGuestUiLang } from '~/ko/guestLang';
import { noteOwnerWakeWork } from '~/helpers/ownerTrace';
import { NavigationRouteReadyObserver } from './navigationFeedback';
import {
  noteClientReload,
  reloadPageWithTrace
} from '~/helpers/clientTraceBus';
import { noteMemberTraceSession } from '~/helpers/memberTrace';

const userIsUsingIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
// persists the build "super full screen" (nav-also-hidden) preference
const BUILD_NAV_HIDDEN_KEY = 'twinkle-build-nav-hidden';
const OFFLINE_SESSION_RECOVERY_PROBE_DELAYS_MS = [15_000, 30_000, 60_000];

const Build = lazyWithRetry(() => import('~/containers/Build'));
const Prompts = lazyWithRetry(() => import('~/containers/Prompts'));
const BuildRuntimeKeepAliveHost = lazyWithRetry(
  () => import('~/containers/Build/Runtime/KeepAliveHost')
);
import BuildRuntimeKeepAliveRoute from './BuildRuntimeKeepAliveRoute';
import GlobalSocialChallengeBar from './GlobalSocialChallengeBar';
const BuildThumbnailCaptureHost = lazyWithRetry(
  () => import('~/containers/Build/ThumbnailCaptureHost')
);
const Chat = lazyWithRetry(() => import('~/containers/Chat'));
const CliDeviceAuth = lazyWithRetry(() => import('~/containers/CliDeviceAuth'));
const LumineMcpAuthorize = lazyWithRetry(
  () => import('~/containers/LumineMcp/Authorize')
);
const LumineMcpConnections = lazyWithRetry(
  () => import('~/containers/LumineMcp/Connections')
);
const LumineAppSignIn = lazyWithRetry(() => import('~/containers/LumineAppSignIn'));
const MadeApp = lazyWithRetry(() => import('~/containers/MadeApp'));
const OriginHandoff = lazyWithRetry(() => import('~/containers/OriginHandoff'));
const DomainManage = lazyWithRetry(() => import('~/containers/DomainManage'));
const AppSecretsParent = lazyWithRetry(
  () => import('~/containers/AppSecretsParent')
);
const DomainParentConsent = lazyWithRetry(
  () => import('~/containers/DomainParentConsent')
);
const Showcase = lazyWithRetry(() => import('~/containers/Showcase'));
const LuminePass = lazyWithRetry(() => import('~/containers/LuminePass'));
const LuminePassParent = lazyWithRetry(
  () => import('~/containers/LuminePass/ParentConsent')
);
const LuminePassSuccess = lazyWithRetry(
  () => import('~/containers/LuminePass/Success')
);
const BillingManage = lazyWithRetry(
  () => import('~/containers/LuminePass/BillingManage')
);
const HagwonBranchPage = lazyWithRetry(() => import('~/containers/LuminePass/HagwonBranchPage'));
const ParentDashboard = lazyWithRetry(
  () => import('~/containers/ParentDashboard')
);
const WandCardPage = lazyWithRetry(() => import('~/containers/WandCardPage'));
const loadContentPage = () => import('~/containers/ContentPage');
const ContentPage = lazyWithRetry(loadContentPage);
const AchievementPage = lazyWithRetry(
  () => import('~/containers/AchievementPage')
);
const BridgeBuilderQuest = lazyWithRetry(
  () => import('~/containers/BridgeBuilderQuest')
);
const BridgeBuilderCrewPage = lazyWithRetry(
  () => import('~/containers/BridgeBuilderQuest/CrewDetailPage')
);
const BridgeBuilderOrgAsks = lazyWithRetry(
  () => import('~/containers/BridgeBuilderQuest/OrgAsksPage')
);
const Friends = lazyWithRetry(() => import('~/containers/Friends'));
const Grammarbles = lazyWithRetry(() => import('~/containers/Grammarbles'));
const Arena = lazyWithRetry(() => import('~/containers/Arena'));
// the mock-exam result page a parent opens from their email (no account)
const HagwonAsk = lazyWithRetry(() => import('~/containers/HagwonAsk'));
const HagwonCheck = lazyWithRetry(() => import('~/containers/HagwonCheck'));
const ArenaParentReportPage = lazyWithRetry(
  () => import('~/containers/Arena/ParentReportPage')
);
const DailyReflection = lazyWithRetry(
  () => import('~/containers/DailyReflection')
);
const BridgeBuilderEmails = lazyWithRetry(
  () => import('~/containers/BridgeBuilderQuest/EmailsReviewPage')
);
// Bridge Builder story pages, the examples, the hall, the crew's editor and
// the parents' consent page (containers/BridgeBuilderQuest/Story)
const BridgeStoryPage = lazyWithRetry(
  () => import('~/containers/BridgeBuilderQuest/Story/StoryPage')
);
const BridgeSampleStoryPage = lazyWithRetry(
  () => import('~/containers/BridgeBuilderQuest/Story/SampleStoryPage')
);
const BridgeStoryHallPage = lazyWithRetry(
  () => import('~/containers/BridgeBuilderQuest/Story/StoryHallPage')
);
const BridgeStoryEditorPage = lazyWithRetry(
  () => import('~/containers/BridgeBuilderQuest/Story/StoryEditorPage')
);
const BridgeStoryConsentPage = lazyWithRetry(
  () => import('~/containers/BridgeBuilderQuest/Story/ParentConsentPage')
);
// Bridge Builder check-ins: a code's own link (a phone camera opened it) and
// the grown-up page a parent opens from their email (no account)
const BridgeCheckinLinkPage = lazyWithRetry(
  () => import('~/containers/BridgeBuilderQuest/Checkin/CheckinLinkPage')
);
// Old class codes and links (class codes ended 12-24)
const ClassCodesEndedPage = lazyWithRetry(() => import('./ClassCodesEndedPage'));
const BridgeGrownUpPage = lazyWithRetry(
  () => import('~/containers/BridgeBuilderQuest/Checkin/ParentWitnessPage')
);
const BridgeStoryReveal = lazyWithRetry(
  () => import('~/containers/BridgeBuilderQuest/Story/StoryReveal')
);
const Explore = lazyWithRetry(() => import('~/containers/Explore'));
const Home = lazyWithRetry(() => import('~/containers/Home'));
const FamilyPlanWayIn = lazyWithRetry(
  () => import('~/containers/App/FamilyPlanWayIn')
);
const WelcomeTourHost = lazyWithRetry(
  () => import('~/containers/App/WelcomeTour')
);
const ChessOptionsModal = lazyWithRetry(
  () => import('~/containers/Home/TopMenu/ChessOptionsModal')
);
const ChessPuzzleModal = lazyWithRetry(
  () => import('~/containers/Home/ChessPuzzleModal')
);
const WordleModal = lazyWithRetry(
  () => import('~/containers/Chat/Modals/WordleModal')
);
const loadLinkPage = () => import('~/containers/LinkPage');
const LinkPage = lazyWithRetry(loadLinkPage);
const PlaylistPage = lazyWithRetry(() => import('~/containers/PlaylistPage'));
const Privacy = lazyWithRetry(() => import('~/containers/Privacy'));
const Magazine = lazyWithRetry(() => import('~/containers/Magazine'));
const Guide = lazyWithRetry(() => import('~/containers/Guide'));
const MagazineArticle = lazyWithRetry(
  () => import('~/containers/Magazine/ArticleRedirect')
);
const SponsorGuide = lazyWithRetry(() => import('~/containers/SponsorGuide'));
// Mikey's Apprentice: the role page and its private application
const Apprentice = lazyWithRetry(() => import('~/containers/Apprentice'));
const Redirect = lazyWithRetry(() => import('~/containers/Redirect'));
const MissionPage = lazyWithRetry(() => import('~/containers/MissionPage'));
const Mission = lazyWithRetry(() => import('~/containers/Mission'));
const Management = lazyWithRetry(() => import('~/containers/Management'));
const Profile = lazyWithRetry(() => import('~/containers/Profile'));
const Lumine = lazyWithRetry(() => import('~/containers/Lumine'));
const ResetPassword = lazyWithRetry(() => import('~/containers/ResetPassword'));
const Verify = lazyWithRetry(() => import('~/containers/Verify'));
const GuardianConsentPage = lazyWithRetry(
  () => import('~/containers/GuardianConsent')
);
const loadVideoPage = () => import('~/containers/VideoPage');
const VideoPage = lazyWithRetry(loadVideoPage);
const SigninModal = lazyWithRetry(() => import('~/containers/Signin'));
const MobileMenu = lazyWithRetry(() => import('./MobileMenu'));
const Incoming = lazyWithRetry(() => import('./Stream/Incoming'));
const Outgoing = lazyWithRetry(() => import('./Stream/Outgoing'));
const AssistantDock = lazyWithRetry(() => import('./AssistantDock'));
const PeerVoiceOverlay = lazyWithRetry(() => import('./PeerVoiceOverlay'));
const AdminTelemetryWindow = lazyWithRetry(
  () => import('./AdminTelemetryWindow')
);
const UpdateNotice = lazyWithRetry(() => import('./UpdateNotice'));

const buildRuntimeLoadingClass = css`
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100dvh;
  min-height: 100dvh;
  background: #fff;
  z-index: 70;
`;

const buildRuntimeLoadingInnerClass = css`
  width: 100%;
  height: 15rem;
`;

const sessionRecoveryClass = css`
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2.4rem;
  background: ${Color.white()};
  text-align: center;

  > div {
    width: min(48rem, 100%);
  }
`;

function BuildRuntimeLoading() {
  return (
    <div className={buildRuntimeLoadingClass} data-build-runtime-loading="true">
      <Loading className={buildRuntimeLoadingInnerClass} />
    </div>
  );
}

function SessionRecovery({
  text = 'Restoring your session…'
}: {
  text?: string;
}) {
  return (
    <section
      className={sessionRecoveryClass}
      aria-live="polite"
      data-session-recovery="true"
    >
      <div>
        <Loading text={text} />
      </div>
    </section>
  );
}

function routeMatches(path: string, pathname: string) {
  return Boolean(matchPath({ path, end: true }, pathname));
}

function BuildPreviewPassthrough() {
  const location = useLocation();

  useEffect(() => {
    const previewPath = `${location.pathname}${location.search}${location.hash}`;
    const previewHostDestination = buildPreviewFrameSrc(previewPath);
    if (
      previewHostDestination &&
      previewHostDestination !== previewPath &&
      previewHostDestination !== window.location.href
    ) {
      noteClientReload('build-preview-host');
      window.location.replace(previewHostDestination);
      return;
    }

    const rawBackendUrl = String(API_URL || '').trim();
    if (!rawBackendUrl) return;
    try {
      const destination = new URL(previewPath, rawBackendUrl).toString();
      if (destination === window.location.href) return;
      noteClientReload('build-preview-backend');
      window.location.replace(destination);
    } catch (error) {
      console.error('Failed to redirect build preview request:', error);
    }
  }, [location.hash, location.pathname, location.search]);

  return (
    <InvalidPage
      title="Redirecting Preview..."
      text="This preview URL should be served by the backend. If it does not redirect, production routing still needs to be fixed."
    />
  );
}

export default function App() {
  useOrientationReflow();
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useAppNavigationType();
  const onCloseSigninModal = useAppContext(
    (v) => v.user.actions.onCloseSigninModal
  );
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const onAdoptCrossTabLogout = useAppContext(
    (v) => v.user.actions.onAdoptCrossTabLogout
  );
  const onInterruptSession = useAppContext(
    (v) => v.user.actions.onInterruptSession
  );
  const onSetAchievementsObj = useAppContext(
    (v) => v.user.actions.onSetAchievementsObj
  );
  const adminTelemetryEvents = useManagementContext(
    (v) => v.state.adminTelemetryEvents
  );
  const shouldShowAdminTelemetryWindow = adminTelemetryEvents?.some(
    (event: { notifyAdmin?: boolean }) => event?.notifyAdmin
  );
  const todayStats = useNotiContext((v) => v.state.todayStats);
  const onHydrateTodayStats = useNotiContext(
    (v) => v.actions.onHydrateTodayStats
  );
  const onSetTodayStatsLoading = useNotiContext(
    (v) => v.actions.onSetTodayStatsLoading
  );
  const onResetNumNewNotis = useNotiContext(
    (v) => v.actions.onResetNumNewNotis
  );
  const achievementsObj = useAppContext((v) => v.user.state.achievementsObj);
  const onInitMyState = useAppContext((v) => v.user.actions.onInitMyState);
  const onSetTopMenuSectionSection = useHomeContext(
    (v) => v.actions.onSetTopMenuSectionSection
  );
  const chessPuzzleModalShown = useHomeContext(
    (v) => v.state.chessPuzzleModalShown
  );
  const chessOptionsTargetUser = useHomeContext(
    (v) => v.state.chessOptionsTargetUser
  );
  const onSetChessPuzzleModalShown = useHomeContext(
    (v) => v.actions.onSetChessPuzzleModalShown
  );
  const onSetChessOptionsTargetUser = useHomeContext(
    (v) => v.actions.onSetChessOptionsTargetUser
  );
  const onSetSessionLoaded = useAppContext(
    (v) => v.user.actions.onSetSessionLoaded
  );
  const canonicalSessionUserId = useAppContext((v) =>
    Number(v.user.state.myState.userId || 0)
  );
  const auth = useAppContext((v) => v.requestHelpers.auth);
  const loadMyData = useAppContext((v) => v.requestHelpers.loadMyData);
  const loadAllAchievements = useAppContext(
    (v) => v.requestHelpers.loadAllAchievements
  );
  const fetchTodayStats = useAppContext(
    (v) => v.requestHelpers.fetchTodayStats
  );
  const loadCommunityFunds = useAppContext(
    (v) => v.requestHelpers.loadCommunityFunds
  );
  const recordUserTraffic = useAppContext(
    (v) => v.requestHelpers.recordUserTraffic
  );
  const loadChatNotificationSettings = useAppContext(
    (v) => v.requestHelpers.loadChatNotificationSettings
  );
  const loadPushVapidKey = useAppContext(
    (v) => v.requestHelpers.loadPushVapidKey
  );
  const savePushSubscription = useAppContext(
    (v) => v.requestHelpers.savePushSubscription
  );
  const uploadFile = useAppContext((v) => v.requestHelpers.uploadFile);
  const saveFileData = useAppContext((v) => v.requestHelpers.saveFileData);
  const loadChessStats = useAppContext((v) => v.requestHelpers.loadChessStats);
  const uploadContent = useAppContext((v) => v.requestHelpers.uploadContent);
  const uploadFileOnChat = useAppContext(
    (v) => v.requestHelpers.uploadFileOnChat
  );
  const saveChatMessageWithFileAttachment = useAppContext(
    (v) => v.requestHelpers.saveChatMessageWithFileAttachment
  );
  const reportError = useAppContext((v) => v.requestHelpers.reportError);
  const myState = useMyState();
  const { themeRoles } = useRootTheme();
  const backgroundColorName = themeRoles.background?.color || 'whiteGray';
  const backgroundColorFn = Color[backgroundColorName as keyof typeof Color];
  const resolvedBackgroundColor = backgroundColorFn
    ? backgroundColorFn()
    : backgroundColorName;

  const {
    achievementPoints,
    joinDate,
    level,
    limitedAccountKind,
    profilePicUrl,
    sessionInterruption,
    signinModalShown,
    karmaPoints,
    twinkleCoins,
    twinkleXP,
    isAdmin,
    userId,
    userType,
    username
  } = myState;
  // null for a grown-up outside the community, who gets none of what a member's
  // page loads (server: auth/limitedAccounts.ts refuses it)
  const memberId = limitedAccountKind ? null : userId;
  // a parent's daily time or bedtime (server: auth/childLimitGate.ts)
  const childLimit = useChildLimit(memberId || null);
  const childStopped = childLimit?.state.phase === 'stopped';
  const chatOff = childLimit?.chat === 'off';
  const recordLogout = useAppContext((v) => v.requestHelpers.recordLogout);
  const requestAuth = useAppContext((v) => v.requestHelpers.auth);
  const onForgetMe = useAppContext((v) => v.user.actions.onLogout);
  usePublicDocument(location.pathname, location.search, Number(userId || 0));
  useOwnerTraceRoute(Number(userId || 0));
  useAccountAssistantSync();
  useUiLang(
    Boolean(myState.loggedIn),
    Number(userId || 0),
    userType,
    limitedAccountKind
  );
  useGuestUiLang(!userId && !readAuthToken().token);
  useKoreanDay(
    Boolean(myState.loggedIn),
    Number(userId || 0),
    uiLang,
    userType,
    limitedAccountKind
  );
  const [sessionCredentialUnavailable, setSessionCredentialUnavailable] =
    useState(() => Boolean(userId && !readAuthToken().token));
  const awaitingCanonicalSession = Boolean(
    !sessionInterruption &&
    (sessionCredentialUnavailable ||
      (!canonicalSessionUserId && readAuthToken().token))
  );
  const sessionAccessBlocked =
    awaitingCanonicalSession || Boolean(sessionInterruption);
  const onMagazinePath = [
    '/magazine/:issue?',
    '/magazine/:issue/:story',
    '/magazine/:issue/ko/:story'
  ].some((path) => routeMatches(path, location.pathname));
  // an app with a link of its own fills the page, for members too
  const onMadeAppPath = routeMatches('/made/:key', location.pathname);
  const sessionRecoveryRouteAllowed = Boolean(
    sessionInterruption &&
    (onMagazinePath ||
      onMadeAppPath ||
      location.pathname === '/reset' ||
      location.pathname.startsWith('/reset/') ||
      location.pathname === '/verify' ||
      location.pathname.startsWith('/verify/') ||
      // a parent's or guardian's consent page needs no account
      isParentDashboardPagePath(location.pathname) ||
      location.pathname === '/lumine-pass/parent' ||
      location.pathname === '/lumine-pass/success' ||
      location.pathname === '/billing/manage' ||
      location.pathname === '/signup/guardian' ||
      location.pathname === '/bridge-builder/consent' ||
      location.pathname === '/bridge-builder/grown-up' ||
      location.pathname === '/hagwon-ask' ||
      location.pathname === '/hagwon-check' ||
      location.pathname === '/exam-report')
  );

  const prevUserId = useRef(userId);
  const sessionInitPromiseRef = useRef<Promise<boolean> | null>(null);
  const [confirmedAnalyticsUserId, setConfirmedAnalyticsUserId] = useState<
    number | null
  >(null);
  const analyticsPageViewControllerRef = useRef<ReturnType<
    typeof createAnalyticsPageViewController
  > | null>(null);
  if (!analyticsPageViewControllerRef.current) {
    analyticsPageViewControllerRef.current =
      createAnalyticsPageViewController(trackPageView);
  }
  const analyticsPageViewController = analyticsPageViewControllerRef.current;
  const chatPushEnsuredUserIdRef = useRef<number | null>(null);
  const onSetChatNotificationSettings = useChatContext(
    (v) => v.actions.onSetChatNotificationSettings
  );
  const thinkHardState = useChatContext((v) => v.state.thinkHard);
  const channelOnCall = useChatContext((v) => v.state.channelOnCall);
  useEffect(() => setChatNotificationsOff(chatOff), [chatOff]);
  // a call under way ends when a parent's setting closes chats or Twinkle; a
  // fresh page lets go of the microphone and the other side's voice
  const inChatCall = Boolean(
    channelOnCall.imCalling || channelOnCall.outgoingShown || channelOnCall.incomingShown
  );
  const chatRule = childLimit?.chat || '';
  const chatRuleRef = useRef(chatRule);
  useEffect(() => {
    // Friends only: the server knows who is a friend, so a call from before the
    // change ends once and a friend can be called again
    const narrowed = !chatRuleRef.current && chatRule === 'friends';
    chatRuleRef.current = chatRule;
    if (!childStopped && !chatOff && !narrowed) return;
    const talking = getPeerVoiceSnapshot().status !== 'idle';
    if (talking) hangupPeerVoiceCall();
    if (talking || inChatCall) window.location.reload();
  }, [childStopped, chatOff, chatRule, inChatCall]);
  const channelsObj = useChatContext((v) => v.state.channelsObj);
  const onOpenNewChatTab = useChatContext((v) => v.actions.onOpenNewChatTab);
  const onUpdateSelectedChannelId = useChatContext(
    (v) => v.actions.onUpdateSelectedChannelId
  );
  const onSetPendingChessModalChannelId = useChatContext(
    (v) => v.actions.onSetPendingChessModalChannelId
  );
  const onSetPendingOmokModalChannelId = useChatContext(
    (v) => v.actions.onSetPendingOmokModalChannelId
  );
  const [worldWordleModalShown, setWorldWordleModalShown] = useState(false);
  const onReceiveMessage = useChatContext((v) => v.actions.onReceiveMessage);
  const onResetChat = useChatContext((v) => v.actions.onResetChat);
  const onSetChessTarget = useChatContext((v) => v.actions.onSetChessTarget);
  const onSetReplyTarget = useChatContext((v) => v.actions.onSetReplyTarget);
  const onSetMessageState = useChatContext((v) => v.actions.onSetMessageState);
  const onPostFileUploadStatus = useChatContext(
    (v) => v.actions.onPostFileUploadStatus
  );
  const onRemoveFileUploadStatus = useChatContext(
    (v) => v.actions.onRemoveFileUploadStatus
  );
  const onResetTodayStats = useNotiContext((v) => v.actions.onResetTodayStats);
  const onCreateNewDMChannel = useChatContext(
    (v) => v.actions.onCreateNewDMChannel
  );
  const onUpdateChannelPathIdHash = useChatContext(
    (v) => v.actions.onUpdateChannelPathIdHash
  );
  const onUpdateChatUploadProgress = useChatContext(
    (v) => v.actions.onUpdateChatUploadProgress
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const onSetCommunityFunds = useAppContext(
    (v) => v.user.actions.onSetCommunityFunds
  );
  const onSetChessStats = useChessContext((v) => v.actions.onSetChessStats);
  const onLoadNewFeeds = useHomeContext((v) => v.actions.onLoadNewFeeds);
  const onResetFeeds = useHomeContext((v) => v.actions.onResetFeeds);
  const onResetContent = useContentContext((v) => v.actions.onResetContent);
  const onResetSubjects = useExploreContext((v) => v.actions.onResetSubjects);
  const onResetProfileViewerState = useProfileContext(
    (v) => v.actions.onResetProfileViewerState
  );
  const onSetInputModalShown = useHomeContext(
    (v) => v.actions.onSetInputModalShown
  );
  const onSetSubmittingSubject = useHomeContext(
    (v) => v.actions.onSetSubmittingSubject
  );
  const onUpdateFileUploadProgress = useHomeContext(
    (v) => v.actions.onUpdateFileUploadProgress
  );

  const onUpdateSecretAttachmentUploadProgress = useHomeContext(
    (v) => v.actions.onUpdateSecretAttachmentUploadProgress
  );
  const onClearFileUploadProgress = useHomeContext(
    (v) => v.actions.onClearFileUploadProgress
  );
  const onSetUploadingFile = useHomeContext(
    (v) => v.actions.onSetUploadingFile
  );
  const onResetSharedPrompts = useMissionContext(
    (v) => v.actions.onResetSharedPrompts
  );
  const updateDetail = useNotiContext((v) => v.state.updateDetail);
  const updateNoticeShown = useNotiContext((v) => v.state.updateNoticeShown);
  const versionMatch = useNotiContext((v) => v.state.versionMatch);
  const onShowUpdateNotice = useNotiContext(
    (v) => v.actions.onShowUpdateNotice
  );
  const onCheckVersion = useNotiContext((v) => v.actions.onCheckVersion);
  const checkVersion = useAppContext((v) => v.requestHelpers.checkVersion);
  const getCurrentNextDayTimeStamp = useAppContext(
    (v) => v.requestHelpers.getCurrentNextDayTimeStamp
  );
  const onSetDailyRewardModalShown = useNotiContext(
    (v) => v.actions.onSetDailyRewardModalShown
  );
  const dailyRewardModalShown = useNotiContext(
    (v) => v.state.dailyRewardModalShown
  );
  const onSetDailyBonusModalShown = useNotiContext(
    (v) => v.actions.onSetDailyBonusModalShown
  );
  const onSetIsZeroCallAvailable = useChatContext(
    (v) => v.actions.onSetIsZeroCallAvailable
  );
  const onSetCielChannelId = useChatContext(
    (v) => v.actions.onSetCielChannelId
  );
  const onSetZeroChannelId = useChatContext(
    (v) => v.actions.onSetZeroChannelId
  );
  const dailyBonusModalShown = useNotiContext(
    (v) => v.state.dailyBonusModalShown
  );
  const loadDMChannel = useAppContext((v) => v.requestHelpers.loadDMChannel);
  const uploadThumb = useAppContext((v) => v.requestHelpers.uploadThumb);
  const onUpdateTodayStats = useNotiContext(
    (v) => v.actions.onUpdateTodayStats
  );
  const pageVisible = useViewContext((v) => v.state.pageVisible);
  const buildNavHidden = useViewContext((v) => v.state.buildNavHidden);
  const onSetBuildNavHidden = useViewContext(
    (v) => v.actions.onSetBuildNavHidden
  );
  const buildLandscapeMenusShown = useViewContext(
    (v) => v.state.buildLandscapeMenusShown
  );
  const onSetBuildLandscapeMenusShown = useViewContext(
    (v) => v.actions.onSetBuildLandscapeMenusShown
  );
  const isPhoneLandscape = usePhoneLandscape();
  const buildHeaderCollapsed = !!useAppContext(
    (v) => v.user.state.myState.buildHeaderCollapsed
  );
  const userSessionLoaded = useAppContext((v) => v.user.state.loaded);
  const onChangePageVisibility = useViewContext(
    (v) => v.actions.onChangePageVisibility
  );
  const onResetSubjectInput = useInputContext(
    (v) => v.actions.onResetSubjectInput
  );
  const onResetContentInput = useInputContext(
    (v) => v.actions.onResetContentInput
  );
  const onSetSubjectWritingActivity = useInputContext((v) => v.actions.onSetSubjectWritingActivity);
  const onSetSubjectTitle = useInputContext((v) => v.actions.onSetSubjectTitle);
  const onSetSubjectDescription = useInputContext(
    (v) => v.actions.onSetSubjectDescription
  );
  const onSetSubjectDescriptionFieldShown = useInputContext(
    (v) => v.actions.onSetSubjectDescriptionFieldShown
  );
  const onSetHasSecretAnswer = useInputContext(
    (v) => v.actions.onSetHasSecretAnswer
  );
  const onSetSecretAnswer = useInputContext((v) => v.actions.onSetSecretAnswer);
  const onSetIsMadeByUser = useInputContext((v) => v.actions.onSetIsMadeByUser);
  const showToast = useToast();
  const [mobileMenuShown, setMobileMenuShown] = useState(false);
  const requiredUpdateNoticeShown = updateNoticeShown || !versionMatch;
  const visibilityChangeRef: React.RefObject<any> = useRef(null);
  const hiddenRef: React.RefObject<any> = useRef(null);
  const authRef: React.RefObject<any> = useRef(null);

  const checkUserChange = useCallback((idToCheck: number) => {
    return idToCheck !== prevUserId.current;
  }, []);

  const keyContextMyState = useMemo(
    () => ({
      ...myState,
      profileTheme: myState.profileTheme || DEFAULT_PROFILE_THEME
    }),
    [myState]
  );
  // Zero and Ciel open the phone menu to point at what lives inside it.
  useEffect(() => {
    function handleGuidePhoneMenu(event: Event) {
      setMobileMenuShown((event as CustomEvent).detail?.open === true);
    }
    window.addEventListener(GUIDE_PHONE_MENU_EVENT, handleGuidePhoneMenu);
    return () =>
      window.removeEventListener(GUIDE_PHONE_MENU_EVENT, handleGuidePhoneMenu);
  }, []);
  const keyContextHelpers = useMemo(
    () => ({ checkUserChange, setMobileMenuShown }),
    [checkUserChange]
  );
  const [confirmedImpressionSession, setConfirmedImpressionSession] = useState<{
    userId: number;
    authHeader: string;
    sentOrQueued: Map<number, number>;
  } | null>(null);
  const homeFeedImpressionSession =
    confirmedImpressionSession?.userId === userId
      ? confirmedImpressionSession
      : null;
  const keyContextValue = useMemo(
    () => ({
      homeFeedImpressionSession,
      myState: keyContextMyState,
      theme: themeRoles,
      helpers: keyContextHelpers
    }),
    [homeFeedImpressionSession, keyContextHelpers, keyContextMyState, themeRoles]
  );

  const usingChat = useMemo(
    () => getSectionFromPathname(location?.pathname)?.section === 'chat',
    [location?.pathname]
  );
  const worldModalNavigateRef = useRef(navigate);
  worldModalNavigateRef.current = navigate;
  const worldModalViewerRef = useRef({
    userId,
    username,
    profilePicUrl
  });
  worldModalViewerRef.current = {
    userId,
    username,
    profilePicUrl
  };

  useEffect(() => {
    if (!userId || usingChat) {
      setWorldWordleModalShown(false);
    }
  }, [userId, usingChat]);

  useEffect(() => {
    return subscribeWorldModalRequests((request) => {
      const viewer = worldModalViewerRef.current;
      if (request.type === 'chess-puzzles') {
        if (!viewer.userId) {
          onOpenSigninModal();
          return true;
        }
        onSetChessPuzzleModalShown(true);
        return true;
      }
      if (request.type === 'wordle') {
        if (!viewer.userId) {
          onOpenSigninModal();
          return true;
        }
        setWorldWordleModalShown(true);
        return true;
      }
      if (request.type === 'open-board-game') {
        if (!viewer.userId) {
          onOpenSigninModal();
          return true;
        }
        const channelId = Number(request.channelId || 0);
        if (channelId > 0) {
          const resolvedPathId =
            Number(request.pathId || 0) ||
            channelId + Number(CHAT_ID_BASE_NUMBER);
          const chatPath = `/chat/${resolvedPathId}`;
          if (request.game === 'omok') {
            navigateToChatWithPendingOmokModal({
              channelId,
              chatPath,
              navigate: worldModalNavigateRef.current,
              onSetPendingOmokModalChannelId,
              onUpdateSelectedChannelId
            });
          } else {
            navigateToChatWithPendingChessModal({
              channelId,
              chatPath,
              navigate: worldModalNavigateRef.current,
              onSetPendingChessModalChannelId,
              onUpdateSelectedChannelId
            });
          }
          return true;
        }
        const partnerId = Number(request.partnerId || 0);
        const partnerUsername = (request.partnerUsername || '').trim();
        if (partnerId > 0 && partnerUsername) {
          onOpenNewChatTab({
            user: {
              username: viewer.username,
              id: viewer.userId,
              profilePicUrl: viewer.profilePicUrl
            },
            recipient: {
              id: partnerId,
              username: partnerUsername
            }
          });
          if (request.game === 'omok') {
            navigateToChatWithPendingOmokModal({
              channelId: 0,
              chatPath: '/chat/new',
              navigate: worldModalNavigateRef.current,
              onSetPendingOmokModalChannelId,
              onUpdateSelectedChannelId
            });
          } else {
            navigateToChatWithPendingChessModal({
              channelId: 0,
              chatPath: '/chat/new',
              navigate: worldModalNavigateRef.current,
              onSetPendingChessModalChannelId,
              onUpdateSelectedChannelId
            });
          }
          return true;
        }
        if (request.game === 'chess') {
          onSetChessPuzzleModalShown(true);
        } else {
          worldModalNavigateRef.current('/chat');
        }
        return true;
      }
      return false;
    });
    // Context actions have stable identities.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const usingBuildAppRuntime = useMemo(
    // Match the deep-link splat too (e.g. /app/884/432-some-slug) so the keep-
    // alive host actually mounts for shared book links, not just /app/:buildId.
    () =>
      routeMatches('/app/:buildId/*', location.pathname) &&
      !appAddressIntentPath(location.pathname, location.search) &&
      !newspaperRedirectPath(location.pathname, location.search),
    [location.pathname, location.search]
  );
  const usingEmbeddedBuildAppRuntime = useMemo(
    () =>
      usingBuildAppRuntime &&
      new URLSearchParams(location.search).get('embedded') === '1',
    [location.search, usingBuildAppRuntime]
  );
  const usingFullBuildAppRuntime =
    usingBuildAppRuntime && !usingEmbeddedBuildAppRuntime;
  const usingBuildRuntime = useMemo(
    () =>
      usingBuildAppRuntime ||
      routeMatches('/app-capture/:buildId', location.pathname),
    [location.pathname, usingBuildAppRuntime]
  );
  const socketCredential = readAuthToken().token;
  const usingLuminePreviewCapture = useMemo(
    () =>
      isLuminePreviewCaptureContext(
        { pathname: location.pathname, search: location.search },
        socketCredential
      ),
    [location.pathname, location.search, socketCredential]
  );
  const wasLuminePreviewCaptureRef = useRef(usingLuminePreviewCapture);
  useLayoutEffect(() => {
    const wasCapture = wasLuminePreviewCaptureRef.current;
    wasLuminePreviewCaptureRef.current = usingLuminePreviewCapture;
    if (usingLuminePreviewCapture) {
      // Also cancel a connection already in progress if a capture route is
      // reached through client-side navigation from an interactive route.
      socket.disconnect();
    } else if (
      wasCapture &&
      !sessionInterruption &&
      readAuthToken().token &&
      !hasExplicitAuthLogoutMarker() &&
      !hasRejectedAuthSessionMarker() &&
      !browserReportsOffline() &&
      !socket.connected
    ) {
      socket.connect();
    }
  }, [usingLuminePreviewCapture, sessionInterruption]);
  const [runtimeKeepAliveHostEnabled, setRuntimeKeepAliveHostEnabled] =
    useState(usingBuildAppRuntime);
  const buildRuntimeKeepAliveHostActive =
    !sessionAccessBlocked &&
    (usingBuildAppRuntime || runtimeKeepAliveHostEnabled);
  const [showcaseAuthorized, setShowcaseAuthorized] = useState(false);
  const [luminePassAuthorized, setLuminePassAuthorized] = useState(false);
  const [parentDashboardAuthorized, setParentDashboardAuthorized] =
    useState(false);
  const onShowcasePath = isShowcasePagePath(location.pathname);
  const onLuminePassPath = isLuminePassPagePath(location.pathname);
  const onParentDashboardPath = isParentDashboardPagePath(location.pathname);
  useEffect(() => {
    if (!onShowcasePath) setShowcaseAuthorized(false);
  }, [onShowcasePath]);
  useEffect(() => {
    if (!onLuminePassPath) setLuminePassAuthorized(false);
  }, [onLuminePassPath]);
  useEffect(() => {
    if (!onParentDashboardPath) setParentDashboardAuthorized(false);
  }, [onParentDashboardPath]);
  // Build apps use the global nav on every device (phones get it as the fixed
  // bottom bar, with the runtime overlay reserving space above it). The build
  // toolbar's two-level collapse still hides the nav for "super full screen".
  // The thumbnail-capture route (/app-capture) must stay chrome-free — it's in
  // usingBuildRuntime but NOT usingFullBuildAppRuntime, so it keeps
  // suppressHeader. Embedded app previews also stay chrome-free inside iframes.
  const showBuildHeader = usingFullBuildAppRuntime;
  // A phone held sideways always plays build apps full screen: the global nav
  // is hidden unless the member opens it from the app's floating menu button,
  // and then it lies OVER the app instead of shrinking it (both shell offsets
  // stay 0), so the game is not resized just to peek at the menus. Rotating
  // back restores the normal layout and the saved collapse preference.
  const buildAppLandscapeFullScreen =
    usingFullBuildAppRuntime && isPhoneLandscape;
  const suppressShowcaseChrome =
    onMagazinePath ||
    onMadeAppPath ||
    (onShowcasePath && showcaseAuthorized) ||
    (onLuminePassPath && luminePassAuthorized) ||
    // Mikey's own accounts open it from the top nav and keep the nav
    (onParentDashboardPath && parentDashboardAuthorized && !isMikeyOperator(userId));
  // the 2nd-level build collapse ALSO hides the global nav (full-screen app)
  const suppressHeader =
    isCheckoutPagePath(location.pathname) ||
    suppressShowcaseChrome ||
    (usingBuildRuntime && !showBuildHeader) ||
    (showBuildHeader && buildHeaderCollapsed && buildNavHidden) ||
    (buildAppLandscapeFullScreen && !buildLandscapeMenusShown);
  const buildNavHiddenStorageReady = !userId || userSessionLoaded;
  const analyticsPath = getAnalyticsPath(location);
  const analyticsUserIdForSync = getConfirmedAnalyticsUserId({
    confirmedUserId: confirmedAnalyticsUserId,
    currentUserId: userId,
    sessionLoaded: userSessionLoaded
  });
  // After an update reload lands, drop the cache-busting param from the URL.
  useEffect(() => {
    stripClientUpdateReloadParam();
  }, []);

  useEffect(() => {
    // Account changes must never expose another member's drafts or transcript.
    return () => {
      void endAiVoiceCall(false).catch(() => {});
      aiVoiceSession.reset();
      resetVoiceDeliveries();
      resetPeerVoiceCallForAccountChange();
      resetAssistantDock();
      resetAssistantConversations();
      closeQuickAsk();
    };
  }, [userId]);

  // Endless decorative animations stop repainting while scrolled out of view.
  useEffect(() => startPausingOffscreenAnimations(), []);

  // A home feed tap opens one of these pages. Fetching their code only after
  // the tap kept the feed on screen for the whole download (~0.7 s of the
  // ~1 s first-tap delay measured on a throttled phone profile, 2026-09-29),
  // so fetch it once while the home page sits idle. A failed prefetch is
  // ignored: the real navigation still loads (and retries) the chunk.
  const feedTargetsPrefetchedRef = useRef(false);
  useEffect(() => {
    if (feedTargetsPrefetchedRef.current) return;
    if (location.pathname !== '/') return;
    let idleHandle: number | null = null;
    const timer = window.setTimeout(() => {
      const prefetch = () => {
        feedTargetsPrefetchedRef.current = true;
        for (const load of [loadContentPage, loadLinkPage, loadVideoPage]) {
          load().catch(() => {});
        }
      };
      if (typeof window.requestIdleCallback === 'function') {
        idleHandle = window.requestIdleCallback(prefetch, { timeout: 3000 });
      } else {
        prefetch();
      }
    }, 4000);
    return () => {
      window.clearTimeout(timer);
      if (
        idleHandle !== null &&
        typeof window.cancelIdleCallback === 'function'
      ) {
        window.cancelIdleCallback(idleHandle);
      }
    };
  }, [location.pathname]);

  // A tab left open across the daily reset must roll over on its own: the
  // goals, Collect Rewards and an open Daily Reward modal all belong to the
  // day that just ended, and the server refuses yesterday's reward. Fires a
  // moment after the boundary (server clock), re-checking at least hourly so
  // sleep or clock changes cannot strand it; if the server has not moved on
  // yet, it tries again a few times.
  const handleCountdownCompleteRef = useRef(handleCountdownComplete);
  handleCountdownCompleteRef.current = handleCountdownComplete;
  useEffect(() => {
    const nextDayTimeStamp = toValidNextDayTimeStamp(
      todayStats?.nextDayTimeStamp
    );
    if (!nextDayTimeStamp) return;
    const offset = Number(todayStats?.timeDifference || 0);
    let rolloverAttempts = 0;
    let timer: ReturnType<typeof setTimeout>;
    function schedule(delayMs: number) {
      timer = setTimeout(check, Math.min(Math.max(delayMs, 1000), 3600000));
    }
    function check() {
      const remaining = (nextDayTimeStamp as number) - (Date.now() + offset);
      if (remaining > 0) return schedule(remaining + 1500);
      if (rolloverAttempts >= 5) return;
      rolloverAttempts += 1;
      handleCountdownCompleteRef.current();
      schedule(15000);
    }
    schedule(nextDayTimeStamp - (Date.now() + offset) + 1500);
    return () => clearTimeout(timer);
  }, [todayStats?.nextDayTimeStamp, todayStats?.timeDifference]);

  // On (re)entering a full build app page, restore/persist the "super full
  // screen" preference only when the build toolbar is also collapsed. Embedded
  // app previews are iframe chrome and must not read or overwrite this state.
  useEffect(() => {
    if (usingFullBuildAppRuntime) {
      if (!buildNavHiddenStorageReady) return;
      let persistedNavHidden = false;
      try {
        persistedNavHidden = localStorage.getItem(BUILD_NAV_HIDDEN_KEY) === '1';
      } catch {
        // sandboxed embeds can block storage access
      }
      // The canonical expanded toolbar state always wins. Clear any stale
      // session-only nav flag left by an interrupted/older restore so the
      // forbidden "build toolbar shown, global nav hidden" combination cannot
      // survive reconciliation.
      if (!buildHeaderCollapsed && buildNavHidden) {
        onSetBuildNavHidden(false);
      }
      if (persistedNavHidden && buildHeaderCollapsed && !buildNavHidden) {
        onSetBuildNavHidden(true);
        return;
      }
      try {
        localStorage.setItem(
          BUILD_NAV_HIDDEN_KEY,
          buildNavHidden && buildHeaderCollapsed ? '1' : '0'
        );
      } catch {
        // storage can be unavailable in some browser modes
      }
    } else if (buildNavHidden) {
      onSetBuildNavHidden(false);
    }
    // onSetBuildNavHidden is a stable context action — excluded per repo rule
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    buildHeaderCollapsed,
    buildNavHidden,
    buildNavHiddenStorageReady,
    usingFullBuildAppRuntime
  ]);
  useEffect(() => {
    if (!buildAppLandscapeFullScreen && buildLandscapeMenusShown) {
      onSetBuildLandscapeMenusShown(false);
    }
    // onSetBuildLandscapeMenusShown is a stable context action
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildAppLandscapeFullScreen, buildLandscapeMenusShown]);
  useEffect(() => {
    // Any navigation (a nav tab, a deep link inside the app) closes the menus.
    if (buildLandscapeMenusShown) onSetBuildLandscapeMenusShown(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);
  useAppShellHeaderOffset({
    headerVisible: !suppressHeader && !buildAppLandscapeFullScreen,
    routeKey: location.pathname
  });
  useMobileKeyboardInset({ enabled: !usingChat });
  useChatMobileKeyboardRestore({ enabled: usingChat });

  useEffect(() => {
    if (usingBuildAppRuntime) {
      setRuntimeKeepAliveHostEnabled(true);
    }
  }, [usingBuildAppRuntime]);

  useLayoutEffect(() => {
    observeMagazineRoute(location.key, analyticsUserIdForSync);
  }, [location.key, analyticsUserIdForSync]);

  useLayoutEffect(() => {
    observeMagazineReturnHistory(location, navigationType);
  }, [location, navigationType]);

  useEffect(() => {
    if (!analyticsUserIdForSync) return;
    linkMagazineMember(analyticsUserIdForSync);
    // The session response establishes the initial GA identity synchronously
    // in handleInit. Keep its properties current afterwards from the same
    // server/socket-owned user state, never from localStorage's cached user.
    setAnalyticsUser({
      id: analyticsUserIdForSync,
      achievementPoints,
      joinDate,
      level,
      userType
    });
  }, [achievementPoints, analyticsUserIdForSync, joinDate, level, userType]);

  // Observe route changes in useLayoutEffect so page_view is recorded ahead of
  // child useEffect telemetry on both initial mount and SPA navigations.
  useLayoutEffect(() => {
    analyticsPageViewController.observe({
      path: analyticsPath
    });
  }, [analyticsPageViewController, analyticsPath]);

  useEffect(() => {
    if (
      confirmedAnalyticsUserId !== null &&
      confirmedAnalyticsUserId !== Number(userId || 0)
    ) {
      setConfirmedAnalyticsUserId(null);
    }
  }, [confirmedAnalyticsUserId, userId]);

  useEffect(() => {
    let cancelled = false;
    onSetIsZeroCallAvailable(false);
    onSetZeroChannelId(null);
    onSetCielChannelId(null);
    if (memberId) {
      for (const recipientId of [ZERO_TWINKLE_ID, CIEL_TWINKLE_ID]) {
        void loadDMChannel({
          recipient: { id: recipientId },
          createIfNotExist: true
        })
          .then(
            ({ pathId, channelId }: { pathId: string; channelId: number }) => {
              if (cancelled) return;
              if (recipientId === ZERO_TWINKLE_ID) {
                onSetIsZeroCallAvailable(!!pathId);
                onSetZeroChannelId(channelId);
              } else {
                onSetCielChannelId(channelId);
              }
            }
          )
          .catch((error: unknown) =>
            console.error('Unable to load the AI call chat:', error)
          );
      }
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberId]);

  useEffect(() => {
    let cancelled = false;
    onSetChatNotificationSettings(null);
    if (!memberId) return;
    loadSettings();

    async function loadSettings() {
      try {
        const settings = await loadChatNotificationSettings();
        if (!cancelled && Number(settings?.userId) === Number(userId)) {
          onSetChatNotificationSettings(settings);
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Failed to load chat notification settings:', error);
        }
      }
    }

    return () => {
      cancelled = true;
    };
    // Stable context actions and request helpers are intentionally omitted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberId]);

  useEffect(() => {
    // Ensure a server-side push subscription exists for devices that enabled
    // chat notifications before the push rollout (or whose browser rotated
    // the endpoint, or that re-log-in after logout tore the subscription
    // down). Runs once per user per session.
    if (!memberId) {
      // Logout tears the subscription down; clear the guard so the same
      // account re-enrolls on its next login without a page reload.
      chatPushEnsuredUserIdRef.current = null;
      return;
    }
    if (chatPushEnsuredUserIdRef.current === memberId) return;
    if (!chatPushAutoEnrollEligible()) return;
    chatPushEnsuredUserIdRef.current = memberId;
    let cancelled = false;
    ensureChatPushSubscription();

    async function ensureChatPushSubscription() {
      const { chatNotificationSettings } = await setupChatPushBestEffort({
        loadVapidKey: loadPushVapidKey,
        saveSubscription: savePushSubscription
      });
      // Re-enrolling can create this account's first subscription row (an
      // earlier one having been pruned or expired), which flips the mute
      // control's gate. Adopt the canonical settings the save returned — but
      // only for the account that is still signed in. A logout or account
      // switch mid-flight would otherwise install the departing user's
      // snapshot over the cleared state, and the reducer would then reject the
      // arriving account's snapshot for having a different userId.
      if (
        cancelled ||
        !chatNotificationSettings ||
        Number(chatNotificationSettings.userId) !== Number(memberId)
      ) {
        return;
      }
      onSetChatNotificationSettings(chatNotificationSettings);
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberId]);

  useEffect(() => {
    let cancelled = false;
    if (memberId) {
      handleLoadTodayStats();
    }
    async function handleLoadTodayStats() {
      if (!todayStats.loaded) {
        onSetTodayStatsLoading(true);
      }
      try {
        const todayStatsFromServer = await fetchTodayStats();
        if (cancelled || checkUserChange(userId)) return;
        onHydrateTodayStats({
          todayStats: buildTodayStatsFromResponse(todayStatsFromServer)
        });
      } catch (error) {
        if (!cancelled && !checkUserChange(userId)) {
          console.error('Failed to load today stats:', error);
        }
      } finally {
        if (!cancelled && !checkUserChange(userId)) {
          onSetTodayStatsLoading(false);
        }
      }
    }
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [twinkleXP, twinkleCoins, karmaPoints, memberId]);

  useEffect(() => {
    if (sessionInterruption) setMobileMenuShown(false);
  }, [sessionInterruption]);

  useEffect(() => {
    onShowUpdateNotice(!versionMatch);
    // onShowUpdateNotice is a stable context action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versionMatch]);

  useEffect(() => {
    if (!sessionInterruption) return;
    let cancelled = false;
    void checkVersion()
      .then((data: any) => {
        if (!cancelled && typeof data?.match === 'boolean') {
          onCheckVersion(data);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // checkVersion and onCheckVersion are stable context helpers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionInterruption]);

  useEffect(() => {
    const rejectedSessionMarkerPresent = hasRejectedAuthSessionMarker();
    if (rejectedSessionMarkerPresent) {
      interruptRejectedSession();
      return;
    }
    if (hasExplicitAuthLogoutMarker()) {
      adoptPersistedExplicitLogout();
      return;
    }
    if (sessionInterruption) {
      const replacementToken = readAuthToken().token;
      if (replacementToken) {
        // A confirmed login in another tab clears the rejection marker before
        // publishing its new credential. A tab that slept through that storage
        // event must still adopt the replacement through canonical session data.
        resumeStoredCredential(replacementToken);
        return;
      }
      authRef.current = null;
      setSessionCredentialUnavailable(false);
      onSetSessionLoaded();
      return;
    }
    const tokenRead = readAuthToken();
    const token = tokenRead.token;
    const prevToken = authRef.current?.headers?.authorization;

    if (
      !limitedAccountKind &&
      (!achievementsObj || Object.keys(achievementsObj).length === 0)
    ) {
      initAchievements();
    }
    if (!token) {
      authRef.current = null;
      const hadAuthenticatedSession = Boolean(
        userId || getStoredItem('userId')
      );
      // A missing read is not an authentication verdict. Mobile Safari can
      // transiently deny or return an empty localStorage read during a route,
      // visibility, or process-resume transition. Preserve the authenticated
      // projection and let the bounded recovery loop below reread the saved
      // credential. Only a canonical HTTP 401 may interrupt the session.
      setSessionCredentialUnavailable(
        !sessionInterruption && hadAuthenticatedSession
      );
      onSetSessionLoaded();
    } else {
      setSessionCredentialUnavailable(false);
      if (token === prevToken) {
        onSetSessionLoaded();
      } else {
        handleInit();
      }
      authRef.current = { headers: { authorization: token } };
    }
    async function initAchievements() {
      const data = await loadAllAchievements();
      onSetAchievementsObj(data);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    limitedAccountKind,
    location.pathname,
    pageVisible,
    sessionInterruption,
    signinModalShown,
    userId
  ]);

  useLayoutEffect(() => {
    if (!limitedAccountKind) return;
    // signed in or signed up just now: known before the next page load, and
    // the visitor's connection ends
    setStoredItem('limitedAccountKind', limitedAccountKind);
    socket.disconnect();
  }, [limitedAccountKind]);

  // closed for the day: no live connection; open again: a fresh page
  const stoppedMemberRef = useRef<number | null>(null);
  useEffect(() => {
    pauseSocket(childStopped);
    if (childStopped) {
      stoppedMemberRef.current = memberId || null;
    } else if (stoppedMemberRef.current && memberId !== stoppedMemberRef.current) {
      stoppedMemberRef.current = null;
      // the next member's connection may have been turned away a moment ago
      if (
        memberId &&
        !sessionInterruption &&
        readAuthToken().token &&
        !hasExplicitAuthLogoutMarker() &&
        !hasRejectedAuthSessionMarker() &&
        !browserReportsOffline() &&
        !isLuminePreviewCaptureContext(window.location, readAuthToken().token)
      ) {
        socket.connect();
      }
    } else if (memberId && childLimit && stoppedMemberRef.current) {
      window.location.reload();
    }
  }, [childStopped, childLimit, memberId]);

  // let in as a member, or logged out: these pages are not theirs any more
  const prevLimitedKindRef = useRef(limitedAccountKind);
  useEffect(() => {
    const left = prevLimitedKindRef.current && !limitedAccountKind;
    prevLimitedKindRef.current = limitedAccountKind;
    if (
      left &&
      (isParentDashboardPagePath(location.pathname) ||
        location.pathname.startsWith('/learn/'))
    ) {
      navigate('/', { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limitedAccountKind]);

  useEffect(() => {
    const handleAuthTokenStorageChange = (event: StorageEvent) => {
      if (adoptRejectedAuthSessionStorageEvent(event)) {
        // Another tab received a canonical rejection for this exact token.
        // A newer login stores a different credential and survives this event.
        setSessionCredentialUnavailable(false);
        authRef.current = null;
        onInterruptSession(createSessionInterruption('session_token_invalid'));
        return;
      }

      if (isExplicitAuthLogoutStorageEvent(event)) {
        // The explicit marker is authoritative on its own, while the ordered
        // token-removal event covers a tab that began listening between the
        // two mutations. Both adopt the same idempotent transition and never
        // publish another logout marker.
        setSessionCredentialUnavailable(false);
        authRef.current = null;
        onAdoptCrossTabLogout();
        return;
      }

      if (event.key === 'limitedAccountKind') {
        // another tab learned that this account was let in, or taken out
        if (
          (event.newValue || '') !== (event.oldValue || '') &&
          readAuthToken().token
        ) {
          void handleInit();
        }
        return;
      }

      if (event.key !== 'token') return;

      if (!event.newValue) {
        // A token-removal event proves only that storage changed, not why.
        // Preserve and repair a page-lifetime credential after Safari
        // cleanup or an older buggy tab; if this page has no credential to
        // repair, keep its signed-in projection behind the recovery screen.
        const retainedToken = readAuthToken().token;
        if (retainedToken) {
          authRef.current = {
            headers: { authorization: retainedToken }
          };
          setSessionCredentialUnavailable(false);
        } else if (userId || getStoredItem('userId')) {
          authRef.current = null;
          setSessionCredentialUnavailable(true);
        }
        return;
      }

      // A login or account switch in another tab is also authoritative, but
      // the server remains the source of truth for the resulting identity.
      // Adopt only the credential here and let the canonical session response
      // populate shared state.
      setSessionCredentialUnavailable(false);
      authRef.current = { headers: { authorization: event.newValue } };
      const initializeChangedCredential = () => {
        if (readAuthToken().token !== event.newValue) return;
        authRef.current = { headers: { authorization: event.newValue } };
        void handleInit();
      };
      const activeInit = sessionInitPromiseRef.current;
      if (activeInit) {
        // An older credential's canonical read owns the current single-flight
        // slot. Let it observe the token mismatch and settle, then initialize
        // the newly stored credential; joining the old promise would otherwise
        // leave shared state on the departing account until another route.
        void activeInit.then(
          initializeChangedCredential,
          initializeChangedCredential
        );
      } else {
        initializeChangedCredential();
      }
    };

    window.addEventListener('storage', handleAuthTokenStorageChange);
    return () => {
      window.removeEventListener('storage', handleAuthTokenStorageChange);
    };
    // `handleInit` is the component-owned canonical session pipeline.
    // Context actions are stable and intentionally omitted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let offlineRecoveryTimer: number | null = null;
    let offlineRecoveryAttempt = 0;

    const clearOfflineRecoveryProbe = () => {
      if (offlineRecoveryTimer !== null) {
        window.clearTimeout(offlineRecoveryTimer);
        offlineRecoveryTimer = null;
      }
    };

    const resumeSavedSession = (allowOfflineProbe = false) => {
      if (hasRejectedAuthSessionMarker()) {
        interruptRejectedSession();
        return;
      }
      if (hasExplicitAuthLogoutMarker()) {
        adoptPersistedExplicitLogout();
        return;
      }
      const recoveredToken = readAuthToken().token;
      const hasSavedSessionIdentity = Boolean(
        canonicalSessionUserId || userId || getStoredItem('userId')
      );
      if (sessionInterruption) {
        if (recoveredToken) resumeStoredCredential(recoveredToken);
        return;
      }
      if (!recoveredToken && !hasSavedSessionIdentity) {
        return;
      }
      if (!recoveredToken) {
        setSessionCredentialUnavailable(true);
        return;
      }
      setSessionCredentialUnavailable(false);
      authRef.current = { headers: { authorization: recoveredToken } };
      // Socket.IO is manually paused on a real offline event. If Safari later
      // updates navigator.onLine without delivering `online`, a focus or the
      // bounded fallback probe must explicitly restart its Manager.
      if (
        !isLuminePreviewCaptureContext(
          window.location,
          readAuthToken().token
        ) &&
        !browserReportsOffline() &&
        !socket.connected
      ) {
        socket.connect();
      }
      // A confirmed session normally needs no HTTP work on focus; Socket.IO's
      // own focus path reconnects it. The exception is iOS reporting offline
      // after the route is usable again: make one canonical request to prove
      // reachability, then reconnect explicitly below.
      if (
        canonicalSessionUserId &&
        (!allowOfflineProbe || !browserReportsOffline())
      ) {
        return;
      }
      void handleInit(0, Boolean(canonicalSessionUserId), allowOfflineProbe);
    };
    const scheduleOfflineRecoveryProbe = () => {
      clearOfflineRecoveryProbe();
      if (
        sessionInterruption ||
        (!readAuthToken().token &&
          !sessionCredentialUnavailable &&
          !canonicalSessionUserId &&
          !userId) ||
        ((socket.connected ||
          limitedAccountKind ||
          isLuminePreviewCaptureContext(
            window.location,
            readAuthToken().token
          )) &&
          canonicalSessionUserId) ||
        document.visibilityState !== 'visible'
      ) {
        return;
      }
      const delay =
        OFFLINE_SESSION_RECOVERY_PROBE_DELAYS_MS[
          Math.min(
            offlineRecoveryAttempt,
            OFFLINE_SESSION_RECOVERY_PROBE_DELAYS_MS.length - 1
          )
        ];
      offlineRecoveryTimer = window.setTimeout(() => {
        offlineRecoveryTimer = null;
        offlineRecoveryAttempt += 1;
        // This is the last-resort path for iOS omitting both `online` and a
        // resume event. Canonical HTTP identity recovery must not wait behind
        // Socket.IO: the Manager can remain connected/reconnecting while a
        // prior session read failed. Once identity exists, this timer only
        // rescues a Manager that has stopped. Either path backs off to at most
        // once/minute.
        // `socket.active` remains true after Socket.IO exhausts its configured
        // reconnect attempts, so it cannot tell us that the Manager needs a
        // fresh bounded burst. `socket.connect()` is a no-op while a Manager
        // attempt is already active and restarts it after `reconnect_failed`.
        resumeSavedSession(true);
        scheduleOfflineRecoveryProbe();
      }, delay);
    };
    const onOnline = () => {
      clearOfflineRecoveryProbe();
      offlineRecoveryAttempt = 0;
      markBrowserNetworkReachable();
      resumeSavedSession();
    };
    // Safari can restore a usable route before it updates navigator.onLine or
    // dispatches `online`. A user-driven resume gets one real session request
    // even while that hint is stale; handleInit deliberately does not retry
    // that probe until the browser itself reports online.
    const onFocus = () => {
      offlineRecoveryAttempt = 0;
      resumeSavedSession(true);
      scheduleOfflineRecoveryProbe();
    };
    const onPageShow = () => {
      offlineRecoveryAttempt = 0;
      resumeSavedSession(true);
      scheduleOfflineRecoveryProbe();
    };
    const onOffline = () => {
      offlineRecoveryAttempt = 0;
      scheduleOfflineRecoveryProbe();
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('focus', onFocus);
    window.addEventListener('pageshow', onPageShow);
    // A transport loss is authoritative even when Safari omits its network
    // events. Start the same bounded canonical recovery loop so an exhausted
    // Socket.IO reconnect burst cannot leave an otherwise valid saved session
    // offline until the next focus or navigation.
    socket.on('disconnect', scheduleOfflineRecoveryProbe);
    scheduleOfflineRecoveryProbe();
    return () => {
      clearOfflineRecoveryProbe();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pageshow', onPageShow);
      socket.off('disconnect', scheduleOfflineRecoveryProbe);
    };
    // `handleInit` deliberately remains a component-owned pipeline. This
    // listener only supplies the missing cold-start transition: a saved token
    // whose first canonical session read happened while the browser was
    // offline must retry as soon as connectivity returns. Safari may resume a
    // suspended or back-forward-cached page without first delivering `online`,
    // so focus/pageshow are equivalent bounded recovery opportunities.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    canonicalSessionUserId,
    limitedAccountKind,
    sessionCredentialUnavailable,
    sessionInterruption,
    userId
  ]);

  const handleVisibilityChange = useCallback(() => {
    const visible = !document[hiddenRef.current as keyof Document];
    if (
      !isLuminePreviewCaptureContext(window.location, readAuthToken().token)
    ) {
      emitLatestState(socket, 'change_away_status', visible);
    }
    onChangePageVisibility(visible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (typeof document.hidden !== 'undefined') {
      hiddenRef.current = 'hidden';
      visibilityChangeRef.current = 'visibilitychange';
    } else if (typeof document.msHidden !== 'undefined') {
      hiddenRef.current = 'msHidden';
      visibilityChangeRef.current = 'msvisibilitychange';
    } else if (typeof document.webkitHidden !== 'undefined') {
      hiddenRef.current = 'webkitHidden';
      visibilityChangeRef.current = 'webkitvisibilitychange';
    }
    const eventName = visibilityChangeRef.current;
    addEvent(document, eventName, handleVisibilityChange);
    handleVisibilityChange();
    return function cleanUp() {
      removeEvent(document, eventName, handleVisibilityChange);
    };
  }, [handleVisibilityChange]);

  const outgoingShown = useMemo(() => {
    return channelOnCall.imCalling || channelOnCall.outgoingShown;
  }, [channelOnCall.imCalling, channelOnCall.outgoingShown]);

  useLayoutEffect(() => {
    if (prevUserId.current === userId) return;
    onResetTodayStats();
    onResetChat(Number(prevUserId.current || 0));
    onResetContent();
    onResetFeeds();
    onResetSubjects();
    onResetProfileViewerState();
    prevUserId.current = userId;
    // These reset helpers are stable context helpers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    prevUserId.current = userId;
    onSetTopMenuSectionSection('start');
    onSetSubmittingSubject(false);
    onClearFileUploadProgress();
    onSetUploadingFile(false);
    onResetSharedPrompts();
    if (!userId) {
      onResetNumNewNotis();
      setConfirmedImpressionSession(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Opened from an email, mostly by grown-ups, or by an app's sign-in button:
  // they work the same signed out, as a member, and for a grown-up outside the
  // community.
  const emailedPages = (
    <>
      <Route path="/app-secrets/parent" element={<AppSecretsParent />} />
      <Route path="/domain/parent" element={<DomainParentConsent />} />
      <Route path="/domains/manage" element={<DomainManage />} />
      <Route
        path="/lumine-pass/parent"
        element={
          <LuminePassParent onAuthorizedChange={setLuminePassAuthorized} />
        }
      />
      <Route
        path="/lumine-pass/success"
        element={
          <LuminePassSuccess onAuthorizedChange={setLuminePassAuthorized} />
        }
      />
      <Route
        path="/billing/manage"
        element={
          <BillingManage onAuthorizedChange={setLuminePassAuthorized} />
        }
      />
      <Route path="/reset/*" element={<ResetPassword />} />
      <Route path="/verify/*" element={<Verify />} />
      <Route
        path="/signup/guardian"
        element={<GuardianConsentPage />}
      />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/made/:key" element={<MadeApp />} />
      <Route path="/lumine-app/signin" element={<LumineAppSignIn />} />
      <Route path="/hagwon-ask" element={<HagwonAsk />} />
      <Route path="/hagwon-check" element={<HagwonCheck />} />
      <Route
        path="/exam-report"
        element={<ArenaParentReportPage />}
      />
      <Route
        path="/bridge-builder/consent"
        element={<BridgeStoryConsentPage />}
      />
      <Route
        path="/bridge-builder/grown-up"
        element={<BridgeGrownUpPage />}
      />
    </>
  );

  // a grown-up outside the children's community: none of the site below, and
  // no live connection
  if (limitedAccountKind) {
    return (
      <ErrorBoundary componentPath="App/LimitedAccount">
        <KeyContext.Provider value={keyContextValue}>
          <LimitedAccount
            kind={limitedAccountKind}
            emailedPages={emailedPages}
          />
        </KeyContext.Provider>
      </ErrorBoundary>
    );
  }

  if (childStopped && childLimit) {
    return (
      <ErrorBoundary componentPath="App/ChildLimit">
        <KeyContext.Provider value={keyContextValue}>
          <ChildLimitPage
            now={childLimit}
            onLogout={() => {
              void recordLogout(requestAuth());
              onForgetMe();
            }}
          />
        </KeyContext.Provider>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary
      componentPath="App/index"
      className={css`
        ${usingChat ? 'border-top: 1px solid transparent;' : ''}
        /* Outside chat, the keyboard inset keeps the shell inside the VISUAL
           viewport so bottom-anchored controls stay above the on-screen
           keyboard. Chat retains native viewport ownership instead. */
        height: ${
          suppressHeader
            ? `calc(100% - ${APP_SHELL_KEYBOARD_INSET_STYLE})`
            : `calc(100% - ${APP_SHELL_HEADER_OFFSET_STYLE} - ${APP_SHELL_KEYBOARD_INSET_STYLE})`
        };
        width: 100%;
        display: flow-root;
        @media (max-width: ${mobileMaxWidth}) {
          height: calc(100% - ${APP_SHELL_KEYBOARD_INSET_STYLE});
        }
      `}
    >
      <KeyContext.Provider value={keyContextValue}>
        {usingLuminePreviewCapture ? (
          <CaptureSocketIdentity />
        ) : (
          <SocketManager onInit={handleSocketInit} />
        )}
        <DailyPictureNotifications />
        <LumineRunNotifications />
        <AppXpDayNotifications />
        {!usingLuminePreviewCapture && !sessionAccessBlocked && (
          <KarmaGainNotifications />
        )}
        <PostedLinkGuard />
        <UnplayableVideoPrompt />
        <OnboardingNavTracker />
        {childLimit ? <ChildLimitNote now={childLimit} /> : null}
        {mobileMenuShown && !sessionAccessBlocked && (
          <Suspense fallback={null}>
            <MobileMenu onClose={() => setMobileMenuShown(false)} />
          </Suspense>
        )}
        {requiredUpdateNoticeShown && (
          <Suspense
            fallback={<SessionRecovery text="Opening required update…" />}
          >
            <UpdateNotice updateDetail={updateDetail} />
          </Suspense>
        )}
        {!suppressHeader &&
          (sessionAccessBlocked ? null : (
            <Header chatOff={chatOff} onMobileMenuOpen={() => setMobileMenuShown(true)} />
          ))}
        {awaitingCanonicalSession ? <SessionRecovery /> : null}
        <div
          id="App"
          data-chat-route={usingChat ? 'true' : undefined}
          className={`${userIsUsingIOS && !usingChat ? 'ios ' : ''}${css`
            margin-top: ${suppressHeader ? '0' : APP_SHELL_HEADER_OFFSET_STYLE};
            height: 100%;
            min-height: 100%;
            @media (max-width: ${mobileMaxWidth}) {
              margin-top: 0;
              padding-top: 0;
            }
          `}`}
        >
          {!sessionAccessBlocked || sessionRecoveryRouteAllowed ? (
            <Suspense fallback={<Loading />}>
              <NavigationRouteReadyObserver />
              <FeatureGate>
              <Routes>
                <Route
                  path="/ai-card-summons/:contentId"
                  element={<ContentPage />}
                />
                <Route path="/users/Lumine/*" element={<Lumine />} />
                <Route path="/users/:username/*" element={<Profile />} />
                <Route
                  path="/ai-stories/:contentId"
                  element={<ContentPage />}
                />
                <Route path="/comments/:contentId" element={<ContentPage />} />
                <Route
                  path="/mission-passes/:contentId"
                  element={<ContentPage />}
                />
                <Route
                  path="/achievement-unlocks/:contentId"
                  element={<ContentPage />}
                />
                <Route path="/pictures/:contentId" element={<ContentPage />} />
                <Route path="/bounties/:contentId" element={<ContentPage />} />
                <Route
                  path="/daily-rewards/:contentId"
                  element={<ContentPage />}
                />
                <Route
                  path="/bridge-steps/:contentId"
                  element={<ContentPage />}
                />
                <Route
                  path="/arena-challenges/:contentId"
                  element={<ContentPage />}
                />
                <Route
                  path="/domain-launches/:contentId"
                  element={<ContentPage />}
                />
                <Route
                  path="/moments/:contentId"
                  element={<ContentPage />}
                />
                <Route
                  path="/shared-prompts/:contentId"
                  element={<ContentPage />}
                />
                <Route
                  path="/daily-reflections/:contentId"
                  element={<ContentPage />}
                />
                <Route path="/videos/:videoId" element={<VideoPage />} />
                <Route path="/videos/:videoId/*" element={<VideoPage />} />
                <Route path="/links/:linkId" element={<LinkPage />} />
                <Route path="/subjects/:contentId" element={<ContentPage />} />
                <Route path="/wand/:openCardId" element={<WandCardPage />} />
                <Route
                  path="/explore"
                  element={<Explore category="discover" />}
                />
                <Route
                  path="/newspaper"
                  element={<Explore category="newspaper" />}
                />
                <Route
                  path="/newspaper/:dayIndex"
                  element={<Explore category="newspaper" />}
                />
                <Route
                  path="/ai-cards"
                  element={<Explore category="ai-cards" />}
                />
                <Route path="/trade" element={<Explore category="trade" />} />
                <Route path="/videos" element={<Explore category="videos" />} />
                <Route path="/links" element={<Explore category="links" />} />
                <Route
                  path="/subjects"
                  element={<Explore category="subjects" />}
                />
                <Route path="/explore/reflections" element={<Navigate replace to="/reflections" />} />
                <Route
                  path="/reflections"
                  element={<Explore category="reflections" />}
                />
                <Route path="/playlists/*" element={<PlaylistPage />} />
                <Route
                  path="/missions/:missionType/*"
                  element={<MissionPage />}
                />
                <Route path="/missions" element={<Mission />} />
                <Route
                  path="/build/preview/*"
                  element={<BuildPreviewPassthrough />}
                />
                <Route path="/build/*" element={<Build />} />
                <Route path="/prompts/*" element={<Prompts />} />
                <Route
                  path="/app-capture/:buildId"
                  element={
                    <BuildThumbnailCaptureHost
                      onInitializeSession={handleInit}
                    />
                  }
                />
                <Route
                  path="/app/:buildId/*"
                  element={
                    <BuildRuntimeKeepAliveRoute
                      keepAliveHostActive={
                        buildRuntimeKeepAliveHostActive && usingBuildAppRuntime
                      }
                      loadingFallback={<BuildRuntimeLoading />}
                    />
                  }
                />
                <Route path="/cli" element={<CliDeviceAuth />} />
                <Route path="/mcp/authorize" element={<LumineMcpAuthorize />} />
                <Route
                  path="/mcp/connections"
                  element={<LumineMcpConnections />}
                />
                <Route path="/auth/handoff" element={<OriginHandoff />} />
                {emailedPages}
                <Route
                  path="/showcase"
                  element={<Showcase onAuthorizedChange={setShowcaseAuthorized} />}
                />
                <Route
                  path="/showcase/*"
                  element={<Showcase onAuthorizedChange={setShowcaseAuthorized} />}
                />
                <Route
                  path="/parent"
                  element={
                    <ParentDashboard
                      onAuthorizedChange={setParentDashboardAuthorized}
                    />
                  }
                />
                <Route
                  path="/parent/*"
                  element={
                    <ParentDashboard
                      onAuthorizedChange={setParentDashboardAuthorized}
                    />
                  }
                />
                <Route
                  path="/lumine-pass"
                  element={<LuminePass onAuthorizedChange={setLuminePassAuthorized} />}
                />
                <Route
                  path="/pass"
                  element={<LuminePass onAuthorizedChange={setLuminePassAuthorized} />}
                />
                <Route
                  path="/term-pass"
                  element={<HagwonBranchPage onAuthorizedChange={setLuminePassAuthorized} />}
                />
                <Route
                  path="/chat/*"
                  element={
                    // Word Master and AI cards live here too and stay open
                    chatOff && childLimit && !/^\/chat\/(vocabulary|ai-cards)(\/|$)/.test(location.pathname) ? (
                      <ChatOffPage now={childLimit} />
                    ) : (
                      <Chat chatOff={chatOff} onFileUpload={handleFileUploadOnChat} />
                    )
                  }
                />
                <Route path="/management/*" element={<Management />} />
                <Route path="/guide" element={<Guide />} />
                <Route path="/magazine/:issue?" element={<Magazine />} />
                <Route
                  path="/magazine/:issue/:story"
                  element={<MagazineArticle />}
                />
                <Route
                  path="/magazine/:issue/ko/:story"
                  element={<MagazineArticle />}
                />
                <Route path="/sponsor" element={<SponsorGuide />} />
                <Route path="/apprentice" element={<Apprentice />} />
                <Route path="/users" element={<Home section="people" />} />
                <Route path="/groups" element={<Home section="group" />} />
                <Route
                  path="/achievements"
                  element={<Home section="achievement" />}
                />
                <Route
                  path="/achievements/bridge-builder"
                  element={<BridgeBuilderQuest />}
                />
                <Route
                  path="/achievements/bridge-builder/emails"
                  element={<BridgeBuilderEmails />}
                />
                <Route path="/friends" element={<Friends />} />
                {/* a Learner's pages, for someone let in since */}
                <Route path="/learn/*" element={<Navigate to="/" replace />} />
                <Route path="/grammarbles" element={<Grammarbles />} />
                <Route path="/arena" element={<Arena />} />
                <Route path="/daily-reflection" element={<DailyReflection />} />
                <Route
                  path="/achievements/bridge-builder/staff"
                  element={<BridgeBuilderQuest view="staff" />}
                />
                <Route
                  path="/achievements/bridge-builder/org-asks"
                  element={<BridgeBuilderOrgAsks />}
                />
                <Route
                  path="/achievements/bridge-builder/crew/:crewId"
                  element={<BridgeBuilderCrewPage />}
                />
                <Route
                  path="/achievements/bridge-builder/crew/:crewId/story"
                  element={<BridgeStoryEditorPage />}
                />
                <Route
                  path="/bridge-builder/stories"
                  element={<BridgeStoryHallPage mode="hall" />}
                />
                <Route
                  path="/bridge-builder/stories/:storyId"
                  element={<BridgeStoryPage />}
                />
                <Route
                  path="/bridge-builder/examples"
                  element={<BridgeStoryHallPage mode="examples" />}
                />
                <Route
                  path="/bridge-builder/examples/:slug"
                  element={<BridgeSampleStoryPage />}
                />
                <Route
                  path="/bridge/c/:token"
                  element={<BridgeCheckinLinkPage />}
                />
                <Route path="/my-classes" element={<ClassCodesEndedPage />} />
                <Route path="/teachers/classes" element={<ClassCodesEndedPage />} />
                <Route path="/join/:token" element={<ClassCodesEndedPage />} />
                <Route
                  path="/achievements/:achievementType"
                  element={<AchievementPage />}
                />
                <Route path="/settings" element={<Home section="store" />} />
                <Route path="/earn" element={<Home section="earn" />} />
                <Route
                  path="/"
                  element={
                    <Home
                      section="story"
                      onFileUpload={handleFileUploadOnHome}
                    />
                  }
                />
                <Route path="/:username/*" element={<Redirect />} />
                <Route path="*" element={<InvalidPage />} />
              </Routes>
              </FeatureGate>
            </Suspense>
          ) : null}
        </div>
        {!sessionAccessBlocked && (
          <GlobalSocialChallengeBar />
        )}
        {buildRuntimeKeepAliveHostActive ? (
          <Suspense
            fallback={usingBuildAppRuntime ? <BuildRuntimeLoading /> : null}
          >
            <BuildRuntimeKeepAliveHost />
          </Suspense>
        ) : null}
        {chessOptionsTargetUser && !sessionAccessBlocked && (
          <Suspense fallback={null}>
            <ChessOptionsModal
              onHide={handleHideChessOptionsModal}
              targetUsername={chessOptionsTargetUser.username}
              unansweredChessMsgChannelId={null}
              onStartTargetChess={
                Number(chessOptionsTargetUser.id) !== Number(userId)
                  ? handleStartTargetChess
                  : undefined
              }
              onPlayPuzzles={handleGlobalPlayPuzzles}
            />
          </Suspense>
        )}
        {chessPuzzleModalShown && !sessionAccessBlocked && (
          <Suspense fallback={null}>
            <ChessPuzzleModal
              onHide={() => onSetChessPuzzleModalShown(false)}
            />
          </Suspense>
        )}
        {worldWordleModalShown &&
          !!userId &&
          !sessionAccessBlocked &&
          !location.pathname.startsWith('/chat') && (
            <Suspense fallback={null}>
              <WordleModal
                channelId={GENERAL_CHAT_ID}
                channelName={
                  channelsObj[GENERAL_CHAT_ID]?.channelName || 'General'
                }
                attemptState={channelsObj[GENERAL_CHAT_ID]?.wordleAttemptState}
                guesses={channelsObj[GENERAL_CHAT_ID]?.wordleGuesses || []}
                solution={channelsObj[GENERAL_CHAT_ID]?.wordleSolution || ''}
                wordLevel={channelsObj[GENERAL_CHAT_ID]?.wordleWordLevel || 1}
                wordleStats={channelsObj[GENERAL_CHAT_ID]?.wordleStats}
                onHide={() => setWorldWordleModalShown(false)}
                theme={myState.profileTheme || DEFAULT_PROFILE_THEME}
              />
            </Suspense>
          )}
        {dailyRewardModalShown && !sessionAccessBlocked && (
          <Suspense
            fallback={
              <LazyModalFallback
                onHide={() => onSetDailyRewardModalShown(false)}
                title="Daily Reward"
                loadingText="Opening your daily reward..."
              />
            }
          >
            <LazyDailyRewardModal
              onSetHasBonus={(hasBonus: boolean) => {
                onUpdateTodayStats({
                  newStats: {
                    dailyHasBonus: hasBonus,
                    dailyRewardResultViewed: true
                  }
                });
              }}
              onSetIsDailyRewardChecked={() => {
                onUpdateTodayStats({
                  newStats: {
                    dailyRewardResultViewed: true
                  }
                });
              }}
              onCountdownComplete={handleCountdownComplete}
              onHide={() => onSetDailyRewardModalShown(false)}
            />
          </Suspense>
        )}
        {dailyBonusModalShown && !sessionAccessBlocked && (
          <Suspense
            fallback={
              <LazyModalFallback
                onHide={() => onSetDailyBonusModalShown(false)}
                title="Daily Bonus"
                loadingText="Opening your daily bonus..."
              />
            }
          >
            <LazyDailyRewardModal
              openBonus
              onHide={() => onSetDailyBonusModalShown(false)}
              onSetDailyBonusAttempted={handleSetDailyBonusAttempted}
              onSetHasBonus={() => {}}
              onSetIsDailyRewardChecked={() => {}}
              onCountdownComplete={() => {}}
            />
          </Suspense>
        )}
        {signinModalShown &&
          !sessionRecoveryRouteAllowed &&
          !requiredUpdateNoticeShown && (
            <Suspense fallback={<SessionRecovery text="Opening sign-in…" />}>
              <SigninModal onHide={onCloseSigninModal} />
            </Suspense>
          )}
        {!!memberId && !sessionAccessBlocked && (
          <ConnectParentNext key={memberId} />
        )}
        {!!userId && !sessionAccessBlocked && <MinecraftVouchLink />}
        {!!userId && !sessionAccessBlocked && (
          <Suspense fallback={null}>
            <BridgeStoryReveal />
          </Suspense>
        )}
        {channelOnCall.incomingShown && !sessionAccessBlocked && (
          <Suspense fallback={null}>
            <Incoming />
          </Suspense>
        )}
        {outgoingShown && !sessionAccessBlocked && (
          <Suspense fallback={null}>
            <Outgoing />
          </Suspense>
        )}
        {!!userId && !sessionAccessBlocked && (
          <Suspense fallback={null}>
            <PeerVoiceOverlay />
          </Suspense>
        )}
        <div
          className={css`
            opacity: 0;
            position: fixed;
            background: url('/img/emojis.png');
          `}
        />
        {isWebsiteAgentEnabledFor(Number(userId)) &&
          !sessionAccessBlocked &&
          // the magazine keeps it: Zero and Ciel point at its cover
          (!suppressShowcaseChrome || onMagazinePath) && (
            <WebsiteAgentSpotlight />
          )}
        {!!userId &&
          isWebsiteAgentEnabledFor(Number(userId)) &&
          !sessionAccessBlocked &&
          !suppressShowcaseChrome && (
            // the Wand demo's "show me the real one" (it draws with the
            // spotlight above)
            <WandSpotlightHost />
          )}
        {!!userId && !sessionAccessBlocked && !suppressShowcaseChrome && (
          <Suspense fallback={null}>
            <AssistantDock />
          </Suspense>
        )}
        {!!userId && !sessionAccessBlocked && !suppressShowcaseChrome && (
          <QuickAskHost key={userId} />
        )}
        {!!userId && !sessionAccessBlocked && (
          <Suspense fallback={null}>
            <FamilyPlanWayIn key={userId} />
          </Suspense>
        )}
        {!!userId && !sessionAccessBlocked && !suppressShowcaseChrome && (
          // the welcome greeter and guided tour (Mikey 11-25)
          <Suspense fallback={null}>
            <WelcomeTourHost key={userId} />
          </Suspense>
        )}
        {isAdmin &&
          shouldShowAdminTelemetryWindow &&
          !sessionAccessBlocked &&
          !suppressShowcaseChrome && (
            <Suspense fallback={null}>
              <AdminTelemetryWindow
                initialPosition={{
                  x: Math.max(0, window.innerWidth - 520),
                  y: 100
                }}
              />
            </Suspense>
          )}
      </KeyContext.Provider>
      <Global
        styles={{
          body: {
            background: `var(--page-bg, ${resolvedBackgroundColor})`
          }
        }}
      />
    </ErrorBoundary>
  );

  function handleHideChessOptionsModal() {
    onSetChessOptionsTargetUser(null);
  }

  function handleGlobalPlayPuzzles() {
    onSetChessOptionsTargetUser(null);
    onSetChessPuzzleModalShown(true);
  }

  async function handleStartTargetChess() {
    const targetUser = chessOptionsTargetUser;
    onSetChessOptionsTargetUser(null);

    if (!userId) {
      onOpenSigninModal();
      return;
    }

    if (!targetUser?.id || Number(targetUser.id) === Number(userId)) {
      return;
    }

    try {
      const { channelId, pathId } = await loadDMChannel({
        recipient: targetUser
      });
      if (!pathId) {
        onOpenNewChatTab({
          user: { username, id: userId, profilePicUrl },
          recipient: {
            username: targetUser.username,
            id: targetUser.id,
            profilePicUrl: targetUser.profilePicUrl
          }
        });
      }
      navigateToChatWithPendingChessModal({
        channelId,
        chatPath: pathId ? `/chat/${pathId}` : `/chat/new`,
        navigate,
        onSetPendingChessModalChannelId,
        onUpdateSelectedChannelId
      });
    } catch (error) {
      reportError({
        componentPath: 'containers/App/index',
        message: `handleStartTargetChess failed: ${JSON.stringify({
          targetUserId: targetUser.id,
          targetUsername: targetUser.username
        })}`,
        info: error instanceof Error ? error.message : String(error)
      });
    }
  }

  function handleSetDailyBonusAttempted() {
    onUpdateTodayStats({
      newStats: {
        dailyBonusAttempted: true
      }
    });
  }

  async function handleCountdownComplete() {
    onSetDailyRewardModalShown(false);
    const newNextDayTimeStamp = toValidNextDayTimeStamp(
      await getCurrentNextDayTimeStamp()
    );
    if (checkUserChange(userId)) return;
    if (newNextDayTimeStamp === null) {
      console.error('Failed to resolve next day timestamp for app rollover');
      return;
    }
    onHydrateTodayStats({
      todayStats: buildTodayStatsForNextDay(newNextDayTimeStamp, todayStats)
    });
    if (!userId) return;
    try {
      const todayStatsFromServer = await fetchTodayStats();
      if (checkUserChange(userId)) return;
      onHydrateTodayStats({
        todayStats: buildTodayStatsFromResponse(todayStatsFromServer)
      });
    } catch (error) {
      if (!checkUserChange(userId)) {
        console.error('Failed to refresh today stats after rollover:', error);
      }
    }
  }

  async function handleFileUploadOnHome({
    attachment,
    byUser,
    description,
    filePath,
    hasSecretAnswer,
    writingActivity,
    secretAnswer,
    secretAttachment,
    title
  }: {
    attachment: any;
    byUser: any;
    description: string;
    filePath: string;
    hasSecretAnswer: boolean;
    writingActivity: WritingActivity;
    secretAnswer: string;
    secretAttachment: any;
    title: string;
  }) {
    const { file, thumbnail, contentType } = attachment ?? {};
    const appliedFileName = generateFileName(attachment?.file?.name || '');
    const appliedSecretFileName = generateFileName(
      secretAttachment?.file?.name || ''
    );
    try {
      const secretAttachmentFilePath = uuidv1();
      if (contentType === 'file') {
        await handleFileUpload({
          filePath,
          file,
          fileName: appliedFileName,
          onUploadProgress: handleUploadProgress
        });
      }
      if (hasSecretAnswer && secretAttachment) {
        await handleFileUpload({
          filePath: secretAttachmentFilePath,
          file: secretAttachment.file,
          fileName: appliedSecretFileName,
          onUploadProgress: handleSecretAttachmentUploadProgress
        });
      }

      const [thumbUrl, secretThumbUrl] = await Promise.all([
        handleThumbnailUpload({
          thumbnail,
          file
        }),
        hasSecretAnswer
          ? handleThumbnailUpload({
              thumbnail: secretAttachment?.thumbnail,
              file: secretAttachment?.file
            })
          : Promise.resolve('')
      ]);

      const userChanged = checkUserChange(userId);
      if (userChanged) {
        // signed out or switched account meanwhile: nothing is posted, and
        // the post isn't left in the next account's form
        onResetSubjectInput();
        finishUpload();
        return;
      }

      const data = await uploadContent({
        title,
        byUser,
        description: finalizeEmoji(description),
        secretAnswer: hasSecretAnswer ? secretAnswer : '',
        writingProvenance: writingProvenance(writingActivity, title.length + description.length),
        thumbUrl,
        secretAttachmentThumbUrl: secretThumbUrl,
        ...(hasSecretAnswer && secretAttachment
          ? {
              secretAttachmentFilePath,
              secretAttachmentFileName: appliedSecretFileName,
              secretAttachmentFileSize: secretAttachment.file.size
            }
          : {}),
        ...(contentType === 'file'
          ? { filePath, fileName: appliedFileName, fileSize: file.size }
          : {}),
        ...(attachment && contentType !== 'file'
          ? { rootId: attachment.id, rootType: contentType }
          : {})
      });
      if (!data) throw new Error('The post was not saved');
      onLoadNewFeeds([data]);
      onResetSubjectInput();
      onResetContentInput();
      onSetInputModalShown({ shown: false });
      finishUpload();
    } catch (error) {
      console.error(error);
      if (checkUserChange(userId)) {
        onResetSubjectInput();
      } else {
        // Nothing was posted: the post goes back in the form (its attachment
        // is still there) to try again, and saves as a draft from there.
        // back as a new draft, never into a draft the form opened meanwhile
        startNewPostDraft();
        onSetSubjectWritingActivity(writingActivity);
        restoreFailedPost({
          post: { title, description, hasSecretAnswer, secretAnswer, byUser },
          actions: {
            onSetSubjectTitle,
            onSetSubjectDescription,
            onSetSubjectDescriptionFieldShown,
            onSetHasSecretAnswer,
            onSetSecretAnswer,
            onSetIsMadeByUser
          }
        });
        showToast({
          message:
            "Your post didn't go through. It's back in the post form, so you can try again.",
          onClick: () => onSetInputModalShown({ shown: true })
        });
      }
      finishUpload();
    }
    function finishUpload() {
      onSetSubmittingSubject(false);
      onClearFileUploadProgress();
      onSetUploadingFile(false);
    }
    function handleSecretAttachmentUploadProgress({
      loaded,
      total
    }: {
      loaded: number;
      total: number;
    }) {
      onUpdateSecretAttachmentUploadProgress(loaded / total);
    }
    function handleUploadProgress({
      loaded,
      total
    }: {
      loaded: number;
      total: number;
    }) {
      const userChanged = checkUserChange(userId);
      if (userChanged) {
        return;
      }
      onUpdateFileUploadProgress(loaded / total);
    }
  }

  async function handleFileUploadOnChat({
    channelId,
    content,
    fileName,
    filePath,
    fileToUpload,
    recipientId,
    targetMessageId,
    subchannelId,
    topicId,
    thumbnail,
    isCielChat,
    isZeroChat,
    onAiUsagePolicyUpdate,
    onUploadProgress
  }: {
    channelId: number;
    content: string;
    fileName: string;
    filePath: string;
    fileToUpload: File;
    recipientId: number;
    recipientUsername?: string;
    targetMessageId: number;
    subchannelId: number;
    topicId: number;
    thumbnail: string;
    isCielChat: boolean;
    isZeroChat: boolean;
    onAiUsagePolicyUpdate?: (policy?: any) => void;
    onUploadProgress?: (progress: number) => void;
  }) {
    const currentChannel = channelsObj[channelId];
    if (channelId === 0 && !recipientId) {
      reportError({
        componentPath: 'App/index',
        message: `handleFileUploadOnChat: User is trying to send the first file message to someone but recipient ID is missing`
      });
      return reloadPageWithTrace('chat-file-missing-recipient');
    }
    onSetChessTarget({ channelId, target: null });
    onSetReplyTarget({ channelId, subchannelId, target: null });

    onPostFileUploadStatus({
      channelId,
      content,
      fileName,
      filePath,
      fileToUpload,
      recipientId,
      subchannelId
    });

    let completedUploadMeta: {
      uploadId: string;
      uploadToken: string;
    };
    try {
      completedUploadMeta = await uploadFileOnChat({
        fileName,
        selectedFile: fileToUpload,
        onUploadProgress: handleUploadProgress,
        isAIChat: isCielChat || isZeroChat,
        path: filePath
      });
    } catch (error) {
      onRemoveFileUploadStatus({
        channelId,
        subchannelId,
        filePath
      });
      throw error;
    }

    let thumbUrl;
    let savedFileMessage;
    try {
      thumbUrl = await handleThumbnailUpload({
        thumbnail,
        file: fileToUpload
      });

      const userChanged = checkUserChange(userId);
      if (userChanged) {
        return;
      }

      await saveFileData({
        fileName,
        filePath,
        actualFileName: fileToUpload.name,
        rootType: 'chat',
        uploadId: completedUploadMeta.uploadId,
        uploadToken: completedUploadMeta.uploadToken
      });

      savedFileMessage = await saveChatMessageWithFileAttachment({
        channelId,
        content,
        fileName,
        actualFileName: fileToUpload.name,
        fileSize: fileToUpload.size,
        path: filePath,
        recipientId,
        targetMessageId,
        chessState: currentChannel.chessTarget,
        thumbUrl,
        subchannelId,
        topicId,
        isCielChat,
        isZeroChat,
        thinkHard:
          (isCielChat &&
            (thinkHardState.ciel[topicId] ?? thinkHardState.ciel.global)) ||
          (isZeroChat &&
            (thinkHardState.zero[topicId] ?? thinkHardState.zero.global))
      });
    } catch (error: any) {
      console.error('Failed to save uploaded chat file:', error);
      onRemoveFileUploadStatus({
        channelId,
        subchannelId,
        filePath
      });
      if (error?.aiUsagePolicy) {
        onAiUsagePolicyUpdate?.(error.aiUsagePolicy);
      }
      throw error;
    }

    const {
      channel,
      message,
      alreadyExists,
      netCoins,
      aiUsagePolicy,
      quickAccess
    } = savedFileMessage;

    if (typeof netCoins === 'number') {
      onSetUserState({
        userId,
        newState: { twinkleCoins: netCoins }
      });
    }
    if (aiUsagePolicy) {
      onAiUsagePolicyUpdate?.(aiUsagePolicy);
    }

    if (alreadyExists) {
      return reloadPageWithTrace('chat-file-dm-already-exists');
    }
    onRemoveFileUploadStatus({
      channelId,
      subchannelId,
      filePath
    });
    trackEvent('chat_message_send', {
      channel_type: isZeroChat
        ? 'ai_zero'
        : isCielChat
          ? 'ai_ciel'
          : currentChannel?.twoPeople
            ? 'dm'
            : 'group',
      has_attachment: true
    });
    if (channelId && message) {
      onReceiveMessage({
        pageVisible: document.visibilityState === 'visible',
        message,
        usingChat: true,
        currentSubchannelId: Number(message.subchannelId || subchannelId || 0),
        isMyMessage: true
      });
    }
    if (channelId && message?.id) {
      // Ids only: the socket server reloads the canonical message row and
      // discards anything else. "New message" stamping happens on the
      // receiving client in RECEIVE_MESSAGE.
      relayChatMessage({
        socket,
        messageId: message.id,
        channelId: Number(message.channelId || channelId),
        onUndelivered: () =>
          onSetMessageState({
            channelId: Number(message.channelId || channelId),
            messageId: message.id,
            newState: { relayUndelivered: true }
          })
      });
    }
    if (channel) {
      onUpdateChannelPathIdHash({
        channelId: channel.id,
        pathId: channel.pathId
      });
      onCreateNewDMChannel({
        channel,
        message,
        quickAccess,
        userId
      });
      socket.emit('join_chat_group', message.channelId);
      socket.emit('send_bi_chat_invitation', {
        userId: recipientId,
        members: currentChannel.members,
        pathId: channel.pathId,
        message
      });
      navigate(`/chat/${channel.pathId}`, { replace: true });
    }
    function handleUploadProgress({
      loaded,
      total
    }: {
      loaded: number;
      total: number;
    }) {
      const userChanged = checkUserChange(userId);
      if (userChanged) {
        return;
      }
      if (!Number.isFinite(loaded) || !Number.isFinite(total) || total <= 0) {
        return;
      }
      const progress = Math.max(0, Math.min(1, loaded / total));
      onUpdateChatUploadProgress({
        channelId,
        subchannelId,
        path: filePath,
        progress
      });
      onUploadProgress?.(progress);
    }
  }

  // The socket's chat bootstrap asks for a session-only refresh after a real
  // transport gap (identity is already confirmed then): see handleLoadChat.
  function handleSocketInit(options?: { refreshOnly?: boolean }) {
    return options?.refreshOnly
      ? handleInit(0, true, false, true)
      : handleInit();
  }

  async function handleInit(
    attempts = 0,
    canonicalAnalyticsUserConfirmed = false,
    allowOfflineProbe = false,
    refreshOnly = false
  ): Promise<boolean> {
    if (attempts > 0) {
      return runSessionInit(
        attempts,
        canonicalAnalyticsUserConfirmed,
        allowOfflineProbe,
        refreshOnly
      );
    }

    const existingInit = sessionInitPromiseRef.current;
    if (existingInit) return existingInit;

    const initPromise = runSessionInit(
      attempts,
      canonicalAnalyticsUserConfirmed,
      allowOfflineProbe,
      refreshOnly
    );
    const trackedInit = initPromise.finally(() => {
      if (sessionInitPromiseRef.current === trackedInit) {
        sessionInitPromiseRef.current = null;
      }
    });
    sessionInitPromiseRef.current = trackedInit;
    return trackedInit;
  }

  function resumeStoredCredential(token: string) {
    setSessionCredentialUnavailable(false);
    authRef.current = { headers: { authorization: token } };
    void handleInit();
  }

  function interruptRejectedSession() {
    authRef.current = null;
    setSessionCredentialUnavailable(false);
    if (!sessionInterruption) {
      onInterruptSession(createSessionInterruption('session_token_invalid'));
    }
  }

  function adoptPersistedExplicitLogout() {
    authRef.current = null;
    setSessionCredentialUnavailable(false);
    if (canonicalSessionUserId || userId || getStoredItem('userId')) {
      onAdoptCrossTabLogout();
    } else {
      onSetSessionLoaded();
    }
  }

  async function runSessionInit(
    attempts: number,
    canonicalAnalyticsUserConfirmed: boolean,
    allowOfflineProbe: boolean,
    // reread the session only: community funds and chess stats change slowly
    // and traffic is counted once per page load, not per reconnect
    refreshOnly: boolean
  ): Promise<boolean> {
    const sessionAuth = auth();
    const initToken = sessionAuth?.headers?.authorization;
    if (!initToken) return false;
    if (attempts === 0) {
      noteOwnerWakeWork(refreshOnly ? 'session-refresh' : 'session-init');
    }
    if (browserReportsOffline() && !allowOfflineProbe) {
      onSetSessionLoaded();
      return false;
    }
    const sessionChanged = () => auth()?.headers?.authorization !== initToken;
    const maxRetries = 3;
    const retryDelay = 1000;
    let analyticsUserConfirmed = canonicalAnalyticsUserConfirmed;

    try {
      const data = await loadMyData(sessionAuth);
      if (sessionChanged()) return false;
      if (!data?.id) {
        throw new Error('Session response did not include a canonical user');
      }
      const confirmedId = Number(data.id);
      setConfirmedImpressionSession((previous) =>
        previous?.userId === confirmedId && previous.authHeader === initToken
          ? previous
          : { userId: confirmedId, authHeader: initToken, sentOrQueued: new Map() }
      );
      // The canonical session response is stronger reachability evidence than
      // Safari's navigator.onLine hint. This lets the ensuing identity update
      // reconnect Socket.IO even if iOS has not refreshed that hint yet.
      markBrowserNetworkReachable();
      Object.keys(localStorageKeys).forEach((key) => {
        const value = data[key] || localStorageKeys[key];
        setStoredItem(key, value);
      });
      onSetUserState({
        userId: data.id,
        // locks are sent only while something is locked: clear old ones
        newState: {
          ...data,
          lockedFeatures: data.lockedFeatures,
          lockedChapters: data.lockedChapters,
          nextMission: data.nextMission,
          ownerChatPathId: data.ownerChatPathId,
          aiCardsOpen: data.aiCardsOpen
        }
      });
      onInitMyState(data);
      if (data.limitedAccountKind) {
        // refused if tried (server: socket/index.ts), and then tried again
        socket.disconnect();
        return true;
      }
      // the member trace: whether an admin is tracing this account
      noteMemberTraceSession(Number(data.id), data.clientTrace);
      if (
        !isLuminePreviewCaptureContext(
          window.location,
          readAuthToken().token
        ) &&
        !socket.connected
      ) {
        // This is the bounded stale-navigator recovery path above. The stored
        // identity is canonical at this point, so the socket can safely resume
        // without waiting for a browser `online` event that Safari omitted.
        socket.connect();
      }
      setConfirmedAnalyticsUserId(Number(data.id));
      setAnalyticsUser(data);
      analyticsUserConfirmed = true;
      if (refreshOnly) {
        // community funds move while the phone sleeps and only arrive by
        // socket push otherwise; one small read (also retries a failed one)
        try {
          const { totalFunds } = await loadCommunityFunds();
          if (sessionChanged()) return false;
          onSetCommunityFunds(totalFunds || 0);
        } catch (error) {
          console.error('Failed to load community funds:', error);
        }
        return !sessionChanged();
      }
      try {
        const { totalFunds } = await loadCommunityFunds();
        if (sessionChanged()) return false;
        onSetCommunityFunds(totalFunds || 0);
      } catch (error) {
        console.error('Failed to load community funds:', error);
      }

      try {
        const chessStats = await loadChessStats();
        if (sessionChanged()) return false;
        if (chessStats) {
          onSetChessStats(chessStats);
        }
      } catch (error) {
        console.error('Failed to load chess stats:', error);
      }
      try {
        await recordUserTraffic(location.pathname);
      } catch (error) {
        // Traffic accounting is ancillary. Retrying the complete identity
        // bootstrap when it fails multiplies session reads and socket work on
        // a weak mobile route even though canonical identity already loaded.
        console.error('Failed to record user traffic:', error);
      }
      return !sessionChanged();
    } catch (error: any) {
      if (error?.status === 401 && !analyticsUserConfirmed) {
        clearAnalyticsUser();
      }
      if (sessionChanged()) return false;
      // The global request boundary has already retired a canonically rejected
      // credential and opened sign-in recovery. Never retry that old session.
      if (error?.status === 401) return false;
      // A focus/pageshow probe made while Safari still says offline is a
      // one-shot reachability check. If it fails, wait for another explicit
      // recovery signal instead of heating the device with retry traffic.
      if (attempts < maxRetries && !browserReportsOffline()) {
        await new Promise((resolve) => setTimeout(resolve, retryDelay));
        if (sessionChanged()) return false;
        // Keep the original in-flight owner closed until the entire bounded
        // retry chain settles. Releasing it before a recursive attempt ends
        // lets focus/pageshow start duplicate session requests on mobile.
        return handleInit(
          attempts + 1,
          analyticsUserConfirmed,
          allowOfflineProbe,
          refreshOnly
        );
      }
      if (!analyticsUserConfirmed) clearAnalyticsUser();
      console.error('Failed to initialize after multiple attempts:', error);
      return false;
    } finally {
      if (!sessionChanged()) onSetSessionLoaded();
    }
  }

  async function handleThumbnailUpload({
    thumbnail,
    file
  }: {
    thumbnail: string;
    file?: File;
  }) {
    return uploadPostThumbnail({ thumbnail, file, uploadThumb });
  }

  async function handleFileUpload({
    filePath,
    file,
    fileName,
    onUploadProgress
  }: {
    filePath: string;
    file: File;
    fileName: string;
    onUploadProgress: (params: { loaded: number; total: number }) => void;
  }) {
    let uploadId = '';
    let uploadToken = '';
    const uploadedPath = await uploadFile({
      filePath,
      file,
      fileName,
      onUploadCompletedMeta: (meta: UploadCompletionMeta) => {
        uploadId = meta.uploadId;
        uploadToken = meta.uploadToken;
      },
      onUploadProgress
    });
    await saveFileData({
      fileName,
      filePath,
      actualFileName: file.name,
      rootType: 'subject',
      uploadId,
      uploadToken
    });
    return uploadedPath;
  }
}
