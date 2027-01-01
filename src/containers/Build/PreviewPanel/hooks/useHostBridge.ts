import { tellAppXpDay } from '~/helpers/appXpDay';
import { FEATURE_LOCKED_EVENT } from '~/helpers/featureGates';
import { isRepeatedView, readTinyView, type LastView } from '../helpers/repeatedView';
import { createWorldBridgeReporter } from '../helpers/worldBridgeReports';
import {
  matchesFrameReceipt,
  rememberFrame,
  rememberGameMessage,
  requestPlayerRoom,
  type PendingFrame,
  type PlayerSubscription
} from '../helpers/playerChat';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';
import { getAppInfoRelease } from '~/helpers/buildAppInfo';
import {
  resolveAppBridgeUrl
} from '~/liteHost/shareUrl';
import {
  CUSTOM_DOMAIN_COINS_UNAVAILABLE_CODE,
  CUSTOM_DOMAIN_COINS_UNAVAILABLE_MESSAGE,
  isCustomDomainCoinSpendBlocked
} from '~/liteHost/react/liteCoins';
import {
  armUpdateIfDeployedBundleNewer,
  isClientUpdatePending,
  performHostUpdateReload
} from '~/helpers/clientUpdate';
import {
  decideHostReload,
  hostSupportsFeature,
  noteHostUpdateRequired,
  wasHostUpdateRequired
} from '../helpers/hostReload';
import { USER_ACTIVITY_INPUT_EVENT } from '~/helpers/userActivity';
import {
  ADMIN_USER_ID,
  CHAT_ID_BASE_NUMBER,
  cloudFrontURL,
  GENERAL_CHAT_ID
} from '~/constants/defaultValues';
import { PRESENCE_HIDDEN_USER_IDS } from '~/helpers/hiddenPresence';
import { getBlockListSnapshot, subscribeBlockList } from '~/helpers/blockList';
import {
  buildSitePresenceList,
  isOfficialTwinkleWorldBuild,
  SITE_PRESENCE_PUSH_THROTTLE_MS,
  sitePresenceSignature,
  sitePresenceStore
} from '~/helpers/sitePresenceFeed';
import {
  buildGeneralChatTabs,
  buildWorldOrigin,
  generalChatFeedStore,
  getMessageWorldOrigin,
  isValidGeneralChatSubchannelId,
  isVisibleGeneralChatMessage,
  normalizeGeneralChatMessage,
  normalizeGeneralChatMessages,
  normalizeGeneralChatReactions,
  sanitizeWorldLandmarkId,
  sanitizeWorldLandmarkLabel,
  subscribeGeneralChatFeed,
  WORLD_ORIGIN_BUILD_ID,
  type GeneralChatFeedEvent,
  type GeneralChatMetadata
} from '~/helpers/generalChatFeed';
import {
  getChatMessageLengthError,
  relayChatMessage
} from '~/helpers/chatMessageSend';
import {
  resolveWorldSurfaceAction
} from '../helpers/worldSurfaceNavigation';
import {
  activeBoardGamesStore,
  BOARD_GAMES_REFRESH_DEBOUNCE_MS,
  viewerBoardGamesSignature
} from '~/helpers/activeBoardGamesFeed';
import {
  type AppItemReport,
  checkedAppReportScreenshot,
  parseAppChatReportTarget
} from '../helpers/appChatReport';
import {
  dispatchWorldModalRequest,
  hasWorldModalRequestListener,
  type WorldModalRequest
} from '~/helpers/worldModalBridge';
import { noteAnalyticsUserActivity } from '~/helpers/analyticsActivity';
import { resolveImageRequestSettings } from '~/helpers/aiImageModels';
import { useEffect, useRef } from 'react';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import {
  readOwnJoinable,
  socialJoinableStore,
  socialWalkupStore,
  type SocialVisit
} from '~/helpers/socialWalkups';
import {
  ensureBuildApiToken,
  ensureGuestSessionId,
  getViewerInfo,
  isGuestViewerActive,
  triggerGuestRestriction
} from '../helpers/previewBridgeAuth';
import {
  buildPreviewBridgeErrorDetails,
  isAiAccountBridgeRequestType
} from '../helpers/previewBridgeErrors';
import {
  getBuildRuntimeChatSubscriptionKey,
  normalizeBuildRuntimeWorldKey,
  normalizeBuildRuntimeChatRoomKey,
  postBuildRuntimeChatEventToFrames,
  postBuildRuntimeWorldEventToFrames,
  postToPreviewFrames,
  syncPreviewRuntimeUploadsState
} from '../helpers/previewBridgeMessaging';
import { buildRuntimeWorldAdmission } from '../helpers/buildRuntimeWorldAdmission';
import { emitBuildRuntimeWorldSocketRequest } from '../helpers/buildRuntimeWorldEmit';
import { createBuildRuntimeRtcTransportManager } from '../helpers/buildRuntimeRtcTransport';
import {
  assertDecisionSawImages,
  serializeBuildDecisionImages
} from '../helpers/buildRuntimeDecisionImages';
import {
  handlePreviewHealthMessage,
  handleRuntimeObservationPreviewMessage
} from '../helpers/runtimeObservationMessages';
import type {
  BuildLiveSafetyHostSession,
  BuildLiveSafetyStopRequest,
  BuildMediaActionConfirmationRequest,
  UsePreviewHostBridgeArgs
} from '../types/previewHostBridgeTypes';
import {
  isForegroundOnlyPreviewRequestType,
  isMutatingPreviewRequestType
} from '../helpers/previewRequestPolicy';
import { reserveCoinBox, runBuildRuntimeCoinRequest } from '../helpers/buildRuntimeCoins';
import {
  createLandGrantKeeper,
  attachWorldAckDetails,
  createLandGuestTokens,
  stripLandGuestToken,
  landEventTargetWindows,
  landRequestError,
  landRequestRuntimeGrant,
  planLandRequest,
  worldEditPayload,
  worldJoinLand
} from '../helpers/buildRuntimeLand';
import {
  authorizeTwinkleContentNavigation
} from '../helpers/twinkleContentNavigation';
import { openAssistantDock } from '~/containers/App/AssistantDock/dockState';
import {
  getPeerVoiceSnapshot,
  hangupPeerVoiceCall,
  PEER_VOICE_AUDIO_DUCK_GAIN,
  requestPeerVoiceCall,
  subscribePeerVoice,
  type PeerVoiceSnapshot
} from '~/helpers/peerVoiceCall';
import { createConceptLabFrameSource } from '~/helpers/conceptLab';
import { runAppLinkBridgeRequest } from '../helpers/appLinkBridge';
import {
  createAiCardSummonGate,
  type AiCardSummonGate,
  runAiCardSummonBridgeRequest
} from '../helpers/aiCardSummonBridge';
import {
  createInstanceGate,
  getLastHostTrustedInputAt,
  INSTANCE_STALE_ACTIVATION_WINDOW_MS,
  type InstanceGate,
  runEnterInstanceBridgeRequest,
  runExitInstanceBridgeRequest,
  runInstanceEscapeBridgeRequest,
  wasDifferentIframeRecentlyActivated
} from '../helpers/buildInstanceBridge';
import { modalStack } from '~/helpers/modalStack';
import { runXpSdkBridgeRequest } from '~/helpers/buildXpSdk';
import {
  createBuildRuntimeImageGenerationController,
  createBuildRuntimeMusicGenerationController
} from '../helpers/buildRuntimeImageGeneration';
import {
  getBuildAppAiUsagePolicy,
  sanitizeBuildAppAiUsagePolicyPayload
} from '../helpers/previewAiUsagePolicy';
import { SITE_NAME } from '~/constants/siteBrand';

export {
  buildEmptyRuntimeObservationState,
  normalizeRuntimeExplorationPlan
} from '../helpers/runtimeObservationBridge';
export {
  ensureBuildApiToken,
  type PreviewHostBridgeAuth
} from '../helpers/previewBridgeAuth';
export type { PreviewHostBridgeRequestRefs } from '../helpers/previewBridgeRequestRefs';
import {
  executeGuestViewerDbExec,
  executeGuestViewerDbQuery
} from '../helpers/guestViewerDb';
import { socket } from '~/constants/sockets/api';
import type { PreviewFrameMeta, PreviewMountContext } from '../types';
import { triggerPreviewLocalDownload } from '../helpers/previewDownloads';
import { TWINKLE_SOCKET_AUTH_READY_EVENT } from '~/constants/socketEvents';
import {
  BUILD_PREVIEW_BRIDGE_LOAD_ID_QUERY_PARAM,
  extractBuildIdFromPreviewPath,
  getBuildPreviewMessageTargetOrigin,
  isAllowedBuildPreviewMessageOrigin,
  normalizeAllowedBuildPreviewFrameSrc
} from '~/helpers/buildPreviewOriginHelpers';
import {
  disposeBuildChessEngine,
  evaluateBuildChessPosition
} from '../helpers/chessEngine';
import { waitForSocketAuthReady } from '~/helpers/socketAuthReady';
import {
  type AiImageRequestFingerprintInput,
  createAIImageRequestFingerprint,
  pollCanonicalAIImageStatus,
  resolveAIImageStatusImageUrl,
  shouldRecoverAIImageUnknownOutcome
} from '~/helpers/aiImageStatus';
import { isPublicMinecraftRead } from '../helpers/publicMinecraftReads';
import {
  isPreviewCaptureScratchType,
  type PreviewCaptureRealRead
} from '../helpers/previewCaptureScratch';
import { recordOwnerTrace } from '~/helpers/ownerTrace';
import {
  acceptAppLifecycleSnapshot,
  appLifecycleKey,
  beginAppLifecycleRun,
  getAppVisitId,
  isAppClosed,
  isAppLifecycleRunClosed,
  loadAppLifecycleSnapshot,
  normalizeAppLifecycleState,
  normalizeAppLifecycleWork,
  registerAppLifecycleFrame,
  setAppLifecycleStatus,
  type AppLifecycleResume
} from '~/helpers/buildAppLifecycle';

interface ActiveAiImageStatusTarget {
  messageId: string;
  requestId: string;
  sourceWindow: Window;
  statusCount: number;
  terminalStatusForwarded: boolean;
  transportFailed: boolean;
  pendingCompletionPayload?: any;
  recoveryPromise?: Promise<any> | null;
  terminalResponse?: any;
  imageRequest?: any;
  completionFallbackTimer?: number | null;
  terminalResponsePromise: Promise<any>;
  resolveTerminalResponse: (response: any) => void;
}

function getBuildRuntimeWorldViewerIdentityKey(
  viewer: ReturnType<typeof getViewerInfo>
) {
  if (viewer.isLoggedIn) {
    return `user:${viewer.id || ''}`;
  }
  if (viewer.isGuest) {
    return `guest:${viewer.id || ''}`;
  }
  return `anonymous:${viewer.isOwner ? 'owner' : 'viewer'}`;
}

function createPreviewBridgeError(message: string, code: string) {
  const error = new Error(message) as Error & { code?: string };
  error.code = code;
  return error;
}

function getPreviewBridgeErrorCode(error: any) {
  return typeof error?.code === 'string' && error.code.trim()
    ? error.code.trim()
    : null;
}

function isWorldPreviewBridgeMessageType(type: unknown) {
  return String(type || '').startsWith('world:');
}

function getPreviewSrcBridgeLoadId(previewSrc: string | null | undefined) {
  const normalizedPreviewSrc = String(previewSrc || '').trim();
  if (!normalizedPreviewSrc) return '';
  try {
    const parsedUrl = new URL(normalizedPreviewSrc, window.location.href);
    return String(
      parsedUrl.searchParams.get(BUILD_PREVIEW_BRIDGE_LOAD_ID_QUERY_PARAM) || ''
    ).trim();
  } catch {
    return '';
  }
}

function isBridgeNonceRequestOpen(frameMeta: PreviewFrameMeta) {
  if (!frameMeta.bridgeNonceRequestOpen) return false;
  const expiresAt = Number(frameMeta.bridgeNonceRequestExpiresAt || 0);
  return !expiresAt || expiresAt > Date.now();
}

let activeChessBridgeUsers = 0;

// Client-side capture of where a build's world request dies BEFORE it reaches
// the backend (the host nonce gate / auth wait / emit), so the Management
// "Build Worlds" page can see failures that never produce a server-side row.
// Repeats are counted and sent in small batches (worldBridgeReports.ts).
const emitWorldBridgeTelemetry = createWorldBridgeReporter({
  emit: (report) => socket.emit('build_app_world_bridge_telemetry', report),
  isConnected: () => socket.connected,
  onceConnected: (callback) => socket.once('connect', callback)
});

const showChatLocked = () =>
  window.dispatchEvent(new CustomEvent(FEATURE_LOCKED_EVENT, { detail: { feature: 'people' } }));

export function useHostBridge({
  runtimeOnly,
  previewHostVisible = true,
  instanceOverlayActive = false,
  appLifecycleSource,
  captureScratch = null,
  previewSrcOverride,
  appMcpSessionId,
  buildId,
  buildIsPublic,
  isOwner,
  userId,
  username,
  ageTier,
  profilePicUrl,
  resolvedCapabilitySnapshot,
  resolvedRuntimeExplorationPlan,
  audioMuted,
  mountContext,
  launchTarget,
  capabilitySnapshotRef,
  runtimeExplorationPlanRef,
  messageTargetFrameRef,
  navigateHostContentRef,
  navigatePreviewFrameRef,
  previewCodeSignatureRef,
  previewFrameMetaRef,
  previewFrameReady,
  previewFrameSources,
  previewFrameSourcesRef,
  previewTransitioningRef,
  onPreviewFrameRetiredRef,
  onPreviewFrameBridgeConfirmedRef,
  primaryIframeRef,
  secondaryIframeRef,
  setRuntimeObservationState,
  previewAuth,
  requestRefs,
  runtimeUploadsSyncRef,
  onAiUsagePolicyUpdateRef,
  requestBuildImageGenerationConfirmationRef,
  requestBuildMusicGenerationConfirmationRef,
  requestBuildMediaActionConfirmationRef,
  requestBuildCoinConfirmationRef,
  requestBuildAppLinkRef,
  requestAppChatReportRef,
  appReportHostRef,
  requestCardCraftSelectionRef,
  aiCardSummonHostRef,
  isInstance = false,
  enterInstanceHostRef,
  onExitInstanceRef,
  onEscapeInstanceRef,
  onBuildLiveSafetyHostSessionsChange,
  requestBuildLiveSafetyStopRef,
  appHelperRelayStateRef,
  appHelperBridgeRef,
  appHelperEventsRef,
  onAppTextEntryRef,
  guestPrivateDbRef,
  guestLeaderboardsReadOnly = false,
  openLandTradeRef,
  openWorldInboxRef,
  requestWorldTradeRef,
  authHostRef
}: UsePreviewHostBridgeArgs) {
  const onOpenSigninModal = useAppContext((v) => v.user.actions.onOpenSigninModal);
  const onOpenSigninModalRef = useRef(onOpenSigninModal);
  onOpenSigninModalRef.current = onOpenSigninModal;
  const describeAppPlayers = useAppContext((v) => v.requestHelpers.describeAppPlayers);
  const describeAppPlayersRef = useRef(describeAppPlayers);
  describeAppPlayersRef.current = describeAppPlayers;
  const loadChatChannel = useAppContext((v) => v.requestHelpers.loadChatChannel);
  const loadChatChannelRef = useRef(loadChatChannel);
  loadChatChannelRef.current = loadChatChannel;
  const loadSubchannel = useAppContext((v) => v.requestHelpers.loadSubchannel);
  const loadSubchannelRef = useRef(loadSubchannel);
  loadSubchannelRef.current = loadSubchannel;
  const loadMoreChatMessages = useAppContext(
    (v) => v.requestHelpers.loadMoreChatMessages
  );
  const loadMoreChatMessagesRef = useRef(loadMoreChatMessages);
  loadMoreChatMessagesRef.current = loadMoreChatMessages;
  const saveChatMessage = useAppContext((v) => v.requestHelpers.saveChatMessage);
  const saveChatMessageRef = useRef(saveChatMessage);
  saveChatMessageRef.current = saveChatMessage;
  const uploadFrame = useAppContext((v) => v.requestHelpers.uploadWorldChatFrame);
  const showFrame = useChatContext((v) => v.actions.onChatWorldFrame);
  const frameActions = useRef({ uploadFrame, showFrame });
  frameActions.current = { uploadFrame, showFrame };
  const pendingFrames = useRef(new Map<number, PendingFrame>());
  const lastGameView = useRef<LastView | null>(null);
  const requestPlayerChat = useAppContext((v) => v.requestHelpers.requestPlayerChat);
  const loadPlayerRooms = useAppContext((v) => v.requestHelpers.loadPlayerRooms);
  const acceptInvitation = useAppContext((v) => v.requestHelpers.acceptInvitation);
  const playerActions = useRef({ requestPlayerChat, loadPlayerRooms, acceptInvitation });
  playerActions.current = { requestPlayerChat, loadPlayerRooms, acceptInvitation };
  const loadDMChannel = useAppContext((v) => v.requestHelpers.loadDMChannel);
  const loadDMChannelRef = useRef(loadDMChannel);
  loadDMChannelRef.current = loadDMChannel;
  const loadActiveBoardGames = useAppContext(
    (v) => v.requestHelpers.loadActiveBoardGames
  );
  const loadActiveBoardGamesRef = useRef(loadActiveBoardGames);
  loadActiveBoardGamesRef.current = loadActiveBoardGames;
  const startNewDMChannel = useAppContext(
    (v) => v.requestHelpers.startNewDMChannel
  );
  const startNewDMChannelRef = useRef(startNewDMChannel);
  startNewDMChannelRef.current = startNewDMChannel;
  const isAdmin = useKeyContext((v) => Boolean(v.myState?.isAdmin));
  const chatLockedRef = useRef(false);
  chatLockedRef.current = useKeyContext((v) => Boolean(v.myState?.lockedFeatures?.includes('people')));
  const isAdminRef = useRef(isAdmin);
  isAdminRef.current = isAdmin;
  const isChatBanned = useKeyContext(
    (v) => Boolean(v.myState?.banned?.chat || v.myState?.banned?.all)
  );
  const isChatBannedRef = useRef(isChatBanned);
  isChatBannedRef.current = isChatBanned;
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const onSetUserStateRef = useRef(onSetUserState);
  onSetUserStateRef.current = onSetUserState;
  const mountContextRef = useRef<PreviewMountContext | null>(mountContext);
  const userIdForLifecycleRef = useRef(userId);
  userIdForLifecycleRef.current = userId;
  const buildIdForLifecycleRef = useRef(buildId);
  buildIdForLifecycleRef.current = buildId;
  const launchTargetRef = useRef<Record<string, any> | null>(launchTarget);
  const audioMutedRef = useRef(audioMuted);
  const runtimeOnlyRef = useRef(runtimeOnly);
  runtimeOnlyRef.current = runtimeOnly;
  const previewHostVisibleRef = useRef(previewHostVisible);
  previewHostVisibleRef.current = previewHostVisible;
  const onSitePresenceVisibleRef = useRef<(() => void) | null>(null);
  const onBoardGamesVisibleRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (previewHostVisible) {
      onSitePresenceVisibleRef.current?.();
      onBoardGamesVisibleRef.current?.();
    }
  }, [previewHostVisible]);
  const instanceOverlayActiveRef = useRef(instanceOverlayActive);
  instanceOverlayActiveRef.current = instanceOverlayActive;
  const isInstanceRef = useRef(isInstance);
  isInstanceRef.current = isInstance;
  const appLifecycleSourceRef = useRef(appLifecycleSource || null);
  appLifecycleSourceRef.current = appLifecycleSource || null;
  // Meet people in apps (Twinkle.social): only the viewer's own run of a
  // published app, signed in. Elsewhere (the Build editor, a draft preview,
  // a signed-out visitor) the SDK is told social is off and stays quiet.
  const socialWalkupsAllowed = useKeyContext(
    (v) => v.myState.settings?.social?.walkups !== false
  );
  const socialWalkupsAllowedRef = useRef(socialWalkupsAllowed);
  socialWalkupsAllowedRef.current = socialWalkupsAllowed;
  const socialBuildId = appLifecycleSource === 'published' ? Number(buildId) || 0 : 0;
  useEffect(() => {
    if (!socialBuildId || !userId) return;
    function forwardSocialEvent(event: any) {
      if (Number(event?.buildId) !== socialBuildId) return;
      // A challenge the member cancelled (or is cancelling): the same guard
      // the page's socket hook uses, so a cancelled match never reaches the
      // running app.
      if (socialWalkupStore.shouldDropMatchReady(event)) return;
      // Do NOT deliver a challenger matchReady into a hidden kept-alive iframe
      // while the player is on Home (1.8s handoff beat) or mid-Grammarbles:
      // doing so would fire social:joined prematurely and break Later/Cancel.
      // PreviewPanel delivers the fresh matchReady as soon as the app becomes visible.
      if (
        event?.type === 'matchReady' &&
        event?.role !== 'host' &&
        !previewHostVisibleRef.current
      ) {
        return;
      }
      postToPreviewFrames(primaryIframeRef, secondaryIframeRef, previewFrameMetaRef, {
        source: 'twinkle-parent',
        type: 'social:event',
        payload: event
      });
    }
    socket.on('social_walkup_event', forwardSocialEvent);
    // A drop-in this page joined itself: an app that is already running (kept
    // alive behind Home) hears it at once; a fresh one asks social:state.
    const stopLocalEvents = socialWalkupStore.onEvent(forwardSocialEvent);
    // "Play now" on Twinkle's banner or queue chip: tell the app which
    // visitor the viewer picked. The app starts when it can.
    const stopPlayNow = socialWalkupStore.onPlayNow((chosenBuildId, visitor) => {
      if (chosenBuildId !== socialBuildId) return;
      forwardSocialEvent({
        type: 'queue',
        buildId: socialBuildId,
        waiting: socialWalkupStore.get(socialBuildId).waiting,
        arrived: { ...visitor, wantsNow: true }
      });
    });
    return () => {
      stopPlayNow();
      stopLocalEvents();
      socket.off('social_walkup_event', forwardSocialEvent);
      // Leaving the app: it no longer says anything about being joinable.
      socialJoinableStore.set(socialBuildId, null);
    };
  }, [previewFrameMetaRef, primaryIframeRef, secondaryIframeRef, socialBuildId, userId]);
  // A Lumine capture only: saves and lifecycle snapshots stay in this
  // session's memory (helpers/previewCaptureScratch.ts), never the real store.
  const captureScratchRef = useRef(captureScratch || null);
  captureScratchRef.current = captureScratch || null;
  const previewSrcOverrideRef = useRef(previewSrcOverride || null);
  previewSrcOverrideRef.current = previewSrcOverride || null;
  const launchTargetBroadcastReadyRef = useRef(false);
  const resetWorldSessionsRef = useRef<((reason: string) => void) | null>(null);
  const worldViewerIdentityKeyRef = useRef<string | null>(null);
  const imageGenerationControllerRef = useRef<ReturnType<
    typeof createBuildRuntimeImageGenerationController
  > | null>(null);
  const imageGenerationController =
    imageGenerationControllerRef.current ||
    createBuildRuntimeImageGenerationController();
  imageGenerationControllerRef.current = imageGenerationController;
  const musicGenerationControllerRef = useRef<ReturnType<
    typeof createBuildRuntimeMusicGenerationController
  > | null>(null);
  const musicGenerationController =
    musicGenerationControllerRef.current ||
    createBuildRuntimeMusicGenerationController();
  musicGenerationControllerRef.current = musicGenerationController;
  mountContextRef.current = mountContext;
  launchTargetRef.current = launchTarget;
  audioMutedRef.current = audioMuted;

  useEffect(() => {
    postToPreviewFrames(
      primaryIframeRef,
      secondaryIframeRef,
      previewFrameMetaRef,
      {
        source: 'twinkle-parent',
        type: 'audio:mute',
        muted: audioMuted,
        payload: { muted: audioMuted }
      }
    );
  }, [
    audioMuted,
    previewFrameMetaRef,
    previewFrameReady.primary,
    previewFrameReady.secondary,
    previewFrameSources.primary,
    previewFrameSources.secondary,
    primaryIframeRef,
    runtimeOnly,
    secondaryIframeRef
  ]);

  useEffect(() => {
    let lastDucked: boolean | null = null;
    let lastIncomingCallId: string | null = null;
    const isEligibleForVoiceEvents = (snap: PeerVoiceSnapshot) => {
      if (authHostRef?.current || isInstanceRef.current) return false;
      if (!previewHostVisibleRef.current) return false;
      const viewer = getViewerInfo(previewAuth);
      if (!viewer.isLoggedIn || viewer.accountKind !== 'member') return false;
      const activeBuild = previewAuth.buildRef.current;
      if (!activeBuild?.id) return false;
      if (
        !isOfficialTwinkleWorldBuild(activeBuild, {
          adminUserId: ADMIN_USER_ID
        })
      ) {
        return false;
      }
      if (
        snap.ownerBuildId !== null &&
        Number(snap.ownerBuildId) !== Number(activeBuild.id)
      ) {
        return false;
      }
      return true;
    };

    const syncPeerVoiceToFrames = (
      snap: PeerVoiceSnapshot,
      forceSync: boolean
    ) => {
      if (forceSync || snap.voiceDucked !== lastDucked) {
        lastDucked = snap.voiceDucked;
        postToPreviewFrames(
          primaryIframeRef,
          secondaryIframeRef,
          previewFrameMetaRef,
          {
            source: 'twinkle-parent',
            type: 'audio:duck',
            payload: snap.voiceDucked
              ? { ducked: true, gain: PEER_VOICE_AUDIO_DUCK_GAIN }
              : { ducked: false }
          }
        );
      }
      if (!isEligibleForVoiceEvents(snap)) {
        lastIncomingCallId = null;
        return;
      }
      postToPreviewFrames(
        primaryIframeRef,
        secondaryIframeRef,
        previewFrameMetaRef,
        {
          source: 'twinkle-parent',
          type: 'voice:state',
          payload: {
            status: snap.status,
            callId: snap.callId,
            peer: snap.peer,
            muted: snap.muted,
            peerReconnecting: snap.peerReconnecting,
            incoming: snap.incoming
          }
        }
      );
      const incomingId =
        snap.status === 'incoming' && snap.incoming ? snap.incoming.callId : null;
      if (incomingId && incomingId !== lastIncomingCallId) {
        lastIncomingCallId = incomingId;
        postToPreviewFrames(
          primaryIframeRef,
          secondaryIframeRef,
          previewFrameMetaRef,
          {
            source: 'twinkle-parent',
            type: 'voice:incoming',
            payload: snap.incoming
          }
        );
      } else if (!incomingId) {
        lastIncomingCallId = null;
      }
    };

    syncPeerVoiceToFrames(getPeerVoiceSnapshot(), true);
    return subscribePeerVoice((next) => {
      syncPeerVoiceToFrames(next, false);
    });
  }, [
    authHostRef,
    buildId,
    previewAuth,
    previewFrameMetaRef,
    previewFrameReady.primary,
    previewFrameReady.secondary,
    previewFrameSources.primary,
    previewFrameSources.secondary,
    previewHostVisible,
    primaryIframeRef,
    runtimeOnly,
    secondaryIframeRef,
    userId
  ]);

  useEffect(() => {
    const viewer = getViewerInfo(previewAuth);
    const viewerIdentityKey = getBuildRuntimeWorldViewerIdentityKey(viewer);
    const previousViewerIdentityKey = worldViewerIdentityKeyRef.current;
    worldViewerIdentityKeyRef.current = viewerIdentityKey;
    if (
      previousViewerIdentityKey &&
      previousViewerIdentityKey !== viewerIdentityKey
    ) {
      resetWorldSessionsRef.current?.('viewer-changed');
    }
    const reloadingForIdentity = Boolean(
      authHostRef?.current?.isReloadingForIdentity?.()
    );
    const activeLifecycleBuildId = Number(buildId) || 0;
    const lifecycleKey =
      !reloadingForIdentity &&
      !captureScratchRef.current &&
      appLifecycleSourceRef.current &&
      activeLifecycleBuildId
        ? appLifecycleKey({
            userId,
            buildId: activeLifecycleBuildId,
            source: appLifecycleSourceRef.current,
            mount: mountContextRef.current
          })
        : null;
    postToPreviewFrames(
      primaryIframeRef,
      secondaryIframeRef,
      previewFrameMetaRef,
      {
        source: 'twinkle-parent',
        type: 'viewer:update',
        viewer,
        ...(lifecycleKey ? { lifecycleKey } : {})
      }
    );
  }, [
    authHostRef,
    buildId,
    buildIsPublic,
    isOwner,
    userId,
    username,
    ageTier,
    profilePicUrl,
    previewAuth,
    previewFrameMetaRef,
    primaryIframeRef,
    secondaryIframeRef
  ]);

  useEffect(() => {
    postToPreviewFrames(
      primaryIframeRef,
      secondaryIframeRef,
      previewFrameMetaRef,
      {
        source: 'twinkle-parent',
        type: 'capabilities:update',
        capabilities: resolvedCapabilitySnapshot
      }
    );
  }, [
    previewFrameMetaRef,
    primaryIframeRef,
    resolvedCapabilitySnapshot,
    secondaryIframeRef
  ]);

  useEffect(() => {
    const reloadingForIdentity = Boolean(
      authHostRef?.current?.isReloadingForIdentity?.()
    );
    const activeLifecycleBuildId = Number(buildIdForLifecycleRef.current) || 0;
    const lifecycleKey =
      !reloadingForIdentity &&
      !captureScratchRef.current &&
      appLifecycleSourceRef.current &&
      activeLifecycleBuildId
        ? appLifecycleKey({
            userId: userIdForLifecycleRef.current,
            buildId: activeLifecycleBuildId,
            source: appLifecycleSourceRef.current,
            mount: mountContext
          })
        : null;
    postToPreviewFrames(
      primaryIframeRef,
      secondaryIframeRef,
      previewFrameMetaRef,
      {
        source: 'twinkle-parent',
        type: 'mount:update',
        mount: mountContext,
        ...(lifecycleKey ? { lifecycleKey } : {})
      }
    );
  }, [
    authHostRef,
    mountContext,
    previewFrameMetaRef,
    primaryIframeRef,
    secondaryIframeRef
  ]);

  // KeepAliveHost asks this app for a fresh snapshot before unloading it,
  // and tells it to clear its local pagehide backup on explicit close.
  useEffect(() => {
    if (!appLifecycleSource || !buildId) return;
    return registerAppLifecycleFrame(
      Number(buildId),
      (reason) => {
        postToPreviewFrames(primaryIframeRef, secondaryIframeRef, previewFrameMetaRef, {
          source: 'twinkle-parent',
          type: 'lifecycle:suspend',
          payload: { reason }
        });
      },
      () => {
        postToPreviewFrames(primaryIframeRef, secondaryIframeRef, previewFrameMetaRef, {
          source: 'twinkle-parent',
          type: 'lifecycle:clear'
        });
      }
    );
  }, [appLifecycleSource, buildId, previewFrameMetaRef, primaryIframeRef, secondaryIframeRef]);

  useEffect(() => {
    if (!launchTargetBroadcastReadyRef.current) {
      launchTargetBroadcastReadyRef.current = true;
      return;
    }

    postToPreviewFrames(
      primaryIframeRef,
      secondaryIframeRef,
      previewFrameMetaRef,
      {
        source: 'twinkle-parent',
        type: 'notifications:launch-target',
        launchTarget
      }
    );
  }, [launchTarget, previewFrameMetaRef, primaryIframeRef, secondaryIframeRef]);

  useEffect(() => {
    postToPreviewFrames(
      primaryIframeRef,
      secondaryIframeRef,
      previewFrameMetaRef,
      {
        source: 'twinkle-parent',
        type: 'exploration-plan:update',
        explorationPlan: resolvedRuntimeExplorationPlan
      }
    );
  }, [
    previewFrameMetaRef,
    primaryIframeRef,
    resolvedRuntimeExplorationPlan,
    secondaryIframeRef
  ]);

  // Twinkle.aiCards.summon: one box at a time and a pause after every box.
  // Kept across bridge re-runs (sign-in, build or mode changes) so a re-run
  // never clears the pause.
  const aiCardSummonGateRef = useRef<AiCardSummonGate | null>(null);
  if (!aiCardSummonGateRef.current) {
    aiCardSummonGateRef.current = createAiCardSummonGate();
  }
  const cardCraftBusyRef = useRef(false);
  const enterInstanceGateRef = useRef<InstanceGate | null>(null);
  if (!enterInstanceGateRef.current) {
    enterInstanceGateRef.current = createInstanceGate();
  }

  useEffect(() => {
    const chatSubscriptions = new Map<string, Set<Window>>();
    const sitePresenceSubscribers = new Set<Window>();
    let sitePresenceUnsubStore: (() => void) | null = null;
    let sitePresenceUnsubBlocks: (() => void) | null = null;
    let sitePresenceThrottleTimer: number | null = null;
    let sitePresenceLastPushAt = 0;
    let sitePresenceLastSignature = '';

    function readCurrentSitePresence() {
      const viewerUserId = Number(previewAuth.userIdRef.current || 0);
      if (!viewerUserId) {
        return { members: [], observedAt: Date.now() };
      }
      const blockSnapshot = getBlockListSnapshot();
      const blockedUserIds =
        blockSnapshot.ownerId === viewerUserId
          ? blockSnapshot.blockedIds
          : undefined;
      return {
        members: buildSitePresenceList({
          chatStatus: sitePresenceStore.getChatStatus(),
          hiddenUserIds: PRESENCE_HIDDEN_USER_IDS,
          blockedUserIds,
          assetOrigin: cloudFrontURL
        }),
        observedAt: Date.now()
      };
    }

    function teardownSitePresenceFeed() {
      if (sitePresenceThrottleTimer !== null) {
        window.clearTimeout(sitePresenceThrottleTimer);
        sitePresenceThrottleTimer = null;
      }
      if (sitePresenceUnsubStore) {
        sitePresenceUnsubStore();
        sitePresenceUnsubStore = null;
      }
      if (sitePresenceUnsubBlocks) {
        sitePresenceUnsubBlocks();
        sitePresenceUnsubBlocks = null;
      }
      sitePresenceLastPushAt = 0;
      sitePresenceLastSignature = '';
    }

    function unsubscribeSitePresenceWindow(targetWindow: Window | null) {
      if (targetWindow) {
        sitePresenceSubscribers.delete(targetWindow);
      }
      if (sitePresenceSubscribers.size === 0) {
        teardownSitePresenceFeed();
      }
    }

    function pushSitePresenceToSubscribers(force = false) {
      if (sitePresenceSubscribers.size === 0 || !previewHostVisibleRef.current) {
        return;
      }
      const snapshot = readCurrentSitePresence();
      const signature = sitePresenceSignature(snapshot.members);
      if (!force && signature === sitePresenceLastSignature) {
        return;
      }
      sitePresenceLastSignature = signature;
      sitePresenceLastPushAt = Date.now();
      for (const targetWindow of Array.from(sitePresenceSubscribers)) {
        if (targetWindow.closed) {
          sitePresenceSubscribers.delete(targetWindow);
          continue;
        }
        const bridge = getMessageTargetBridgeForWindow(targetWindow);
        if (!bridge.previewNonce) continue;
        targetWindow.postMessage(
          {
            source: 'twinkle-parent',
            type: 'presence:site:push',
            previewNonce: bridge.previewNonce,
            payload: snapshot
          },
          bridge.targetOrigin
        );
      }
      if (sitePresenceSubscribers.size === 0) {
        teardownSitePresenceFeed();
      }
    }

    function scheduleSitePresencePush() {
      if (sitePresenceSubscribers.size === 0 || !previewHostVisibleRef.current) {
        return;
      }
      const elapsed = Date.now() - sitePresenceLastPushAt;
      if (elapsed >= SITE_PRESENCE_PUSH_THROTTLE_MS) {
        if (sitePresenceThrottleTimer !== null) {
          window.clearTimeout(sitePresenceThrottleTimer);
          sitePresenceThrottleTimer = null;
        }
        pushSitePresenceToSubscribers(false);
        return;
      }
      if (sitePresenceThrottleTimer !== null) return;
      sitePresenceThrottleTimer = window.setTimeout(() => {
        sitePresenceThrottleTimer = null;
        pushSitePresenceToSubscribers(false);
      }, SITE_PRESENCE_PUSH_THROTTLE_MS - elapsed);
    }

    function ensureSitePresenceFeedAttached() {
      if (!sitePresenceUnsubStore) {
        sitePresenceUnsubStore = sitePresenceStore.subscribe(
          scheduleSitePresencePush
        );
      }
      if (!sitePresenceUnsubBlocks) {
        sitePresenceUnsubBlocks = subscribeBlockList(scheduleSitePresencePush);
      }
    }

    onSitePresenceVisibleRef.current = scheduleSitePresencePush;

    const playerSubscribers = new Map<Window, PlayerSubscription>();
    // Socket events only invalidate the current page. Never forward an
    // unfiltered event or its attachments into the build.
    function refreshPlayerRoom(event?: any) {
      if (!previewHostVisibleRef.current || isInstanceRef.current ||
          previewAuth.buildRef.current?.id !== WORLD_ORIGIN_BUILD_ID) return;
      const channelId = Number(event?.message?.channelId || event?.channelId || event);
      for (const [target, room] of playerSubscribers) {
        const bridge = getMessageTargetBridgeForWindow(target);
        if (target.closed || bridge.previewNonce !== room.nonce ||
            room.viewer !== Number(previewAuth.userIdRef.current)) {
          playerSubscribers.delete(target);
          continue;
        }
        if (event !== undefined && channelId !== room.channelId) continue;
        target.postMessage({
          source: 'twinkle-parent',
          previewNonce: room.nonce,
          type: 'world:player-chat:changed',
          world: room.world
        }, bridge.targetOrigin);
      }
    }
    const playerEvents = [
      'new_message_received', 'chat_message_deleted', 'chat_message_edited',
      'chat_world_frame', 'removed_from_channel', 'left_chat_from_another_tab'
    ];
    const generalChatSubscribers = new Set<Window>();
    let generalChatUnsubFeed: (() => void) | null = null;
    let generalChatMetadataLoadPromise: Promise<GeneralChatMetadata | null> | null =
      null;

    function getViewerBlockedIds(): ReadonlySet<number> | undefined {
      const viewerUserId = Number(previewAuth.userIdRef.current || 0);
      if (!viewerUserId) return undefined;
      const blockSnapshot = getBlockListSnapshot();
      return blockSnapshot.ownerId === viewerUserId
        ? blockSnapshot.blockedIds
        : undefined;
    }

    function buildCurrentGeneralChatTabs(
      metadata: GeneralChatMetadata | null | undefined
    ) {
      const viewerUserId = Number(previewAuth.userIdRef.current || 0);
      return buildGeneralChatTabs({
        subchannelIds: metadata?.subchannelIds || [],
        subchannelObj: metadata?.subchannelObj || {},
        isLoggedIn: viewerUserId > 0,
        isChatBanned: isChatBannedRef.current,
        isAdmin: isAdminRef.current
      });
    }

    async function ensureGeneralChatMetadataLoaded() {
      const existing = generalChatFeedStore.getChannelMetadata();
      if (existing && existing.subchannelIds.length > 0) {
        return existing;
      }
      const viewerUserId = Number(previewAuth.userIdRef.current || 0);
      if (!viewerUserId || typeof loadChatChannelRef.current !== 'function') {
        return existing;
      }
      if (!generalChatMetadataLoadPromise) {
        generalChatMetadataLoadPromise = loadChatChannelRef
          .current({
            channelId: GENERAL_CHAT_ID,
            skipUpdateChannelId: true,
            hydrateMessages: false
          })
          .then((data: any) => {
            if (data?.channel) {
              generalChatFeedStore.setChannelMetadata(data.channel);
            }
            return generalChatFeedStore.getChannelMetadata();
          })
          .catch(() => generalChatFeedStore.getChannelMetadata())
          .finally(() => {
            generalChatMetadataLoadPromise = null;
          });
      }
      return generalChatMetadataLoadPromise;
    }

    function teardownGeneralChatFeed() {
      if (generalChatUnsubFeed) {
        generalChatUnsubFeed();
        generalChatUnsubFeed = null;
      }
    }

    function unsubscribeGeneralChatWindow(targetWindow: Window | null) {
      if (targetWindow) {
        generalChatSubscribers.delete(targetWindow);
      }
      if (generalChatSubscribers.size === 0) {
        teardownGeneralChatFeed();
      }
    }

    function postGeneralChatEventToSubscribers(event: Record<string, any>) {
      if (
        generalChatSubscribers.size === 0 ||
        !previewHostVisibleRef.current
      ) {
        return;
      }
      for (const targetWindow of Array.from(generalChatSubscribers)) {
        if (targetWindow.closed) {
          generalChatSubscribers.delete(targetWindow);
          continue;
        }
        const bridge = getMessageTargetBridgeForWindow(targetWindow);
        if (!bridge.previewNonce) continue;
        targetWindow.postMessage(
          {
            source: 'twinkle-parent',
            type: 'world:general-chat:event',
            previewNonce: bridge.previewNonce,
            event
          },
          bridge.targetOrigin
        );
      }
      if (generalChatSubscribers.size === 0) {
        teardownGeneralChatFeed();
      }
    }

    function handleGeneralChatFeedEvent(feedEvent: GeneralChatFeedEvent) {
      if (
        generalChatSubscribers.size === 0 ||
        !previewHostVisibleRef.current
      ) {
        return;
      }
      const viewerUserId = Number(previewAuth.userIdRef.current || 0);
      if (feedEvent.type === 'tabs') {
        postGeneralChatEventToSubscribers({
          type: 'tabs',
          tabs: buildCurrentGeneralChatTabs(feedEvent.metadata)
        });
        return;
      }
      if (feedEvent.type === 'message') {
        const normalized = normalizeGeneralChatMessage(feedEvent.rawMessage, {
          myId: viewerUserId,
          isAdmin: isAdminRef.current,
          blockedIds: getViewerBlockedIds(),
          assetOrigin: cloudFrontURL
        });
        if (!normalized.id || !isVisibleGeneralChatMessage(normalized)) {
          return;
        }
        postGeneralChatEventToSubscribers({
          type: 'message',
          subchannelId: normalized.scope,
          message: normalized
        });
        return;
      }
      if (feedEvent.type === 'edit') {
        postGeneralChatEventToSubscribers({
          type: 'edit',
          subchannelId: feedEvent.subchannelId,
          messageId: feedEvent.messageId,
          content: feedEvent.content,
          ...(feedEvent.settings !== undefined
            ? { worldOrigin: getMessageWorldOrigin(feedEvent.settings) }
            : {})
        });
        return;
      }
      if (feedEvent.type === 'delete') {
        postGeneralChatEventToSubscribers({
          type: 'delete',
          subchannelId: feedEvent.subchannelId,
          messageId: feedEvent.messageId
        });
        return;
      }
      if (feedEvent.type === 'reaction') {
        postGeneralChatEventToSubscribers({
          type: 'reaction',
          subchannelId: feedEvent.subchannelId,
          messageId: feedEvent.messageId,
          reactions: normalizeGeneralChatReactions(
            feedEvent.reactions,
            viewerUserId
          )
        });
      }
    }

    function ensureGeneralChatFeedAttached() {
      if (!generalChatUnsubFeed) {
        generalChatUnsubFeed = subscribeGeneralChatFeed(
          handleGeneralChatFeedEvent
        );
      }
    }

    const boardGamesSubscribers = new Set<Window>();
    let boardGamesUnsubData: (() => void) | null = null;
    let boardGamesUnsubRefresh: (() => void) | null = null;
    let boardGamesUnsubBlocks: (() => void) | null = null;
    let boardGamesRefreshTimer: number | null = null;
    let boardGamesRefreshInFlight = false;
    let boardGamesRefreshQueued = false;
    let boardGamesLastSignature = '';
    let boardGamesDisposed = false;

    function releasePointerLockSafely() {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore environments without pointer lock
      }
    }

    function readCurrentBoardGames() {
      const viewerUserId = Number(previewAuth.userIdRef.current || 0);
      if (!viewerUserId) {
        return [];
      }
      return activeBoardGamesStore.getMatches({
        viewerUserId,
        blockedUserIds: getViewerBlockedIds(),
        assetOrigin: cloudFrontURL,
        chatIdBaseNumber: Number(CHAT_ID_BASE_NUMBER)
      });
    }

    function teardownBoardGamesFeed() {
      if (boardGamesRefreshTimer !== null) {
        window.clearTimeout(boardGamesRefreshTimer);
        boardGamesRefreshTimer = null;
      }
      if (boardGamesUnsubData) {
        boardGamesUnsubData();
        boardGamesUnsubData = null;
      }
      if (boardGamesUnsubRefresh) {
        boardGamesUnsubRefresh();
        boardGamesUnsubRefresh = null;
      }
      if (boardGamesUnsubBlocks) {
        boardGamesUnsubBlocks();
        boardGamesUnsubBlocks = null;
      }
      boardGamesRefreshQueued = false;
      boardGamesLastSignature = '';
    }

    function unsubscribeBoardGamesWindow(targetWindow: Window | null) {
      if (targetWindow) {
        boardGamesSubscribers.delete(targetWindow);
      }
      if (boardGamesSubscribers.size === 0) {
        teardownBoardGamesFeed();
      }
    }

    function pushBoardGamesToSubscribers(force = false) {
      if (
        boardGamesSubscribers.size === 0 ||
        !previewHostVisibleRef.current
      ) {
        return;
      }
      const matches = readCurrentBoardGames();
      const signature = viewerBoardGamesSignature(matches);
      if (!force && signature === boardGamesLastSignature) {
        return;
      }
      boardGamesLastSignature = signature;
      for (const targetWindow of Array.from(boardGamesSubscribers)) {
        if (targetWindow.closed) {
          boardGamesSubscribers.delete(targetWindow);
          continue;
        }
        const bridge = getMessageTargetBridgeForWindow(targetWindow);
        if (!bridge.previewNonce) continue;
        targetWindow.postMessage(
          {
            source: 'twinkle-parent',
            type: 'world:board-games:push',
            previewNonce: bridge.previewNonce,
            matches
          },
          bridge.targetOrigin
        );
      }
      if (boardGamesSubscribers.size === 0) {
        teardownBoardGamesFeed();
      }
    }

    async function refreshBoardGamesFromServer() {
      if (boardGamesDisposed) return [];
      const viewerUserId = Number(previewAuth.userIdRef.current || 0);
      if (
        !viewerUserId ||
        typeof loadActiveBoardGamesRef.current !== 'function'
      ) {
        if (!viewerUserId) {
          activeBoardGamesStore.clear();
        }
        return [];
      }
      if (boardGamesRefreshInFlight) {
        boardGamesRefreshQueued = true;
        return readCurrentBoardGames();
      }
      boardGamesRefreshInFlight = true;
      try {
        const data = await loadActiveBoardGamesRef.current();
        if (boardGamesDisposed) return [];
        if (Number(previewAuth.userIdRef.current || 0) !== viewerUserId) {
          return [];
        }
        activeBoardGamesStore.setMatches(viewerUserId, data);
      } catch {
        // Preserve last known state on transient network errors
      } finally {
        boardGamesRefreshInFlight = false;
        if (
          boardGamesRefreshQueued &&
          !boardGamesDisposed &&
          boardGamesSubscribers.size > 0
        ) {
          boardGamesRefreshQueued = false;
          scheduleBoardGamesRefresh();
        }
      }
      return readCurrentBoardGames();
    }

    function scheduleBoardGamesRefresh() {
      if (boardGamesDisposed || boardGamesSubscribers.size === 0) return;
      if (boardGamesRefreshTimer !== null) return;
      boardGamesRefreshTimer = window.setTimeout(() => {
        boardGamesRefreshTimer = null;
        void refreshBoardGamesFromServer();
      }, BOARD_GAMES_REFRESH_DEBOUNCE_MS);
    }

    function ensureBoardGamesFeedAttached() {
      if (!boardGamesUnsubData) {
        boardGamesUnsubData = activeBoardGamesStore.subscribe(() => {
          pushBoardGamesToSubscribers(false);
        });
      }
      if (!boardGamesUnsubRefresh) {
        boardGamesUnsubRefresh = activeBoardGamesStore.subscribeRefresh(
          scheduleBoardGamesRefresh
        );
      }
      if (!boardGamesUnsubBlocks) {
        boardGamesUnsubBlocks = subscribeBlockList(() => {
          pushBoardGamesToSubscribers(false);
        });
      }
    }

    const handleBoardGamesVisible = () => {
      if (boardGamesSubscribers.size === 0) return;
      pushBoardGamesToSubscribers(false);
      scheduleBoardGamesRefresh();
    };
    onBoardGamesVisibleRef.current = handleBoardGamesVisible;
    let appMcpRuntime: {
      connectionId: string;
      sourceWindow: Window;
      activeCallId: string | null;
      stopped: boolean;
    } | null = null;
    let appMcpPollTimer = 0;
    let mediaActionConfirmationInProgress = false;
    const aiCardSummonGate =
      aiCardSummonGateRef.current || createAiCardSummonGate();
    const confirmedMediaActionKeys = new WeakMap<Window, Set<string>>();
    const maxConfirmedMediaActionsPerWindow = 100;
    interface ActiveBuildLiveSafetyGrant {
      sessionId: string;
      viewerGrantId: string;
      mediaKind: 'live' | 'replay';
      sourceWindow: Window;
      expiryTimer: number | null;
    }
    let usedBuildChessEngine = false;
    const activeBuildLiveSafetyGrants = new Map<
      string,
      ActiveBuildLiveSafetyGrant
    >();
    interface ActiveBuildLiveHostSession extends BuildLiveSafetyHostSession {
      sourceWindows: Set<Window>;
    }
    const activeBuildLiveHostSessions = new Map<
      string,
      ActiveBuildLiveHostSession
    >();
    const terminalBuildLiveHostSessions = new Map<string, number>();
    let buildLiveHostReconcileTimer = 0;
    let buildLiveHostReconcileRunning = false;
    let buildLiveHostDisposed = false;
    function normalizeBuildLiveActionId(value: unknown, label: string) {
      const normalized = String(value || '').trim();
      if (!normalized || normalized.length > 128) {
        throw createPreviewBridgeError(
          `${label} is required.`,
          'BUILD_LIVE_INVALID_ACTION'
        );
      }
      return normalized;
    }

    function buildMediaActionConfirmationKey({
      kind,
      requestId,
      audio,
      saveReplay,
      resourceId
    }: {
      kind: BuildMediaActionConfirmationRequest['kind'];
      requestId: string;
      audio?: boolean;
      saveReplay?: boolean;
      resourceId?: unknown;
    }) {
      return [
        kind,
        requestId,
        audio === true ? 'audio' : 'silent',
        saveReplay === true ? 'save-replay' : 'no-replay',
        String(resourceId || '').trim()
      ].join('\u0000');
    }

    function rememberConfirmedMediaAction(
      sourceWindow: Window,
      confirmationKey: string
    ) {
      const actionKeys =
        confirmedMediaActionKeys.get(sourceWindow) || new Set<string>();
      if (!actionKeys.has(confirmationKey)) {
        while (actionKeys.size >= maxConfirmedMediaActionsPerWindow) {
          const oldestKey = actionKeys.values().next().value;
          if (typeof oldestKey !== 'string') break;
          actionKeys.delete(oldestKey);
        }
        actionKeys.add(confirmationKey);
      }
      confirmedMediaActionKeys.set(sourceWindow, actionKeys);
    }

    function buildLiveSafetyGrantKey(
      mediaKind: 'live' | 'replay',
      sessionId: string,
      viewerGrantId: string
    ) {
      return `${mediaKind}\u0000${sessionId}\u0000${viewerGrantId}`;
    }

    function removeBuildLiveSafetyGrant(
      sessionId: string,
      viewerGrantId: string,
      mediaKind: 'live' | 'replay' = 'live'
    ) {
      const key = buildLiveSafetyGrantKey(mediaKind, sessionId, viewerGrantId);
      const active = activeBuildLiveSafetyGrants.get(key);
      if (!active) return null;
      activeBuildLiveSafetyGrants.delete(key);
      if (active.expiryTimer !== null) {
        window.clearTimeout(active.expiryTimer);
      }
      return active;
    }

    function removeBuildLiveSafetyGrantsForSession(sessionId: string) {
      for (const [key, active] of activeBuildLiveSafetyGrants) {
        if (
          active.sessionId !== sessionId ||
          (active.mediaKind || 'live') !== 'live'
        ) {
          continue;
        }
        activeBuildLiveSafetyGrants.delete(key);
        if (active.expiryTimer !== null) {
          window.clearTimeout(active.expiryTimer);
        }
      }
    }

    function registerBuildLiveSafetyGrant({
      sourceWindow,
      response,
      mediaKind = 'live'
    }: {
      sourceWindow: Window;
      response: any;
      mediaKind?: 'live' | 'replay';
    }) {
      const sessionId = String(
        mediaKind === 'replay'
          ? response?.replay?.id || ''
          : response?.session?.id || ''
      ).trim();
      const viewerGrantId = String(response?.viewerGrantId || '').trim();
      if (!sessionId || !viewerGrantId) return;
      const key = buildLiveSafetyGrantKey(mediaKind, sessionId, viewerGrantId);
      const existing = activeBuildLiveSafetyGrants.get(key);
      if (
        existing?.expiryTimer !== null &&
        existing?.expiryTimer !== undefined
      ) {
        window.clearTimeout(existing.expiryTimer);
      }
      const hardEndsAt = Math.max(
        0,
        Math.floor(
          Number(
            mediaKind === 'replay'
              ? response?.viewerGrantExpiresAt
              : response?.session?.hardEndsAt
          ) || 0
        )
      );
      const expiryDelayMs = hardEndsAt
        ? Math.max(0, hardEndsAt * 1000 - Date.now())
        : 15 * 60 * 1000;
      const active: ActiveBuildLiveSafetyGrant = {
        sessionId,
        viewerGrantId,
        mediaKind,
        sourceWindow,
        expiryTimer: null
      };
      const maximumGrantLifetimeMs =
        mediaKind === 'replay' ? 20 * 60 * 1000 : 15 * 60 * 1000;
      active.expiryTimer = window.setTimeout(
        () => {
          const retired = removeBuildLiveSafetyGrant(
            sessionId,
            viewerGrantId,
            mediaKind
          );
          if (!retired) return;
          postBuildLiveSafetyStopLocal(
            retired.sourceWindow,
            sessionId,
            retired.mediaKind || 'live'
          );
          settleRetiredBuildLiveSafetyGrant(retired);
        },
        Math.min(expiryDelayMs, maximumGrantLifetimeMs)
      );
      activeBuildLiveSafetyGrants.set(key, active);
    }

    function settleRetiredBuildLiveSafetyGrant(
      active: ActiveBuildLiveSafetyGrant
    ) {
      const activeBuildId = Number(buildId || 0);
      if (!activeBuildId) return;
      void ensureBuildApiToken(['live:write'], previewAuth)
        .then((token) =>
          (active.mediaKind || 'live') === 'replay'
            ? requestRefs.leaveBuildLiveReplayRef.current({
                buildId: activeBuildId,
                replayId: active.sessionId,
                viewerGrantId: active.viewerGrantId,
                token
              })
            : requestRefs.leaveBuildLiveSessionRef.current({
                buildId: activeBuildId,
                sessionId: active.sessionId,
                viewerGrantId: active.viewerGrantId,
                token
              })
        )
        .catch(() => {});
    }

    function postBuildLiveSafetyStopLocal(
      sourceWindow: Window,
      sessionId: string,
      mediaKind: 'live' | 'replay' = 'live'
    ) {
      try {
        const targetBridge = getMessageTargetBridgeForWindow(sourceWindow);
        sourceWindow.postMessage(
          {
            source: 'twinkle-parent',
            type: 'live:safety-stop-local',
            previewNonce: targetBridge.previewNonce,
            payload: { sessionId, mediaKind }
          },
          targetBridge.targetOrigin
        );
      } catch {}
    }

    function retireBuildLiveSafetyGrantsForWindow(sourceWindow: Window) {
      const retired: ActiveBuildLiveSafetyGrant[] = [];
      for (const [key, active] of activeBuildLiveSafetyGrants) {
        if (active.sourceWindow !== sourceWindow) continue;
        activeBuildLiveSafetyGrants.delete(key);
        if (active.expiryTimer !== null) {
          window.clearTimeout(active.expiryTimer);
        }
        retired.push(active);
      }
      if (retired.length === 0) return;
      retired.forEach(settleRetiredBuildLiveSafetyGrant);
    }

    function settleRetiredBuildLiveHostSession(sessionId: string) {
      const activeBuildId = Number(buildId || 0);
      if (!activeBuildId) return;
      markBuildLiveHostSessionUnconfirmed(sessionId);
      void ensureBuildApiToken(['live:write'], previewAuth)
        .then((token) =>
          requestRefs.stopBuildLiveSessionRef.current({
            buildId: activeBuildId,
            sessionId,
            token
          })
        )
        .then((response) => {
          reconcileBuildLiveHostSession(response?.session);
        })
        .catch(() => {
          markBuildLiveHostSessionUnconfirmed(sessionId);
        });
    }

    function publishBuildLiveHostSessions() {
      if (buildLiveHostDisposed) return;
      onBuildLiveSafetyHostSessionsChange(
        Array.from(activeBuildLiveHostSessions.values()).map((session) => ({
          sessionId: session.sessionId,
          status: session.status,
          statusConfirmed: session.statusConfirmed,
          hardEndsAt: session.hardEndsAt,
          updatedAt: session.updatedAt
        }))
      );
    }

    function isBuildLiveHostSafetyPresentationVisible(sessionId: string) {
      return Array.from(
        document.querySelectorAll('[data-build-live-host-session]')
      ).some(
        (element) =>
          element.getAttribute('data-build-live-host-session') === sessionId
      );
    }

    async function ensureBuildLiveHostSafetyPresentation(sessionId: string) {
      const deadline = Date.now() + 1000;
      while (!buildLiveHostDisposed && Date.now() < deadline) {
        if (isBuildLiveHostSafetyPresentationVisible(sessionId)) return;
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, 16);
        });
      }
      throw createPreviewBridgeError(
        `${SITE_NAME} could not show the livestream safety controls, so the stream was cancelled.`,
        'BUILD_LIVE_SAFETY_PRESENTATION_UNAVAILABLE'
      );
    }

    function shouldAcceptBuildLiveHostSessionUpdate({
      current,
      incomingStatus,
      incomingUpdatedAt
    }: {
      current: ActiveBuildLiveHostSession | undefined;
      incomingStatus: string;
      incomingUpdatedAt: number;
    }) {
      if (!current) return true;
      if (incomingUpdatedAt > current.updatedAt) return true;
      if (incomingUpdatedAt < current.updatedAt) return false;
      const statusOrder = new Map([
        ['provisioning', 0],
        ['ready', 1],
        ['live', 2],
        ['ending', 3],
        ['cleanup_failed', 4],
        ['ended', 5],
        ['failed', 5]
      ]);
      return (
        Number(statusOrder.get(incomingStatus) ?? -1) >=
        Number(statusOrder.get(current.status) ?? -1)
      );
    }

    function registerBuildLiveHostSession(session: any, sourceWindow?: Window) {
      const sessionId = String(session?.id || '').trim();
      if (!sessionId) return;
      const current = activeBuildLiveHostSessions.get(sessionId);
      const sourceWindows = current?.sourceWindows || new Set<Window>();
      if (sourceWindow) sourceWindows.add(sourceWindow);
      const incomingStatus = String(session?.status || 'ready');
      const incomingUpdatedAt = Math.max(
        0,
        Math.floor(Number(session?.updatedAt) || 0)
      );
      const terminalUpdatedAt = terminalBuildLiveHostSessions.get(sessionId);
      if (
        terminalUpdatedAt !== undefined &&
        incomingUpdatedAt <= terminalUpdatedAt
      ) {
        if (sourceWindow) {
          postBuildLiveSafetyStopLocal(sourceWindow, sessionId);
        }
        return;
      }
      if (terminalUpdatedAt !== undefined) {
        terminalBuildLiveHostSessions.delete(sessionId);
      }
      if (
        !shouldAcceptBuildLiveHostSessionUpdate({
          current,
          incomingStatus,
          incomingUpdatedAt
        })
      ) {
        if (current && sourceWindow) {
          activeBuildLiveHostSessions.set(sessionId, {
            ...current,
            sourceWindows
          });
        }
        return;
      }
      activeBuildLiveHostSessions.set(sessionId, {
        sessionId,
        status: incomingStatus,
        statusConfirmed: true,
        hardEndsAt: Number.isFinite(Number(session?.hardEndsAt))
          ? Number(session.hardEndsAt)
          : current?.hardEndsAt || null,
        updatedAt: incomingUpdatedAt,
        sourceWindows
      });
      publishBuildLiveHostSessions();
      scheduleBuildLiveHostReconciliation(5000);
    }

    function markBuildLiveHostSessionUnconfirmed(sessionId: string) {
      const current = activeBuildLiveHostSessions.get(sessionId);
      if (!current || !current.statusConfirmed) return;
      activeBuildLiveHostSessions.set(sessionId, {
        ...current,
        statusConfirmed: false
      });
      publishBuildLiveHostSessions();
    }

    function stopBuildLiveHostSessionLocally(sessionId: string) {
      const current = activeBuildLiveHostSessions.get(sessionId);
      if (!current) return;
      const targetWindows = new Set(current.sourceWindows);
      const primaryWindow = primaryIframeRef.current?.contentWindow;
      const secondaryWindow = secondaryIframeRef.current?.contentWindow;
      if (primaryWindow) targetWindows.add(primaryWindow);
      if (secondaryWindow) targetWindows.add(secondaryWindow);
      targetWindows.forEach((sourceWindow) => {
        postBuildLiveSafetyStopLocal(sourceWindow, sessionId);
      });
    }

    function reconcileBuildLiveHostSession(
      session: any,
      sourceWindow?: Window
    ) {
      const sessionId = String(session?.id || '').trim();
      if (!sessionId) return;
      const status = String(session?.status || '');
      const current = activeBuildLiveHostSessions.get(sessionId);
      if (['ended', 'failed'].includes(status)) {
        const incomingUpdatedAt = Math.max(
          0,
          Math.floor(Number(session?.updatedAt) || 0)
        );
        if (
          !shouldAcceptBuildLiveHostSessionUpdate({
            current,
            incomingStatus: status,
            incomingUpdatedAt
          })
        ) {
          return;
        }
        terminalBuildLiveHostSessions.delete(sessionId);
        terminalBuildLiveHostSessions.set(sessionId, incomingUpdatedAt);
        while (terminalBuildLiveHostSessions.size > 100) {
          const oldestSessionId = terminalBuildLiveHostSessions
            .keys()
            .next().value;
          if (typeof oldestSessionId !== 'string') break;
          terminalBuildLiveHostSessions.delete(oldestSessionId);
        }
        if (sourceWindow) {
          postBuildLiveSafetyStopLocal(sourceWindow, sessionId);
        }
        if (current) stopBuildLiveHostSessionLocally(sessionId);
        activeBuildLiveHostSessions.delete(sessionId);
        publishBuildLiveHostSessions();
        return;
      }
      registerBuildLiveHostSession(session, sourceWindow);
      if (!['provisioning', 'ready', 'live'].includes(status)) {
        stopBuildLiveHostSessionLocally(sessionId);
      }
    }

    function retireBuildLiveHostSessionsForWindow(sourceWindow: Window) {
      const retiredSessionIds: string[] = [];
      for (const [sessionId, active] of activeBuildLiveHostSessions) {
        if (!active.sourceWindows.has(sourceWindow)) continue;
        postBuildLiveSafetyStopLocal(sourceWindow, sessionId);
        active.sourceWindows.delete(sourceWindow);
        if (active.sourceWindows.size > 0) continue;
        retiredSessionIds.push(sessionId);
      }
      retiredSessionIds.forEach(settleRetiredBuildLiveHostSession);
    }

    function scheduleBuildLiveHostReconciliation(delayMs: number) {
      window.clearTimeout(buildLiveHostReconcileTimer);
      if (buildLiveHostDisposed || !userId || !buildId) return;
      buildLiveHostReconcileTimer = window.setTimeout(
        () => {
          void reconcileBuildLiveHostSessions();
        },
        Math.max(0, delayMs)
      );
    }

    async function reconcileBuildLiveHostSessions() {
      if (
        buildLiveHostDisposed ||
        buildLiveHostReconcileRunning ||
        !userId ||
        !buildId
      ) {
        return;
      }
      buildLiveHostReconcileRunning = true;
      try {
        const token = await ensureBuildApiToken(['live:read'], previewAuth);
        const response = await requestRefs.listBuildLiveHostSessionsRef.current(
          {
            buildId,
            token
          }
        );
        if (buildLiveHostDisposed) return;
        const ownedSessions = Array.isArray(response?.sessions)
          ? response.sessions.filter(
              (session: any) => Number(session?.hostUserId) === Number(userId)
            )
          : [];
        const listedIds = new Set<string>();
        ownedSessions.forEach((session: any) => {
          const sessionId = String(session?.id || '').trim();
          if (sessionId) listedIds.add(sessionId);
          reconcileBuildLiveHostSession(session);
        });
        for (const sessionId of activeBuildLiveHostSessions.keys()) {
          if (listedIds.has(sessionId)) continue;
          try {
            const statusResponse =
              await requestRefs.getBuildLiveSessionStatusRef.current({
                buildId,
                sessionId,
                token
              });
            if (buildLiveHostDisposed) return;
            reconcileBuildLiveHostSession(statusResponse?.session);
          } catch {
            markBuildLiveHostSessionUnconfirmed(sessionId);
          }
        }
      } catch {
        if (buildLiveHostDisposed) return;
        activeBuildLiveHostSessions.forEach((session) => {
          markBuildLiveHostSessionUnconfirmed(session.sessionId);
        });
      } finally {
        buildLiveHostReconcileRunning = false;
        if (activeBuildLiveHostSessions.size > 0) {
          scheduleBuildLiveHostReconciliation(5000);
        }
      }
    }

    function handleBuildLiveHostVisibilityChange() {
      if (document.visibilityState === 'visible') {
        scheduleBuildLiveHostReconciliation(0);
      }
    }

    async function authorizeBuildMediaAction({
      sourceWindow,
      kind,
      requestId,
      audio = false,
      saveReplay = false,
      resourceId
    }: {
      sourceWindow: Window;
      kind: BuildMediaActionConfirmationRequest['kind'];
      requestId?: unknown;
      audio?: boolean;
      saveReplay?: boolean;
      resourceId?: unknown;
    }) {
      const normalizedRequestId = String(requestId || '').trim();
      if (!normalizedRequestId || normalizedRequestId.length > 128) {
        throw createPreviewBridgeError(
          'A valid media requestId is required.',
          'build_media_invalid_request_id'
        );
      }
      const confirmationKey = buildMediaActionConfirmationKey({
        kind,
        requestId: normalizedRequestId,
        audio,
        saveReplay,
        resourceId
      });
      if (!previewHostVisibleRef.current) {
        throw createPreviewBridgeError(
          'Media actions are only allowed from the active foreground app.',
          'BACKGROUND_ACTION_BLOCKED'
        );
      }
      const confirmedForWindow = confirmedMediaActionKeys.get(sourceWindow);
      if (confirmedForWindow?.has(confirmationKey)) {
        return;
      }
      if (navigator.userActivation?.isActive !== true) {
        throw createPreviewBridgeError(
          'Media actions must start from a user action.',
          'USER_ACTIVATION_REQUIRED'
        );
      }
      if (mediaActionConfirmationInProgress) {
        throw createPreviewBridgeError(
          'Another media confirmation is already open.',
          'build_media_confirmation_in_progress'
        );
      }
      const requestConfirmation =
        requestBuildMediaActionConfirmationRef.current;
      if (!requestConfirmation) {
        throw createPreviewBridgeError(
          'Media confirmation is unavailable.',
          'BUILD_MEDIA_CONFIRMATION_UNAVAILABLE'
        );
      }

      mediaActionConfirmationInProgress = true;
      let confirmed = false;
      try {
        confirmed = await requestConfirmation({
          kind,
          audio,
          saveReplay
        });
      } finally {
        mediaActionConfirmationInProgress = false;
      }
      if (!confirmed) {
        throw createPreviewBridgeError(
          'Media action was cancelled.',
          'BUILD_MEDIA_ACTION_CANCELLED'
        );
      }
      if (
        [
          'clip-upload',
          'live',
          'live-watch',
          'replay-watch',
          'replay-delete'
        ].includes(kind)
      ) {
        rememberConfirmedMediaAction(sourceWindow, confirmationKey);
      }
      if (kind === 'clip') {
        rememberConfirmedMediaAction(
          sourceWindow,
          buildMediaActionConfirmationKey({
            kind: 'clip-upload',
            requestId: normalizedRequestId
          })
        );
      }
    }

    // Twinkle.cardCraft.craft: the app only names a card (or none, for the
    // picker) and a requestId. Twinkle shows its own pick/confirm screen,
    // and only the published runtime of an approved recipe crafts for real;
    // drafts get the owner's stored-nothing preview.
    async function craftCardThroughHost({
      activeBuild,
      payload,
      runtimeGrant,
      isCurrent
    }: {
      activeBuild: { id: number; title?: string | null };
      payload: any;
      runtimeGrant: string | null;
      isCurrent: () => boolean;
    }) {
      if (!previewHostVisibleRef.current) {
        throw createPreviewBridgeError(
          'Card crafting is only allowed from the active foreground app.',
          'BACKGROUND_ACTION_BLOCKED'
        );
      }
      if (navigator.userActivation?.isActive !== true) {
        throw createPreviewBridgeError(
          'Crafting must start from a tap or click in the app.',
          'USER_ACTIVATION_REQUIRED'
        );
      }
      const rawCardId = payload?.cardId;
      const requestedCardId =
        rawCardId === undefined || rawCardId === null || rawCardId === ''
          ? null
          : Number(rawCardId);
      if (
        requestedCardId !== null &&
        (!Number.isSafeInteger(requestedCardId) || requestedCardId <= 0)
      ) {
        throw createPreviewBridgeError(
          'cardId must be an AI Card id.',
          'card_craft_invalid'
        );
      }
      const viewerId = previewAuth.userIdRef.current;
      const ensureCurrent = () => {
        if (
          !isCurrent() ||
          !previewHostVisibleRef.current ||
          viewerId !== previewAuth.userIdRef.current ||
          (runtimeGrant && appMcpControlsThisTab())
        ) {
          throw createPreviewBridgeError(
            'Open the app again to confirm crafting.',
            'card_craft_cancelled'
          );
        }
      };
      const readToken = await ensureBuildApiToken(
        ['cardCraft:read'],
        previewAuth
      );
      const status = await requestRefs.requestBuildCardCraftRef.current({
        buildId: activeBuild.id,
        operation: 'status',
        payload: {},
        token: readToken,
        runtimeGrant
      });
      ensureCurrent();
      if (!status?.available) {
        const reason = String(status?.reason || 'unavailable');
        if (
          reason === 'energy_insufficient' ||
          reason === 'card_craft_energy_insufficient'
        ) {
          throw createPreviewBridgeError(
            status.message || 'Recharge your AI Battery to craft this card.',
            'card_craft_energy_insufficient'
          );
        }
        throw createPreviewBridgeError(
          status?.message ||
            (reason === 'not_approved'
              ? 'Card crafting in this app is not approved yet.'
              : 'Card crafting is not available here.'),
          reason === 'published_app_required'
            ? 'card_craft_runtime_required'
            : `card_craft_${reason}`
        );
      }
      const isLive = status.mode === 'live' && Boolean(runtimeGrant);
      // Quote the server's live price only. Neither app payload fields nor
      // preview prices count as permission to charge the player.
      const cost = isLive ? status.energyCostPercent ?? 0 : 0;
      if (!Number.isSafeInteger(cost) || cost < 0 || cost > 100) {
        throw createPreviewBridgeError(
          'Could not check the AI Battery cost. Try again.',
          'card_craft_unavailable'
        );
      }
      const remaining = status.energyRemainingPercent;
      const selectCard = requestCardCraftSelectionRef.current;
      if (!selectCard) {
        throw createPreviewBridgeError(
          'Card crafting is unavailable right now.',
          'card_craft_unavailable'
        );
      }
      const cardId = await selectCard({
        mode: isLive ? 'live' : 'preview',
        buildId: Number(activeBuild.id),
        appTitle: String(activeBuild.title || 'This app'),
        cardId: requestedCardId,
        ...(cost ? { energyCostPercent: cost } : {}),
        ...(cost && Number.isFinite(remaining) && remaining >= 0 && remaining <= 100
          ? { energyRemainingPercent: remaining }
          : {}),
        acceptedLevels: Array.isArray(status.recipe?.acceptedLevels)
          ? status.recipe.acceptedLevels
              .map((level: unknown) => Number(level))
              .filter((level: number) => level >= 1 && level <= 6)
          : []
      });
      ensureCurrent();
      if (!cardId) {
        throw createPreviewBridgeError(
          'The player did not craft a card.',
          'card_craft_cancelled'
        );
      }
      if (!isLive) {
        return requestRefs.requestBuildCardCraftPreviewRef.current({
          buildId: activeBuild.id,
          cardId
        });
      }
      const craftToken = await ensureBuildApiToken(
        ['cardCraft:craft'],
        previewAuth
      );
      ensureCurrent();
      const result = await requestRefs.requestBuildCardCraftRef.current({
        buildId: activeBuild.id,
        operation: 'craft',
        payload: {
          cardId,
          requestId: payload?.requestId,
          ...(cost ? { confirmedEnergyCostPercent: cost } : {})
        },
        token: craftToken,
        runtimeGrant
      });
      // Never subtract a quote locally. A stale or failed battery read must
      // not turn a successful craft into an apparent failure.
      if (cost && result?.asset && viewerId === previewAuth.userIdRef.current) {
        void refreshBattery();
      }
      return result;

      async function refreshBattery() {
        try {
          const { aiUsagePolicy } =
            await requestRefs.getAiEnergyPolicyRef.current();
          if (viewerId === previewAuth.userIdRef.current && aiUsagePolicy) {
            onAiUsagePolicyUpdateRef.current?.(aiUsagePolicy);
          }
        } catch {
          // The normal Energy refresh will pick up the balance.
        }
      }
    }

    requestBuildLiveSafetyStopRef.current = async (
      request: BuildLiveSafetyStopRequest
    ) => {
      const sessionId = normalizeBuildLiveActionId(
        request.sessionId,
        'sessionId'
      );
      if (!activeBuildLiveHostSessions.has(sessionId)) {
        throw createPreviewBridgeError(
          'This hosted livestream is no longer active.',
          'BUILD_LIVE_HOST_NOT_ACTIVE'
        );
      }
      stopBuildLiveHostSessionLocally(sessionId);
      const activeBuildId = Number(previewAuth.buildRef.current?.id || 0);
      if (!activeBuildId) {
        markBuildLiveHostSessionUnconfirmed(sessionId);
        throw createPreviewBridgeError(
          'This Build app is no longer active.',
          'BUILD_NOT_ACTIVE'
        );
      }
      const token = await ensureBuildApiToken(['live:write'], previewAuth);
      try {
        const response = await requestRefs.stopBuildLiveSessionRef.current({
          buildId: activeBuildId,
          sessionId,
          token
        });
        reconcileBuildLiveHostSession(response?.session);
      } catch (error) {
        markBuildLiveHostSessionUnconfirmed(sessionId);
        throw error;
      }
    };

    // A dedicated `lumine app-mcp` tab carries its session in the URL. Any
    // other tab can be paired with an AI helper ("Connect AI helper"); that
    // session lives in appHelperRelayStateRef across effect re-runs.
    const urlAppMcpSessionId = runtimeOnly && appMcpSessionId ? appMcpSessionId : '';
    function getEffectiveAppMcpSessionId() {
      return (
        urlAppMcpSessionId ||
        appHelperRelayStateRef.current.paired?.sessionId ||
        ''
      );
    }
    // Rewards and card crafting stay in preview mode while an AI helper is
    // attached, exactly as in a dedicated app-mcp tab.
    function appMcpControlsThisTab() {
      return (
        Boolean(appMcpSessionId) ||
        Boolean(appHelperRelayStateRef.current.paired?.attached)
      );
    }

    function getActiveAppMcpInvocation(sourceWindow: Window) {
      const sessionId = getEffectiveAppMcpSessionId();
      if (
        !appMcpRuntime ||
        appMcpRuntime.stopped ||
        appMcpRuntime.sourceWindow !== sourceWindow ||
        !appMcpRuntime.activeCallId ||
        !sessionId
      ) {
        return undefined;
      }
      return {
        appMcpSessionId: sessionId,
        appMcpCallId: appMcpRuntime.activeCallId
      };
    }

    async function connectAppMcpRuntime({
      sessionId,
      sourceWindow,
      handlerNames,
      connectionId: requestedConnectionId
    }: {
      sessionId: string;
      sourceWindow: Window;
      handlerNames: string[];
      connectionId?: string;
    }) {
      const existingRuntime = appMcpRuntime;
      const connectionId =
        requestedConnectionId ||
        existingRuntime?.connectionId ||
        crypto.randomUUID();
      const connected = await requestRefs.connectBuildAppMcpRuntimeRef.current({
        buildId,
        sessionId,
        connectionId,
        handlerNames
      });
      if (existingRuntime && existingRuntime.connectionId === connectionId) {
        existingRuntime.sourceWindow = sourceWindow;
        existingRuntime.stopped = false;
        appMcpRuntime = existingRuntime;
      } else {
        if (existingRuntime) existingRuntime.stopped = true;
        appMcpRuntime = {
          connectionId,
          sourceWindow,
          activeCallId: null,
          stopped: false
        };
      }
      scheduleAppMcpPoll(0);
      return { connectionId, session: connected?.session || null };
    }

    function stopPairedAppMcpRuntime() {
      if (appMcpRuntime && !urlAppMcpSessionId) {
        appMcpRuntime.stopped = true;
        appMcpRuntime = null;
      }
      window.clearTimeout(appMcpPollTimer);
    }

    appHelperBridgeRef.current = {
      async attach({ sessionId, connectionId }) {
        if (urlAppMcpSessionId) {
          throw new Error('This tab is already an app-mcp tab.');
        }
        const announcement = appHelperRelayStateRef.current.announcement;
        if (!announcement) {
          throw new Error('This app has not offered its tools yet.');
        }
        const previous = appHelperRelayStateRef.current.paired;
        if (previous && previous.sessionId !== sessionId) {
          stopPairedAppMcpRuntime();
        }
        const resolvedConnectionId =
          connectionId ||
          (previous?.sessionId === sessionId ? previous.connectionId : '') ||
          crypto.randomUUID();
        appHelperRelayStateRef.current.paired = {
          sessionId,
          connectionId: resolvedConnectionId,
          attached: previous?.sessionId === sessionId ? previous.attached : false
        };
        try {
          await connectAppMcpRuntime({
            sessionId,
            sourceWindow: announcement.sourceWindow,
            handlerNames: announcement.handlerNames,
            connectionId: resolvedConnectionId
          });
        } catch (error) {
          if (appHelperRelayStateRef.current.paired?.sessionId === sessionId) {
            appHelperRelayStateRef.current.paired = null;
          }
          stopPairedAppMcpRuntime();
          throw error;
        }
        return { connectionId: resolvedConnectionId };
      },
      detach() {
        appHelperRelayStateRef.current.paired = null;
        stopPairedAppMcpRuntime();
      }
    };
    {
      // The effect restarted (e.g. sign-in state or build changed) while a
      // helper was paired: keep relaying through the same app window.
      const resumePaired = appHelperRelayStateRef.current.paired;
      const resumeAnnouncement = appHelperRelayStateRef.current.announcement;
      if (!urlAppMcpSessionId && resumePaired && resumeAnnouncement && userId) {
        void connectAppMcpRuntime({
          sessionId: resumePaired.sessionId,
          sourceWindow: resumeAnnouncement.sourceWindow,
          handlerNames: resumeAnnouncement.handlerNames,
          connectionId: resumePaired.connectionId
        }).catch(() => {});
      }
    }

    function scheduleAppMcpPoll(delayMs = 250) {
      window.clearTimeout(appMcpPollTimer);
      if (!appMcpRuntime || appMcpRuntime.stopped) {
        return;
      }
      const paired = appHelperRelayStateRef.current.paired;
      // A pairing code waiting for its helper has nothing to relay yet.
      const waitingForHelper =
        !urlAppMcpSessionId && paired && !paired.attached;
      const resolvedDelayMs = appMcpRuntime.activeCallId
        ? Math.max(delayMs, 15_000)
        : waitingForHelper
          ? Math.max(delayMs, 1500)
          : delayMs;
      appMcpPollTimer = window.setTimeout(
        () => void pollAppMcpCall(),
        resolvedDelayMs
      );
    }

    async function pollAppMcpCall() {
      const runtime = appMcpRuntime;
      const sessionId = getEffectiveAppMcpSessionId();
      if (!runtime || runtime.stopped || !sessionId) {
        return;
      }
      try {
        const payload = await requestRefs.pollBuildAppMcpCallRef.current({
          buildId,
          sessionId,
          connectionId: runtime.connectionId,
          activeCallId: runtime.activeCallId
        });
        if (runtime !== appMcpRuntime || runtime.stopped) return;
        const paired = appHelperRelayStateRef.current.paired;
        if (
          !urlAppMcpSessionId &&
          paired?.sessionId === sessionId &&
          payload?.session
        ) {
          paired.attached = Boolean(payload.session.helperAttachedAt);
          appHelperEventsRef.current?.onSessionStatus(payload.session);
        }
        const call = payload?.call;
        if (!call?.id) {
          scheduleAppMcpPoll(runtime.activeCallId ? 15_000 : 350);
          return;
        }
        if (runtime.activeCallId) {
          scheduleAppMcpPoll(15_000);
          return;
        }
        runtime.activeCallId = String(call.id);
        const targetBridge = getMessageTargetBridgeForWindow(
          runtime.sourceWindow
        );
        runtime.sourceWindow.postMessage(
          {
            source: 'twinkle-parent',
            type: 'app-tools:invoke',
            previewNonce: targetBridge.previewNonce,
            payload: call
          },
          targetBridge.targetOrigin
        );
        scheduleAppMcpPoll(15_000);
      } catch (error: any) {
        if (runtime !== appMcpRuntime || runtime.stopped) return;
        if (Number(error?.status || error?.response?.status) === 404) {
          runtime.stopped = true;
          const paired = appHelperRelayStateRef.current.paired;
          if (!urlAppMcpSessionId && paired?.sessionId === sessionId) {
            // Disconnected from the CLI side, cancelled, or expired.
            appHelperRelayStateRef.current.paired = null;
            appHelperEventsRef.current?.onSessionEnded();
          }
          return;
        }
        scheduleAppMcpPoll(runtime.activeCallId ? 15_000 : 1500);
      }
    }
    const activeAiImageStatusTargets = new Map<
      string,
      ActiveAiImageStatusTarget
    >();
    const activeWorldSessions = new Map<
      string,
      {
        sourceWindow: Window;
        buildId: number;
        worldKey: string;
        roomKey: string;
        instanceId: string;
        watchVisit?: SocialVisit;
        watchJoinCount?: number;
        // Twinkle.land: the land world this session is bound to, if any.
        landRegion?: string | null;
      }
    >();
    // Twinkle.land: the published-runtime grant lives an hour; renew it for
    // long land sessions so hand edits keep earning builder credit.
    // A guest's land identity per app (issued by the server at world join).
    const landGuestTokens = createLandGuestTokens(
      (() => {
        try {
          return window.localStorage;
        } catch {
          return null;
        }
      })()
    );
    const landGrantKeeper = createLandGrantKeeper({
      renew: async (grant) => {
        const build = previewAuth.buildRef.current;
        const artifactVersionId = Number(build?.publishedArtifactVersionId || 0);
        if (!build?.id || !artifactVersionId) throw new Error('No published version');
        const token = await ensureBuildApiToken(['rewards:claim'], previewAuth);
        return requestRefs.renewBuildRuntimeGrantRef.current({
          buildId: build.id,
          artifactVersionId,
          token,
          runtimeGrant: grant
        });
      }
    });

    function assertOwnedWorldSession(
      rawSessionId: unknown,
      sessionSourceWindow: Window,
      expectedBuildId: number
    ) {
      const normalizedSessionId = String(rawSessionId || '').trim();
      const session = normalizedSessionId
        ? activeWorldSessions.get(normalizedSessionId)
        : null;
      if (
        !session ||
        session.sourceWindow !== sessionSourceWindow ||
        session.buildId !== expectedBuildId
      ) {
        throw createPreviewBridgeError(
          'World session does not belong to this app frame.',
          'WORLD_SESSION_NOT_OWNED'
        );
      }
      return normalizedSessionId;
    }

    function isSocialAvailable() {
      return (
        appLifecycleSourceRef.current === 'published' &&
        Number(userId) > 0 &&
        !isGuestViewerActive(previewAuth)
      );
    }

    // The server checks the build API token's chat:read scope on join, like
    // the HTTP chat routes (and admits only the two members of a direct room).
    function subscribeBuildRuntimeChatRoom(
      buildId: number,
      roomKey: string,
      token?: string | null
    ) {
      socket.emit('build_app_chat_subscribe', {
        buildId,
        roomKey,
        ...(token ? { token } : {})
      });
    }

    function unsubscribeBuildRuntimeChatRoom(buildId: number, roomKey: string) {
      socket.emit('build_app_chat_unsubscribe', {
        buildId,
        roomKey
      });
    }

    // A report about something in the app, from the app's own button or
    // Twinkle's. Only this page knows it was sent.
    async function sendAppItemReport({ target, screenshot, ...rest }: AppItemReport) {
      const token = await ensureBuildApiToken(
        [
          target.source === 'minecraft'
            ? 'content:read'
            : target.source === 'entry'
              ? 'sharedDb:read'
              : 'chat:read'
        ],
        previewAuth
      );
      const report = { buildId: previewAuth.buildRef.current.id, target, ...rest, token };
      const reportMessage = requestRefs.reportBuildChatMessageRef.current;
      if (!screenshot) return reportMessage(report);
      try {
        return await reportMessage({ ...report, screenshot });
      } catch (error: any) {
        // a picture that is too big must not lose the report
        if (error?.status !== 413) throw error;
        return reportMessage(report);
      }
    }
    const appReportHost = appReportHostRef?.current;
    if (appReportHost) appReportHost.sendItem = sendAppItemReport;

    function handleBuildRuntimeChatEvent(payload: any) {
      if (
        chatSubscriptions.has(
          getBuildRuntimeChatSubscriptionKey(Number(payload?.buildId), String(payload?.roomKey || '').trim())
        )
      ) {
        appReportHost?.shown.recordChatEvent(payload.event);
      }
      postBuildRuntimeChatEventToFrames({
        subscriptions: chatSubscriptions,
        payload,
        getTargetBridge: getMessageTargetBridgeForWindow
      });
    }

    function handleBuildRuntimeWorldEvent(payload: any) {
      postBuildRuntimeWorldEventToFrames({
        sessions: activeWorldSessions,
        payload,
        getTargetBridge: getMessageTargetBridgeForWindow
      });
      // When a local session is superseded by another tab or replaced, tear
      // down its host-owned RTC transport immediately after forwarding the event.
      const ev = payload?.event;
      if (
        ev?.type === 'player.left' &&
        (ev.reason === 'superseded' || ev.reason === 'replaced' ||
          activeWorldSessions.get(String(ev.sessionId))?.watchVisit) &&
        ev.sessionId &&
        activeWorldSessions.has(String(ev.sessionId))
      ) {
        forgetWorldSession(ev.sessionId);
      }
    }

    const rtcTransport = createBuildRuntimeRtcTransportManager({
      fetchIceServers: ({ buildId, sessionId }) =>
        requestRefs.requestBuildRuntimeRtcIceServersRef.current({
          buildId,
          sessionId
        }),
      sendSignal: ({ sessionId, targetSessionId, signalType, payload }) =>
        emitBuildRuntimeWorldRequest('build_app_world_rtc_signal', {
          sessionId,
          targetSessionId,
          signalType,
          payload
        }),
      isViewerLoggedIn: () => Boolean(getViewerInfo(previewAuth).isLoggedIn),
      isHostVisible: () => Boolean(previewHostVisibleRef.current),
      isSessionActive: (sid) => activeWorldSessions.has(sid),
      onDatagram: ({ sessionId, peerId, packet }) => {
        const owned = activeWorldSessions.get(sessionId);
        if (!owned?.sourceWindow) return;
        const targetBridge = getMessageTargetBridgeForWindow(owned.sourceWindow);
        owned.sourceWindow.postMessage(
          {
            source: 'twinkle-parent',
            type: 'netcode:datagram',
            payload: { sessionId, peerId, packet },
            previewNonce: targetBridge.previewNonce
          },
          targetBridge.targetOrigin
        );
      },
      onLinkHealth: ({ sessionId, peerId, attemptId, event, reason }) => {
        // Feature Health: discrete link transitions only (never per frame).
        // ws_fallback comes only from an active attempt's local failure, with
        // a closed reason code; connect/relay/fallback count once per
        // connection attempt so distinct matches are never hidden by the
        // identical-key cooldown.
        const perAttempt =
          event === 'rtc_connected' ||
          event === 'turn_relay_connected' ||
          event === 'ws_fallback';
        reportFeatureHealth({
          feature: 'netcode_runtime',
          outcome: event,
          detail: reason || null,
          attemptKey: perAttempt ? `${sessionId}|${peerId}|${attemptId}` : null,
          meta: { build_id: Number(activeWorldSessions.get(sessionId)?.buildId) || 0 }
        });
      },
      onTransportChange: ({ sessionId, peerId, transport, reason }) => {
        const owned = activeWorldSessions.get(sessionId);
        if (!owned?.sourceWindow) return;
        const targetBridge = getMessageTargetBridgeForWindow(owned.sourceWindow);
        owned.sourceWindow.postMessage(
          {
            source: 'twinkle-parent',
            type: 'netcode:transport',
            payload: { sessionId, peerId, transport, reason },
            previewNonce: targetBridge.previewNonce
          },
          targetBridge.targetOrigin
        );
      }
    });

    function handleBuildRuntimeWorldRtcSignal(payload: any) {
      const targetSessionId = String(payload?.targetSessionId || '').trim();
      if (!targetSessionId) return;
      const owned = activeWorldSessions.get(targetSessionId);
      if (!owned) return;
      if (
        payload?.buildId &&
        Number(payload.buildId) !== Number(owned.buildId)
      ) {
        return;
      }
      void rtcTransport.handleRemoteSignal({
        buildId: owned.buildId,
        signal: {
          fromSessionId: String(payload?.fromSessionId || '').trim(),
          targetSessionId,
          signalType: payload?.signalType,
          payload: payload?.payload || {}
        }
      });
    }

    // Server-made Twinkle.land events (cells.changed / cells.reset /
    // land.changed) go to
    // every frame with a world session bound to that land world, once each.
    function handleBuildRuntimeLandEvent(payload: any) {
      for (const targetWindow of landEventTargetWindows(
        activeWorldSessions.values(),
        payload
      )) {
        const targetBridge = getMessageTargetBridgeForWindow(targetWindow);
        targetWindow.postMessage(
          {
            source: 'twinkle-parent',
            type: 'land:event',
            payload: {
              buildId: payload.buildId,
              region: payload.region,
              event: payload.event
            },
            previewNonce: targetBridge.previewNonce
          },
          targetBridge.targetOrigin
        );
      }
    }

    function postBuildRuntimeWorldResetToFrame({
      reason,
      sessionIds,
      sourceWindow
    }: {
      reason: string;
      sessionIds: string[];
      sourceWindow: Window;
    }) {
      const targetBridge = getMessageTargetBridgeForWindow(sourceWindow);
      sourceWindow.postMessage(
        {
          source: 'twinkle-parent',
          type: 'world:reset',
          payload: {
            reason,
            sessionIds,
            serverTime: Date.now()
          },
          previewNonce: targetBridge.previewNonce
        },
        targetBridge.targetOrigin
      );
    }

    function resetActiveWorldSessions({
      leaveServer,
      reason
    }: {
      leaveServer?: boolean;
      reason: string;
    }) {
      if (activeWorldSessions.size === 0) return;
      const sessionIdsByWindow = new Map<Window, string[]>();
      for (const [sessionId, session] of activeWorldSessions) {
        if (session.watchVisit) socialWalkupStore.forgetWatchSession(session.buildId, sessionId);
        rtcTransport.closeSession(sessionId, reason);
        if (leaveServer && socket.connected) {
          socket.emit('build_app_world_leave', { sessionId });
        }
        const sessionIds = sessionIdsByWindow.get(session.sourceWindow) || [];
        sessionIds.push(sessionId);
        sessionIdsByWindow.set(session.sourceWindow, sessionIds);
      }
      activeWorldSessions.clear();
      for (const [sourceWindow, sessionIds] of sessionIdsByWindow) {
        postBuildRuntimeWorldResetToFrame({
          reason,
          sessionIds,
          sourceWindow
        });
      }
    }

    function handleBuildRuntimeWorldSocketDisconnect() {
      resetActiveWorldSessions({
        reason: 'socket-disconnected'
      });
    }

    resetWorldSessionsRef.current = (reason: string) => {
      resetActiveWorldSessions({
        leaveServer: true,
        reason
      });
    };

    function emitBuildRuntimeWorldRequest(
      eventName: string,
      payload: Record<string, any>,
      timeoutMs?: number
    ): Promise<any> {
      const captureWorld = captureScratchRef.current?.world;
      if (captureWorld) {
        const viewer = getViewerInfo(previewAuth);
        return Promise.resolve().then(() =>
          captureWorld.request(
            eventName,
            payload,
            {
              userId: Number(viewer?.id) || null,
              username: viewer?.username ?? null,
              profilePicUrl: viewer?.profilePicUrl ?? null
            },
            handleBuildRuntimeWorldEvent
          )
        );
      }
      return emitBuildRuntimeWorldSocketRequest({
        socket,
        eventName,
        payload,
        timeoutMs,
        admission: buildRuntimeWorldAdmission,
        createError: createPreviewBridgeError,
        attachAckDetails: (serverError, response) =>
          attachWorldAckDetails(serverError, response)
      }).catch((error: any) => {
        const code = String(error?.code || '');
        if (
          payload?.sessionId &&
          (code === 'WORLD_SESSION_ENDED' ||
            code === 'WORLD_SESSION_NOT_FOUND' ||
            code === 'WORLD_SESSION_SUPERSEDED')
        ) {
          forgetWorldSession(payload.sessionId);
        }
        throw error;
      });
    }

    function trackWorldSession({
      response,
      sourceWindow,
      buildId,
      watchVisit
    }: {
      response: any;
      sourceWindow: Window;
      buildId: number;
      watchVisit?: SocialVisit;
    }) {
      const sessionId = String(response?.session?.sessionId || '').trim();
      if (!sessionId) return;
      const worldKey = normalizeBuildRuntimeWorldKey(
        response?.room?.worldKey || response?.session?.worldKey,
        'default'
      );
      const roomKey = normalizeBuildRuntimeWorldKey(
        response?.room?.roomKey || response?.session?.roomKey,
        'main'
      );
      const instanceId = normalizeBuildRuntimeWorldKey(
        response?.room?.instanceId || response?.session?.instanceId,
        'main'
      );
      activeWorldSessions.set(sessionId, {
        sourceWindow,
        buildId,
        worldKey,
        roomKey,
        instanceId,
        ...(watchVisit?.status === 'watch' &&
        response?.session?.userId === Number(userId) &&
        response?.session?.buildId === buildId &&
        watchVisit.roomKey === (response?.room?.roomKey || response?.session?.roomKey) &&
        watchVisit === socialWalkupStore.get(buildId).visit
          ? { watchVisit }
          : {}),
        landRegion:
          typeof response?.land?.region === 'string'
            ? response.land.region
            : null
      });
    }

    function forgetWorldSession(sessionId: unknown) {
      const normalized = String(sessionId || '').trim();
      if (normalized) {
        rtcTransport.closeSession(normalized, 'session-forgotten');
      }
      const session = activeWorldSessions.get(normalized);
      if (session?.watchVisit)
        socialWalkupStore.forgetWatchSession(session.buildId, normalized);
      activeWorldSessions.delete(normalized);
    }

    function leaveWorldSessionsForWindow(sourceWindow: Window | null) {
      if (!sourceWindow) return;
      const sessionIds: string[] = [];
      for (const [sessionId, session] of Array.from(activeWorldSessions)) {
        if (session.sourceWindow !== sourceWindow) continue;
        if (session.watchVisit) socialWalkupStore.forgetWatchSession(session.buildId, sessionId);
        rtcTransport.closeSession(sessionId, 'frame-retired');
        socket.emit('build_app_world_leave', { sessionId });
        activeWorldSessions.delete(sessionId);
        sessionIds.push(sessionId);
      }
      if (sessionIds.length > 0) {
        postBuildRuntimeWorldResetToFrame({
          reason: 'frame-retired',
          sessionIds,
          sourceWindow
        });
      }
    }

    function leaveAllWorldSessions() {
      for (const [sessionId, session] of activeWorldSessions) {
        if (session.watchVisit) socialWalkupStore.forgetWatchSession(session.buildId, sessionId);
        rtcTransport.closeSession(sessionId, 'sessions-left');
        socket.emit('build_app_world_leave', { sessionId });
      }
      activeWorldSessions.clear();
    }

    async function ensureAiImageNotificationChannel() {
      const userId = previewAuth.userIdRef.current;
      if (!userId) return;
      try {
        await waitForSocketAuthReady(userId, 1000);
      } catch {
        return;
      }
      await new Promise<void>((resolve) => {
        let settled = false;
        const timeout = window.setTimeout(() => {
          if (settled) return;
          settled = true;
          resolve();
        }, 1000);
        try {
          socket.emit('enter_my_notification_channel', userId, () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timeout);
            resolve();
          });
        } catch {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeout);
          resolve();
        }
      });
    }

    function postAiImageStatusToTarget(
      target: ActiveAiImageStatusTarget,
      payload: any
    ) {
      if (payload?.aiUsagePolicy && typeof payload.aiUsagePolicy === 'object') {
        onAiUsagePolicyUpdateRef.current?.(payload.aiUsagePolicy);
      }
      target.statusCount += 1;
      const stage = String(payload?.stage || '').trim();
      const hasCompletedImage =
        stage === 'completed' &&
        typeof payload?.imageUrl === 'string' &&
        !!payload.imageUrl;
      if (hasCompletedImage || stage === 'error') {
        target.terminalStatusForwarded = true;
        target.terminalResponse = hasCompletedImage
          ? {
              success: true,
              requestId: target.requestId,
              imageUrl: payload.imageUrl,
              responseId: payload.responseId,
              imageId: payload.imageId,
              engine: payload.engine,
              model: payload.model,
              quality: payload.quality,
              aiUsagePolicy: payload.aiUsagePolicy
            }
          : {
              success: false,
              requestId: target.requestId,
              error:
                payload?.error || payload?.message || 'Image generation failed',
              code: payload?.code,
              reason: payload?.reason,
              aiUsagePolicy: payload?.aiUsagePolicy
            };
        target.resolveTerminalResponse(target.terminalResponse);
      }
      const targetWindow = target.sourceWindow;
      const targetBridge = getMessageTargetBridgeForWindow(targetWindow);
      const iframePayload = sanitizeBuildAppAiUsagePolicyPayload(payload);
      try {
        targetWindow.postMessage(
          {
            source: 'twinkle-parent',
            type: 'ai:image-generation-status',
            previewNonce: targetBridge.previewNonce,
            payload: iframePayload
          },
          targetBridge.targetOrigin
        );
      } catch (error) {
        console.error(
          'Failed to forward AI image generation status to build preview:',
          error
        );
      }
    }

    async function recoverAiImageStatusForTarget(
      target: ActiveAiImageStatusTarget,
      payload: any
    ) {
      if (target.recoveryPromise) return await target.recoveryPromise;
      target.recoveryPromise = (async () => {
        let canonicalResult: any = null;
        if (target.imageRequest) {
          const requestFingerprint = await createAIImageRequestFingerprint(
            target.imageRequest
          );
          const statusRequest = requestFingerprint
            ? { ...target.imageRequest, requestFingerprint }
            : target.imageRequest;
          canonicalResult = await pollCanonicalAIImageStatus({
            loadStatus: () =>
              requestRefs.loadBuildRuntimeAiImageStatusRef.current(
                statusRequest
              ),
            isActive: () =>
              activeAiImageStatusTargets.get(target.messageId) === target &&
              !target.terminalStatusForwarded,
            transientInitialStatuses: ['not_found'],
            transientInitialStatusTimeoutMs: 10_000
          });
        }
        if (
          activeAiImageStatusTargets.get(target.messageId) !== target ||
          target.terminalStatusForwarded
        ) {
          return null;
        }
        const imageUrl = canonicalResult?.imageUrl
          ? canonicalResult.imageUrl
          : await resolveAIImageStatusImageUrl({
              recovery: payload.recovery,
              loadResult: requestRefs.loadAIImageResultRef.current
            });
        if (!imageUrl) return null;
        const forwardedPayload = {
          ...payload,
          ...(canonicalResult || {}),
          requestId: target.requestId,
          stage: 'completed',
          imageUrl
        };
        delete forwardedPayload.recovery;
        return forwardedPayload;
      })().finally(() => {
        target.recoveryPromise = null;
      });
      return await target.recoveryPromise;
    }

    function retireAiImageStatusTarget(target: ActiveAiImageStatusTarget) {
      if (target.completionFallbackTimer) {
        window.clearTimeout(target.completionFallbackTimer);
        target.completionFallbackTimer = null;
      }
      if (activeAiImageStatusTargets.get(target.messageId) === target) {
        activeAiImageStatusTargets.delete(target.messageId);
      }
    }

    async function recoverAndForwardAiImageCompletion(
      target: ActiveAiImageStatusTarget,
      payload: any
    ) {
      try {
        const forwardedPayload = await recoverAiImageStatusForTarget(
          target,
          payload
        );
        if (
          !forwardedPayload ||
          target.terminalStatusForwarded ||
          activeAiImageStatusTargets.get(target.messageId) !== target
        ) {
          return;
        }
        postAiImageStatusToTarget(target, forwardedPayload);
        if (target.terminalStatusForwarded) {
          retireAiImageStatusTarget(target);
        }
      } catch (error) {
        console.error(
          'Failed to recover completed Build AI image status:',
          error
        );
      }
    }

    // Fan-out path for status events pushed from the server (no specific target
    // known): route to whichever registered in-flight target owns the requestId.
    async function handleAiImageGenerationStatus(payload: any) {
      const payloadRequestId = String(payload?.requestId || '').trim();
      if (!payloadRequestId) return;
      const payloadBuildId = Number(payload?.buildId || 0);
      if (payloadBuildId > 0 && payloadBuildId !== Number(buildId)) return;
      for (const target of activeAiImageStatusTargets.values()) {
        if (payloadRequestId !== target.requestId) continue;
        let forwardedPayload = payload;
        if (
          payload?.stage === 'completed' &&
          !payload?.imageUrl &&
          payload?.recovery
        ) {
          target.pendingCompletionPayload = payload;
          if (!target.transportFailed) {
            if (!target.completionFallbackTimer) {
              // A healthy HTTP response follows the terminal socket event and
              // avoids a second image download. If that response stalls, the
              // confirmed socket completion becomes the SDK result after a
              // short grace period instead of leaving the Build app waiting.
              target.completionFallbackTimer = window.setTimeout(() => {
                target.completionFallbackTimer = null;
                void recoverAndForwardAiImageCompletion(target, payload);
              }, 1_000);
            }
            continue;
          }
          forwardedPayload = await recoverAiImageStatusForTarget(
            target,
            payload
          );
          if (!forwardedPayload) continue;
        }
        if (
          target.terminalStatusForwarded &&
          (forwardedPayload?.stage === 'completed' ||
            forwardedPayload?.stage === 'error')
        ) {
          continue;
        }
        if (activeAiImageStatusTargets.get(target.messageId) !== target) {
          continue;
        }
        postAiImageStatusToTarget(target, forwardedPayload);
        if (target.terminalStatusForwarded) {
          retireAiImageStatusTarget(target);
        }
      }
    }

    function buildTerminalAiImageStatusFromResponse({
      response,
      requestId
    }: {
      response: any;
      requestId: string;
    }) {
      if (response?.success === false) {
        const errorMessage =
          response.error || response.message || 'Image generation failed';
        return {
          requestId,
          stage: 'error',
          error: errorMessage,
          message: errorMessage,
          ...(response.code ? { code: response.code } : {}),
          ...(response.reason ? { reason: response.reason } : {}),
          ...(response.aiUsagePolicy
            ? { aiUsagePolicy: response.aiUsagePolicy }
            : {})
        };
      }

      if (response?.imageUrl) {
        return {
          requestId,
          stage: 'completed',
          imageUrl: response.imageUrl,
          responseId: response.responseId,
          imageId: response.imageId,
          engine: response.engine,
          model: response.model,
          quality: response.quality,
          ...(response.aiUsagePolicy
            ? { aiUsagePolicy: response.aiUsagePolicy }
            : {})
        };
      }

      return null;
    }

    function forwardTerminalAiImageStatusIfNeeded({
      target,
      response
    }: {
      target: ActiveAiImageStatusTarget;
      response: any;
    }) {
      if (target.terminalStatusForwarded) return;
      const terminalStatus = buildTerminalAiImageStatusFromResponse({
        response,
        requestId: target.requestId
      });
      if (!terminalStatus) return;
      // Deliver straight to this specific target. Routing through
      // handleAiImageGenerationStatus would re-resolve the recipient by
      // requestId against the registered in-flight targets, which drops the
      // event for an unregistered duplicate target (and misroutes it to the
      // first request when a duplicate reuses an in-flight requestId).
      postAiImageStatusToTarget(target, terminalStatus);
    }

    function buildAiImageErrorResponse(error: any) {
      const errorMessage =
        error?.message ||
        error?.error ||
        error?.toString?.() ||
        'Image generation failed';
      return {
        success: false,
        error: errorMessage,
        message: errorMessage,
        ...(error?.code ? { code: error.code } : {}),
        ...(error?.reason ? { reason: error.reason } : {}),
        ...(error?.aiUsagePolicy ? { aiUsagePolicy: error.aiUsagePolicy } : {})
      };
    }

    async function replayBuildRuntimeChatSubscriptions() {
      if (chatSubscriptions.size === 0) return;
      // Tokens expire, so a reconnect asks for a current one (cached when
      // still valid). It is only for the active build; on failure the join
      // goes without one and the server applies its older rule.
      let token: string | null = null;
      const activeBuildId = Number(previewAuth.buildRef.current?.id || 0);
      if (!isGuestViewerActive(previewAuth)) {
        try {
          token = await ensureBuildApiToken(['chat:read'], previewAuth);
        } catch {
          token = null;
        }
      }
      for (const subscriptionKey of chatSubscriptions.keys()) {
        const [rawBuildId, ...roomKeyParts] = subscriptionKey.split(':');
        const subscribedBuildId = Number(rawBuildId);
        const subscribedRoomKey = roomKeyParts.join(':');
        if (!subscribedBuildId || !subscribedRoomKey) continue;
        subscribeBuildRuntimeChatRoom(
          subscribedBuildId,
          subscribedRoomKey,
          subscribedBuildId === activeBuildId ? token : null
        );
      }
    }

    function handleSocketAuthReady() {
      void replayBuildRuntimeChatSubscriptions();
      refreshPlayerRoom();
      if (activeAiImageStatusTargets.size > 0) {
        void ensureAiImageNotificationChannel();
      }
    }

    const handlePreviewFrameRetired = ({
      sourceWindow
    }: {
      sourceWindow: Window | null;
    }) => {
      leaveWorldSessionsForWindow(sourceWindow);
      if (sourceWindow) {
        unsubscribeSitePresenceWindow(sourceWindow);
        unsubscribeGeneralChatWindow(sourceWindow);
        playerSubscribers.delete(sourceWindow);
        retireBuildLiveSafetyGrantsForWindow(sourceWindow);
        retireBuildLiveHostSessionsForWindow(sourceWindow);
      }
    };
    onPreviewFrameRetiredRef.current = handlePreviewFrameRetired;

    function getMessageTargetBridgeForWindow(targetWindow: Window) {
      const primaryWindow = primaryIframeRef.current?.contentWindow || null;
      if (primaryWindow && targetWindow === primaryWindow) {
        const primaryMeta = previewFrameMetaRef.current.primary;
        return {
          targetOrigin: getBuildPreviewMessageTargetOrigin(
            previewFrameSourcesRef.current.primary ||
              primaryIframeRef.current?.getAttribute('src') ||
              primaryIframeRef.current?.src
          ),
          previewNonce: primaryMeta.bridgeConfirmed
            ? primaryMeta.messageNonce
            : null
        };
      }

      const secondaryWindow = secondaryIframeRef.current?.contentWindow || null;
      if (secondaryWindow && targetWindow === secondaryWindow) {
        const secondaryMeta = previewFrameMetaRef.current.secondary;
        return {
          targetOrigin: getBuildPreviewMessageTargetOrigin(
            previewFrameSourcesRef.current.secondary ||
              secondaryIframeRef.current?.getAttribute('src') ||
              secondaryIframeRef.current?.src
          ),
          previewNonce: secondaryMeta.bridgeConfirmed
            ? secondaryMeta.messageNonce
            : null
        };
      }

      return { targetOrigin: '*', previewNonce: null };
    }

    function forwardAiStreamEventToFrame({
      sourceWindow,
      requestId,
      event,
      messageType = 'ai:chat-status'
    }: {
      sourceWindow: Window;
      requestId: string;
      event: any;
      messageType?: 'ai:chat-status' | 'ai:object-status';
    }) {
      if (event?.aiUsagePolicy && typeof event.aiUsagePolicy === 'object') {
        onAiUsagePolicyUpdateRef.current?.(event.aiUsagePolicy);
      }
      const targetBridge = getMessageTargetBridgeForWindow(sourceWindow);
      const iframeEvent = sanitizeBuildAppAiUsagePolicyPayload(event || {});
      sourceWindow.postMessage(
        {
          source: 'twinkle-parent',
          type: messageType,
          previewNonce: targetBridge.previewNonce,
          payload: {
            requestId,
            ...iframeEvent
          }
        },
        targetBridge.targetOrigin
      );
    }

    async function handleMessage(event: MessageEvent) {
      const data = event.data;
      if (!data || data.source !== 'twinkle-build') return;
      const { id, type, payload, previewNonce } = data;

      const sourceWindow = event.source as Window | null;
      if (!sourceWindow) return;
      const primaryWindow = primaryIframeRef.current?.contentWindow || null;
      const secondaryWindow = secondaryIframeRef.current?.contentWindow || null;
      const sourceFrame =
        primaryWindow && sourceWindow === primaryWindow
          ? 'primary'
          : secondaryWindow && sourceWindow === secondaryWindow
            ? 'secondary'
            : null;
      if (!sourceFrame) return;
      const sourceFrameMeta = previewFrameMetaRef.current[sourceFrame];
      const sourcePreviewSrc =
        previewFrameSourcesRef.current[sourceFrame] ||
        (sourceFrame === 'primary'
          ? primaryIframeRef.current?.getAttribute('src') ||
            primaryIframeRef.current?.src
          : secondaryIframeRef.current?.getAttribute('src') ||
            secondaryIframeRef.current?.src);
      const sourceOriginAllowed = isAllowedBuildPreviewMessageOrigin({
        eventOrigin: event.origin,
        previewSrc: sourcePreviewSrc
      });
      if (type === 'bridge:request-nonce') {
        const requestedBridgeLoadId = String(
          payload?.bridgeLoadId || ''
        ).trim();
        const sourceBridgeLoadId = getPreviewSrcBridgeLoadId(sourcePreviewSrc);
        if (
          sourceOriginAllowed &&
          sourceFrameMeta.messageNonce &&
          isBridgeNonceRequestOpen(sourceFrameMeta) &&
          requestedBridgeLoadId &&
          requestedBridgeLoadId === sourceFrameMeta.bridgeLoadId &&
          requestedBridgeLoadId === sourceBridgeLoadId
        ) {
          retireBuildLiveSafetyGrantsForWindow(sourceWindow);
          retireBuildLiveHostSessionsForWindow(sourceWindow);
          previewFrameMetaRef.current = {
            ...previewFrameMetaRef.current,
            [sourceFrame]: {
              ...sourceFrameMeta,
              bridgeNonceRequestOpen: false,
              bridgeNonceRequestExpiresAt: null
            }
          };
          sourceWindow.postMessage(
            {
              source: 'twinkle-parent',
              type: 'bridge:nonce',
              previewNonce: sourceFrameMeta.messageNonce
            },
            getBuildPreviewMessageTargetOrigin(sourcePreviewSrc)
          );
        }
        return;
      }
      if (
        !sourceFrameMeta.messageNonce ||
        previewNonce !== sourceFrameMeta.messageNonce
      ) {
        if (isWorldPreviewBridgeMessageType(type)) {
          emitWorldBridgeTelemetry({
            buildId: previewAuth.buildRef.current?.id ?? null,
            worldKey: payload?.worldKey,
            roomKey: payload?.roomKey,
            instanceId: payload?.instanceId,
            outcome: 'nonce_drop',
            stage: 'gate',
            messageType: type,
            hadNonce: !!previewNonce
          });
        }
        return;
      }
      if (!sourceOriginAllowed) {
        return;
      }
      const previewMessageTargetOrigin =
        getBuildPreviewMessageTargetOrigin(sourcePreviewSrc);
      const previewMessageNonce = sourceFrameMeta.messageNonce;
      if (!sourceFrameMeta.bridgeConfirmed) {
        previewFrameMetaRef.current = {
          ...previewFrameMetaRef.current,
          [sourceFrame]: {
            ...sourceFrameMeta,
            bridgeConfirmed: true
          }
        };
        onPreviewFrameBridgeConfirmedRef?.current?.(sourceFrame);
        // This page measures the phone keyboard for the frame
        // (useAppFrameKeyboard): say so, which also lets the frame's SDK
        // start reporting its text-field focus (keyboard:focus). Older pages
        // never send this, so the SDK never sends them a type they would
        // answer with host_update_required.
        sourceWindow.postMessage(
          {
            source: 'twinkle-parent',
            type: 'keyboard:update',
            previewNonce: previewMessageNonce,
            payload: { open: false, height: 0, sync: true }
          },
          previewMessageTargetOrigin
        );
        sourceWindow.postMessage(
          {
            source: 'twinkle-parent',
            type: 'audio:mute',
            previewNonce: previewMessageNonce,
            muted: audioMutedRef.current,
            payload: { muted: audioMutedRef.current }
          },
          previewMessageTargetOrigin
        );
        const initialVoice = getPeerVoiceSnapshot();
        sourceWindow.postMessage(
          {
            source: 'twinkle-parent',
            type: 'audio:duck',
            previewNonce: previewMessageNonce,
            payload: initialVoice.voiceDucked
              ? { ducked: true, gain: PEER_VOICE_AUDIO_DUCK_GAIN }
              : { ducked: false }
          },
          previewMessageTargetOrigin
        );
        const initialViewer = getViewerInfo(previewAuth);
        const initialBuild = previewAuth.buildRef.current;
        const initialVoiceAllowed =
          !authHostRef?.current &&
          !isInstanceRef.current &&
          previewHostVisibleRef.current &&
          initialViewer.isLoggedIn &&
          initialViewer.accountKind === 'member' &&
          Boolean(initialBuild?.id) &&
          isOfficialTwinkleWorldBuild(initialBuild, {
            adminUserId: ADMIN_USER_ID
          }) &&
          (initialVoice.ownerBuildId === null ||
            Number(initialVoice.ownerBuildId) === Number(initialBuild?.id));
        if (initialVoiceAllowed) {
          sourceWindow.postMessage(
            {
              source: 'twinkle-parent',
              type: 'voice:state',
              previewNonce: previewMessageNonce,
              payload: {
                status: initialVoice.status,
                callId: initialVoice.callId,
                peer: initialVoice.peer,
                muted: initialVoice.muted,
                incoming: initialVoice.incoming
              }
            },
            previewMessageTargetOrigin
          );
        }
        sourceWindow.postMessage(
          {
            source: 'twinkle-parent',
            type: 'host-visibility:update',
            previewNonce: previewMessageNonce,
            payload: {
              visible: previewHostVisibleRef.current,
              reason: instanceOverlayActiveRef.current ? 'instance' : 'host'
            }
          },
          previewMessageTargetOrigin
        );
      }
      const targetFrame = messageTargetFrameRef.current;
      const targetWindow =
        targetFrame === 'primary' ? primaryWindow : secondaryWindow;
      const alternateFrame =
        targetFrame === 'primary' ? 'secondary' : 'primary';
      const alternateWindow =
        alternateFrame === 'primary' ? primaryWindow : secondaryWindow;
      const frameMeta = previewFrameMetaRef.current;
      const activeBuild = previewAuth.buildRef.current;
      const activeBuildId = activeBuild?.id ?? null;
      if (!activeBuildId) return;
      // this app's and this player's list, even if either changes before the answer
      const shownToPlayer = appReportHost?.shown;
      const targetMeta = frameMeta[targetFrame];
      const alternateMeta = frameMeta[alternateFrame];
      const alternateHasSource = Boolean(
        previewFrameSourcesRef.current[alternateFrame]
      );
      const shouldAcceptAlternate =
        previewTransitioningRef.current &&
        alternateHasSource &&
        alternateMeta?.buildId === activeBuildId;
      const allowRuntimePrimaryWindow =
        runtimeOnly &&
        targetFrame === 'primary' &&
        primaryWindow &&
        sourceWindow === primaryWindow;
      const fromTargetWindow = Boolean(
        targetWindow &&
        sourceWindow === targetWindow &&
        (targetMeta?.buildId === activeBuildId || allowRuntimePrimaryWindow)
      );
      const fromAlternateWindow = Boolean(
        alternateWindow &&
        sourceWindow === alternateWindow &&
        alternateMeta?.buildId === activeBuildId
      );
      if (
        !fromTargetWindow &&
        !(shouldAcceptAlternate && fromAlternateWindow)
      ) {
        return;
      }

      if (type === 'runtime-user-activity') {
        // The source window, origin, nonce and current frame were verified above.
        // The SDK sends this only for trusted pointer/key/wheel/touch input.
        if (fromTargetWindow && previewHostVisibleRef.current) {
          // Someone playing only inside the app frame (e.g. an anonymous
          // visitor opening /app/:buildId) is a person for index.html's GA
          // gate even though their input never reaches this window.
          window.twinkleNoteHumanInteraction?.();
          noteAnalyticsUserActivity();
        }
        // The reporter additionally requires this to be the foreground public app.
        if (runtimeOnly && fromTargetWindow && previewHostVisibleRef.current) {
          window.dispatchEvent(
            new CustomEvent(USER_ACTIVITY_INPUT_EVENT, {
              detail: { buildId: activeBuildId }
            })
          );
        }
        return;
      }

      if (type === 'keyboard:focus') {
        // Source window, origin, nonce and current frame verified above.
        if (fromTargetWindow && previewHostVisibleRef.current) {
          onAppTextEntryRef.current?.(payload?.editing === true, sourceWindow);
        }
        return;
      }

      if (type === 'netcode:datagram') {
        // Hot-path 60 Hz unreliable UDP datagram (source window, origin,
        // nonce and active frame verified above; no Promise round-trip).
        if (!fromTargetWindow || !previewHostVisibleRef.current) return;
        const rawSessionId = String(payload?.sessionId || '').trim();
        const peerId = String(payload?.peerId || '').trim();
        if (!rawSessionId || !peerId) return;
        const owned = activeWorldSessions.get(rawSessionId);
        if (
          !owned ||
          owned.sourceWindow !== sourceWindow ||
          owned.buildId !== activeBuildId
        ) {
          return;
        }
        const sendStatus = rtcTransport.sendDatagram({
          sessionId: rawSessionId,
          peerId,
          packet: payload?.packet
        });
        if (sendStatus === 'not-open') {
          sourceWindow.postMessage(
            {
              source: 'twinkle-parent',
              type: 'netcode:transport',
              payload: {
                sessionId: rawSessionId,
                peerId,
                transport: 'websocket',
                reason: 'datachannel-not-open'
              },
              previewNonce: previewMessageNonce
            },
            previewMessageTargetOrigin
          );
        }
        return;
      }

      if (type === 'runtime-observation') {
        handleRuntimeObservationPreviewMessage({
          activeBuildId,
          frameMeta,
          payload,
          previewCodeSignatureRef,
          runtimeOnly,
          setRuntimeObservationState,
          sourceFrame,
          sourceFrameMeta
        });
        return;
      }

      if (type === 'preview-health') {
        handlePreviewHealthMessage({
          activeBuildId,
          frameMeta,
          payload,
          previewCodeSignatureRef,
          runtimeOnly,
          setRuntimeObservationState,
          sourceFrame,
          sourceFrameMeta
        });
        return;
      }

      if (
        previewTransitioningRef.current &&
        isMutatingPreviewRequestType(type)
      ) {
        const mutationAuthorityFrame = shouldAcceptAlternate
          ? alternateFrame
          : targetFrame;
        if (sourceFrame !== mutationAuthorityFrame) {
          sourceWindow.postMessage(
            {
              source: 'twinkle-parent',
              id,
              previewNonce: previewMessageNonce,
              error:
                'Preview is updating. This request was skipped to prevent duplicate side effects.',
              errorCode: 'PREVIEW_UPDATING'
            },
            previewMessageTargetOrigin
          );
          return;
        }
      }

      try {
        let response: any = {};
        let pendingHostNavigationUrl = '';
        let pendingWorldModalRequest: WorldModalRequest | null = null;
        let pendingHostReload = false;
        const captureScratchStore = captureScratchRef.current;

        if (captureScratchStore && isPreviewCaptureScratchType(type)) {
          // Reads of the real stores go through the capture's read-only pass;
          // writes never leave the scratch store.
          const readReal: PreviewCaptureRealRead = async (readType, readPayload) => {
            if (readType === 'private-db:get' || readType === 'private-db:list') {
              const token = await ensureBuildApiToken(['privateDb:read'], previewAuth);
              return readType === 'private-db:get'
                ? requestRefs.getPrivateDbItemRef.current({ buildId: activeBuild.id, key: readPayload.key, token })
                : requestRefs.listPrivateDbItemsRef.current({
                    buildId: activeBuild.id,
                    prefix: readPayload.prefix,
                    limit: readPayload.limit,
                    cursor: readPayload.cursor,
                    token
                  });
            }
            if (readType === 'user-db:export') {
              return requestRefs.exportViewerDbRef.current({ buildId: activeBuild.id });
            }
            if (readType === 'user-db:query') {
              return requestRefs.queryViewerDbRef.current({
                buildId: activeBuild.id,
                sql: readPayload.sql,
                params: readPayload.params
              });
            }
            const token = await ensureBuildApiToken(['sharedDb:read'], previewAuth);
            if (readType === 'shared-db:get-topics') {
              return requestRefs.getSharedDbTopicsRef.current({ buildId: activeBuild.id, publicRead: false, token });
            }
            if (readType === 'shared-db:get-entries') {
              return requestRefs.getSharedDbEntriesRef.current({
                buildId: activeBuild.id,
                topicId: readPayload.topicId,
                query: readPayload.query,
                limit: readPayload.limit,
                cursor: readPayload.cursor,
                order: readPayload.order,
                publicRead: false,
                token
              });
            }
            if (readType === 'shared-db:get-entries-by-ids') {
              return requestRefs.getSharedDbEntriesByIdsRef.current({
                buildId: activeBuild.id,
                entryIds: readPayload.entryIds,
                publicRead: false,
                token
              });
            }
            return readType === 'shared-db:kv-get'
              ? requestRefs.getSharedDbKvItemRef.current({
                  buildId: activeBuild.id,
                  namespace: readPayload.namespace,
                  key: readPayload.key,
                  token
                })
              : requestRefs.listSharedDbKvItemsRef.current({
                  buildId: activeBuild.id,
                  namespace: readPayload.namespace,
                  limit: readPayload.limit,
                  cursor: readPayload.cursor,
                  since: readPayload.since,
                  token
                });
          };
          const scratchViewer = getViewerInfo(previewAuth);
          response = await captureScratchStore.handle(type, payload, readReal, {
            userId: Number(scratchViewer?.id) || null,
            username: scratchViewer?.username ?? null,
            profilePicUrl: scratchViewer?.profilePicUrl ?? null
          });
        } else if (
          !previewHostVisibleRef.current &&
          isForegroundOnlyPreviewRequestType(String(type || ''))
        ) {
          throw createPreviewBridgeError(
            'This action is only allowed from the active foreground app.',
            'BACKGROUND_ACTION_BLOCKED'
          );
        } else switch (type) {
          case 'app-tools:register': {
            const handlerNames = Array.isArray(payload?.handlerNames)
              ? payload.handlerNames
                  .map(String)
                  .filter((name: string) => /^[a-z][a-z0-9_]{0,63}$/.test(name))
                  .slice(0, 64)
              : [];
            if (!urlAppMcpSessionId) {
              // An ordinary tab: remember the offered tools so the viewer can
              // pair an AI helper, and keep a paired session relaying through
              // the (possibly reloaded) app window.
              appHelperRelayStateRef.current.announcement = handlerNames.length
                ? { sourceWindow, handlerNames }
                : null;
              appHelperEventsRef.current?.onToolsAvailableChange(
                handlerNames.length > 0
              );
              const paired = appHelperRelayStateRef.current.paired;
              if (!paired || !userId || !handlerNames.length) {
                response = { success: true, active: false, session: null };
                break;
              }
              const staleRuntime = appMcpRuntime;
              if (
                staleRuntime?.activeCallId &&
                staleRuntime.sourceWindow !== sourceWindow
              ) {
                // The app reloaded mid-call; that call can never finish.
                const staleCallId = staleRuntime.activeCallId;
                staleRuntime.activeCallId = null;
                void requestRefs.completeBuildAppMcpCallRef
                  .current({
                    buildId,
                    sessionId: paired.sessionId,
                    callId: staleCallId,
                    connectionId: staleRuntime.connectionId,
                    error: 'The app reloaded before this call finished.'
                  })
                  .catch(() => {});
              }
              const connected = await connectAppMcpRuntime({
                sessionId: paired.sessionId,
                sourceWindow,
                handlerNames,
                connectionId: paired.connectionId
              });
              response = {
                success: true,
                active: true,
                session: connected.session
              };
              break;
            }
            if (!userId) {
              throw createPreviewBridgeError(
                'Sign in to connect this Lumine app-mcp session',
                'APP_MCP_SIGN_IN_REQUIRED'
              );
            }
            const existingRuntime = appMcpRuntime;
            if (
              existingRuntime?.activeCallId &&
              existingRuntime.sourceWindow !== sourceWindow
            ) {
              throw createPreviewBridgeError(
                'Wait for the active App MCP call before reconnecting the app',
                'APP_MCP_CALL_ACTIVE'
              );
            }
            const connected = await connectAppMcpRuntime({
              sessionId: urlAppMcpSessionId,
              sourceWindow,
              handlerNames
            });
            response = {
              success: true,
              active: true,
              session: connected.session
            };
            break;
          }

          case 'app-tools:complete': {
            const runtime = appMcpRuntime;
            const callId = String(payload?.callId || '');
            const completionSessionId = getEffectiveAppMcpSessionId();
            if (
              !runtime ||
              runtime.sourceWindow !== sourceWindow ||
              !completionSessionId ||
              !callId
            ) {
              throw createPreviewBridgeError(
                'App MCP call is not active',
                'APP_MCP_CALL_NOT_ACTIVE'
              );
            }
            await requestRefs.completeBuildAppMcpCallRef.current({
              buildId,
              sessionId: completionSessionId,
              callId,
              connectionId: runtime.connectionId,
              result: payload?.result,
              error: payload?.error
            });
            if (runtime.activeCallId === callId) {
              runtime.activeCallId = null;
              scheduleAppMcpPoll(0);
            }
            response = { success: true };
            break;
          }

          case 'init': {
            let lifecycleResume: AppLifecycleResume | null = null;
            let lifecycleContext: {
              key: string;
              visit: string;
              runId: string;
            } | null = null;
            if (captureScratchStore) {
              lifecycleResume = captureScratchStore.lifecycleResume();
            } else if (
              appLifecycleSourceRef.current &&
              !authHostRef?.current?.isReloadingForIdentity?.()
            ) {
              const lifecycleKey = appLifecycleKey({
                userId,
                buildId: activeBuild.id,
                source: appLifecycleSourceRef.current,
                mount: mountContextRef.current
              });
              const runId = beginAppLifecycleRun(activeBuild.id);
              lifecycleContext = {
                key: lifecycleKey,
                visit: getAppVisitId(),
                runId
              };
              lifecycleResume = await loadAppLifecycleSnapshot(
                lifecycleKey,
                (info) =>
                  recordOwnerTrace('app-resume', {
                    buildId: activeBuild.id,
                    ...info
                  }),
                {
                  backup: payload?.lifecycleBackup,
                  buildId: activeBuild.id,
                  runId
                }
              );
              if (
                isAppClosed(activeBuild.id) ||
                isAppLifecycleRunClosed(runId) ||
                authHostRef?.current?.isReloadingForIdentity?.() ||
                !appLifecycleSourceRef.current ||
                captureScratchRef.current
              ) {
                lifecycleResume = null;
                lifecycleContext = null;
              } else {
                const currentLifecycleKey = appLifecycleKey({
                  userId: userIdForLifecycleRef.current,
                  buildId: activeBuild.id,
                  source: appLifecycleSourceRef.current,
                  mount: mountContextRef.current
                });
                if (currentLifecycleKey !== lifecycleKey) {
                  lifecycleResume = null;
                  lifecycleContext = {
                    ...lifecycleContext,
                    key: currentLifecycleKey
                  };
                }
              }
            }
            response = {
              id: activeBuild.id,
              title: activeBuild.title,
              username: activeBuild.username,
              viewer: getViewerInfo(previewAuth),
              // Twinkle.auth.surface: twin-kle.com (and previews), or the
              // app's own address or domain (the lite host)
              surface: authHostRef?.current?.surface || 'twinkle',
              isInstance: Boolean(isInstanceRef.current),
              mount: mountContextRef.current,
              launchTarget: launchTargetRef.current,
              capabilities: capabilitySnapshotRef.current,
              explorationPlan: runtimeExplorationPlanRef.current,
              // What this page can do beyond the messages every page knows.
              // The SDK keeps Twinkle.social quietly off without 'social';
              // 'social-decline': this page passes social.decline on;
              // 'netcode': this page manages IP-private TURN UDP DataChannels.
              hostFeatures: [
                ...(isSocialAvailable() ? ['social', 'social-decline', 'social-watch-session'] : []),
                'netcode'
              ],
              // The viewer's saved place in this app (Twinkle.app.lifecycle):
              // { kind: 'return' | 'new_visit', state, savedAt, ageMs, reason }
              // or null; a new visit carries only the app's unfinished work.
              // Only the viewer's own /app run resumes (appLifecycleSourceRef.current);
              // the Build editor, reward proposal player and thumbnail
              // capture start fresh, so other code never meets this state.
              // A Lumine capture resumes from its own session's snapshot.
              lifecycleResume,
              ...(lifecycleContext ? { lifecycleContext } : {})
            };
            break;
          }

          case 'lifecycle:snapshot': {
            if (captureScratchStore) {
              response = {
                success: captureScratchStore.saveLifecycle({
                  state: payload?.state,
                  reason: payload?.reason,
                  work: payload?.work
                })
              };
              break;
            }
            const state = appLifecycleSourceRef.current
              ? normalizeAppLifecycleState(payload?.state)
              : null;
            if (
              !appLifecycleSourceRef.current ||
              !state ||
              isAppClosed(activeBuild.id) ||
              authHostRef?.current?.isReloadingForIdentity?.()
            ) {
              response = { success: false };
              break;
            }
            // visit + work decide what a later start gets back: the whole
            // snapshot on a return, only the work keys on a new visit.
            const work = normalizeAppLifecycleWork(payload?.work);
            acceptAppLifecycleSnapshot(
              activeBuild.id,
              appLifecycleKey({
                userId,
                buildId: activeBuild.id,
                source: appLifecycleSourceRef.current,
                mount: mountContextRef.current
              }),
              {
                state,
                savedAt: Date.now(),
                reason: String(payload?.reason || '').slice(0, 40),
                visit: getAppVisitId(),
                ...(work ? { work } : {})
              }
            );
            response = { success: true };
            break;
          }

          case 'lifecycle:status':
            if (appLifecycleSourceRef.current) {
              setAppLifecycleStatus(activeBuild.id, {
                suspend: payload?.suspend === true,
                webgl: Number(payload?.webgl) || 0
              });
              // The SDK's onResume verdict for an app kept loaded (or a
              // thawed page), for the owner trace: numbers only.
              const resumed = payload?.resumed;
              if (
                resumed &&
                (resumed.kind === 'return' || resumed.kind === 'new_visit')
              ) {
                recordOwnerTrace('app-onresume', {
                  buildId: activeBuild.id,
                  kind: resumed.kind,
                  awayMs: Math.max(0, Math.round(Number(resumed.awayMs) || 0)),
                  listeners: Math.max(0, Math.min(99, Math.floor(Number(resumed.listeners) || 0)))
                });
              }
            }
            response = { success: true };
            break;

          case 'app:navigate': {
            const nextPreviewSrc = normalizeAllowedBuildPreviewFrameSrc(
              payload?.url
            );
            if (!nextPreviewSrc) {
              throw createPreviewBridgeError(
                'Navigation target must be a Build preview URL',
                'INVALID_NAVIGATION_TARGET'
              );
            }
            const nextPreviewBuildId =
              extractBuildIdFromPreviewPath(nextPreviewSrc);
            if (nextPreviewBuildId !== activeBuild.id) {
              throw createPreviewBridgeError(
                'Navigation target must belong to the current build',
                'INVALID_NAVIGATION_TARGET'
              );
            }
            let resolvedNavigateSrc = nextPreviewSrc;
            if (isInstanceRef.current) {
              const pinnedVersionId = Number(
                activeBuild.publishedArtifactVersionId || 0
              );
              const expectedPrefix = `/build/preview/build/${activeBuild.id}/version/${pinnedVersionId}`;
              let nextUrl: URL | null = null;
              try {
                nextUrl = new URL(nextPreviewSrc, window.location.origin);
              } catch {
                nextUrl = null;
              }
              const nextPathname = nextUrl?.pathname || '';
              if (
                !(pinnedVersionId > 0) ||
                !nextUrl ||
                (nextPathname !== expectedPrefix &&
                  !nextPathname.startsWith(`${expectedPrefix}/`))
              ) {
                throw createPreviewBridgeError(
                  'Navigation inside an app instance must stay within the published version',
                  'INVALID_NAVIGATION_TARGET'
                );
              }
              // Keep the server/host instance signal across internal child navigations.
              nextUrl.searchParams.set('twinkleInstance', '1');
              resolvedNavigateSrc = /^[a-z][a-z0-9+.-]*:/i.test(nextPreviewSrc)
                ? nextUrl.toString()
                : `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`;
            }
            const navigatedPreviewSrc =
              navigatePreviewFrameRef.current?.(resolvedNavigateSrc) || null;
            if (!navigatedPreviewSrc) {
              throw createPreviewBridgeError(
                'Navigation target is invalid',
                'INVALID_NAVIGATION_TARGET'
              );
            }
            response = { success: true, src: navigatedPreviewSrc };
            break;
          }

          case 'app:open-content': {
            if (isInstanceRef.current) {
              throw createPreviewBridgeError(
                'Opening other Twinkle pages is unavailable inside an app instance. Return to the parent app first.',
                'INSTANCE_NAVIGATION_BLOCKED'
              );
            }
            const navigationDecision = authorizeTwinkleContentNavigation({
              currentOrigin: window.location.origin,
              target: payload?.url,
              userActivation: navigator.userActivation
            });
            if (!navigationDecision.allowed) {
              throw createPreviewBridgeError(
                navigationDecision.message,
                navigationDecision.code
              );
            }
            // The viewer's own tap on a same-origin Twinkle page is the
            // consent; no extra "Open content?" modal (Mikey 10-10).
            pendingHostNavigationUrl = navigationDecision.url;
            response = { success: true, url: navigationDecision.url };
            break;
          }

          case 'app:open-link': {
            // Twinkle.app.openLink, and plain links / window.open in a tap
            // (twinkle-api appLinkScript.ts). The page checks the link and
            // shows its own sheet; the tab opens from the viewer's tap on
            // Open there (components/Build/AppLink/useAppLinkConfirm.tsx).
            // The steps live in helpers/appLinkBridge.ts.
            if (!previewHostVisibleRef.current) {
              response = { opened: false, target: 'external', blocked: true };
              break;
            }
            const linkResult = await runAppLinkBridgeRequest({
              payload,
              capture: Boolean(captureScratchStore),
              userActivationApi: navigator.userActivation,
              handleAppLink: requestBuildAppLinkRef?.current,
              isAppPreviewUrl: (url: URL) =>
                Boolean(normalizeAllowedBuildPreviewFrameSrc(url.href))
            });
            if (linkResult.navigateUrl) {
              if (isInstanceRef.current) {
                response = {
                  opened: false,
                  target: 'twinkle',
                  blocked: true
                };
                break;
              }
              pendingHostNavigationUrl = linkResult.navigateUrl;
            }
            response = linkResult.response;
            break;
          }

          case 'app:enter-instance': {
            const enterInstanceGate =
              enterInstanceGateRef.current || createInstanceGate();
            const sourceIframeEl =
              sourceFrame === 'primary'
                ? primaryIframeRef.current
                : secondaryIframeRef.current;
            const isFinePointerHover =
              typeof window !== 'undefined' &&
              typeof window.matchMedia === 'function' &&
              window.matchMedia('(hover: hover) and (pointer: fine)').matches;
            const sourceFocusedOrHovered = Boolean(
              sourceIframeEl &&
                (document.activeElement === sourceIframeEl ||
                  !isFinePointerHover ||
                  sourceIframeEl.matches(':hover'))
            );
            const otherFrameActive = Boolean(
              !sourceFocusedOrHovered ||
                (typeof HTMLIFrameElement !== 'undefined' &&
                  document.activeElement instanceof HTMLIFrameElement &&
                  document.activeElement !== sourceIframeEl) ||
                wasDifferentIframeRecentlyActivated(
                  sourceIframeEl,
                  INSTANCE_STALE_ACTIVATION_WINDOW_MS
                )
            );
            response = await runEnterInstanceBridgeRequest({
              payload,
              isInstance: Boolean(isInstanceRef.current),
              host: authHostRef ? 'lite' : 'website',
              currentBuildId: Number(activeBuild.id),
              agentControlled: appMcpControlsThisTab(),
              capture: Boolean(captureScratchStore),
              disabled: !previewHostVisibleRef.current,
              hostVisible: previewHostVisibleRef.current,
              otherFrameActive,
              modalOpenCount: modalStack.getOpenCount(),
              userActivationActive: navigator.userActivation?.isActive === true,
              lastHostInputAt: getLastHostTrustedInputAt(),
              gate: enterInstanceGate,
              instanceHost: enterInstanceHostRef?.current,
              releasePointerLock: () => {
                try {
                  // Call unconditionally: cross-origin iframe pointer locks
                  // report top.document.pointerLockElement === null.
                  if (typeof document.exitPointerLock === 'function') {
                    document.exitPointerLock();
                  }
                } catch {
                  // Best-effort pointer lock release.
                }
              }
            });
            break;
          }

          case 'app:exit-instance': {
            response = runExitInstanceBridgeRequest({
              payload,
              isInstance: Boolean(isInstanceRef.current),
              onExitInstance: onExitInstanceRef?.current
            });
            break;
          }

          case 'app:instance-escape': {
            response = runInstanceEscapeBridgeRequest({
              isInstance: Boolean(isInstanceRef.current),
              modalOpenCount: modalStack.getOpenCount(),
              onEscapeInstance: onEscapeInstanceRef?.current
            });
            break;
          }

          case 'host:reload': {
            if (isInstanceRef.current) {
              throw createPreviewBridgeError(
                'Reloading the host page is unavailable inside an app instance. Return to the parent app first.',
                'INSTANCE_NAVIGATION_BLOCKED'
              );
            }
            // The SDK's "Twinkle was updated" notice in the frame: its Reload
            // button asks here, because the sandbox cannot navigate this page.
            const reloadDecision = decideHostReload({
              check: payload?.check === true,
              hostUpdateRequired: wasHostUpdateRequired(),
              updatePending: isClientUpdatePending(),
              userActivation: navigator.userActivation
            });
            if (!reloadDecision.allowed) {
              throw createPreviewBridgeError(
                reloadDecision.message,
                reloadDecision.code
              );
            }
            pendingHostReload = reloadDecision.reload;
            response = reloadDecision.response;
            break;
          }

          case 'host:supports': {
            // The SDK asks before a call whose new field an older page would
            // drop silently (Twinkle.land terrain versions). A feature this
            // page does not know means the page is older than the SDK.
            if (!hostSupportsFeature(payload?.feature)) {
              void armUpdateIfDeployedBundleNewer();
              noteHostUpdateRequired();
              throw createPreviewBridgeError(
                'Twinkle was updated. Reload this page to keep playing.',
                'host_update_required'
              );
            }
            response = { supported: true };
            break;
          }

          case 'mount:get':
            response = { mount: mountContextRef.current };
            break;

          case 'capabilities:get':
            response = { capabilities: capabilitySnapshotRef.current };
            break;

          case 'secrets:fetch': {
            const viewerId = previewAuth.userIdRef.current;
            const unavailable = () =>
              createPreviewBridgeError(
                'This service is unavailable here.',
                'secret_unavailable'
              );
            const mayUseKey = () =>
              viewerId &&
              viewerId === previewAuth.userIdRef.current &&
              (!previewAuth.accountKindRef ||
                previewAuth.accountKindRef.current === 'member' ||
                previewAuth.accountKindRef.current === 'linked') &&
              previewAuth.buildRef.current.id === activeBuildId &&
              (previewAuth.isOwnerRef.current ||
                appLifecycleSourceRef.current === 'published' ||
                (appLifecycleSourceRef.current === 'workspace' &&
                  Number(activeBuild.userId) === viewerId)) &&
              previewFrameMetaRef.current[sourceFrame].viewerKey ===
                `user:${viewerId}` &&
              !captureScratchRef.current &&
              !previewSrcOverrideRef.current &&
              !appMcpControlsThisTab() &&
              previewHostVisibleRef.current &&
              previewFrameMetaRef.current[sourceFrame].messageNonce ===
                previewMessageNonce;
            if (!mayUseKey()) throw unavailable();
            const token = await ensureBuildApiToken(['secrets:fetch'], previewAuth);
            if (!mayUseKey()) throw unavailable();
            response = await requestRefs.fetchBuildSecretRef.current({
              buildId: activeBuildId,
              token,
              name: payload?.name,
              operation: payload?.operation,
              input: payload?.input
            });
            break;
          }

          case 'ai:list-prompts':
            response = {
              prompts:
                (await requestRefs.loadBuildAiPromptsRef.current())?.prompts ||
                []
            };
            break;

          case 'ai:get-usage-policy':
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
            }
            response = await requestRefs.getAiEnergyPolicyRef.current();
            if (
              response?.aiUsagePolicy &&
              typeof response.aiUsagePolicy === 'object'
            ) {
              onAiUsagePolicyUpdateRef.current?.(response.aiUsagePolicy);
            }
            response = {
              aiUsagePolicy: getBuildAppAiUsagePolicy(response?.aiUsagePolicy)
            };
            break;

          case 'ai:chat':
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
            }
            if (payload?.stream) {
              const requestId = String(payload?.requestId || id);
              response =
                await requestRefs.callBuildRuntimeAiChatStreamRef.current({
                  buildId: activeBuild.id,
                  promptId: payload.promptId,
                  message: payload.message,
                  history: payload.history,
                  systemPrompt: payload.systemPrompt,
                  webSearch: payload.webSearch,
                  appMcpInvocation: getActiveAppMcpInvocation(sourceWindow),
                  onEvent: (streamEvent: any) => {
                    forwardAiStreamEventToFrame({
                      sourceWindow,
                      requestId,
                      event: streamEvent
                    });
                  }
                });
            } else {
              response = await requestRefs.callBuildRuntimeAiChatRef.current({
                buildId: activeBuild.id,
                promptId: payload.promptId,
                message: payload.message,
                history: payload.history,
                systemPrompt: payload.systemPrompt,
                webSearch: payload.webSearch,
                appMcpInvocation: getActiveAppMcpInvocation(sourceWindow)
              });
            }
            if (
              response?.aiUsagePolicy &&
              typeof response.aiUsagePolicy === 'object'
            ) {
              onAiUsagePolicyUpdateRef.current?.(response.aiUsagePolicy);
            }
            break;

          case 'ai:decide':
          case 'ai:decide-images': {
            // A JEV decision is game logic, not an AI feature (Mikey
            // 2026-11-26): a guest on a published public app decides too,
            // through the public route (no account, no AI banner). Decisions
            // that look at pictures stay a member feature.
            const guestDecision =
              type === 'ai:decide' && isGuestViewerActive(previewAuth);
            if (!previewAuth.userIdRef.current && !guestDecision) {
              if (type === 'ai:decide-images') {
                triggerGuestRestriction(previewAuth, {
                  code: 'twinkle_account_required',
                  message: 'Image decisions require a Twinkle account.'
                });
              }
              triggerGuestRestriction(previewAuth);
            }
            // Preview: pictures arrive as upload URLs or Blob snapshots and
            // leave as JSON. Only ai:decide-images carries them, and the
            // answer must say the server looked at every one.
            const decisionImages =
              type === 'ai:decide-images'
                ? await serializeBuildDecisionImages(payload?.images)
                : undefined;
            response = await requestRefs.callBuildRuntimeAiDecisionRef.current({
              buildId: activeBuild.id,
              state: payload.state,
              questions: payload.questions,
              ...(guestDecision
                ? {
                    guest: true,
                    guestSessionId: ensureGuestSessionId(previewAuth)
                  }
                : {}),
              ...(decisionImages ? { images: decisionImages } : {}),
              runtimeRelease: getAppInfoRelease({
                runtimeOnly: runtimeOnlyRef.current,
                previewSrcOverride: previewSrcOverrideRef.current,
                currentArtifactVersionId: activeBuild.currentArtifactVersionId,
                publishedArtifactVersionId: activeBuild.publishedArtifactVersionId
              }),
              appMcpInvocation: getActiveAppMcpInvocation(sourceWindow)
            });
            if (decisionImages) {
              assertDecisionSawImages(response, Object.keys(decisionImages).length);
            }
            if (
              response?.aiUsagePolicy &&
              typeof response.aiUsagePolicy === 'object'
            ) {
              onAiUsagePolicyUpdateRef.current?.(response.aiUsagePolicy);
            }
            break;
          }

          case 'ai:generate-object':
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
            }
            response = await requestRefs.callBuildRuntimeAiObjectRef.current({
              buildId: activeBuild.id,
              prompt: payload.prompt,
              expectedStructure: payload.expectedStructure,
              images: Array.isArray(payload.images) ? payload.images : undefined,
              thinkingMode: payload.thinkingMode,
              mode: payload.mode,
              model: payload.model,
              instructions: payload.instructions,
              systemPrompt: payload.systemPrompt,
              webSearch: payload.webSearch,
              appMcpInvocation: getActiveAppMcpInvocation(sourceWindow),
              onEvent:
                payload?.stream === true
                  ? (streamEvent: any) => {
                      forwardAiStreamEventToFrame({
                        sourceWindow,
                        requestId: String(payload?.requestId || id),
                        event: streamEvent,
                        messageType: 'ai:object-status'
                      });
                    }
                  : undefined
            });
            if (
              response?.aiUsagePolicy &&
              typeof response.aiUsagePolicy === 'object'
            ) {
              onAiUsagePolicyUpdateRef.current?.(response.aiUsagePolicy);
            }
            break;

          case 'news:get-current':
            response = await requestRefs.getBuildTwinkleNewsRef.current({
              buildId: activeBuild.id
            });
            break;

          case 'news:list-editions':
            response =
              await requestRefs.listBuildTwinkleNewsEditionsRef.current({
                buildId: activeBuild.id,
                limit: payload?.limit,
                cursor: payload?.cursor
              });
            break;

          case 'news:get-edition':
            response = await requestRefs.getBuildTwinkleNewsEditionRef.current({
              buildId: activeBuild.id,
              dayIndex: payload?.dayIndex,
              revisionNumber: payload?.revisionNumber
            });
            break;

          case 'news:generate':
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
            }
            response = await requestRefs.generateBuildTwinkleNewsRef.current({
              buildId: activeBuild.id,
              refresh: payload?.refresh === true,
              appMcpInvocation: getActiveAppMcpInvocation(sourceWindow)
            });
            break;

          case 'characters:chat':
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
            }
            if (payload?.stream) {
              const requestId = String(payload?.requestId || id);
              response =
                await requestRefs.callBuildRuntimeCharacterChatStreamRef.current(
                  {
                    buildId: activeBuild.id,
                    character: payload.character,
                    thinkingMode: payload.thinkingMode,
                    message: payload.message,
                    history: payload.history,
                    roomContext: payload.roomContext,
                    scene: payload.scene,
                    systemPrompt: payload.systemPrompt,
                    instructions: payload.instructions,
                    includeWebsiteContext: payload.includeWebsiteContext,
                    webSearch: payload.webSearch,
                    appMcpInvocation: getActiveAppMcpInvocation(sourceWindow),
                    onEvent: (streamEvent: any) => {
                      forwardAiStreamEventToFrame({
                        sourceWindow,
                        requestId,
                        event: streamEvent
                      });
                    }
                  }
                );
            } else {
              response =
                await requestRefs.callBuildRuntimeCharacterChatRef.current({
                  buildId: activeBuild.id,
                  character: payload.character,
                  thinkingMode: payload.thinkingMode,
                  message: payload.message,
                  history: payload.history,
                  roomContext: payload.roomContext,
                  scene: payload.scene,
                  systemPrompt: payload.systemPrompt,
                  instructions: payload.instructions,
                  includeWebsiteContext: payload.includeWebsiteContext,
                  webSearch: payload.webSearch,
                  appMcpInvocation: getActiveAppMcpInvocation(sourceWindow)
                });
            }
            if (
              response?.aiUsagePolicy &&
              typeof response.aiUsagePolicy === 'object'
            ) {
              onAiUsagePolicyUpdateRef.current?.(response.aiUsagePolicy);
            }
            break;

          case 'ai:generate-speech':
          case 'ai:transcribe-audio': {
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
              throw createPreviewBridgeError('Sign in to use AI speech.', 'AUTH_REQUIRED');
            }
            response = await requestRefs.callBuildRuntimeAiAudioRef.current({
              buildId: activeBuild.id,
              kind: type === 'ai:generate-speech' ? 'speech' : 'transcription',
              payload: { text: payload.text, voice: payload.voice, style: payload.style, language: payload.language,
                audioBase64: payload.audioBase64, requestId: String(payload.requestId || id) },
              appMcpInvocation: getActiveAppMcpInvocation(sourceWindow)
            });
            if (response?.aiUsagePolicy && typeof response.aiUsagePolicy === 'object') {
              onAiUsagePolicyUpdateRef.current?.(response.aiUsagePolicy);
            }
            break;
          }

          case 'ai:generate-music': {
            if (!previewHostVisibleRef.current) {
              throw createPreviewBridgeError(
                'AI music generation is only allowed from the active foreground app.',
                'BACKGROUND_ACTION_BLOCKED'
              );
            }
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
              throw createPreviewBridgeError(
                'Sign in to generate AI music.',
                'AUTH_REQUIRED'
              );
            }
            const musicRequest = {
              prompt: String(payload?.prompt || '').trim(),
              length: (payload?.length === 'clip' ? 'clip' : 'full') as
                | 'clip'
                | 'full',
              instrumental: payload?.instrumental === true
            };
            const musicAuthorization = await musicGenerationController.authorize(
              {
                userActivation: navigator.userActivation,
                request: musicRequest,
                requestConfirmation:
                  requestBuildMusicGenerationConfirmationRef.current
              }
            );
            if (!musicAuthorization.authorized) {
              throw createPreviewBridgeError(
                musicAuthorization.message,
                musicAuthorization.code
              );
            }
            try {
              const musicCall = {
                buildId: activeBuild.id,
                ...musicRequest,
                requestId: String(payload?.requestId || id),
                appMcpInvocation: getActiveAppMcpInvocation(sourceWindow)
              };
              response =
                await requestRefs.callBuildRuntimeAiMusicRef.current(musicCall);
              // The song keeps rendering on the server if this connection
              // drops or times out; the same requestId returns it when done
              // (or music_in_progress until then) and is never paid twice.
              for (
                let attempt = 0;
                attempt < 40 &&
                response?.success === false &&
                (response.code === 'music_in_progress' ||
                  !response.reachedServer ||
                  (!response.code && Number(response.status) >= 502));
                attempt += 1
              ) {
                await new Promise((resolve) => setTimeout(resolve, 8000));
                response =
                  await requestRefs.callBuildRuntimeAiMusicRef.current(
                    musicCall
                  );
              }
            } finally {
              musicAuthorization.release();
            }
            if (
              response?.aiUsagePolicy &&
              typeof response.aiUsagePolicy === 'object'
            ) {
              onAiUsagePolicyUpdateRef.current?.(response.aiUsagePolicy);
            }
            if (response?.success === false) {
              throw createPreviewBridgeError(
                response.error || 'Music generation failed',
                response.code || 'music_generation_failed'
              );
            }
            break;
          }

          case 'ai:generate-image': {
            if (!previewHostVisibleRef.current) {
              throw createPreviewBridgeError(
                'AI image generation is only allowed from the active foreground app.',
                'BACKGROUND_ACTION_BLOCKED'
              );
            }
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
              throw createPreviewBridgeError(
                'Sign in to generate AI images.',
                'AUTH_REQUIRED'
              );
            }

            // One resolution (mirroring the API's engine order, retired ids
            // upgraded first) feeds the confirmation, the generation and the
            // recovery status reads. No engine, model or handle means OpenAI
            // (12-31).
            const imageSettings = resolveImageRequestSettings(payload || {});
            if (!imageSettings) {
              throw createPreviewBridgeError(
                'Unsupported image model or quality.',
                'invalid_image_settings'
              );
            }
            const {
              engine: selectedImageEngine,
              model: selectedImageModel,
              quality: selectedImageQuality
            } = imageSettings;
            const imageAuthorization =
              await imageGenerationController.authorize({
                userActivation: navigator.userActivation,
                request: {
                  prompt: String(payload?.prompt || '').trim(),
                  engine: selectedImageEngine,
                  model: selectedImageModel,
                  quality: selectedImageQuality
                },
                requestConfirmation:
                  requestBuildImageGenerationConfirmationRef.current
              });
            if (!imageAuthorization.authorized) {
              throw createPreviewBridgeError(
                imageAuthorization.message,
                imageAuthorization.code
              );
            }

            let resolveTerminalResponse!: (response: any) => void;
            const terminalResponsePromise = new Promise<any>((resolve) => {
              resolveTerminalResponse = resolve;
            });
            activeAiImageStatusTargets.set(id, {
              messageId: id,
              requestId: String(payload?.requestId || id),
              sourceWindow,
              statusCount: 0,
              terminalStatusForwarded: false,
              transportFailed: false,
              terminalResponsePromise,
              resolveTerminalResponse
            });
            const aiImageStatusTarget = activeAiImageStatusTargets.get(id);
            try {
              await ensureAiImageNotificationChannel();
              const imageRequest: AiImageRequestFingerprintInput & {
                buildId: number;
                requestId: string;
                appMcpInvocation?: {
                  appMcpSessionId: string;
                  appMcpCallId: string;
                };
              } = {
                buildId: activeBuild.id,
                prompt: String(payload?.prompt || '').trim(),
                previousImageId: payload?.previousImageId,
                previousResponseId: payload?.previousResponseId,
                referenceImageB64: payload?.referenceImageB64,
                engine: selectedImageEngine,
                model: selectedImageModel,
                quality: selectedImageQuality,
                requestId: String(payload?.requestId || id),
                appMcpInvocation: getActiveAppMcpInvocation(sourceWindow)
              };
              if (aiImageStatusTarget) {
                aiImageStatusTarget.imageRequest = imageRequest;
              }
              const httpResponsePromise =
                requestRefs.callBuildRuntimeAiImageRef.current(imageRequest);
              response = aiImageStatusTarget
                ? await Promise.race([
                    httpResponsePromise,
                    aiImageStatusTarget.terminalResponsePromise
                  ])
                : await httpResponsePromise;
              if (
                response?.aiUsagePolicy &&
                typeof response.aiUsagePolicy === 'object'
              ) {
                onAiUsagePolicyUpdateRef.current?.(response.aiUsagePolicy);
              }
              if (
                aiImageStatusTarget &&
                response?.success === false &&
                shouldRecoverAIImageUnknownOutcome({
                  reachedServer: response.reachedServer,
                  hasServerProgress: aiImageStatusTarget.statusCount > 0,
                  hasPendingCompletion:
                    !!aiImageStatusTarget.pendingCompletionPayload
                })
              ) {
                aiImageStatusTarget.transportFailed = true;
                if (aiImageStatusTarget.completionFallbackTimer) {
                  window.clearTimeout(
                    aiImageStatusTarget.completionFallbackTimer
                  );
                  aiImageStatusTarget.completionFallbackTimer = null;
                }
                let canonicalResult =
                  aiImageStatusTarget.pendingCompletionPayload
                    ? await recoverAiImageStatusForTarget(
                        aiImageStatusTarget,
                        aiImageStatusTarget.pendingCompletionPayload
                      )
                    : null;
                if (!canonicalResult) {
                  const requestFingerprint =
                    await createAIImageRequestFingerprint(imageRequest);
                  const statusRequest = requestFingerprint
                    ? { ...imageRequest, requestFingerprint }
                    : imageRequest;
                  canonicalResult = await pollCanonicalAIImageStatus({
                    loadStatus: () =>
                      requestRefs.loadBuildRuntimeAiImageStatusRef.current(
                        statusRequest
                      ),
                    isActive: () =>
                      activeAiImageStatusTargets.get(id) ===
                        aiImageStatusTarget &&
                      !aiImageStatusTarget.terminalStatusForwarded,
                    transientInitialStatuses: ['not_found'],
                    transientInitialStatusTimeoutMs: 10_000
                  });
                }
                if (canonicalResult) {
                  response = canonicalResult;
                } else if (aiImageStatusTarget.terminalResponse) {
                  // A socket completion can win while the read-only status
                  // request is in flight. Return that same terminal truth to
                  // the SDK promise as well as its status listener so a
                  // successful image never resolves as a transport failure.
                  response = aiImageStatusTarget.terminalResponse;
                }
              }
              if (aiImageStatusTarget) {
                forwardTerminalAiImageStatusIfNeeded({
                  target: aiImageStatusTarget,
                  response
                });
              }
            } catch (error: any) {
              if (aiImageStatusTarget) {
                forwardTerminalAiImageStatusIfNeeded({
                  target: aiImageStatusTarget,
                  response: buildAiImageErrorResponse(error)
                });
              }
              throw error;
            } finally {
              if (aiImageStatusTarget) {
                retireAiImageStatusTarget(aiImageStatusTarget);
              } else {
                activeAiImageStatusTargets.delete(id);
              }
              imageAuthorization.release();
            }
            break;
          }

          case 'viewer:get':
            response = { viewer: getViewerInfo(previewAuth) };
            break;

          // Twinkle.auth (sign-in for every Lumine app, every account mode)
          case 'auth:sign-in':
          case 'auth:sign-up': {
            const liteAuth = authHostRef?.current;
            if (getViewerInfo(previewAuth).isLoggedIn) {
              response = { alreadySignedIn: true };
            } else if (liteAuth) {
              await (type === 'auth:sign-up' ? liteAuth.signUp() : liteAuth.signIn());
              response = { opened: true };
            } else {
              // twin-kle.com: the website's own sign-in box (it asks first
              // whether they have an account), with the mouse let go
              releasePointerLockSafely();
              onOpenSigninModalRef.current?.();
              response = { opened: true };
            }
            break;
          }

          case 'auth:watch': {
            // the app follows Twinkle.auth.onChange itself: the lite host
            // won't reload it on sign-in or sign-out (F8)
            authHostRef?.current?.markWatched?.();
            response = { watching: true };
            break;
          }

          case 'auth:sign-out': {
            const liteAuth = authHostRef?.current;
            if (!liteAuth) {
              response = { signedOut: false, reason: 'twinkle_session' };
            } else {
              await liteAuth.signOut();
              response = { signedOut: true };
            }
            break;
          }

          case 'auth:describe-players': {
            const ids = Array.isArray(payload?.ids) ? payload.ids.slice(0, 50) : [];
            response = await describeAppPlayersRef.current({
              buildId: activeBuild.id,
              ids
            });
            break;
          }

          case 'ai:coverage': {
            const liteAuth = authHostRef?.current;
            const viewer = getViewerInfo(previewAuth);
            if (liteAuth && (!viewer.isLoggedIn || viewer.accountKind !== 'member')) {
              // the lite host knows the app's account mode (app-only: AI
              // isn't available at all, audit G4)
              response = await liteAuth.aiCoverage();
            } else if (!viewer.isLoggedIn) {
              response = {
                payer: 'none',
                reason: 'twinkle_account_required',
                message: 'This app’s AI needs a Twinkle account.'
              };
            } else {
              response = { payer: 'member', message: null };
            }
            break;
          }

          case 'app:get-info':
            // Host-computed app identity so a build can build its own canonical
            // share/deep-link URLs (the sandboxed iframe has an opaque origin and
            // can't read the parent site origin itself).
            // artifactVersionId: the published release this frame is
            // running, so an app can attribute its own telemetry to an exact
            // version (null in the editor's workspace preview).
            // ownerId/ownerUsername: who owns the app, the same for every
            // viewer, so an app can honour owner-only (admin) records written
            // by that account without hard-coding an id.
            response = {
              app: {
                buildId: activeBuild.id,
                ownerId: Number(activeBuild.userId) || null,
                ownerUsername: activeBuild.username || null,
                appUrl: resolveAppBridgeUrl({
                  origin: window.location.origin,
                  buildId: activeBuild.id,
                  standalone: Boolean(authHostRef?.current)
                }),
                ...getAppInfoRelease({
                  runtimeOnly: runtimeOnlyRef.current,
                  previewSrcOverride: previewSrcOverrideRef.current,
                  currentArtifactVersionId: activeBuild.currentArtifactVersionId,
                  publishedArtifactVersionId:
                    activeBuild.publishedArtifactVersionId
                })
              }
            };
            break;

          case 'chess:best-move':
          case 'chess:evaluate':
            if (!usedBuildChessEngine) {
              usedBuildChessEngine = true;
              activeChessBridgeUsers += 1;
            }
            response = await evaluateBuildChessPosition(payload);
            break;

          case 'user-db:query':
            if (isGuestViewerActive(previewAuth)) {
              response = await executeGuestViewerDbQuery({
                buildId: activeBuild.id,
                guestSessionId: ensureGuestSessionId(previewAuth),
                sql: payload?.sql,
                params: payload?.params
              });
            } else {
              response = await requestRefs.queryViewerDbRef.current({
                buildId: activeBuild.id,
                sql: payload?.sql,
                params: payload?.params
              });
            }
            break;

          case 'user-db:exec':
            if (isGuestViewerActive(previewAuth)) {
              response = await executeGuestViewerDbExec({
                buildId: activeBuild.id,
                guestSessionId: ensureGuestSessionId(previewAuth),
                sql: payload?.sql,
                params: payload?.params
              });
            } else {
              response = await requestRefs.execViewerDbRef.current({
                buildId: activeBuild.id,
                sql: payload?.sql,
                params: payload?.params
              });
            }
            break;

          case 'api:get-user': {
            const userToken = await ensureBuildApiToken(
              ['user:read'],
              previewAuth
            );
            response = await requestRefs.getBuildApiUserRef.current({
              buildId: activeBuild.id,
              userId: payload?.userId,
              token: userToken
            });
            break;
          }

          case 'api:get-users': {
            const usersToken = await ensureBuildApiToken(
              ['users:read'],
              previewAuth
            );
            response = await requestRefs.getBuildApiUsersRef.current({
              buildId: activeBuild.id,
              search: payload?.search,
              userIds: payload?.userIds,
              cursor: payload?.cursor,
              limit: payload?.limit,
              token: usersToken
            });
            break;
          }

          case 'api:get-daily-reflections': {
            const reflectionsToken = await ensureBuildApiToken(
              ['dailyReflections:read'],
              previewAuth
            );
            response = await requestRefs.getBuildDailyReflectionsRef.current({
              buildId: activeBuild.id,
              userIds: payload?.userIds,
              lastId: payload?.lastId,
              cursor: payload?.cursor,
              limit: payload?.limit,
              token: reflectionsToken
            });
            break;
          }

          case 'files:upload-selected': {
            const filesWriteToken = await ensureBuildApiToken(
              ['files:write'],
              previewAuth
            );
            response = await requestRefs.uploadBuildRuntimeFilesRef.current({
              buildId: activeBuild.id,
              files: Array.isArray(payload?.files) ? payload.files : [],
              ...(payload?.moderate === true ? { moderate: true } : {}),
              token: filesWriteToken
            });
            if (Array.isArray(response?.assets) && response.assets.length > 0) {
              void syncPreviewRuntimeUploadsState({
                buildId: activeBuild.id,
                previewAuth,
                requestRefs,
                runtimeUploadsSyncRef
              }).catch((error) => {
                console.error(
                  'Failed to sync runtime uploads after preview upload:',
                  error
                );
              });
            }
            break;
          }

          case 'files:save-as':
            response = await triggerPreviewLocalDownload(payload);
            break;

          case 'files:list': {
            const filesReadToken = await ensureBuildApiToken(
              ['files:read'],
              previewAuth
            );
            response = await requestRefs.listBuildRuntimeFilesRef.current({
              buildId: activeBuild.id,
              cursor: payload?.cursor,
              limit: payload?.limit,
              token: filesReadToken
            });
            break;
          }

          case 'files:delete': {
            const filesWriteToken = await ensureBuildApiToken(
              ['files:write'],
              previewAuth
            );
            response = await requestRefs.deleteBuildRuntimeFileRef.current({
              buildId: activeBuild.id,
              assetId: payload?.assetId,
              token: filesWriteToken
            });
            if (response?.success) {
              void syncPreviewRuntimeUploadsState({
                buildId: activeBuild.id,
                previewAuth,
                requestRefs,
                runtimeUploadsSyncRef
              }).catch((error) => {
                console.error(
                  'Failed to sync runtime uploads after preview delete:',
                  error
                );
              });
            }
            break;
          }

          case 'media:capture-consent': {
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
              throw createPreviewBridgeError(
                'Sign in to use camera features in this app.',
                'AUTH_REQUIRED'
              );
            }
            const captureKind = payload?.kind;
            if (!['photo', 'clip', 'live'].includes(captureKind)) {
              throw createPreviewBridgeError(
                'Camera capture kind must be photo, clip, or live.',
                'BUILD_MEDIA_INVALID_CAPTURE_KIND'
              );
            }
            await authorizeBuildMediaAction({
              sourceWindow,
              kind: captureKind,
              requestId: payload?.requestId,
              audio: captureKind === 'live' && payload?.audio !== false,
              saveReplay: captureKind === 'live' && payload?.saveReplay === true
            });
            await ensureBuildApiToken(
              [
                captureKind === 'photo'
                  ? 'files:write'
                  : captureKind === 'clip'
                    ? 'media:write'
                    : 'live:write'
              ],
              previewAuth
            );
            response = { approved: true, kind: captureKind };
            break;
          }

          case 'media:clip-upload-consent': {
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
              throw createPreviewBridgeError(
                'Sign in to process short videos in this app.',
                'AUTH_REQUIRED'
              );
            }
            await authorizeBuildMediaAction({
              sourceWindow,
              kind: 'clip-upload',
              requestId: payload?.requestId
            });
            await ensureBuildApiToken(['media:write'], previewAuth);
            response = { approved: true, kind: 'clip-upload' };
            break;
          }

          case 'media:upload-clip': {
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
              throw createPreviewBridgeError(
                'Sign in to process short videos in this app.',
                'AUTH_REQUIRED'
              );
            }
            await authorizeBuildMediaAction({
              sourceWindow,
              kind: 'clip-upload',
              requestId: payload?.requestId
            });
            const mediaWriteToken = await ensureBuildApiToken(
              ['media:write'],
              previewAuth
            );
            response = await requestRefs.uploadBuildRuntimeClipRef.current({
              buildId: activeBuild.id,
              file: payload?.file,
              requestId: payload?.requestId,
              token: mediaWriteToken
            });
            if (response?.clip?.asset) {
              void syncPreviewRuntimeUploadsState({
                buildId: activeBuild.id,
                previewAuth,
                requestRefs,
                runtimeUploadsSyncRef
              }).catch((error) => {
                console.error(
                  'Failed to sync runtime uploads after clip upload:',
                  error
                );
              });
            }
            break;
          }

          case 'media:clip-status': {
            const mediaReadToken = await ensureBuildApiToken(
              ['media:read'],
              previewAuth
            );
            response = await requestRefs.getBuildRuntimeClipStatusRef.current({
              buildId: activeBuild.id,
              assetId: payload?.assetId,
              token: mediaReadToken
            });
            if (response?.clip?.asset) {
              void syncPreviewRuntimeUploadsState({
                buildId: activeBuild.id,
                previewAuth,
                requestRefs,
                runtimeUploadsSyncRef
              }).catch((error) => {
                console.error(
                  'Failed to sync runtime uploads after clip processing:',
                  error
                );
              });
            }
            break;
          }

          case 'media:list-clips': {
            const mediaReadToken = await ensureBuildApiToken(
              ['media:read'],
              previewAuth
            );
            response = await requestRefs.listBuildRuntimeClipsRef.current({
              buildId: activeBuild.id,
              cursor: payload?.cursor,
              limit: payload?.limit,
              token: mediaReadToken
            });
            break;
          }

          case 'media:usage': {
            const mediaReadToken = await ensureBuildApiToken(
              ['media:read'],
              previewAuth
            );
            response = await requestRefs.getBuildMediaEnergyRef.current({
              buildId: activeBuild.id,
              token: mediaReadToken
            });
            break;
          }

          case 'live:start': {
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
              throw createPreviewBridgeError(
                'Sign in to start a livestream.',
                'AUTH_REQUIRED'
              );
            }
            await authorizeBuildMediaAction({
              sourceWindow,
              kind: 'live',
              requestId: payload?.requestId,
              audio: payload?.audio !== false,
              saveReplay: payload?.saveReplay === true
            });
            const liveWriteToken = await ensureBuildApiToken(
              ['live:write'],
              previewAuth
            );
            response = await requestRefs.startBuildLiveSessionRef.current({
              buildId: activeBuild.id,
              requestId: payload?.requestId,
              durationSeconds: payload?.durationSeconds,
              maxViewers: payload?.maxViewers,
              saveReplay: payload?.saveReplay === true,
              token: liveWriteToken
            });
            if (response?.session?.id) {
              registerBuildLiveHostSession(response.session, sourceWindow);
              try {
                await ensureBuildLiveHostSafetyPresentation(
                  String(response.session.id)
                );
              } catch (presentationError) {
                try {
                  const stopped =
                    await requestRefs.stopBuildLiveSessionRef.current({
                      buildId: activeBuild.id,
                      sessionId: response.session.id,
                      token: liveWriteToken
                    });
                  reconcileBuildLiveHostSession(stopped?.session, sourceWindow);
                } catch {
                  markBuildLiveHostSessionUnconfirmed(
                    String(response.session.id)
                  );
                }
                throw presentationError;
              }
            }
            break;
          }

          case 'live:started': {
            const liveWriteToken = await ensureBuildApiToken(
              ['live:write'],
              previewAuth
            );
            response = await requestRefs.markBuildLiveSessionStartedRef.current(
              {
                buildId: activeBuild.id,
                sessionId: payload?.sessionId,
                token: liveWriteToken
              }
            );
            if (response?.session?.id) {
              registerBuildLiveHostSession(response.session, sourceWindow);
            }
            break;
          }

          case 'live:list': {
            const liveReadToken = await ensureBuildApiToken(
              ['live:read'],
              previewAuth
            );
            response = await requestRefs.listBuildLiveSessionsRef.current({
              buildId: activeBuild.id,
              token: liveReadToken
            });
            if (Array.isArray(response?.sessions)) {
              response.sessions.forEach((session: any) => {
                if (
                  Number(session?.hostUserId) ===
                  Number(previewAuth.userIdRef.current)
                ) {
                  reconcileBuildLiveHostSession(session);
                }
              });
            }
            break;
          }

          case 'live:status': {
            const liveReadToken = await ensureBuildApiToken(
              ['live:read'],
              previewAuth
            );
            response = await requestRefs.getBuildLiveSessionStatusRef.current({
              buildId: activeBuild.id,
              sessionId: payload?.sessionId,
              token: liveReadToken
            });
            if (
              response?.session?.id &&
              (activeBuildLiveHostSessions.has(String(response.session.id)) ||
                Number(response.session.hostUserId) ===
                  Number(previewAuth.userIdRef.current))
            ) {
              reconcileBuildLiveHostSession(response.session, sourceWindow);
            }
            if (
              response?.session &&
              ['ended', 'failed'].includes(response.session.status)
            ) {
              removeBuildLiveSafetyGrantsForSession(
                String(response.session.id || '')
              );
            }
            break;
          }

          case 'live:join': {
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
              throw createPreviewBridgeError(
                'Sign in to watch livestreams in this app.',
                'AUTH_REQUIRED'
              );
            }
            const sessionId = normalizeBuildLiveActionId(
              payload?.sessionId,
              'sessionId'
            );
            await authorizeBuildMediaAction({
              sourceWindow,
              kind: 'live-watch',
              requestId: payload?.requestId,
              resourceId: sessionId
            });
            const liveWriteToken = await ensureBuildApiToken(
              ['live:write'],
              previewAuth
            );
            response = await requestRefs.joinBuildLiveSessionRef.current({
              buildId: activeBuild.id,
              sessionId,
              requestId: payload?.requestId,
              token: liveWriteToken
            });
            registerBuildLiveSafetyGrant({ sourceWindow, response });
            break;
          }

          case 'live:watch-consent': {
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
              throw createPreviewBridgeError(
                'Sign in to watch livestreams in this app.',
                'AUTH_REQUIRED'
              );
            }
            const sessionId = normalizeBuildLiveActionId(
              payload?.sessionId,
              'sessionId'
            );
            await authorizeBuildMediaAction({
              sourceWindow,
              kind: 'live-watch',
              requestId: payload?.requestId,
              resourceId: sessionId
            });
            await ensureBuildApiToken(['live:write'], previewAuth);
            response = { approved: true, kind: 'live-watch' };
            break;
          }

          case 'live:leave': {
            const liveWriteToken = await ensureBuildApiToken(
              ['live:write'],
              previewAuth
            );
            response = await requestRefs.leaveBuildLiveSessionRef.current({
              buildId: activeBuild.id,
              sessionId: payload?.sessionId,
              viewerGrantId: payload?.viewerGrantId,
              token: liveWriteToken
            });
            removeBuildLiveSafetyGrant(
              String(payload?.sessionId || '').trim(),
              String(payload?.viewerGrantId || '').trim()
            );
            break;
          }

          case 'live:stop': {
            const liveWriteToken = await ensureBuildApiToken(
              ['live:write'],
              previewAuth
            );
            response = await requestRefs.stopBuildLiveSessionRef.current({
              buildId: activeBuild.id,
              sessionId: payload?.sessionId,
              token: liveWriteToken
            });
            reconcileBuildLiveHostSession(response?.session, sourceWindow);
            removeBuildLiveSafetyGrantsForSession(
              String(payload?.sessionId || '').trim()
            );
            break;
          }

          case 'replay:list': {
            const liveReadToken = await ensureBuildApiToken(
              ['live:read'],
              previewAuth
            );
            response = await requestRefs.listBuildLiveReplaysRef.current({
              buildId: activeBuild.id,
              limit: payload?.limit,
              token: liveReadToken
            });
            break;
          }

          case 'replay:status': {
            const liveReadToken = await ensureBuildApiToken(
              ['live:read'],
              previewAuth
            );
            response = await requestRefs.getBuildLiveReplayStatusRef.current({
              buildId: activeBuild.id,
              replayId: normalizeBuildLiveActionId(
                payload?.replayId,
                'replayId'
              ),
              token: liveReadToken
            });
            break;
          }

          case 'replay:watch-consent': {
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
              throw createPreviewBridgeError(
                'Sign in to watch replays in this app.',
                'AUTH_REQUIRED'
              );
            }
            const replayId = normalizeBuildLiveActionId(
              payload?.replayId,
              'replayId'
            );
            await authorizeBuildMediaAction({
              sourceWindow,
              kind: 'replay-watch',
              requestId: payload?.requestId,
              resourceId: replayId
            });
            await ensureBuildApiToken(['live:write'], previewAuth);
            response = { approved: true, kind: 'replay-watch' };
            break;
          }

          case 'replay:join': {
            if (!previewAuth.userIdRef.current) {
              triggerGuestRestriction(previewAuth);
              throw createPreviewBridgeError(
                'Sign in to watch replays in this app.',
                'AUTH_REQUIRED'
              );
            }
            const replayId = normalizeBuildLiveActionId(
              payload?.replayId,
              'replayId'
            );
            await authorizeBuildMediaAction({
              sourceWindow,
              kind: 'replay-watch',
              requestId: payload?.requestId,
              resourceId: replayId
            });
            const liveWriteToken = await ensureBuildApiToken(
              ['live:write'],
              previewAuth
            );
            response = await requestRefs.joinBuildLiveReplayRef.current({
              buildId: activeBuild.id,
              replayId,
              requestId: payload?.requestId,
              token: liveWriteToken
            });
            registerBuildLiveSafetyGrant({
              sourceWindow,
              response,
              mediaKind: 'replay'
            });
            break;
          }

          case 'replay:leave': {
            const replayId = normalizeBuildLiveActionId(
              payload?.replayId,
              'replayId'
            );
            const viewerGrantId = normalizeBuildLiveActionId(
              payload?.viewerGrantId,
              'viewerGrantId'
            );
            const liveWriteToken = await ensureBuildApiToken(
              ['live:write'],
              previewAuth
            );
            response = await requestRefs.leaveBuildLiveReplayRef.current({
              buildId: activeBuild.id,
              replayId,
              viewerGrantId,
              token: liveWriteToken
            });
            removeBuildLiveSafetyGrant(replayId, viewerGrantId, 'replay');
            break;
          }

          case 'replay:delete-consent': {
            const replayId = normalizeBuildLiveActionId(
              payload?.replayId,
              'replayId'
            );
            await authorizeBuildMediaAction({
              sourceWindow,
              kind: 'replay-delete',
              requestId: payload?.requestId,
              resourceId: replayId
            });
            await ensureBuildApiToken(['live:write'], previewAuth);
            response = { approved: true, kind: 'replay-delete' };
            break;
          }

          case 'replay:delete': {
            const replayId = normalizeBuildLiveActionId(
              payload?.replayId,
              'replayId'
            );
            await authorizeBuildMediaAction({
              sourceWindow,
              kind: 'replay-delete',
              requestId: payload?.requestId,
              resourceId: replayId
            });
            const liveWriteToken = await ensureBuildApiToken(
              ['live:write'],
              previewAuth
            );
            response = await requestRefs.deleteBuildLiveReplayRef.current({
              buildId: activeBuild.id,
              replayId,
              token: liveWriteToken
            });
            break;
          }

          case 'content:my-subjects': {
            const contentSubjectsToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.getBuildMySubjectsRef.current({
              buildId: activeBuild.id,
              limit: payload?.limit,
              cursor: payload?.cursor,
              token: contentSubjectsToken
            });
            break;
          }

          case 'content:subjects:search': {
            const contentSubjectsToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.searchBuildSubjectsRef.current({
              buildId: activeBuild.id,
              query: payload?.query,
              limit: payload?.limit,
              cursor: payload?.cursor,
              token: contentSubjectsToken
            });
            break;
          }

          case 'content:ai-cards:list': {
            const contentAiCardsToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.listBuildAiCardsRef.current({
              buildId: activeBuild.id,
              limit: payload?.limit,
              cursor: payload?.cursor,
              level: payload?.level,
              minLevel: payload?.minLevel,
              maxLevel: payload?.maxLevel,
              quality: payload?.quality,
              userId: payload?.userId,
              hasImage: payload?.hasImage,
              hasExample: payload?.hasExample,
              token: contentAiCardsToken
            });
            break;
          }

          case 'content:ai-cards:search': {
            const contentAiCardsToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.searchBuildAiCardsRef.current({
              buildId: activeBuild.id,
              query: payload?.query,
              limit: payload?.limit,
              cursor: payload?.cursor,
              level: payload?.level,
              minLevel: payload?.minLevel,
              maxLevel: payload?.maxLevel,
              quality: payload?.quality,
              userId: payload?.userId,
              hasImage: payload?.hasImage,
              hasExample: payload?.hasExample,
              token: contentAiCardsToken
            });
            break;
          }

          case 'content:ai-card': {
            const contentAiCardToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.getBuildAiCardRef.current({
              buildId: activeBuild.id,
              cardId: payload?.cardId,
              token: contentAiCardToken
            });
            break;
          }

          case 'aiCards:summon': {
            if (!previewHostVisibleRef.current) {
              response = { ok: false, reason: 'unavailable' };
              break;
            }
            // The app's theme/prompt hints are never forwarded: Twinkle
            // picks the card (helpers/aiCardSummonBridge.ts).
            const summonSignedIn = Boolean(previewAuth.userIdRef.current);
            // A guest gets the sign-in banner and the documented
            // sign_in_required answer (never a thrown guest_restricted);
            // the lite host answers open_on_twinkle with no banner.
            if (!summonSignedIn && !authHostRef) {
              previewAuth.setGuestRestrictionBannerVisible(true);
            }
            response = await runAiCardSummonBridgeRequest({
              signedIn: summonSignedIn,
              viewerUsername: String(previewAuth.usernameRef.current || ''),
              host: authHostRef ? 'lite' : 'website',
              agentControlled:
                appMcpControlsThisTab() || Boolean(captureScratchStore),
              userActivationActive: navigator.userActivation?.isActive === true,
              gate: aiCardSummonGate,
              appTitle: String(activeBuild.title || 'This app'),
              summonHost: aiCardSummonHostRef?.current,
              readCard: async (cardId: number) => {
                const summonReadToken = await ensureBuildApiToken(
                  ['content:read'],
                  previewAuth
                );
                return requestRefs.getBuildAiCardRef.current({
                  buildId: activeBuild.id,
                  cardId,
                  token: summonReadToken
                });
              },
              onAiUsagePolicy: (policy) =>
                onAiUsagePolicyUpdateRef.current?.(policy)
            });
            break;
          }

          case 'spotlight:publish':
          case 'spotlight:record-view': {
            if (!runtimeOnly || !activeBuild.rewardRuntimeGrant || !previewAuth.userIdRef.current ||
                appMcpControlsThisTab() || captureScratchStore) {
              throw createPreviewBridgeError(
                'Spotlight requires a signed-in player in an approved published app.',
                'spotlight_published_app_required'
              );
            }
            response = await requestRefs.requestBuildSpotlightRef.current({
              buildId: activeBuild.id,
              operation: type === 'spotlight:publish' ? 'publish' : 'engage',
              runtimeGrant: await landGrantKeeper(activeBuild.rewardRuntimeGrant),
              payload
            });
            break;
          }

          case 'feed:list-home': {
            // Public Home, read as a signed-out visitor whoever plays
            // (twinkle-api helpers/build/homeFeedSdk.ts).
            response = await requestRefs.listBuildHomeFeedRef.current({
              buildId: activeBuild.id,
              limit: payload?.limit,
              cursor: typeof payload?.cursor === 'string' ? payload.cursor : null
            });
            break;
          }

          case 'xp:get-mine':
          case 'xp:get-sprint-progress': {
            // The viewer's own XP only; the server decides who that is and
            // never takes a member from the app (helpers/buildXpSdk.ts).
            response = await runXpSdkBridgeRequest({
              type,
              payload,
              buildId: activeBuild.id,
              signedIn: Boolean(previewAuth.userIdRef.current),
              getMine: (input) => requestRefs.getBuildXpMineRef.current(input),
              getSprintProgress: (input) =>
                requestRefs.getBuildXpSprintProgressRef.current(input)
            });
            break;
          }

          case 'content:ai-stories:list': {
            const contentAiStoriesToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.listBuildAiStoriesRef.current({
              buildId: activeBuild.id,
              limit: payload?.limit,
              cursor: payload?.cursor,
              order: payload?.order,
              difficulty: payload?.difficulty,
              type: payload?.type,
              topicKey: payload?.topicKey,
              storyBy: payload?.storyBy,
              isListening: payload?.isListening,
              userId: payload?.userId,
              hasImage: payload?.hasImage,
              hasQuestions: payload?.hasQuestions,
              token: contentAiStoriesToken
            });
            break;
          }

          case 'content:ai-stories:chapters': {
            const contentAiStoriesToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.listBuildAiStoryChaptersRef.current({
              buildId: activeBuild.id,
              limit: payload?.limit,
              cursor: payload?.cursor,
              groupBy: payload?.groupBy,
              difficulty: payload?.difficulty,
              type: payload?.type,
              topicKey: payload?.topicKey,
              storyBy: payload?.storyBy,
              isListening: payload?.isListening,
              userId: payload?.userId,
              hasImage: payload?.hasImage,
              hasQuestions: payload?.hasQuestions,
              token: contentAiStoriesToken
            });
            break;
          }

          case 'content:ai-stories:search': {
            const contentAiStoriesToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.searchBuildAiStoriesRef.current({
              buildId: activeBuild.id,
              query: payload?.query,
              limit: payload?.limit,
              cursor: payload?.cursor,
              order: payload?.order,
              difficulty: payload?.difficulty,
              type: payload?.type,
              topicKey: payload?.topicKey,
              storyBy: payload?.storyBy,
              isListening: payload?.isListening,
              userId: payload?.userId,
              hasImage: payload?.hasImage,
              hasQuestions: payload?.hasQuestions,
              token: contentAiStoriesToken
            });
            break;
          }

          case 'content:ai-story': {
            const contentAiStoryToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.getBuildAiStoryRef.current({
              buildId: activeBuild.id,
              storyId: payload?.storyId,
              token: contentAiStoryToken
            });
            break;
          }

          case 'content:word-master:words':
          case 'content:word-master:dictionary':
          case 'content:word-master:korean-definition':
          case 'content:word-master:korean-definition-status':
          case 'content:word-master:telemetry':
          case 'content:word-master:details':
          case 'content:word-master:generate-entry':
          case 'content:word-master:entry-status':
          case 'content:word-master:encounter':
          case 'content:word-master:book':
          case 'content:word-master:quiz':
          case 'content:word-master:quiz-status':
          case 'content:word-master:answer':
          case 'content:word-master:items':
          case 'content:word-master:use-item':
          case 'content:word-master:puzzle-start':
          case 'content:word-master:puzzle-events':
          case 'content:word-master:puzzle-hint': {
            const operation = type.slice('content:word-master:'.length);
            const read = ['words', 'book', 'quiz-status', 'entry-status', 'items', 'dictionary'].includes(operation);
            const token = await ensureBuildApiToken([read ? 'content:read' : 'content:write'], previewAuth);
            response = await requestRefs.requestBuildWordMasterRef.current({
              buildId: activeBuild.id, operation, token,
              payload: { ...payload, mode: runtimeOnly && activeBuild.rewardRuntimeGrant && !appMcpControlsThisTab() ? 'live' : 'preview' }
            });
            if (response?.aiUsagePolicy) onAiUsagePolicyUpdateRef.current?.(response.aiUsagePolicy);
            response = sanitizeBuildAppAiUsagePolicyPayload(response);
            break;
          }

          case 'content:grammarbles:questions': {
            const contentGrammarblesToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response =
              await requestRefs.listBuildGrammarblesQuestionsRef.current({
                buildId: activeBuild.id,
                level: payload?.level,
                limit: payload?.limit,
                cursor: payload?.cursor,
                token: contentGrammarblesToken
              });
            break;
          }

          case 'content:grammarbles:check': {
            const contentGrammarblesCheckToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.checkBuildGrammarblesAnswerRef.current(
              {
                buildId: activeBuild.id,
                questionId: payload?.questionId,
                choiceIndex: payload?.choiceIndex,
                token: contentGrammarblesCheckToken
              }
            );
            break;
          }

          case 'minecraft:write:christmas': {
            if (
              !runtimeOnly ||
              !activeBuild.rewardRuntimeGrant ||
              !previewAuth.userIdRef.current ||
              appMcpControlsThisTab() ||
              captureScratchStore
            ) {
              throw createPreviewBridgeError(
                'Sign in and open the published Twinkle World to join the hunt.',
                'christmas_published_app_required'
              );
            }
            response = await requestRefs.getBuildMinecraftDataRef.current({
              buildId: activeBuild.id,
              resource: 'christmas',
              body: payload || {},
              token: await ensureBuildApiToken(['content:write'], previewAuth),
              runtimeGrant: await landGrantKeeper(activeBuild.rewardRuntimeGrant)
            });
            break;
          }

          case 'minecraft:worlds':
          case 'minecraft:players':
          case 'minecraft:zero':
          case 'minecraft:zero-builds':
          case 'minecraft:people': {
            const minecraftToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            const resource =
              type === 'minecraft:zero-builds'
                ? 'zero/builds'
                : (type.slice('minecraft:'.length) as
                    | 'worlds'
                    | 'players'
                    | 'zero'
                    | 'people');
            response = await requestRefs.getBuildMinecraftDataRef.current({
              buildId: activeBuild.id,
              resource,
              body:
                type === 'minecraft:zero-builds'
                  ? { limit: payload?.limit, kind: payload?.kind }
                  : {},
              token: minecraftToken
            });
            break;
          }

          // Web chat with the players on the server: reads ride content:read.
          case 'minecraft:chat':
          case 'minecraft:chat-history': {
            const minecraftToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.getBuildMinecraftDataRef.current({
              buildId: activeBuild.id,
              resource: type === 'minecraft:chat' ? 'chat' : 'chat/history',
              body:
                type === 'minecraft:chat'
                  ? { since: payload?.since }
                  : {
                      before: payload?.before,
                      limit: payload?.limit,
                      query: payload?.query,
                      includeArchived: payload?.includeArchived
                    },
              token: minecraftToken
            });
            break;
          }

          // Design studio. Reads (and site checks) ride content:read; the
          // owner-only writes ask for content:write. The API decides who may.
          case 'minecraft:designs':
          case 'minecraft:design':
          case 'minecraft:placement-check': {
            const minecraftToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            const resource =
              type === 'minecraft:designs'
                ? 'designs'
                : type === 'minecraft:design'
                  ? 'design'
                  : 'placement/check';
            response = await requestRefs.getBuildMinecraftDataRef.current({
              buildId: activeBuild.id,
              resource,
              body: payload || {},
              token: minecraftToken
            });
            break;
          }

          case 'minecraft:design-save':
          case 'minecraft:design-update':
          case 'minecraft:design-delete':
          case 'minecraft:placement-build':
          case 'minecraft:zero-stop':
          case 'minecraft:zero-undo': {
            const minecraftToken = await ensureBuildApiToken(
              ['content:write'],
              previewAuth
            );
            const writeResources = {
              'minecraft:design-save': 'designs/save',
              'minecraft:design-update': 'designs/update',
              'minecraft:design-delete': 'designs/delete',
              'minecraft:placement-build': 'placement/build',
              'minecraft:zero-stop': 'zero/stop',
              'minecraft:zero-undo': 'zero/undo'
            } as const;
            const resource =
              writeResources[type as keyof typeof writeResources];
            response = await requestRefs.getBuildMinecraftDataRef.current({
              buildId: activeBuild.id,
              resource,
              body: payload || {},
              token: minecraftToken
            });
            break;
          }

          // Account links: always the signed-in viewer's own account.
          case 'minecraft:link': {
            const minecraftToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.getBuildMinecraftDataRef.current({
              buildId: activeBuild.id,
              resource: 'link',
              body: {},
              token: minecraftToken
            });
            break;
          }

          case 'minecraft:link-code':
          case 'minecraft:link-unlink': {
            const minecraftToken = await ensureBuildApiToken(
              ['content:write'],
              previewAuth
            );
            response = await requestRefs.getBuildMinecraftDataRef.current({
              buildId: activeBuild.id,
              resource: type === 'minecraft:link-code' ? 'link/code' : 'link/unlink',
              body: type === 'minecraft:link-code' ? {} : { uuid: payload?.uuid },
              token: minecraftToken
            });
            break;
          }

          // Sending chat and the owner's mute; the API checks who is asking.
          case 'minecraft:chat-send':
          case 'minecraft:chat-mute': {
            const minecraftToken = await ensureBuildApiToken(
              ['content:write'],
              previewAuth
            );
            response = await requestRefs.getBuildMinecraftDataRef.current({
              buildId: activeBuild.id,
              resource: type === 'minecraft:chat-send' ? 'chat/send' : 'chat/mute',
              body:
                type === 'minecraft:chat-send'
                  ? { text: payload?.text }
                  : { userId: payload?.userId, muted: payload?.muted },
              token: minecraftToken
            });
            break;
          }

          // Owner-only role change (People tab); the API checks who is asking.
          case 'minecraft:set-role': {
            const minecraftToken = await ensureBuildApiToken(
              ['content:write'],
              previewAuth
            );
            response = await requestRefs.getBuildMinecraftDataRef.current({
              buildId: activeBuild.id,
              resource: 'people/role',
              body: { uuid: payload?.uuid, role: payload?.role },
              token: minecraftToken
            });
            break;
          }

          case 'content:grammarbles:history': {
            const contentGrammarblesToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.getBuildGrammarblesHistoryRef.current({
              buildId: activeBuild.id,
              level: payload?.level,
              limit: payload?.limit,
              cursor: payload?.cursor,
              token: contentGrammarblesToken
            });
            break;
          }

          case 'content:subject': {
            const contentSubjectToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.getBuildSubjectRef.current({
              buildId: activeBuild.id,
              subjectId: payload?.subjectId,
              token: contentSubjectToken
            });
            break;
          }

          case 'content:write-status': {
            const contentWriteStatusToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.getBuildContentWriteStatusRef.current({
              buildId: activeBuild.id,
              subjectId: payload?.subjectId,
              commentId: payload?.commentId,
              token: contentWriteStatusToken
            });
            break;
          }

          case 'content:subject:create': {
            const contentWriteToken = await ensureBuildApiToken(
              ['content:write'],
              previewAuth
            );
            response = await requestRefs.createBuildContentSubjectRef.current({
              buildId: activeBuild.id,
              title: payload?.title,
              description: payload?.description,
              attachment: payload?.attachment,
              token: contentWriteToken
            });
            break;
          }

          case 'content:subject:edit': {
            const contentWriteToken = await ensureBuildApiToken(
              ['content:write'],
              previewAuth
            );
            response = await requestRefs.editBuildContentSubjectRef.current({
              buildId: activeBuild.id,
              subjectId: payload?.subjectId,
              title: payload?.title,
              description: payload?.description,
              attachment: payload?.attachment,
              token: contentWriteToken
            });
            break;
          }

          case 'content:comment:create': {
            const contentWriteToken = await ensureBuildApiToken(
              ['content:write'],
              previewAuth
            );
            response = await requestRefs.createBuildContentCommentRef.current({
              buildId: activeBuild.id,
              subjectId: payload?.subjectId,
              content: payload?.content,
              attachment: payload?.attachment,
              token: contentWriteToken
            });
            break;
          }

          case 'content:comment:edit': {
            const contentWriteToken = await ensureBuildApiToken(
              ['content:write'],
              previewAuth
            );
            response = await requestRefs.editBuildContentCommentRef.current({
              buildId: activeBuild.id,
              commentId: payload?.commentId,
              content: payload?.content,
              token: contentWriteToken
            });
            break;
          }

          case 'content:subject-comments': {
            const contentCommentsToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.getBuildSubjectCommentsRef.current({
              buildId: activeBuild.id,
              subjectId: payload?.subjectId,
              limit: payload?.limit,
              cursor: payload?.cursor,
              token: contentCommentsToken
            });
            break;
          }

          case 'content:subject-comments:list': {
            const contentCommentsToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.listBuildSubjectCommentsRef.current({
              buildId: activeBuild.id,
              subjectId: payload?.subjectId,
              limit: payload?.limit,
              cursor: payload?.cursor,
              sortBy: payload?.sortBy,
              includeReplies: payload?.includeReplies,
              author: payload?.author,
              authorUserId: payload?.authorUserId,
              replyScope: payload?.replyScope,
              token: contentCommentsToken
            });
            break;
          }

          case 'content:profile-comments': {
            const contentProfileCountToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.getBuildProfileCommentsRef.current({
              buildId: activeBuild.id,
              profileUserId: payload?.profileUserId,
              limit: payload?.limit,
              offset: payload?.offset,
              sortBy: payload?.sortBy,
              includeReplies: payload?.includeReplies,
              range: payload?.range,
              since: payload?.since,
              until: payload?.until,
              token: contentProfileCountToken
            });
            break;
          }

          case 'content:profile-comment-ids': {
            const contentProfileIdsToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response = await requestRefs.getBuildProfileCommentIdsRef.current({
              buildId: activeBuild.id,
              profileUserId: payload?.profileUserId,
              limit: payload?.limit,
              offset: payload?.offset,
              sortBy: payload?.sortBy,
              includeReplies: payload?.includeReplies,
              range: payload?.range,
              since: payload?.since,
              until: payload?.until,
              token: contentProfileIdsToken
            });
            break;
          }

          case 'content:profile-comments-by-ids': {
            const contentProfileByIdsToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response =
              await requestRefs.getBuildProfileCommentsByIdsRef.current({
                buildId: activeBuild.id,
                ids: Array.isArray(payload?.ids) ? payload.ids : [],
                token: contentProfileByIdsToken
              });
            break;
          }

          case 'content:profile-comment-counts': {
            const contentProfileCountsToken = await ensureBuildApiToken(
              ['content:read'],
              previewAuth
            );
            response =
              await requestRefs.getBuildProfileCommentCountsRef.current({
                buildId: activeBuild.id,
                ids: Array.isArray(payload?.ids) ? payload.ids : [],
                token: contentProfileCountsToken
              });
            break;
          }

          case 'shared-db:get-topics': {
            const publicRead = isGuestViewerActive(previewAuth);
            const sharedDbTopicsToken = publicRead
              ? undefined
              : await ensureBuildApiToken(['sharedDb:read'], previewAuth);
            response = await requestRefs.getSharedDbTopicsRef.current({
              buildId: activeBuild.id,
              publicRead,
              token: sharedDbTopicsToken
            });
            break;
          }

          case 'shared-db:create-topic': {
            // a guest never gets this far (F6): no token, no network
            if (isGuestViewerActive(previewAuth)) triggerGuestRestriction(previewAuth);
            const sharedDbCreateTopicToken = await ensureBuildApiToken(
              ['sharedDb:write'],
              previewAuth
            );
            response = await requestRefs.createSharedDbTopicRef.current({
              buildId: activeBuild.id,
              name: payload?.name,
              token: sharedDbCreateTopicToken
            });
            break;
          }

          case 'shared-db:get-entries':
          case 'shared-db:query-entries': {
            const publicRead = isGuestViewerActive(previewAuth);
            const sharedDbEntriesToken = publicRead
              ? undefined
              : await ensureBuildApiToken(['sharedDb:read'], previewAuth);
            response = await requestRefs.getSharedDbEntriesRef.current({
              buildId: activeBuild.id,
              topicName: payload?.topicName,
              query: payload?.query,
              topicId: payload?.topicId,
              limit: payload?.limit,
              pageSize: payload?.pageSize,
              cursor: payload?.cursor,
              order: payload?.order || payload?.sort || payload?.direction,
              publicRead,
              token: sharedDbEntriesToken
            });
            break;
          }

          case 'shared-db:get-entries-by-ids': {
            const publicRead = isGuestViewerActive(previewAuth);
            const sharedDbEntriesByIdsToken = publicRead
              ? undefined
              : await ensureBuildApiToken(['sharedDb:read'], previewAuth);
            response = await requestRefs.getSharedDbEntriesByIdsRef.current({
              buildId: activeBuild.id,
              entryIds: Array.isArray(payload?.entryIds)
                ? payload.entryIds
                : [],
              publicRead,
              token: sharedDbEntriesByIdsToken
            });
            break;
          }

          case 'shared-db:add-entry': {
            // A subjectRef add is get-or-create: it may return an existing
            // (possibly another user's) canonical entry, which is a read. Only
            // then request read scope too — a plain append stays write-only.
            const sharedDbAddEntryScopes =
              payload?.subjectRef != null
                ? ['sharedDb:write', 'sharedDb:read']
                : ['sharedDb:write'];
            const sharedDbAddEntryToken = await ensureBuildApiToken(
              sharedDbAddEntryScopes,
              previewAuth
            );
            response = await requestRefs.addSharedDbEntryRef.current({
              buildId: activeBuild.id,
              topicName: payload?.topicName,
              topicId: payload?.topicId,
              data: payload?.data,
              notify: payload?.notify,
              subjectRef: payload?.subjectRef,
              token: sharedDbAddEntryToken
            });
            break;
          }

          case 'shared-db:add-entries': {
            const sharedDbAddEntriesToken = await ensureBuildApiToken(
              ['sharedDb:write'],
              previewAuth
            );
            response = await requestRefs.addSharedDbEntriesRef.current({
              buildId: activeBuild.id,
              topicName: payload?.topicName,
              topicId: payload?.topicId,
              items: Array.isArray(payload?.items) ? payload.items : [],
              token: sharedDbAddEntriesToken
            });
            break;
          }

          case 'shared-db:update-entry': {
            const sharedDbUpdateEntryToken = await ensureBuildApiToken(
              ['sharedDb:write'],
              previewAuth
            );
            response = await requestRefs.updateSharedDbEntryRef.current({
              buildId: activeBuild.id,
              entryId: payload?.entryId,
              data: payload?.data,
              notify: payload?.notify,
              token: sharedDbUpdateEntryToken
            });
            break;
          }

          case 'shared-db:delete-entry': {
            const sharedDbDeleteEntryToken = await ensureBuildApiToken(
              ['sharedDb:write'],
              previewAuth
            );
            response = await requestRefs.deleteSharedDbEntryRef.current({
              buildId: activeBuild.id,
              entryId: payload?.entryId,
              token: sharedDbDeleteEntryToken
            });
            break;
          }

          case 'shared-db:delete-entries': {
            const sharedDbDeleteEntriesToken = await ensureBuildApiToken(
              ['sharedDb:write'],
              previewAuth
            );
            response = await requestRefs.deleteSharedDbEntriesRef.current({
              buildId: activeBuild.id,
              entryIds: Array.isArray(payload?.entryIds)
                ? payload.entryIds
                : [],
              token: sharedDbDeleteEntriesToken
            });
            break;
          }

          case 'shared-db:claim-entry': {
            const sharedDbClaimEntryToken = await ensureBuildApiToken(
              ['sharedDb:write'],
              previewAuth
            );
            response = await requestRefs.claimSharedDbEntryRef.current({
              buildId: activeBuild.id,
              entryId: payload?.entryId,
              token: sharedDbClaimEntryToken
            });
            break;
          }

          case 'shared-db:kv-get': {
            const sharedDbKvGetToken = await ensureBuildApiToken(
              ['sharedDb:read'],
              previewAuth
            );
            response = await requestRefs.getSharedDbKvItemRef.current({
              buildId: activeBuild.id,
              namespace: payload?.namespace,
              key: payload?.key,
              token: sharedDbKvGetToken
            });
            break;
          }

          case 'shared-db:kv-list': {
            const sharedDbKvListToken = await ensureBuildApiToken(
              ['sharedDb:read'],
              previewAuth
            );
            response = await requestRefs.listSharedDbKvItemsRef.current({
              buildId: activeBuild.id,
              namespace: payload?.namespace,
              limit: payload?.limit,
              cursor: payload?.cursor,
              since: payload?.since,
              token: sharedDbKvListToken
            });
            break;
          }

          case 'shared-db:kv-set': {
            const sharedDbKvSetToken = await ensureBuildApiToken(
              ['sharedDb:write'],
              previewAuth
            );
            response = await requestRefs.setSharedDbKvItemsRef.current({
              buildId: activeBuild.id,
              namespace: payload?.namespace,
              items: payload?.items,
              token: sharedDbKvSetToken
            });
            break;
          }

          case 'shared-db:kv-delete': {
            const sharedDbKvDeleteToken = await ensureBuildApiToken(
              ['sharedDb:write'],
              previewAuth
            );
            response = await requestRefs.deleteSharedDbKvItemRef.current({
              buildId: activeBuild.id,
              namespace: payload?.namespace,
              key: payload?.key,
              token: sharedDbKvDeleteToken
            });
            break;
          }

          case 'leaderboards:get': {
            const viewer = getViewerInfo(previewAuth);
            response = await requestRefs.getBuildLeaderboardRef.current({
              buildId: activeBuild.id,
              boardKey: payload?.boardKey,
              limit: payload?.limit,
              cursor: payload?.cursor,
              guestSessionId: viewer.isGuest ? viewer.id : null
            });
            break;
          }

          case 'leaderboards:submit': {
            const viewer = getViewerInfo(previewAuth);
            if (guestLeaderboardsReadOnly && viewer.isGuest) {
              triggerGuestRestriction(previewAuth);
            }
            response = await requestRefs.submitBuildLeaderboardScoreRef.current(
              {
                buildId: activeBuild.id,
                boardKey: payload?.boardKey,
                score: payload?.score,
                displayName: payload?.displayName,
                meta: payload?.meta,
                guestSessionId: viewer.isGuest ? viewer.id : null
              }
            );
            break;
          }

          case 'chat:list-rooms': {
            const chatReadToken = await ensureBuildApiToken(
              ['chat:read'],
              previewAuth
            );
            response = await requestRefs.listBuildChatRoomsRef.current({
              buildId: activeBuild.id,
              token: chatReadToken
            });
            break;
          }

          case 'chat:create-room': {
            const chatWriteToken = await ensureBuildApiToken(
              ['chat:write'],
              previewAuth
            );
            response = await requestRefs.createBuildChatRoomRef.current({
              buildId: activeBuild.id,
              roomKey: payload?.roomKey,
              name: payload?.name,
              members: Array.isArray(payload?.members)
                ? payload.members
                : undefined,
              token: chatWriteToken
            });
            break;
          }

          case 'chat:get-room': {
            const chatReadToken = await ensureBuildApiToken(
              ['chat:read'],
              previewAuth
            );
            response = await requestRefs.postBuildChatRoomActionRef.current({
              buildId: activeBuild.id,
              action: 'get',
              roomKey: payload?.roomKey,
              token: chatReadToken
            });
            break;
          }

          case 'chat:add-members':
          case 'chat:remove-members':
          case 'chat:leave-room': {
            const chatWriteToken = await ensureBuildApiToken(
              ['chat:write'],
              previewAuth
            );
            response = await requestRefs.postBuildChatRoomActionRef.current({
              buildId: activeBuild.id,
              action:
                type === 'chat:add-members'
                  ? 'members/add'
                  : type === 'chat:remove-members'
                    ? 'members/remove'
                    : 'leave',
              roomKey: payload?.roomKey,
              userIds:
                type === 'chat:leave-room' ? undefined : payload?.userIds,
              token: chatWriteToken
            });
            break;
          }

          case 'chat:list-messages': {
            const chatReadToken = await ensureBuildApiToken(
              ['chat:read'],
              previewAuth
            );
            response = await requestRefs.listBuildChatMessagesRef.current({
              buildId: activeBuild.id,
              roomKey: payload?.roomKey,
              cursor: payload?.cursor,
              limit: payload?.limit,
              token: chatReadToken
            });
            break;
          }

          case 'chat:send-message': {
            const chatWriteToken = await ensureBuildApiToken(
              ['chat:write'],
              previewAuth
            );
            response = await requestRefs.sendBuildChatMessageRef.current({
              buildId: activeBuild.id,
              roomKey: payload?.roomKey,
              roomName: payload?.roomName,
              text: payload?.text,
              metadata: payload?.metadata,
              clientMessageId: payload?.clientMessageId,
              token: chatWriteToken
            });
            if (runtimeOnly && !isInstanceRef.current &&
                isOfficialTwinkleWorldBuild(activeBuild, { adminUserId: ADMIN_USER_ID })) {
              rememberGameMessage(pendingFrames.current, response, {
                viewer: Number(previewAuth.userIdRef.current),
                nonce: previewMessageNonce
              });
            }
            break;
          }

          case 'chat:delete-message': {
            const chatWriteToken = await ensureBuildApiToken(
              ['chat:write'],
              previewAuth
            );
            response =
              await requestRefs.deleteBuildRuntimeChatMessageRef.current({
                buildId: activeBuild.id,
                messageId: payload?.messageId,
                token: chatWriteToken
              });
            break;
          }

          // Twinkle.chat.reportMessage / Twinkle.minecraft.reportChat /
          // Twinkle.sharedDb.reportEntry: opens the website's report window and answers at once. Only the
          // member's own press on Send there files the report, and the app is
          // never told whether one was sent.
          case 'chat:report-message':
          case 'shared-db:report-entry': {
            const target = parseAppChatReportTarget(
              payload,
              type === 'shared-db:report-entry'
            );
            // Only from the member's own tap, never during a capture or while
            // an AI helper drives the app, and never over another window.
            if (
              !previewHostVisibleRef.current ||
              captureScratchStore ||
              appMcpControlsThisTab() ||
              modalStack.getOpenCount() > 0 ||
              navigator.userActivation?.isActive === false
            ) {
              response = { opened: false };
              break;
            }
            if (isGuestViewerActive(previewAuth)) {
              triggerGuestRestriction(previewAuth, {
                message: `Sign in to report a ${
                  target.source === 'entry' ? target.kind : 'message'
                }`
              });
            }
            const screenshot = checkedAppReportScreenshot(payload?.screenshot);
            response = {
              opened: Boolean(
                requestAppChatReportRef?.current?.({
                  noun: target.source === 'entry' ? target.kind : 'message',
                  username: String(payload?.username || '').slice(0, 40),
                  text: String(payload?.text || '').slice(0, 300),
                  screenshot,
                  send: ({ reason, note, includeScreenshot }) =>
                    sendAppItemReport({
                      target,
                      reason,
                      note,
                      screenshot: includeScreenshot ? screenshot : undefined
                    })
                })
              )
            };
            break;
          }

          case 'chat:subscribe': {
            const chatReadToken = await ensureBuildApiToken(
              ['chat:read'],
              previewAuth
            );
            const roomKey = normalizeBuildRuntimeChatRoomKey(payload?.roomKey);
            const subscriptionKey = getBuildRuntimeChatSubscriptionKey(
              activeBuild.id,
              roomKey
            );
            const frames =
              chatSubscriptions.get(subscriptionKey) || new Set<Window>();
            const wasEmpty = frames.size === 0;
            frames.add(sourceWindow);
            chatSubscriptions.set(subscriptionKey, frames);
            if (wasEmpty) {
              subscribeBuildRuntimeChatRoom(
                activeBuild.id,
                roomKey,
                chatReadToken
              );
            }
            response = { success: true };
            break;
          }

          case 'chat:unsubscribe': {
            const roomKey = normalizeBuildRuntimeChatRoomKey(payload?.roomKey);
            const subscriptionKey = getBuildRuntimeChatSubscriptionKey(
              activeBuild.id,
              roomKey
            );
            const frames = chatSubscriptions.get(subscriptionKey);
            frames?.delete(sourceWindow);
            if (!frames?.size) {
              chatSubscriptions.delete(subscriptionKey);
              unsubscribeBuildRuntimeChatRoom(activeBuild.id, roomKey);
            }
            response = { success: true };
            break;
          }

          case 'world:join': {
            const viewer = getViewerInfo(previewAuth);
            const watchVisit = isSocialAvailable() && viewer.isLoggedIn
              ? socialWalkupStore.get(activeBuild.id).visit
              : null;
            if (viewer.isLoggedIn && !captureScratchStore) {
              await waitForSocketAuthReady(Number(viewer.id || 0));
            }
            // Twinkle.land: only the published app's grant earns credit.
            const joinLandGrant =
              payload?.land &&
              runtimeOnly &&
              activeBuild.rewardRuntimeGrant &&
              !appMcpControlsThisTab()
                ? await landGrantKeeper(activeBuild.rewardRuntimeGrant)
                : null;
            const joinLand = worldJoinLand(
              payload,
              joinLandGrant,
              viewer.isLoggedIn ? null : landGuestTokens.get(activeBuild.id)
            );
            response = await emitBuildRuntimeWorldRequest(
              'build_app_world_join',
              {
                buildId: activeBuild.id,
                worldKey: payload?.worldKey,
                roomKey: payload?.roomKey,
                instanceId: payload?.instanceId,
                presence: payload?.presence,
                player: {
                  ...(payload?.player || {}),
                  name: payload?.player?.name || viewer.username,
                  profilePicUrl: viewer.isLoggedIn
                    ? viewer.profilePicUrl
                    : payload?.player?.profilePicUrl
                },
                guestSessionId: viewer.isGuest ? viewer.id : null,
                ...(joinLand ? { land: joinLand } : {})
              }
            );
            trackWorldSession({
              response,
              sourceWindow,
              buildId: activeBuild.id,
              watchVisit: watchVisit && Number(viewer.id) === Number(previewAuth.userIdRef.current)
                ? watchVisit
                : undefined
            });
            if (response?.land?.guest) landGuestTokens.set(activeBuild.id, response.land.guest);
            response = stripLandGuestToken(response);
            break;
          }

          case 'presence:site:get': {
            if (
              !isOfficialTwinkleWorldBuild(activeBuild, {
                adminUserId: ADMIN_USER_ID
              })
            ) {
              throw createPreviewBridgeError(
                'Site presence is only available to official Twinkle World builds.',
                'site_presence_unavailable'
              );
            }
            response = readCurrentSitePresence();
            break;
          }

          case 'presence:site:subscribe': {
            if (
              !isOfficialTwinkleWorldBuild(activeBuild, {
                adminUserId: ADMIN_USER_ID
              })
            ) {
              throw createPreviewBridgeError(
                'Site presence is only available to official Twinkle World builds.',
                'site_presence_unavailable'
              );
            }
            sitePresenceSubscribers.add(sourceWindow);
            ensureSitePresenceFeedAttached();
            const snapshot = readCurrentSitePresence();
            sitePresenceLastSignature = sitePresenceSignature(snapshot.members);
            sitePresenceLastPushAt = Date.now();
            response = {
              subscribed: true,
              ...snapshot
            };
            break;
          }

          case 'presence:site:unsubscribe': {
            unsubscribeSitePresenceWindow(sourceWindow);
            response = { subscribed: false };
            break;
          }

          case 'world:general-chat:subscribe': {
            if (
              !isOfficialTwinkleWorldBuild(activeBuild, {
                adminUserId: ADMIN_USER_ID
              }) ||
              isInstanceRef.current
            ) {
              throw createPreviewBridgeError(
                'General Chat is only available to official Twinkle World builds.',
                'general_chat_unavailable'
              );
            }
            generalChatSubscribers.add(sourceWindow);
            ensureGeneralChatFeedAttached();
            const metadata = await ensureGeneralChatMetadataLoaded();
            response = {
              subscribed: true,
              channelId: GENERAL_CHAT_ID,
              tabs: buildCurrentGeneralChatTabs(metadata)
            };
            break;
          }

          case 'world:general-chat:unsubscribe': {
            unsubscribeGeneralChatWindow(sourceWindow);
            response = { subscribed: false };
            break;
          }

          case 'world:general-chat:history': {
            if (
              !isOfficialTwinkleWorldBuild(activeBuild, {
                adminUserId: ADMIN_USER_ID
              }) ||
              isInstanceRef.current
            ) {
              throw createPreviewBridgeError(
                'General Chat is only available to official Twinkle World builds.',
                'general_chat_unavailable'
              );
            }
            const rawSubchannelId =
              payload?.subchannelId === undefined || payload?.subchannelId === null
                ? 0
                : Number(payload.subchannelId);
            if (!Number.isSafeInteger(rawSubchannelId) || rawSubchannelId < 0) {
              throw createPreviewBridgeError(
                'Invalid General Chat subchannel.',
                'INVALID_SUBCHANNEL'
              );
            }
            const viewerUserId = Number(previewAuth.userIdRef.current || 0);
            if (!viewerUserId) {
              response = {
                subchannelId: rawSubchannelId,
                messages: [],
                hasMore: false
              };
              break;
            }
            const metadata = await ensureGeneralChatMetadataLoaded();
            if (!isValidGeneralChatSubchannelId(rawSubchannelId, metadata)) {
              throw createPreviewBridgeError(
                'Unknown General Chat subchannel.',
                'INVALID_SUBCHANNEL'
              );
            }
            const beforeId =
              payload?.beforeId !== undefined && payload?.beforeId !== null
                ? Number(payload.beforeId)
                : 0;
            if (beforeId !== 0 && (!Number.isSafeInteger(beforeId) || beforeId < 0)) {
              throw createPreviewBridgeError(
                'Invalid beforeId.',
                'INVALID_BEFORE_ID'
              );
            }
            let rawMessages: Record<string, any>[] = [];
            let hasMore = false;
            if (beforeId > 0) {
              if (typeof loadMoreChatMessagesRef.current !== 'function') {
                throw createPreviewBridgeError(
                  'General Chat is unavailable on this host.',
                  'general_chat_unavailable'
                );
              }
              const moreData = await loadMoreChatMessagesRef.current({
                userId: viewerUserId,
                messageId: beforeId,
                channelId: GENERAL_CHAT_ID,
                ...(rawSubchannelId > 0 ? { subchannelId: rawSubchannelId } : {})
              });
              const ids = Array.isArray(moreData?.messageIds)
                ? [...moreData.messageIds]
                : [];
              if (ids.length === 21) {
                ids.pop();
                hasMore = true;
              }
              const msgObj = moreData?.messagesObj || {};
              rawMessages = ids
                .map((id: number) => msgObj[id])
                .filter(Boolean);
            } else if (rawSubchannelId === 0) {
              if (typeof loadChatChannelRef.current !== 'function') {
                throw createPreviewBridgeError(
                  'General Chat is unavailable on this host.',
                  'general_chat_unavailable'
                );
              }
              const channelData = await loadChatChannelRef.current({
                channelId: GENERAL_CHAT_ID,
                skipUpdateChannelId: true,
                hydrateMessages: true,
                compactGeneralTopics: true
              });
              if (channelData?.channel) {
                generalChatFeedStore.setChannelMetadata(channelData.channel);
              }
              const list = Array.isArray(channelData?.messages)
                ? [...channelData.messages]
                : [];
              if (list.length === 21) {
                list.pop();
                hasMore = true;
              }
              rawMessages = list;
            } else {
              if (typeof loadSubchannelRef.current !== 'function') {
                throw createPreviewBridgeError(
                  'General Chat is unavailable on this host.',
                  'general_chat_unavailable'
                );
              }
              const subData = await loadSubchannelRef.current({
                channelId: GENERAL_CHAT_ID,
                subchannelId: rawSubchannelId,
                hydrateMessages: true
              });
              const ids = Array.isArray(subData?.messageIds)
                ? [...subData.messageIds]
                : [];
              hasMore = Boolean(subData?.loadMoreButtonShown);
              if (ids.length === 21) {
                ids.pop();
                hasMore = true;
              }
              const msgObj = subData?.messagesObj || {};
              rawMessages =
                ids.length > 0
                  ? ids.map((id: number) => msgObj[id]).filter(Boolean)
                  : Object.values<Record<string, any>>(msgObj).sort(
                      (a, b) => Number(b?.id || 0) - Number(a?.id || 0)
                    );
            }
            const messages = normalizeGeneralChatMessages(rawMessages, {
              myId: viewerUserId,
              isAdmin: isAdminRef.current,
              blockedIds: getViewerBlockedIds(),
              assetOrigin: cloudFrontURL
            });
            response = {
              subchannelId: rawSubchannelId,
              messages,
              hasMore
            };
            break;
          }

          case 'world:player-chat:join':
          case 'world:player-chat:list':
          case 'world:player-chat:send': {
            const viewer = Number(previewAuth.userIdRef.current);
            if (!viewer) triggerGuestRestriction(previewAuth);
            // Member chat isn't open to them yet. The game joins by itself as
            // it starts, so only their own message says where chat opens.
            if (chatLockedRef.current) {
              if (type === 'world:player-chat:send') showChatLocked();
              throw new Error('Player Chat is unavailable.');
            }
            response = await requestPlayerRoom({
              type, payload, viewer, nonce: previewMessageNonce, socket,
              actions: playerActions.current,
              getToken: (scope) => ensureBuildApiToken([scope], previewAuth),
              active: () => runtimeOnlyRef.current === true &&
                previewHostVisibleRef.current && !appMcpControlsThisTab() &&
                !isInstanceRef.current && !isChatBannedRef.current &&
                previewAuth.buildRef.current?.id === WORLD_ORIGIN_BUILD_ID &&
                viewer === Number(previewAuth.userIdRef.current) &&
                previewFrameMetaRef.current[sourceFrame]?.messageNonce === previewMessageNonce,
              watch: (room) => playerSubscribers.set(sourceWindow, room),
              getBlocked: getViewerBlockedIds,
              pending: pendingFrames.current
            });
            break;
          }

          case 'world:player-chat:unsubscribe': {
            playerSubscribers.delete(sourceWindow);
            response = { subscribed: false };
            break;
          }

          case 'world:player-chat:frame':
          case 'world:general-chat:frame': {
            // Only a confirmed send from this exact frame can attach a photo.
            // Never derive the message ID from the latest message or feed.
            const { messageId, image } = payload || {};
            const pending = pendingFrames.current.get(messageId);
            if (
              !pending ||
              (type === 'world:player-chat:frame') !== Boolean(pending.player) ||
              (pending.player && (payload.world !== pending.player.world ||
                activeBuildId !== WORLD_ORIGIN_BUILD_ID || !runtimeOnly ||
                appMcpControlsThisTab())) ||
              !isOfficialTwinkleWorldBuild(activeBuild, { adminUserId: ADMIN_USER_ID }) ||
              isInstanceRef.current ||
              isChatBannedRef.current ||
              pending.viewer !== Number(previewAuth.userIdRef.current) ||
              pending.nonce !== previewMessageNonce ||
              pending.expiry < Date.now() ||
              typeof image !== 'string' ||
              !image.startsWith('data:image/jpeg;base64,') ||
              image.length > 23 + 128 * 1024
            ) {
              response = { attached: false };
              break;
            }
            pendingFrames.current.delete(messageId);
            response = { attached: false };
            const pixels = pending.skipRepeats ? await readTinyView(image) : null;
            const view = pixels && {
              pixels, viewer: pending.viewer,
              landmarkId: pending.player?.landmarkId || '', at: Date.now()
            };
            const previousView = lastGameView.current;
            if (view && isRepeatedView(previousView, view)) break;
            // Taken before the upload, so a quick second line is a repeat too.
            if (view) lastGameView.current = view;
            try {
              const token = await ensureBuildApiToken(['chat:write'], previewAuth);
              if (!token || pending.viewer !== Number(previewAuth.userIdRef.current) ||
                  previewFrameMetaRef.current[sourceFrame]?.messageNonce !== pending.nonce) break;
              if (pending.expiry < Date.now()) break;
              const saved = await frameActions.current.uploadFrame(
                messageId, image, token, pending.player
              );
              if (matchesFrameReceipt(pending, saved, messageId) &&
                  pending.viewer === Number(previewAuth.userIdRef.current) &&
                  previewFrameMetaRef.current[sourceFrame]?.messageNonce === pending.nonce) {
                frameActions.current.showFrame(saved);
                response = { attached: true };
              }
            } catch {
              // Text is already delivered. Do not retry or expose image data in errors.
            } finally {
              if (view && !response.attached && lastGameView.current === view)
                lastGameView.current = previousView;
            }
            break;
          }

          case 'world:general-chat:send': {
            if (
              !isOfficialTwinkleWorldBuild(activeBuild, {
                adminUserId: ADMIN_USER_ID
              }) ||
              isInstanceRef.current
            ) {
              throw createPreviewBridgeError(
                'General Chat is only available to official Twinkle World builds.',
                'general_chat_unavailable'
              );
            }
            const viewerUserId = Number(previewAuth.userIdRef.current || 0);
            if (!viewerUserId) {
              triggerGuestRestriction(previewAuth);
              throw createPreviewBridgeError(
                'Sign in to send General Chat messages.',
                'auth_required'
              );
            }
            if (isChatBannedRef.current) {
              throw createPreviewBridgeError(
                'You are currently restricted from sending chat messages.',
                'chat_banned'
              );
            }
            const rawSubchannelId =
              payload?.subchannelId === undefined || payload?.subchannelId === null
                ? 0
                : Number(payload.subchannelId);
            if (!Number.isSafeInteger(rawSubchannelId) || rawSubchannelId < 0) {
              throw createPreviewBridgeError(
                'Invalid General Chat subchannel.',
                'INVALID_SUBCHANNEL'
              );
            }
            const metadata = await ensureGeneralChatMetadataLoaded();
            if (!isValidGeneralChatSubchannelId(rawSubchannelId, metadata)) {
              throw createPreviewBridgeError(
                'Unknown General Chat subchannel.',
                'INVALID_SUBCHANNEL'
              );
            }
            if (
              rawSubchannelId > 0 &&
              metadata?.subchannelObj?.[rawSubchannelId]?.isRestricted &&
              !isAdminRef.current
            ) {
              throw createPreviewBridgeError(
                'This channel is read-only for members.',
                'SUBCHANNEL_RESTRICTED'
              );
            }
            const content =
              typeof payload?.content === 'string'
                ? payload.content.trim()
                : '';
            if (!content) {
              throw createPreviewBridgeError(
                'Message content cannot be empty.',
                'EMPTY_MESSAGE'
              );
            }
            const lengthError = getChatMessageLengthError(content);
            if (lengthError) {
              throw createPreviewBridgeError(lengthError, 'MESSAGE_TOO_LONG');
            }
            const rawTargetId =
              payload?.targetMessageId !== undefined &&
              payload?.targetMessageId !== null
                ? Number(payload.targetMessageId)
                : 0;
            if (
              rawTargetId !== 0 &&
              (!Number.isSafeInteger(rawTargetId) || rawTargetId < 0)
            ) {
              throw createPreviewBridgeError(
                'Invalid targetMessageId.',
                'INVALID_TARGET_MESSAGE'
              );
            }
            if (typeof saveChatMessageRef.current !== 'function') {
              throw createPreviewBridgeError(
                'General Chat is unavailable on this host.',
                'general_chat_unavailable'
              );
            }
            const worldOrigin = buildWorldOrigin({
              buildId: WORLD_ORIGIN_BUILD_ID,
              landmarkId: payload?.landmarkId,
              landmarkLabel: payload?.landmarkLabel
            });
            const saved = await saveChatMessageRef.current({
              message: {
                userId: viewerUserId,
                content,
                channelId: GENERAL_CHAT_ID,
                ...(rawSubchannelId > 0
                  ? { subchannelId: rawSubchannelId }
                  : {}),
                settings: { worldOrigin }
              },
              ...(rawTargetId > 0 ? { targetMessageId: rawTargetId } : {})
            });
            const messageId = Number(saved?.messageId || 0);
            if (messageId > 0) {
              if (payload?.withFrame === true) {
                rememberFrame(pendingFrames.current, messageId, {
                  viewer: viewerUserId,
                  nonce: previewMessageNonce,
                  channelId: GENERAL_CHAT_ID,
                  subchannelId: rawSubchannelId
                });
              }
              relayChatMessage({
                socket,
                messageId,
                channelId: GENERAL_CHAT_ID
              });
            }
            response = {
              messageId,
              timeStamp: Number(saved?.timeStamp || Math.floor(Date.now() / 1000))
            };
            break;
          }

          case 'world:land-offers':
          case 'world:open-dms':
          case 'world:send-dm': {
            if (
              !isOfficialTwinkleWorldBuild(activeBuild, {
                adminUserId: ADMIN_USER_ID
              }) ||
              isInstanceRef.current
            ) {
              throw createPreviewBridgeError(
                'Direct messaging from 3D World is only available to official Twinkle World builds.',
                'world_social_unavailable'
              );
            }
            const viewerUserId = Number(previewAuth.userIdRef.current || 0);
            if (!viewerUserId) {
              triggerGuestRestriction(previewAuth);
              throw createPreviewBridgeError(
                'Sign in to send direct messages.',
                'auth_required'
              );
            }
            if (type === 'world:land-offers') {
              if (!runtimeOnly || !activeBuild.rewardRuntimeGrant || !openLandTradeRef?.current || appMcpControlsThisTab()) {
                throw createPreviewBridgeError('Open the published game on Twinkle to make offers.', 'land_trade_unavailable');
              }
              const keys = payload?.keys;
              if (!Array.isArray(keys) || !keys.length || keys.length > 100 || keys.some((k:unknown) => typeof k !== 'string' || k.length > 128)) {
                throw createPreviewBridgeError('Select 1 to 100 plots.', 'invalid_land_selection');
              }
              const release = reserveCoinBox(String(activeBuild.id));
              releasePointerLockSafely();
              openLandTradeRef.current({ viewerId:viewerUserId, keys, release });
              response = { opened:true };
              break;
            }
            const worldOrigin = buildWorldOrigin({
              buildId: WORLD_ORIGIN_BUILD_ID,
              landmarkId: payload?.landmarkId,
              landmarkLabel: payload?.landmarkLabel
            });

            const assertViewer = () => {
              if (Number(previewAuth.userIdRef.current) !== viewerUserId || isChatBannedRef.current)
                throw createPreviewBridgeError('Messaging unavailable.', 'world_social_unavailable');
            };
            const send = async (recipientId: number, text: string) => {
              assertViewer();
              if (isChatBannedRef.current) {
                throw createPreviewBridgeError(
                  'You are currently restricted from sending chat messages.',
                  'chat_banned'
                );
              }
              const memberId = Number(recipientId);
              if (
                !Number.isSafeInteger(memberId) ||
                memberId <= 0 ||
                memberId === viewerUserId
              ) {
                throw createPreviewBridgeError(
                  'Invalid recipient memberId.',
                  'INVALID_RECIPIENT'
                );
              }
              const content =
                typeof text === 'string'
                  ? text.trim()
                  : '';
              if (!content) {
                throw createPreviewBridgeError(
                  'Message content cannot be empty.',
                  'EMPTY_MESSAGE'
                );
              }
              const lengthError = getChatMessageLengthError(content);
              if (lengthError) {
                throw createPreviewBridgeError(lengthError, 'MESSAGE_TOO_LONG');
              }
              if (
                typeof loadDMChannelRef.current !== 'function' ||
                typeof saveChatMessageRef.current !== 'function' ||
                typeof startNewDMChannelRef.current !== 'function'
              ) {
                throw createPreviewBridgeError(
                  'Direct messaging is unavailable on this host.',
                  'world_social_unavailable'
                );
              }
              const sendIntoExistingDm = async (
                existingChannelId: number,
                existingPathId: number
              ) => {
                assertViewer();
                const saved = await saveChatMessageRef.current!({
                  message: {
                    userId: viewerUserId,
                    content,
                    channelId: existingChannelId,
                    settings: { worldOrigin }
                  }
                });
                const messageId = Number(saved?.messageId || 0);
                if (!messageId) throw new Error('Message was not saved.');
                if (messageId > 0) {
                  relayChatMessage({
                    socket,
                    messageId,
                    channelId: existingChannelId
                  });
                }
                return {
                  ok: true,
                  channelId: existingChannelId,
                  pathId:
                    existingPathId ||
                    existingChannelId + Number(CHAT_ID_BASE_NUMBER),
                  messageId,
                  timeStamp: Number(
                    saved?.timeStamp || Math.floor(Date.now() / 1000)
                  )
                };
              };
              const dmCheck = await loadDMChannelRef.current({
                recipient: { id: memberId }
              });
              const existingChannelId = Number(dmCheck?.channelId || 0);
              if (existingChannelId > 0) {
                return sendIntoExistingDm(
                  existingChannelId,
                  Number(dmCheck?.pathId || 0)
                );
              }
              assertViewer();
              const created = await startNewDMChannelRef.current!({
                content,
                userId: viewerUserId,
                recipientId: memberId,
                settings: { worldOrigin }
              });
              if (created?.alreadyExists) {
                const retryCheck = await loadDMChannelRef.current({
                  recipient: { id: memberId }
                });
                const retryChannelId = Number(retryCheck?.channelId || 0);
                if (retryChannelId > 0) {
                  return sendIntoExistingDm(
                    retryChannelId,
                    Number(retryCheck?.pathId || 0)
                  );
                }
                throw createPreviewBridgeError(
                  'Could not resolve existing DM channel.',
                  'DM_CHANNEL_CONFLICT'
                );
              }
              const newChannelId = Number(
                created?.channel?.id || created?.message?.channelId || 0
              );
              const newPathId = Number(
                created?.pathId ||
                  (newChannelId
                    ? newChannelId + Number(CHAT_ID_BASE_NUMBER)
                    : 0)
              );
              if (!newChannelId || !created?.message?.id) throw new Error('Message was not saved.');
              if (newChannelId > 0) {
                socket.emit('join_chat_group', newChannelId);
                socket.emit('send_bi_chat_invitation', {
                  userId: memberId,
                  members: created?.channel?.members || [],
                  pathId: newPathId,
                  message: created?.message
                });
              }
              return {
                ok: true,
                channelId: newChannelId,
                pathId: newPathId,
                messageId: Number(created?.message?.id || 0),
                timeStamp: Number(
                  created?.message?.timeStamp || Math.floor(Date.now() / 1000)
                )
              };
            };
            if (type === 'world:open-dms') {
              if (!openWorldInboxRef?.current) throw createPreviewBridgeError(
                'Open DMs on Twinkle.', 'world_social_unavailable'
              );
              releasePointerLockSafely();
              openWorldInboxRef.current({ viewerId: viewerUserId, send });
              // The frame gets no partner, history, draft or send events.
              response = { opened: true };
            } else {
              response = await send(payload?.memberId, payload?.content);
            }
            break;
          }

          case 'world:start-trade': {
            if (
              !isOfficialTwinkleWorldBuild(activeBuild, {
                adminUserId: ADMIN_USER_ID
              }) ||
              isInstanceRef.current
            ) {
              throw createPreviewBridgeError(
                'Trading from 3D World is only available to official Twinkle World builds.',
                'world_social_unavailable'
              );
            }
            const viewerUserId = Number(previewAuth.userIdRef.current || 0);
            if (!viewerUserId) {
              triggerGuestRestriction(previewAuth);
              throw createPreviewBridgeError(
                'Sign in to trade with members.',
                'auth_required'
              );
            }
            const memberId = Number(payload?.memberId || 0);
            if (
              !Number.isSafeInteger(memberId) ||
              memberId <= 0 ||
              memberId === viewerUserId
            ) {
              throw createPreviewBridgeError(
                'Invalid trade partner memberId.',
                'INVALID_RECIPIENT'
              );
            }
            const partnerUsername =
              typeof payload?.username === 'string'
                ? payload.username.trim()
                : '';
            if (!partnerUsername) {
              throw createPreviewBridgeError(
                'Trade partner username is required.',
                'INVALID_RECIPIENT'
              );
            }
            if (
              typeof loadDMChannelRef.current !== 'function' ||
              typeof requestWorldTradeRef?.current !== 'function'
            ) {
              throw createPreviewBridgeError(
                'Trading is unavailable on this host.',
                'world_trade_unavailable'
              );
            }
            const dmCheck = await loadDMChannelRef.current({
              recipient: { id: memberId }
            });
            response = await requestWorldTradeRef.current({
              memberId,
              username: partnerUsername,
              channelId: Number(dmCheck?.channelId || 0),
              pathId: Number(dmCheck?.pathId || 0),
              landmarkId: sanitizeWorldLandmarkId(payload?.landmarkId),
              landmarkLabel: sanitizeWorldLandmarkLabel(payload?.landmarkLabel)
            });
            break;
          }

          case 'world:open-surface': {
            if (
              !isOfficialTwinkleWorldBuild(activeBuild, {
                adminUserId: ADMIN_USER_ID
              }) ||
              isInstanceRef.current
            ) {
              throw createPreviewBridgeError(
                'Surface navigation is only available to official Twinkle World builds.',
                'world_surface_nav_unavailable'
              );
            }
            const resolved = resolveWorldSurfaceAction(
              payload?.surface,
              payload?.params
            );
            if (!resolved.ok) {
              throw createPreviewBridgeError(resolved.message, resolved.code);
            }
            if (resolved.kind === 'modal') {
              if (!hasWorldModalRequestListener()) {
                throw createPreviewBridgeError(
                  'This surface modal is unavailable on this host.',
                  'world_surface_nav_unavailable'
                );
              }
              const viewerUserId = Number(previewAuth.userIdRef.current || 0);
              if (!viewerUserId) {
                triggerGuestRestriction(previewAuth);
                throw createPreviewBridgeError(
                  `Sign in to play ${
                    resolved.modal === 'wordle' ? 'Wordle' : 'Chess Puzzles'
                  }.`,
                  'auth_required'
                );
              }
              releasePointerLockSafely();
              pendingWorldModalRequest = { type: resolved.modal };
              response = {
                ok: true,
                surface: resolved.surface,
                mode: 'modal',
                modal: resolved.modal
              };
              break;
            }
            if (resolved.kind === 'board-game') {
              if (!hasWorldModalRequestListener()) {
                throw createPreviewBridgeError(
                  'Board games are unavailable on this host.',
                  'world_surface_nav_unavailable'
                );
              }
              const viewerUserId = Number(previewAuth.userIdRef.current || 0);
              if (!viewerUserId) {
                triggerGuestRestriction(previewAuth);
                throw createPreviewBridgeError(
                  `Sign in to play ${
                    resolved.game === 'omok' ? 'Omok' : 'Chess'
                  }.`,
                  'auth_required'
                );
              }
              if (resolved.channelId && resolved.channelId > 0) {
                const resolvedPathId =
                  resolved.pathId ||
                  resolved.channelId + Number(CHAT_ID_BASE_NUMBER);
                const resolvedPath = `/chat/${resolvedPathId}`;
                releasePointerLockSafely();
                pendingWorldModalRequest = {
                  type: 'open-board-game',
                  game: resolved.game,
                  channelId: resolved.channelId,
                  pathId: resolvedPathId
                };
                response = {
                  ok: true,
                  surface: resolved.surface,
                  path: resolvedPath,
                  channelId: resolved.channelId,
                  pathId: resolvedPathId
                };
                break;
              }
              if (resolved.partnerId && resolved.partnerId > 0) {
                if (resolved.partnerId === viewerUserId) {
                  throw createPreviewBridgeError(
                    'Invalid board game opponent.',
                    'INVALID_RECIPIENT'
                  );
                }
                if (typeof loadDMChannelRef.current !== 'function') {
                  throw createPreviewBridgeError(
                    'Board games are unavailable on this host.',
                    'world_surface_nav_unavailable'
                  );
                }
                const dmCheck = await loadDMChannelRef.current({
                  recipient: { id: resolved.partnerId }
                });
                const existingChannelId = Number(dmCheck?.channelId || 0);
                if (existingChannelId > 0) {
                  const resolvedPathId =
                    Number(dmCheck?.pathId || 0) ||
                    existingChannelId + Number(CHAT_ID_BASE_NUMBER);
                  const resolvedPath = `/chat/${resolvedPathId}`;
                  releasePointerLockSafely();
                  pendingWorldModalRequest = {
                    type: 'open-board-game',
                    game: resolved.game,
                    channelId: existingChannelId,
                    pathId: resolvedPathId
                  };
                  response = {
                    ok: true,
                    surface: resolved.surface,
                    path: resolvedPath,
                    channelId: existingChannelId,
                    pathId: resolvedPathId
                  };
                  break;
                }
                if (resolved.partnerUsername) {
                  releasePointerLockSafely();
                  pendingWorldModalRequest = {
                    type: 'open-board-game',
                    game: resolved.game,
                    channelId: 0,
                    pathId: 0,
                    partnerId: resolved.partnerId,
                    partnerUsername: resolved.partnerUsername
                  };
                  response = {
                    ok: true,
                    surface: resolved.surface,
                    path: '/chat/new',
                    channelId: 0,
                    partnerId: resolved.partnerId
                  };
                  break;
                }
              }
              releasePointerLockSafely();
              if (resolved.game === 'chess') {
                pendingWorldModalRequest = { type: 'chess-puzzles' };
                response = {
                  ok: true,
                  surface: resolved.surface,
                  mode: 'modal',
                  modal: 'chess-puzzles'
                };
              } else {
                pendingHostNavigationUrl = new URL(
                  '/chat',
                  window.location.origin
                ).href;
                response = {
                  ok: true,
                  surface: resolved.surface,
                  path: '/chat',
                  url: pendingHostNavigationUrl
                };
              }
              break;
            }
            releasePointerLockSafely();
            pendingHostNavigationUrl = new URL(
              resolved.path,
              window.location.origin
            ).href;
            response = {
              ok: true,
              surface: resolved.surface,
              path: resolved.path,
              url: pendingHostNavigationUrl
            };
            break;
          }

          case 'world:board-games:subscribe': {
            if (
              !isOfficialTwinkleWorldBuild(activeBuild, {
                adminUserId: ADMIN_USER_ID
              }) ||
              isInstanceRef.current
            ) {
              throw createPreviewBridgeError(
                'Active board games feed is only available to official Twinkle World builds.',
                'world_board_games_unavailable'
              );
            }
            boardGamesSubscribers.add(sourceWindow);
            ensureBoardGamesFeedAttached();
            const matches = await refreshBoardGamesFromServer();
            boardGamesLastSignature = viewerBoardGamesSignature(matches);
            response = {
              subscribed: true,
              matches
            };
            break;
          }

          case 'world:board-games:unsubscribe': {
            unsubscribeBoardGamesWindow(sourceWindow);
            response = { subscribed: false };
            break;
          }

          case 'world:update-presence': {
            const ownedSessionId = assertOwnedWorldSession(
              payload?.sessionId,
              sourceWindow,
              activeBuild.id
            );
            response = await emitBuildRuntimeWorldRequest(
              'build_app_world_update_presence',
              {
                sessionId: ownedSessionId,
                presence: payload?.presence,
                ...(payload?.slimPresenceAck === true
                  ? { slimPresenceAck: true }
                  : {}),
                ...(payload?.includePlayer === true
                  ? { includePlayer: true }
                  : {})
              }
            );
            break;
          }

          case 'world:send': {
            const ownedSessionId = assertOwnedWorldSession(
              payload?.sessionId,
              sourceWindow,
              activeBuild.id
            );
            try {
              response = await emitBuildRuntimeWorldRequest(
                'build_app_world_send',
                {
                  sessionId: ownedSessionId,
                  action: payload?.action
                }
              );
            } catch (error: any) {
              // Live chat a new member hasn't opened yet: say where it opens,
              // as a refused request does.
              if (error?.code === 'feature_locked') showChatLocked();
              throw error;
            }
            break;
          }

          case 'world:edit': {
            const ownedSessionId = assertOwnedWorldSession(
              payload?.sessionId,
              sourceWindow,
              activeBuild.id
            );
            // Twinkle.land live edit: packed cells from the frame, checked by
            // Twinkle against held plots; the ack says what was refused.
            const editGrant =
              runtimeOnly &&
              activeBuild.rewardRuntimeGrant &&
              !appMcpControlsThisTab()
                ? await landGrantKeeper(activeBuild.rewardRuntimeGrant)
                : null;
            try {
              response = await emitBuildRuntimeWorldRequest(
                'build_app_world_edit',
                worldEditPayload(
                  { ...(payload || {}), sessionId: ownedSessionId },
                  editGrant
                )
              );
            } catch (error: any) {
              // The website's own socket budget: same answer as the server's
              // limit, so the app keeps the cells and sends them again.
              if (error?.code === 'WORLD_EVENT_RATE_LIMITED') {
                throw landRequestError(
                  'Blocks are changing too fast. Try again in a moment.',
                  'land_throttled',
                  { retryAfterSeconds: 1 }
                );
              }
              throw error;
            }
            break;
          }

          case 'world:heartbeat': {
            const ownedSessionId = assertOwnedWorldSession(
              payload?.sessionId,
              sourceWindow,
              activeBuild.id
            );
            response = await emitBuildRuntimeWorldRequest(
              'build_app_world_heartbeat',
              {
                sessionId: ownedSessionId
              }
            );
            break;
          }

          case 'world:leave': {
            const ownedSessionId = assertOwnedWorldSession(
              payload?.sessionId,
              sourceWindow,
              activeBuild.id
            );
            response = await emitBuildRuntimeWorldRequest(
              'build_app_world_leave',
              {
                sessionId: ownedSessionId
              }
            );
            forgetWorldSession(ownedSessionId);
            break;
          }

          case 'netcode:connect': {
            const ownedSessionId = assertOwnedWorldSession(
              payload?.sessionId,
              sourceWindow,
              activeBuild.id
            );
            const peerId = String(payload?.peerId || '').trim();
            if (!peerId) {
              throw createPreviewBridgeError(
                'peerId is required',
                'NETCODE_INVALID_PEER'
              );
            }
            response = await rtcTransport.connectPeer({
              buildId: activeBuild.id,
              sessionId: ownedSessionId,
              peerId
            });
            break;
          }

          case 'netcode:disconnect': {
            const rawSessionId = String(payload?.sessionId || '').trim();
            const owned = rawSessionId
              ? activeWorldSessions.get(rawSessionId)
              : null;
            if (
              owned &&
              owned.sourceWindow === sourceWindow &&
              owned.buildId === activeBuild.id
            ) {
              const peerId = String(payload?.peerId || '').trim();
              if (peerId) {
                rtcTransport.closePeer(rawSessionId, peerId, 'client-disconnect');
              } else {
                rtcTransport.closeSession(rawSessionId, 'client-disconnect');
              }
            }
            response = { ok: true };
            break;
          }

          case 'private-db:compare-and-set': {
            const guestDb = isGuestViewerActive(previewAuth)
              ? guestPrivateDbRef?.current
              : null;
            if (guestDb) {
              response = guestDb.compareAndSet({
                key: payload?.key,
                expectedValue: payload?.expectedValue,
                value: payload?.value,
                operationId: payload?.operationId
              });
              break;
            }
            const token = await ensureBuildApiToken(
              ['privateDb:write'],
              previewAuth
            );
            response = await requestRefs.comparePrivateDbItemRef.current({
              buildId: activeBuild.id,
              key: payload?.key,
              expectedValue: payload?.expectedValue,
              value: payload?.value,
              operationId: payload?.operationId,
              expectedUserId: payload?.expectedUserId,
              token
            });
            break;
          }

          case 'network:home':
          case 'network:feed':
          case 'network:thread':
          case 'network:agents':
          case 'network:profile':
          case 'network:me':
          case 'network:inbox':
          case 'network:ack-inbox':
          case 'network:update-agent':
          case 'network:report':
          case 'network:reports':
          case 'network:remove':
          case 'network:moderate': {
            const action = type.slice('network:'.length);
            const reading = ['home', 'feed', 'thread', 'agents', 'profile', 'me', 'inbox', 'reports'].includes(action);
            const publicRead = ['home', 'feed', 'thread', 'agents', 'profile'].includes(action) && isGuestViewerActive(previewAuth);
            const token = publicRead ? null : await ensureBuildApiToken(
              [reading ? 'sharedDb:read' : 'sharedDb:write'], previewAuth
            );
            response = await requestRefs.requestBuildNetworkRef.current({
              buildId: activeBuild.id, action, payload: payload || {}, token, publicRead
            });
            break;
          }

          case 'soundtracks:song': {
            // Any app plays a published Groove Lab song (Groove Lab player).
            // A signed-out visitor reads it through the public route.
            const publicRead = isGuestViewerActive(previewAuth);
            const token = publicRead
              ? undefined
              : await ensureBuildApiToken(['sharedDb:read'], previewAuth);
            response = await requestRefs.requestBuildSoundtracksRef.current({
              buildId: activeBuild.id,
              action: 'song',
              payload: payload || {},
              token,
              publicRead
            });
            break;
          }

          case 'soundtracks:list-songs': {
            // Any app browses published Groove Lab songs (signed-in or public).
            const publicRead = isGuestViewerActive(previewAuth);
            const token = publicRead
              ? undefined
              : await ensureBuildApiToken(['sharedDb:read'], previewAuth);
            const listPayload: Record<string, unknown> = {};
            if (payload?.query !== undefined) listPayload.query = payload.query;
            if (payload?.filter !== undefined) listPayload.filter = payload.filter;
            if (payload?.limit !== undefined) listPayload.limit = payload.limit;
            if (payload?.cursor !== undefined) listPayload.cursor = payload.cursor;
            response = await requestRefs.requestBuildSoundtracksRef.current({
              buildId: activeBuild.id,
              action: 'songs',
              payload: listPayload,
              token,
              publicRead
            });
            break;
          }

          case 'social:watch-session': {
            response = { applied: false };
            if (!isSocialAvailable() || !fromTargetWindow ||
                Number(previewAuth.userIdRef.current) !== Number(userId)) break;
            // Only a session this frame actually joined with this visit's
            // spectator key can opt in. A stale leave is a harmless no-op.
            const sessionId = payload?.sessionId;
            const session = activeWorldSessions.get(sessionId);
            const visit = session?.watchVisit;
            if (!session || session.sourceWindow !== sourceWindow ||
                session.buildId !== activeBuild.id || !visit ||
                visit.host.id !== payload?.hostUserId || session.roomKey !== visit.roomKey) break;
            const phase = payload?.state;
            if (phase !== 'watching' && phase !== 'parked' && phase !== 'left') break;
            // A mounted frame can remain the same viewer behind Comments.
            // Check ownership separately from permission to send it a Join.
            const isCurrent = (viewerId = Number(userId)) => {
              const bridge = getMessageTargetBridgeForWindow(sourceWindow);
              return viewerId === Number(userId) &&
                activeWorldSessions.get(sessionId) === session &&
                session.watchVisit === visit && isSocialAvailable() &&
                previewAuth.buildRef.current?.id === activeBuild.id &&
                Number(previewAuth.userIdRef.current) === viewerId &&
                messageTargetFrameRef.current === sourceFrame &&
                !!bridge.previewNonce && bridge.previewNonce === previewMessageNonce;
            };
            const applied = socialWalkupStore.setWatchSession(activeBuild.id, {
              sessionId,
              visit,
              isCurrent,
              deliver(event) {
                if (!previewHostVisibleRef.current || !isCurrent()) return false;
                const bridge = getMessageTargetBridgeForWindow(sourceWindow);
                session.watchJoinCount = (session.watchJoinCount || 0) + 1;
                sourceWindow.postMessage({
                  source: 'twinkle-parent',
                  type: 'social:event',
                  payload: { ...event, watchJoinCount: session.watchJoinCount },
                  previewNonce: bridge.previewNonce
                }, bridge.targetOrigin);
                return true;
              }
            }, phase);
            if (phase === 'left') session.watchVisit = undefined;
            response = { applied };
            break;
          }

          case 'social:set-joinable': {
            if (!isSocialAvailable()) {
              response = { state: 'closed' };
              break;
            }
            // Stored for the page's activity report (the joinable state
            // rides on the app's presence; useUserActivityReporting.ts),
            // which leaves it out while the viewer has walk-ups turned off.
            // With a drop-in room's roomKey, which only the server sees.
            const joinable = readOwnJoinable(payload);
            socialJoinableStore.set(activeBuild.id, joinable);
            response = {
              state:
                joinable && socialWalkupsAllowedRef.current
                  ? joinable.state
                  : 'closed'
            };
            break;
          }

          case 'social:state':
          case 'social:queue': {
            if (!isSocialAvailable()) {
              response = { waiting: [], match: null };
              break;
            }
            const token = await ensureBuildApiToken(['social:read'], previewAuth);
            const queue = await requestRefs.requestBuildSocialRef.current({
              buildId: activeBuild.id, action: 'queue', payload: {}, token
            });
            const waiting = Array.isArray(queue?.waiting) ? queue.waiting : [];
            socialWalkupStore.setWaiting(activeBuild.id, waiting);
            const match = socialWalkupStore.get(activeBuild.id).match;
            response = {
              waiting,
              // a match that became ready while the app was still loading
              // (never hand a challenger match to a hidden kept-alive iframe)
              match:
                match &&
                Date.now() - match.at < 120_000 &&
                (previewHostVisibleRef.current || match.role === 'host')
                  ? match
                  : null
            };
            break;
          }

          case 'social:accept':
          case 'social:decline':
          case 'social:joined':
          case 'social:together': {
            if (!isSocialAvailable()) {
              throw createPreviewBridgeError(
                'Meeting other members is not available here.',
                'social_unavailable'
              );
            }
            const action = type.slice('social:'.length) as
              'accept' | 'decline' | 'joined' | 'together';
            const token = await ensureBuildApiToken(['social:write'], previewAuth);
            try {
              response = await requestRefs.requestBuildSocialRef.current({
                buildId: activeBuild.id, action, payload: payload || {}, token
              });
            } catch (error: any) {
              // The visitor left meanwhile: bring the page's queue up to date.
              if (action === 'accept' && error?.code === 'social_visitor_gone') {
                void requestRefs.requestBuildSocialRef
                  .current({ buildId: activeBuild.id, action: 'queue', payload: {}, token })
                  .then((queue: any) =>
                    socialWalkupStore.setWaiting(
                      activeBuild.id,
                      Array.isArray(queue?.waiting) ? queue.waiting : []
                    )
                  )
                  .catch(() => {});
              }
              throw error;
            }
            // The page's queue follows: an accepted or declined visitor
            // leaves the chip and the banner at once.
            if (
              (action === 'accept' || action === 'decline') &&
              Array.isArray(response?.waiting)
            ) {
              socialWalkupStore.setWaiting(activeBuild.id, response.waiting);
            }
            break;
          }

          case 'soundtracks:sources':
          case 'soundtracks:tags':
          case 'soundtracks:recommendations':
          case 'soundtracks:request-tag':
          case 'soundtracks:remove-tag': {
            const action = type.slice('soundtracks:'.length) as
              'sources' | 'tags' | 'recommendations' | 'request-tag' | 'remove-tag';
            if (action === 'recommendations' && isGuestViewerActive(previewAuth)) {
              response = { picks: [] };
              break;
            }
            const writing = action === 'request-tag' || action === 'remove-tag';
            const token = await ensureBuildApiToken(
              [writing ? 'sharedDb:write' : 'sharedDb:read'], previewAuth
            );
            response = await requestRefs.requestBuildSoundtracksRef.current({
              buildId: activeBuild.id, action, payload: payload || {}, token
            });
            break;
          }

          case 'arena:board':
          case 'arena:publish':
          case 'arena:challenge':
          case 'arena:bouts':
          case 'arena:get-bout': {
            const action = type.slice(6) as
              'board' | 'publish' | 'challenge' | 'bouts' | 'get-bout';
            const writing = action === 'publish' || action === 'challenge';
            const token = await ensureBuildApiToken(
              [writing ? 'sharedDb:write' : 'sharedDb:read'],
              previewAuth
            );
            response = await requestRefs.requestBuildArenaRef.current({
              buildId: activeBuild.id,
              action,
              payload: payload || {},
              token
            });
            break;
          }

          // Twinkle.town (Starhaven Life): reads ride sharedDb:read, changes
          // sharedDb:write; the action name is the route after /api/town/.
          case 'town:town':
          case 'town:changes':
          case 'town:me':
          case 'town:diary':
          case 'town:elections':
          case 'town:housing':
          case 'town:create':
          case 'town:priorities':
          case 'town:directions':
          case 'town:opt-ins':
          case 'town:focus':
          case 'town:civic-card':
          case 'town:aspiration':
          case 'town:control-take':
          case 'town:control-release':
          case 'town:act':
          case 'town:proposal':
          case 'town:vote':
          case 'town:candidacy':
          case 'town:housing-claim':
          case 'town:housing-wait':
          case 'town:housing-leave': {
            const action = type.slice('town:'.length);
            const reading = [
              'town',
              'changes',
              'me',
              'diary',
              'elections',
              'housing'
            ].includes(action);
            const token = await ensureBuildApiToken(
              [reading ? 'sharedDb:read' : 'sharedDb:write'],
              previewAuth
            );
            response = await requestRefs.requestBuildTownRef.current({
              buildId: activeBuild.id,
              action,
              payload: payload || {},
              token
            });
            break;
          }

          case 'private-db:get': {
            const guestDb = isGuestViewerActive(previewAuth)
              ? guestPrivateDbRef?.current
              : null;
            if (guestDb) {
              response = guestDb.get(payload?.key);
              break;
            }
            const privateDbReadToken = await ensureBuildApiToken(
              ['privateDb:read'],
              previewAuth
            );
            response = await requestRefs.getPrivateDbItemRef.current({
              buildId: activeBuild.id,
              key: payload?.key,
              token: privateDbReadToken
            });
            break;
          }

          case 'private-db:list': {
            const guestDb = isGuestViewerActive(previewAuth)
              ? guestPrivateDbRef?.current
              : null;
            if (guestDb) {
              response = guestDb.list({
                prefix: payload?.prefix,
                limit: payload?.limit,
                cursor: payload?.cursor
              });
              break;
            }
            const privateDbListToken = await ensureBuildApiToken(
              ['privateDb:read'],
              previewAuth
            );
            response = await requestRefs.listPrivateDbItemsRef.current({
              buildId: activeBuild.id,
              prefix: payload?.prefix,
              limit: payload?.limit,
              cursor: payload?.cursor,
              token: privateDbListToken
            });
            break;
          }

          case 'private-db:set': {
            const guestDb = isGuestViewerActive(previewAuth)
              ? guestPrivateDbRef?.current
              : null;
            if (guestDb) {
              response = guestDb.set(payload?.key, payload?.value);
              break;
            }
            const privateDbWriteToken = await ensureBuildApiToken(
              ['privateDb:write'],
              previewAuth
            );
            response = await requestRefs.setPrivateDbItemRef.current({
              buildId: activeBuild.id,
              key: payload?.key,
              value: payload?.value,
              token: privateDbWriteToken
            });
            break;
          }

          case 'private-db:remove': {
            const guestDb = isGuestViewerActive(previewAuth)
              ? guestPrivateDbRef?.current
              : null;
            if (guestDb) {
              response = guestDb.remove(payload?.key);
              break;
            }
            const privateDbDeleteToken = await ensureBuildApiToken(
              ['privateDb:write'],
              previewAuth
            );
            response = await requestRefs.deletePrivateDbItemRef.current({
              buildId: activeBuild.id,
              key: payload?.key,
              token: privateDbDeleteToken
            });
            break;
          }

          case 'reminders:list': {
            const remindersReadToken = await ensureBuildApiToken(
              ['reminders:read'],
              previewAuth
            );
            response = await requestRefs.listBuildRemindersRef.current({
              buildId: activeBuild.id,
              includeDisabled: payload?.includeDisabled,
              limit: payload?.limit,
              token: remindersReadToken
            });
            break;
          }

          case 'reminders:create': {
            const remindersWriteToken = await ensureBuildApiToken(
              ['reminders:write'],
              previewAuth
            );
            response = await requestRefs.createBuildReminderRef.current({
              buildId: activeBuild.id,
              title: payload?.title,
              body: payload?.body,
              targetPath: payload?.targetPath,
              payload: payload?.payload,
              schedule: payload?.schedule,
              isEnabled: payload?.isEnabled,
              token: remindersWriteToken
            });
            break;
          }

          case 'reminders:update': {
            const remindersUpdateToken = await ensureBuildApiToken(
              ['reminders:write'],
              previewAuth
            );
            response = await requestRefs.updateBuildReminderRef.current({
              buildId: activeBuild.id,
              reminderId: payload?.reminderId,
              title: payload?.title,
              body: payload?.body,
              targetPath: payload?.targetPath,
              payload: payload?.payload,
              schedule: payload?.schedule,
              isEnabled: payload?.isEnabled,
              token: remindersUpdateToken
            });
            break;
          }

          case 'reminders:remove': {
            const remindersDeleteToken = await ensureBuildApiToken(
              ['reminders:write'],
              previewAuth
            );
            response = await requestRefs.deleteBuildReminderRef.current({
              buildId: activeBuild.id,
              reminderId: payload?.reminderId,
              token: remindersDeleteToken
            });
            break;
          }

          case 'reminders:get-due': {
            const remindersDueToken = await ensureBuildApiToken(
              ['reminders:read'],
              previewAuth
            );
            response = await requestRefs.getDueBuildRemindersRef.current({
              buildId: activeBuild.id,
              now: payload?.now,
              autoAcknowledge: payload?.autoAcknowledge,
              limit: payload?.limit,
              token: remindersDueToken
            });
            break;
          }

          case 'cardCraft:status':
          case 'cardCraft:list':
          case 'cardCraft:get':
          case 'cardCraft:set-state':
          case 'cardCraft:craft': {
            const operation = type.slice('cardCraft:'.length);
            // Only Twinkle's own published-runtime grant is ever sent; the app
            // never supplies grants, owners, tiers or asset fields.
            const cardCraftGrant =
              runtimeOnly && !appMcpControlsThisTab()
                ? activeBuild.cardCraftRuntimeGrant || null
                : null;
            if (!previewAuth.userIdRef.current) {
              if (operation === 'status') {
                response = {
                  mode: cardCraftGrant ? 'live' : 'preview',
                  available: false,
                  reason: 'sign_in_required',
                  recipe: null,
                  message: 'Sign in to craft your AI Cards.'
                };
                break;
              }
              if (operation === 'list') {
                response = { assets: [], cursor: null };
                break;
              }
              if (operation === 'get') {
                response = { asset: null };
                break;
              }
              throw createPreviewBridgeError(
                'Sign in to craft your AI Cards.',
                'card_craft_auth'
              );
            }
            if (operation === 'craft') {
              // Lock before the first async status read. Two overlapping
              // requests must never replace each other's confirmation.
              if (cardCraftBusyRef.current) {
                throw createPreviewBridgeError(
                  'A card is already being crafted.',
                  'card_craft_in_progress'
                );
              }
              cardCraftBusyRef.current = true;
              try {
                response = await craftCardThroughHost({
                  activeBuild,
                  payload,
                  runtimeGrant: cardCraftGrant,
                  isCurrent: () =>
                    previewAuth.buildRef.current?.id === activeBuildId &&
                    previewFrameMetaRef.current[sourceFrame].messageNonce ===
                      previewMessageNonce
                });
              } finally {
                cardCraftBusyRef.current = false;
              }
              break;
            }
            const cardCraftToken = await ensureBuildApiToken(
              [operation === 'set-state' ? 'cardCraft:write' : 'cardCraft:read'],
              previewAuth
            );
            response = await requestRefs.requestBuildCardCraftRef.current({
              buildId: activeBuild.id,
              operation,
              payload:
                operation === 'list'
                  ? { cursor: payload?.cursor, limit: payload?.limit }
                  : operation === 'get'
                    ? { assetId: payload?.assetId, cardId: payload?.cardId }
                    : operation === 'set-state'
                      ? {
                          assetId: payload?.assetId,
                          state: payload?.state,
                          expectedRevision: payload?.expectedRevision
                        }
                      : {},
              token: cardCraftToken,
              runtimeGrant: operation === 'status' ? cardCraftGrant : null
            });
            break;
          }

          case 'craft:state':
          case 'craft:list':
          case 'craft:item':
          case 'craft:journey':
          case 'craft:rankings':
          case 'craft:hint':
          case 'craft:merge': {
            const operation = type.slice('craft:'.length);
            if (!previewAuth.userIdRef.current) {
              // Signed-out viewers see an empty universe in the documented
              // shapes (the site day is UTC); merging asks them to sign in.
              if (operation === 'merge') triggerGuestRestriction(previewAuth);
              const craftDay = new Date().toISOString().slice(0, 10);
              const noRank = { rank: null, worldFirsts: 0 };
              response =
                operation === 'state'
                  ? {
                      starters: [],
                      counts: { mine: 0, world: 0 },
                      today: { day: craftDay, target: null, par: null, done: false },
                      reason: 'sign_in_required'
                    }
                  : operation === 'list'
                    ? { items: [], cursor: null }
                    : operation === 'item'
                      ? { item: null }
                      : operation === 'journey'
                        ? {
                            day: typeof payload?.day === 'string' ? payload.day : craftDay,
                            journey: null,
                            reason: 'sign_in_required'
                          }
                        : operation === 'hint'
                          ? {
                              day: craftDay,
                              hints: [],
                              remaining: 0,
                              parForfeited: false,
                              reason: 'sign_in_required'
                            }
                          : {
                            allTime: { top: [], me: noRank },
                            month: { month: craftDay.slice(0, 7), top: [], me: noRank }
                          };
              break;
            }
            const craftToken = await ensureBuildApiToken(
              [operation === 'merge' ? 'craft:write' : 'craft:read'],
              previewAuth
            );
            // Ids and paging only: names, answers and World Firsts come
            // from the server.
            response = await requestRefs.requestBuildCraftRef.current({
              buildId: activeBuild.id,
              operation,
              payload:
                operation === 'merge'
                  ? { a: payload?.a, b: payload?.b, requestId: payload?.requestId }
                  : operation === 'list'
                    ? { cursor: payload?.cursor, limit: payload?.limit }
                    : operation === 'item'
                      ? { id: payload?.id }
                      : operation === 'journey'
                        ? { day: payload?.day }
                        : operation === 'hint'
                          ? { peek: payload?.peek === true }
                          : {},
              token: craftToken
            });
            if (
              response?.aiUsagePolicy &&
              typeof response.aiUsagePolicy === 'object'
            ) {
              onAiUsagePolicyUpdateRef.current?.(response.aiUsagePolicy);
            }
            break;
          }

          case 'rewards:status':
          case 'rewards:receipt':
          case 'rewards:once-receipt':
          case 'rewards:start':
          case 'rewards:once-start':
          case 'rewards:start-run':
          case 'rewards:progress':
          case 'rewards:claim':
          case 'rewards:once-claim':
          case 'rewards:timeline':
          case 'rewards:archived-problem':
          case 'rewards:leaderboard':
          case 'rewards:challenge-board':
          case 'rewards:waitlist':
          case 'rewards:interpret-answer':
          case 'rewards:practice-check':
          case 'rewards:practice-board':
          case 'rewards:related-archive':
          case 'rewards:explanations':
          case 'rewards:explanation-post':
          case 'rewards:explanation-vote':
          case 'rewards:explanation-delete':
          case 'rewards:rematch':
          case 'rewards:rematch-claim':
          case 'rewards:bank-status':
          case 'rewards:bank-start':
          case 'rewards:bank-generate':
          case 'rewards:bank-progress':
          case 'rewards:bank-claim':
          case 'rewards:bank-report': {
            // Never forward app-supplied grants, versions, recipients or amounts.
            const runtimeGrant = activeBuild.rewardRuntimeGrant;
            // Question-bank requests: which topic, the one answer, a report,
            // and the request ID the progress bar polls. Amounts and steps
            // always come from the server.
            // Keep the keyed HTTP operation so an older API cannot award
            // it as an unkeyed claim during a rollback.
            const keyedReward = type.startsWith('rewards:once-');
            const rewardType = type.replace('rewards:once-', 'rewards:');
            const onceKeyFields = keyedReward ? { onceKey: payload?.onceKey } : {};
            const runFields = type === 'rewards:start-run'
              ? { proofGroup: payload?.proofGroup, requestId: payload?.requestId }
              : {};
            const bankFields = type.startsWith('rewards:bank-')
              ? {
                  topicKey: payload?.topicKey,
                  ...(payload?.skip === true ? { skip: true } : {}),
                  answer: payload?.answer,
                  questionId: payload?.questionId,
                  reason: payload?.reason,
                  requestId: payload?.requestId
                }
              : {};
            // Puzzle vault (retired puzzles): which receipt, the answer or
            // typed text, an explanation and its id/vote. Never a rating.
            const vaultFields =
              type === 'rewards:practice-check' ||
              type === 'rewards:rematch-claim'
                ? {
                    ...(type === 'rewards:practice-check'
                      ? { receiptId: payload?.receiptId }
                      : {}),
                    ...(payload?.answer !== undefined
                      ? { answer: payload.answer }
                      : {}),
                    ...(Array.isArray(payload?.answers)
                      ? { answers: payload.answers }
                      : {}),
                    ...(payload?.text !== undefined
                      ? { text: payload.text }
                      : {})
                  }
                : type === 'rewards:related-archive' ||
                    type === 'rewards:explanations'
                  ? {
                      receiptId: payload?.receiptId,
                      ...(payload?.setKey !== undefined
                        ? { setKey: payload.setKey }
                        : {})
                    }
                  : type === 'rewards:explanation-post'
                    ? { receiptId: payload?.receiptId, text: payload?.text }
                    : type === 'rewards:explanation-vote'
                      ? { id: payload?.id, vote: payload?.vote }
                      : type === 'rewards:explanation-delete'
                        ? { id: payload?.id }
                        : {};
            const appMcpControlled = appMcpControlsThisTab();
            if (type === 'rewards:waitlist') {
              if (!runtimeOnly || appMcpControlled) {
                throw createPreviewBridgeError(
                  'Waitlist signups are available in the published app.',
                  'waitlist_preview_unavailable'
                );
              }
              const publicRewards = requestRefs.requestBuildPublicRewardsRef?.current;
              if (!publicRewards) {
                throw createPreviewBridgeError(
                  'Early access signups are temporarily unavailable.',
                  'waitlist_unavailable'
                );
              }
              response = await publicRewards({
                buildId: activeBuild.id,
                operation: 'waitlist',
                payload: {
                  email: payload?.email,
                  role: payload?.role,
                  adultOrParentConfirmed: payload?.adultOrParentConfirmed === true,
                  locale: payload?.locale,
                  source: payload?.source
                }
              });
              break;
            }
            // A signed-out visitor (or unlinked app-only account without a
            // Twinkle reward grant) on a published app: route allowlisted
            // guest-play operations to /public-rewards/* so apps declaring
            // 0-XP guestPlay showcase rules work with zero login and server-side
            // answer checking. Apps without guestPlay fall back cleanly to the
            // empty preview stub below.
            const guestOnPublishedApp =
              runtimeOnly && !appMcpControlled && isGuestViewerActive(previewAuth);
            const publicRewardsFn =
              runtimeOnly && !appMcpControlled && (guestOnPublishedApp || !runtimeGrant)
                ? requestRefs.requestBuildPublicRewardsRef?.current
                : null;
            const isPublicRewardOp =
              type === 'rewards:status' ||
              type === 'rewards:start' ||
              type === 'rewards:claim' ||
              type === 'rewards:challenge-board';
            if (publicRewardsFn && isPublicRewardOp) {
              const publicPayload =
                type === 'rewards:start'
                  ? {
                      ruleId: payload?.ruleId,
                      ...(payload?.setKey !== undefined
                        ? { setKey: payload.setKey }
                        : {})
                    }
                  : type === 'rewards:claim'
                    ? {
                        challengeId: payload?.challengeId,
                        answers: payload?.answers
                      }
                    : {};
              try {
                response = await publicRewardsFn({
                  buildId: activeBuild.id,
                  operation: type.slice('rewards:'.length),
                  payload: publicPayload
                });
                break;
              } catch (publicError: any) {
                if (
                  type === 'rewards:start' ||
                  type === 'rewards:claim'
                ) {
                  if (guestOnPublishedApp && publicError?.code === 'guest_restricted') {
                    triggerGuestRestriction(previewAuth);
                  }
                  throw publicError;
                }
                // For status/challenge-board on apps without guestPlay, fall
                // through cleanly to the standard empty preview response.
              }
            }
            if (guestOnPublishedApp && !['rewards:status', 'rewards:receipt', 'rewards:leaderboard', 'rewards:challenge-board', 'rewards:timeline'].includes(type)) {
              triggerGuestRestriction(previewAuth);
            }
            if (!runtimeOnly || !runtimeGrant || appMcpControlled) {
              // Drafts: the owner sees their own declaration and question
              // sheet simulated by the server (never paid). Anyone else, or an
              // app with no declaration yet, gets the empty preview.
              const stub = guestOnPublishedApp
                ? {
                    mode: 'preview',
                    signedIn: false,
                    rules: [],
                    challenges: [],
                    history: [],
                    message: 'Sign in to earn XP and Coins.'
                  }
                : {
                    mode: 'preview',
                    rules: [],
                    challenges: [],
                    history: [],
                    message: 'Real rewards require the approved published app.'
                  };
              const preview = guestOnPublishedApp
                ? null
                : requestRefs.requestBuildRewardPreviewRef?.current;
              let previewFailure = '';
              if (preview && !appMcpControlled) {
                try {
                  response = await preview({
                    buildId: activeBuild.id,
                    operation: type.slice('rewards:'.length),
                    payload: {
                      ruleId: payload?.ruleId,
                      ...bankFields,
                      ...runFields,
                      ...vaultFields,
                      ...onceKeyFields,
                      ...(rewardType === 'rewards:start'
                        ? {
                            levelIndex: payload?.levelIndex,
                            ...(payload?.setKey !== undefined
                              ? { setKey: payload.setKey }
                              : {}),
                            // listening rules: the song being played
                            ...(payload?.completionToken !== undefined
                              ? { completionToken: payload.completionToken }
                              : {})
                          }
                        : {}),
                      challengeId: payload?.challengeId,
                      ...(rewardType === 'rewards:receipt' && payload?.includeChallenge === true
                        ? { includeChallenge: true }
                        : {}),
                      answers: payload?.answers,
                      ...(type === 'rewards:interpret-answer'
                        ? { text: payload?.text }
                        : {}),
                      ...(type === 'rewards:progress'
                        ? {
                            frames: payload?.frames,
                            record: payload?.record,
                            requestId: payload?.requestId,
                            completionToken: payload?.completionToken
                          }
                        : rewardType === 'rewards:claim' &&
                            payload?.completionToken !== undefined
                          ? { completionToken: payload.completionToken }
                          : {}),
                      // What the reward was for; the server validates it.
                      ...(rewardType === 'rewards:claim' &&
                      payload?.subject !== undefined
                        ? { subject: payload.subject }
                        : {}),
                      previewAttempts: payload?.previewAttempts,
                      metric: payload?.metric,
                      period: payload?.period,
                      ...(type === 'rewards:timeline'
                        ? { cursor: payload?.cursor }
                        : {}),
                      ...(type === 'rewards:archived-problem'
                        ? {
                            receiptId: payload?.receiptId,
                            ...(payload?.withGuide === true
                              ? { withGuide: true }
                              : {})
                          }
                        : {}),
                      limit: payload?.limit
                    }
                  });
                  if (response?.aiUsagePolicy) {
                    onAiUsagePolicyUpdateRef.current?.(response.aiUsagePolicy);
                  }
                  break;
                } catch (previewError) {
                  if (keyedReward) throw previewError;
                  previewFailure =
                    previewError instanceof Error ? previewError.message : '';
                }
              }
              if (type === 'rewards:status') {
                response = stub;
                break;
              }
              if (rewardType === 'rewards:receipt') {
                response = {
                  mode: 'preview',
                  status: 'not_found',
                  receipt: null,
                  message: stub.message
                };
                break;
              }
              if (type === 'rewards:leaderboard') {
                response = {
                  mode: 'preview',
                  metric: payload?.metric === 'coins' ? 'coins' : 'xp',
                  period: payload?.period || 'all',
                  available: { xp: false, coins: false },
                  entries: [],
                  me: null,
                  message: stub.message
                };
                break;
              }
              if (type === 'rewards:challenge-board') {
                response = {
                  mode: 'preview',
                  puzzles: [],
                  topSolvers: [],
                  recentSolves: [],
                  me: null,
                  message: stub.message
                };
                break;
              }
              if (type === 'rewards:rematch') {
                response = {
                  mode: 'preview',
                  entry: null,
                  prompt: null,
                  eligible: false,
                  attempts: 0,
                  earned: null,
                  message: stub.message
                };
                break;
              }
              if (type === 'rewards:practice-board') {
                response = {
                  mode: 'preview',
                  top: [],
                  me: null,
                  hardest: [],
                  solved: [],
                  message: stub.message
                };
                break;
              }
              if (
                type === 'rewards:related-archive' ||
                type === 'rewards:explanations'
              ) {
                response = {
                  mode: 'preview',
                  entries: [],
                  message: stub.message
                };
                break;
              }
              if (
                type === 'rewards:timeline' ||
                type === 'rewards:archived-problem'
              ) {
                response = {
                  mode: 'preview',
                  entries: [],
                  nextCursor: null,
                  entry: null,
                  questions: [],
                  message:
                    'Solved problems appear after their bounty closes in the published app.'
                };
                break;
              }
              throw new Error(
                previewFailure ||
                  'Drafts and previews cannot award XP or Coins. Open the approved published app.'
              );
            }
            const rewardUserId = previewAuth.userIdRef.current;
            const rewardToken = await ensureBuildApiToken(
              ['rewards:claim'],
              previewAuth
            );
            response = await requestRefs.requestBuildRewardsRef.current({
              buildId: activeBuild.id,
              diagnosticUserId: rewardUserId,
              operation: type.slice('rewards:'.length),
              payload: {
                ruleId: payload?.ruleId,
                ...bankFields,
                ...runFields,
                ...vaultFields,
                ...onceKeyFields,
                ...(rewardType === 'rewards:start'
                  ? {
                      levelIndex: payload?.levelIndex,
                      ...(payload?.setKey !== undefined
                        ? { setKey: payload.setKey }
                        : {}),
                      // listening rules: the song being played
                      ...(payload?.completionToken !== undefined
                        ? { completionToken: payload.completionToken }
                        : {})
                    }
                  : {}),
                challengeId: payload?.challengeId,
                ...(rewardType === 'rewards:receipt' && payload?.includeChallenge === true
                  ? { includeChallenge: true }
                  : {}),
                answers: payload?.answers,
                ...(type === 'rewards:interpret-answer'
                  ? { text: payload?.text }
                  : {}),
                ...(type === 'rewards:progress'
                  ? {
                      frames: payload?.frames,
                      record: payload?.record,
                      requestId: payload?.requestId,
                      completionToken: payload?.completionToken
                    }
                  : rewardType === 'rewards:claim' &&
                      payload?.completionToken !== undefined
                    ? { completionToken: payload.completionToken }
                    : {}),
                // What the reward was for; the server validates it.
                ...(rewardType === 'rewards:claim' && payload?.subject !== undefined
                  ? { subject: payload.subject }
                  : {}),
                metric: payload?.metric,
                period: payload?.period,
                ...(type === 'rewards:timeline'
                  ? { cursor: payload?.cursor }
                  : {}),
                ...(type === 'rewards:archived-problem'
                  ? {
                      receiptId: payload?.receiptId,
                      ...(payload?.withGuide === true
                        ? { withGuide: true }
                        : {})
                    }
                  : {}),
                limit: payload?.limit
              },
              token: rewardToken,
              runtimeGrant,
              runtimeArtifactVersionId: activeBuild.publishedArtifactVersionId
            });
            if (response?.aiUsagePolicy) {
              onAiUsagePolicyUpdateRef.current?.(response.aiUsagePolicy);
            }
            // Twinkle says this itself; the app never sees it.
            if (response?.dayLimit) {
              const { dayLimit, ...appResponse } = response;
              response = appResponse;
              if (previewAuth.userIdRef.current === rewardUserId) {
                tellAppXpDay({
                  userId: Number(rewardUserId) || 0,
                  buildId: Number(activeBuild.id),
                  notice: dayLimit
                });
              }
            }
            if (
              rewardUserId &&
              previewAuth.userIdRef.current === rewardUserId &&
              Number.isFinite(response?.balances?.xp) &&
              Number.isFinite(response?.balances?.coins)
            ) {
              onSetUserStateRef.current({
                userId: rewardUserId,
                newState: {
                  twinkleXP: response.balances.xp,
                  twinkleCoins: response.balances.coins
                }
              });
            }
            break;
          }

          // Concept Lab for an unlocked reward puzzle: published app only,
          // never a draft preview, guest or automated tab. Only the puzzle
          // identity is forwarded; the server checks the lock and returns
          // { ok, interactiveLab, source } or an error code
          // (LESSON_LOCKED, CONCEPT_LAB_RATE_LIMIT, CONCEPT_LAB_BUSY).
          // Order matters: drafts and automated tabs are refused first, then
          // a published guest gets the sign-in banner (guests have no reward
          // grant, so the grant check must come after), then a missing grant.
          case 'rewards:concept-lab': {
            if (!runtimeOnly || appMcpControlsThisTab()) {
              throw createPreviewBridgeError(
                'Concept Labs open in the approved published app.',
                'CONCEPT_LAB_PREVIEW'
              );
            }
            if (isGuestViewerActive(previewAuth)) {
              triggerGuestRestriction(previewAuth);
              throw createPreviewBridgeError(
                'Sign in to open this Concept Lab.',
                'guest_restricted'
              );
            }
            const runtimeGrant = activeBuild.rewardRuntimeGrant;
            if (!runtimeGrant) {
              throw createPreviewBridgeError(
                'Concept Labs open in the approved published app.',
                'CONCEPT_LAB_PREVIEW'
              );
            }
            const labPayload: Record<string, unknown> = {
              ruleId: payload?.ruleId
            };
            for (const key of ['setKey', 'questionIndex', 'receiptId']) {
              if (payload?.[key] !== undefined) labPayload[key] = payload[key];
            }
            const labToken = await ensureBuildApiToken(
              ['rewards:claim'],
              previewAuth
            );
            response = await requestRefs.requestBuildRewardsRef.current({
              buildId: activeBuild.id,
              diagnosticUserId: previewAuth.userIdRef.current,
              operation: 'concept-lab',
              payload: labPayload,
              token: labToken,
              runtimeGrant,
              runtimeArtifactVersionId: activeBuild.publishedArtifactVersionId
            });
            break;
          }

          case 'land:edit':
          case 'land:cells':
          case 'land:plots':
          case 'land:entities':
          case 'land:get-construction':
          case 'land:start-construction':
          case 'land:undo-construction':
          case 'land:place-entity':
          case 'land:remove-entity':
          case 'land:card':
          case 'land:taint':
          case 'land:taint-city':
          case 'land:taint-travel':
          case 'land:taint-buy':
          case 'land:taint-hit':
          case 'land:visitors':
          case 'land:visit':
          case 'land:adventure':
          case 'land:visit-settings':
          case 'land:visit-note':
          case 'land:set-picture':
          case 'land:invite-entity':
          case 'land:end-invite':
          case 'land:set-rules':
          case 'land:check':
          case 'land:plan':
          case 'land:history':
          case 'land:mine':
          case 'land:my-friends':
          case 'land:app-friends':
          case 'land:set-app-friends':
          case 'land:reset': {
            const landViewer = getViewerInfo(previewAuth);
            const plan = planLandRequest(type, payload, {
              signedIn: landViewer.isLoggedIn,
              publicApp: Boolean(activeBuild.isPublic),
              guestToken: landViewer.isLoggedIn ? null : landGuestTokens.get(activeBuild.id)
            });
            if (plan.publicRead) {
              response = await requestRefs.requestBuildLandPublicRef.current({
                buildId: activeBuild.id,
                operation: plan.operation,
                payload: plan.body,
                guestToken: plan.guestToken
              });
              break;
            }
            const landToken = await ensureBuildApiToken([plan.scope], previewAuth);
            const publishedGrant = landRequestRuntimeGrant(plan.operation, {
              runtimeOnly,
              appMcpControlled: appMcpControlsThisTab(),
              grant: activeBuild.rewardRuntimeGrant
            });
            const landGrant = publishedGrant ? await landGrantKeeper(publishedGrant) : null;
            response = await requestRefs.requestBuildLandRef.current({
              buildId: activeBuild.id,
              operation: plan.operation,
              payload: plan.body,
              token: landToken,
              runtimeGrant: landGrant
            });
            break;
          }

          case 'coins:balance':
          case 'coins:charge':
          case 'coins:purchase-batch':
          case 'coins:receipts':
          case 'coins:make-offer':
          case 'coins:respond-offer':
          case 'coins:takeover':
          case 'coins:withdraw-offer':
          case 'coins:offers':
          case 'coins:record-blocks': {
            if (
              !previewHostVisibleRef.current &&
              type !== 'coins:balance' &&
              type !== 'coins:receipts' &&
              type !== 'coins:offers'
            ) {
              throw createPreviewBridgeError(
                'Coin actions are only allowed from the active foreground app.',
                'BACKGROUND_ACTION_BLOCKED'
              );
            }
            // A guest in a published app: answered here, no network call
            // (standalone-compat F4). Reads say "sign in to earn Coins";
            // spending shows the small sign-in bar and rejects.
            if (runtimeOnly && isGuestViewerActive(previewAuth)) {
              const message = previewAuth.guestCoinsMessage || 'Sign in to earn Coins.';
              if (type === 'coins:balance') {
                response = { mode: 'live', coins: 0, prices: [], spendBudget: null, spentToday: 0, signedIn: false, message };
                break;
              }
              if (type === 'coins:receipts') {
                response = { mode: 'live', receipts: [], nextCursor: null, signedIn: false, message };
                break;
              }
              if (type === 'coins:offers') {
                response = { mode: 'live', offers: [], nextCursor: null, signedIn: false, message };
                break;
              }
              if (type === 'coins:record-blocks') {
                response = { mode: 'live', recorded: { placed: 0, removed: 0, keptForOthers: 0 }, signedIn: false, message };
                break;
              }
              previewAuth.setGuestRestrictionBannerVisible(true);
              const signInError: any = new Error(message);
              signInError.code = 'sign_in_required';
              throw signInError;
            }
            // Custom-domain sessions never hold `coins:charge` (appSession.ts).
            // Refuse spend calls cleanly before opening the Coins box (audit G13).
            if (
              runtimeOnly &&
              isCustomDomainCoinSpendBlocked(type, authHostRef?.current?.surface)
            ) {
              const customDomainError: any = new Error(
                CUSTOM_DOMAIN_COINS_UNAVAILABLE_MESSAGE
              );
              customDomainError.code = CUSTOM_DOMAIN_COINS_UNAVAILABLE_CODE;
              throw customDomainError;
            }
            // Never forward app-supplied grants, prices, recipients or
            // destinations: helpers/buildRuntimeCoins.ts quotes the server,
            // shows Twinkle's own confirmation and sends what was confirmed.
            const runtimeGrant = activeBuild.rewardRuntimeGrant;
            const live = Boolean(runtimeOnly && runtimeGrant && !appMcpControlsThisTab());
            const coinUserId = previewAuth.userIdRef.current;
            const coinToken = live
              ? await ensureBuildApiToken(['coins:charge', 'rewards:claim'], previewAuth)
              : null;
            response = await runBuildRuntimeCoinRequest(type, payload, {
              live,
              // Box limits are per app; the box's app name is the server's
              // approved snapshot, never activeBuild.title.
              appKey: String(activeBuild.id),
              confirm: requestBuildCoinConfirmationRef.current,
              newRequestId: () =>
                globalThis.crypto?.randomUUID?.() ||
                `coin-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`,
              request: live
                ? (operation, body) =>
                    requestRefs.requestBuildCoinsRef.current({
                      buildId: activeBuild.id,
                      operation,
                      payload: body,
                      token: coinToken,
                      runtimeGrant,
                      runtimeArtifactVersionId: activeBuild.publishedArtifactVersionId,
                      userId: coinUserId
                    })
                : (operation, body) =>
                    requestRefs.requestBuildCoinPreviewRef.current({
                      buildId: activeBuild.id,
                      operation,
                      payload: body
                    })
            });
            // Canonical balance from the server's receipt response only.
            if (
              live &&
              coinUserId &&
              previewAuth.userIdRef.current === coinUserId &&
              Number.isFinite(response?.balances?.coins)
            ) {
              onSetUserStateRef.current({
                userId: coinUserId,
                newState: { twinkleCoins: response.balances.coins }
              });
            }
            break;
          }

          case 'notifications:get-subject-update-subscription': {
            const notificationsReadToken = await ensureBuildApiToken(
              ['notifications:read'],
              previewAuth
            );
            response =
              await requestRefs.getBuildSubjectUpdateSubscriptionRef.current({
                buildId: activeBuild.id,
                subjectId: payload?.subjectId,
                token: notificationsReadToken
              });
            break;
          }

          case 'notifications:get-subscription': {
            const notificationsReadToken = await ensureBuildApiToken(
              ['notifications:read'],
              previewAuth
            );
            response =
              await requestRefs.getBuildNotificationSubscriptionRef.current({
                buildId: activeBuild.id,
                channelKey: payload?.channelKey,
                targetKey: payload?.targetKey,
                token: notificationsReadToken
              });
            break;
          }

          case 'notifications:subscribe': {
            const notificationsWriteToken = await ensureBuildApiToken(
              ['notifications:write'],
              previewAuth
            );
            response =
              await requestRefs.subscribeToBuildNotificationsRef.current({
                buildId: activeBuild.id,
                channelKey: payload?.channelKey,
                targetKey: payload?.targetKey,
                launchTarget: payload?.launchTarget,
                token: notificationsWriteToken
              });
            break;
          }

          case 'notifications:unsubscribe': {
            const notificationsWriteToken = await ensureBuildApiToken(
              ['notifications:write'],
              previewAuth
            );
            response =
              await requestRefs.unsubscribeFromBuildNotificationsRef.current({
                buildId: activeBuild.id,
                channelKey: payload?.channelKey,
                targetKey: payload?.targetKey,
                token: notificationsWriteToken
              });
            break;
          }

          case 'notifications:subscribe-many': {
            const notificationsWriteToken = await ensureBuildApiToken(
              ['notifications:write'],
              previewAuth
            );
            response =
              await requestRefs.subscribeToBuildNotificationsBatchRef.current({
                buildId: activeBuild.id,
                subscriptions: payload?.subscriptions,
                token: notificationsWriteToken
              });
            break;
          }

          case 'notifications:unsubscribe-many': {
            const notificationsWriteToken = await ensureBuildApiToken(
              ['notifications:write'],
              previewAuth
            );
            response =
              await requestRefs.unsubscribeFromBuildNotificationsBatchRef.current(
                {
                  buildId: activeBuild.id,
                  subscriptions: payload?.subscriptions,
                  token: notificationsWriteToken
                }
              );
            break;
          }

          case 'notifications:notify-subscribers': {
            const notificationsEmitToken = await ensureBuildApiToken(
              ['notifications:emit'],
              previewAuth
            );
            response = await requestRefs.notifyBuildSubscribersRef.current({
              buildId: activeBuild.id,
              channelKey: payload?.channelKey,
              targetKey: payload?.targetKey,
              eventKey: payload?.eventKey,
              label: payload?.label,
              title: payload?.title,
              summary: payload?.summary,
              body: payload?.body,
              launchTarget: payload?.launchTarget,
              payload: payload?.payload,
              token: notificationsEmitToken
            });
            break;
          }

          case 'notifications:subscribe-subject-updates': {
            const notificationsWriteToken = await ensureBuildApiToken(
              ['notifications:write'],
              previewAuth
            );
            response =
              await requestRefs.subscribeToBuildSubjectUpdatesRef.current({
                buildId: activeBuild.id,
                subjectId: payload?.subjectId,
                target: payload?.target,
                token: notificationsWriteToken
              });
            break;
          }

          case 'notifications:unsubscribe-subject-updates': {
            const notificationsWriteToken = await ensureBuildApiToken(
              ['notifications:write'],
              previewAuth
            );
            response =
              await requestRefs.unsubscribeFromBuildSubjectUpdatesRef.current({
                buildId: activeBuild.id,
                subjectId: payload?.subjectId,
                token: notificationsWriteToken
              });
            break;
          }

          case 'conceptLab:createFrame': {
            // A pure source transformation. No reward access, host execution,
            // or assistant handoff. The app receives only its own content.
            const html = payload?.html;
            if (
              typeof html !== 'string' ||
              !html.trim() ||
              html.length > 65536 ||
              new TextEncoder().encode(html).length > 65536
            ) {
              throw createPreviewBridgeError(
                'Invalid artifact content.',
                'invalid_artifact'
              );
            }
            response = createConceptLabFrameSource(html);
            break;
          }

          case 'conceptLab:askAssistant': {
            const viewer = getViewerInfo(previewAuth);
            if (authHostRef?.current) {
              throw createPreviewBridgeError(
                'Zero and Ciel are available on Twinkle.',
                'assistant_unavailable'
              );
            }
            if (
              !previewAuth.userIdRef.current ||
              isGuestViewerActive(previewAuth) ||
              !viewer.isLoggedIn ||
              viewer.accountKind !== 'member'
            ) {
              throw createPreviewBridgeError(
                'Sign in to Twinkle to ask Zero or Ciel about this Concept Lab.',
                'twinkle_account_required'
              );
            }
            // Require explicit user gesture (fail-closed) so a Build app can
            // never silently hijack or pop open the Assistant Dock on load.
            if (
              typeof navigator === 'undefined' ||
              !(navigator as any).userActivation?.isActive
            ) {
              throw createPreviewBridgeError(
                'Tap the Ask Zero / Ciel button directly to open the assistant.',
                'user_gesture_required'
              );
            }
            const MATH_LAB_BUILD_ID = 2460;
            const isMathLabApp = Number(activeBuild.id) === MATH_LAB_BUILD_ID;
            const isOwnBuildPreview =
              Number(activeBuild.userId) ===
              Number(previewAuth.userIdRef.current);
            if (!isMathLabApp && !isOwnBuildPreview) {
              throw createPreviewBridgeError(
                'Concept Lab assistant handoff is not enabled for this app.',
                'concept_lab_handoff_not_allowed'
              );
            }
            const assistant: 'Zero' | 'Ciel' =
              payload?.assistant === 'Ciel' ? 'Ciel' : 'Zero';
            const title = String(payload?.title || 'Math Lab Concept Lab')
              .trim()
              .slice(0, 120);
            const summary = String(payload?.summary || title)
              .trim()
              .slice(0, 280);
            const puzzlePrompt = String(payload?.puzzlePrompt || '')
              .trim()
              .slice(0, 500);
            let state: Record<string, unknown> | null = null;
            if (
              payload?.state &&
              typeof payload.state === 'object' &&
              !Array.isArray(payload.state)
            ) {
              try {
                const json = JSON.stringify(payload.state);
                if (json && json.length <= 2048) {
                  state = JSON.parse(json);
                }
              } catch {
                state = null;
              }
            }
            openAssistantDock(assistant, {
              kind: 'page',
              label: title,
              path: `/app/${activeBuild.id}`,
              excerpt: puzzlePrompt || summary,
              activeLabContext: {
                sourceKind: isMathLabApp ? 'math_lab' : 'zero_chat',
                title,
                summary,
                ...(puzzlePrompt ? { puzzlePrompt } : {}),
                ...(state ? { state } : {})
              }
            });
            response = { ok: true, assistant };
            break;
          }

          case 'voice:request': {
            if (authHostRef?.current) {
              throw createPreviewBridgeError(
                'Voice chat is available on Twinkle.',
                'voice_unavailable'
              );
            }
            if (
              isInstanceRef.current ||
              !isOfficialTwinkleWorldBuild(activeBuild, {
                adminUserId: ADMIN_USER_ID
              })
            ) {
              throw createPreviewBridgeError(
                'Voice chat is not enabled for this app.',
                'voice_unavailable'
              );
            }
            if (
              !previewAuth.userIdRef.current ||
              isGuestViewerActive(previewAuth)
            ) {
              triggerGuestRestriction(previewAuth);
              break;
            }
            const viewer = getViewerInfo(previewAuth);
            if (!viewer.isLoggedIn || viewer.accountKind !== 'member') {
              throw createPreviewBridgeError(
                'Sign in to Twinkle to use voice chat.',
                'twinkle_account_required'
              );
            }
            // Fail-closed user gesture requirement so an app can never silently
            // ring peers or trigger mic prompts on load.
            if (
              typeof navigator === 'undefined' ||
              !(navigator as any).userActivation?.isActive
            ) {
              throw createPreviewBridgeError(
                'Tap the Voice button directly to start a voice call.',
                'user_gesture_required'
              );
            }
            const targetUserId = Number(payload?.userId || 0);
            if (!Number.isSafeInteger(targetUserId) || targetUserId <= 0) {
              throw createPreviewBridgeError(
                'Valid target userId is required.',
                'voice_invalid_target'
              );
            }
            // Never forward untrusted iframe-supplied username/profilePicUrl to
            // the top-level host overlay; canonical identity comes from Twinkle.
            response = await requestPeerVoiceCall({
              userId: targetUserId,
              buildId: activeBuild.id
            });
            break;
          }

          case 'voice:hangup': {
            if (
              authHostRef?.current ||
              isInstanceRef.current ||
              !previewHostVisibleRef.current ||
              !isOfficialTwinkleWorldBuild(activeBuild, {
                adminUserId: ADMIN_USER_ID
              })
            ) {
              throw createPreviewBridgeError(
                'Voice chat is not enabled for this app.',
                'voice_unavailable'
              );
            }
            const currentVoice = getPeerVoiceSnapshot();
            if (
              currentVoice.status !== 'idle' &&
              currentVoice.ownerBuildId !== null &&
              Number(currentVoice.ownerBuildId) !== Number(activeBuild.id)
            ) {
              throw createPreviewBridgeError(
                'Only the app that started this voice call can end it.',
                'voice_forbidden'
              );
            }
            hangupPeerVoiceCall('app_hangup');
            response = { ok: true };
            break;
          }

          default: {
            // Generic Twinkle.minecraft relay: minecraft:read:<route> and
            // minecraft:write:<route> go straight to the API's
            // /api/minecraft/<route> with that scope. The API decides who
            // may call what, so new SDK methods need no host release.
            const relay = /^minecraft:(read|write):([a-z][a-z0-9-]*(?:\/[a-z][a-z0-9-]*)?)$/.exec(
              String(type)
            );
            if (!relay) {
              if (!isInstanceRef.current) {
                void armUpdateIfDeployedBundleNewer();
                // The frame's SDK now tells the player and may ask this page
                // to reload (host:reload).
                noteHostUpdateRequired();
              }
              throw createPreviewBridgeError(
                `This page needs to be reloaded to use this feature (${String(type)}). Refresh the page and try again.`,
                'host_update_required'
              );
            }
            // Signed-out visitors can play games built on play areas: only the
            // play-area reads go to the API's public twin (no token, no banner).
            const publicRead = isPublicMinecraftRead({
              access: relay[1],
              route: relay[2],
              guest: isGuestViewerActive(previewAuth)
            });
            const minecraftToken = publicRead
              ? undefined
              : await ensureBuildApiToken(
                  [relay[1] === 'write' ? 'content:write' : 'content:read'],
                  previewAuth
                );
            response = await requestRefs.getBuildMinecraftDataRef.current({
              buildId: activeBuild.id,
              resource: relay[2],
              body: payload || {},
              token: minecraftToken,
              publicRead
            });
            break;
          }
        }

        const iframeResponse = sanitizeBuildAppAiUsagePolicyPayload(response);
        sourceWindow.postMessage(
          {
            source: 'twinkle-parent',
            id,
            previewNonce: previewMessageNonce,
            payload: iframeResponse
          },
          previewMessageTargetOrigin
        );
        shownToPlayer?.record({ type, payload, response, buildId: Number(activeBuildId) });
        if (pendingWorldModalRequest) {
          const modalRequestToDispatch = pendingWorldModalRequest;
          window.setTimeout(() => {
            dispatchWorldModalRequest(modalRequestToDispatch);
          }, 0);
        }
        if (pendingHostNavigationUrl) {
          window.setTimeout(() => {
            navigateHostContentRef.current(pendingHostNavigationUrl);
          }, 0);
        }
        if (pendingHostReload) {
          // After the answer is posted, so the frame hears "reloading".
          window.setTimeout(performHostUpdateReload, 0);
        }
      } catch (error: any) {
        // Twinkle AI is for Twinkle members: on the lite host, a guest's or
        // an app-only player's AI action shows the AI banner (before the
        // generic sign-in hint, which then stays quiet)
        // Any twinkle_account_required refusal, whatever the request (AI,
        // character chat, newspaper, Word Master generation: audit G5); and
        // a guest's try at one of those AI requests.
        const aiRequest = isAiAccountBridgeRequestType(type);
        if (
          error?.code === 'twinkle_account_required' ||
          (aiRequest && error?.code === 'guest_restricted')
        ) {
          previewAuth.onAiNeedsAccount?.();
        }
        // Coins and XP refused for an app player (a linked one on the app's
        // password session gets "Continue with Twinkle": audit G7)
        if (error?.code === 'app_account_no_rewards') {
          previewAuth.onRewardsNeedMember?.();
        }
        if (
          error?.code === 'guest_restricted' &&
          isGuestViewerActive(previewAuth)
        ) {
          previewAuth.setGuestRestrictionBannerVisible(true);
        }
        if (error?.aiUsagePolicy && typeof error.aiUsagePolicy === 'object') {
          onAiUsagePolicyUpdateRef.current?.(error.aiUsagePolicy);
        }
        if (type === 'world:join' && !error?.reachedServer) {
          // Only count failures that never reached the backend (auth wait
          // timeout, socket disconnected/not-ready, no ack). Server-acked
          // rejections are excluded — the backend already logged those as join
          // rows, so emitting a bridge row would double-count them.
          emitWorldBridgeTelemetry({
            buildId: previewAuth.buildRef.current?.id ?? null,
            worldKey: payload?.worldKey,
            roomKey: payload?.roomKey,
            instanceId: payload?.instanceId,
            outcome: 'error',
            stage: 'handler',
            messageType: 'world:join',
            errorCode: getPreviewBridgeErrorCode(error),
            message: error?.message
          });
        }
        const rawErrorDetails = buildPreviewBridgeErrorDetails(type, error);
        const errorDetails =
          sanitizeBuildAppAiUsagePolicyPayload(rawErrorDetails);
        sourceWindow.postMessage(
          {
            source: 'twinkle-parent',
            id,
            previewNonce: previewMessageNonce,
            error: error.message || 'Unknown error',
            errorCode: getPreviewBridgeErrorCode(error),
            ...(errorDetails && Object.keys(errorDetails).length > 0
              ? { errorDetails }
              : {})
          },
          previewMessageTargetOrigin
        );
      }
    }

    window.addEventListener('message', handleMessage);
    window.addEventListener(
      TWINKLE_SOCKET_AUTH_READY_EVENT,
      handleSocketAuthReady
    );
    for (const event of playerEvents) socket.on(event, refreshPlayerRoom);
    const unsubscribePlayerBlocks = subscribeBlockList(() => refreshPlayerRoom());
    socket.on('build_app_chat_event', handleBuildRuntimeChatEvent);
    socket.on('build_app_world_event', handleBuildRuntimeWorldEvent);
    socket.on('build_app_world_rtc_signal', handleBuildRuntimeWorldRtcSignal);
    socket.on('build_app_land_event', handleBuildRuntimeLandEvent);
    socket.on('disconnect', handleBuildRuntimeWorldSocketDisconnect);
    socket.on(
      'image_generation_status_received',
      handleAiImageGenerationStatus
    );
    document.addEventListener(
      'visibilitychange',
      handleBuildLiveHostVisibilityChange
    );
    scheduleBuildLiveHostReconciliation(0);
    return () => {
      buildLiveHostDisposed = true;
      window.clearTimeout(appMcpPollTimer);
      window.clearTimeout(buildLiveHostReconcileTimer);
      if (appMcpRuntime) appMcpRuntime.stopped = true;
      appHelperBridgeRef.current = null;
      window.removeEventListener('message', handleMessage);
      window.removeEventListener(
        TWINKLE_SOCKET_AUTH_READY_EVENT,
        handleSocketAuthReady
      );
      for (const event of playerEvents) socket.off(event, refreshPlayerRoom);
      unsubscribePlayerBlocks();
      playerSubscribers.clear();
      socket.off('build_app_chat_event', handleBuildRuntimeChatEvent);
      socket.off('build_app_world_event', handleBuildRuntimeWorldEvent);
      socket.off('build_app_world_rtc_signal', handleBuildRuntimeWorldRtcSignal);
      socket.off('build_app_land_event', handleBuildRuntimeLandEvent);
      socket.off('disconnect', handleBuildRuntimeWorldSocketDisconnect);
      socket.off(
        'image_generation_status_received',
        handleAiImageGenerationStatus
      );
      document.removeEventListener(
        'visibilitychange',
        handleBuildLiveHostVisibilityChange
      );
      for (const subscriptionKey of chatSubscriptions.keys()) {
        const [rawBuildId, ...roomKeyParts] = subscriptionKey.split(':');
        const subscribedBuildId = Number(rawBuildId);
        const subscribedRoomKey = roomKeyParts.join(':');
        if (!subscribedBuildId || !subscribedRoomKey) continue;
        unsubscribeBuildRuntimeChatRoom(subscribedBuildId, subscribedRoomKey);
      }
      chatSubscriptions.clear();
      sitePresenceSubscribers.clear();
      teardownSitePresenceFeed();
      generalChatSubscribers.clear();
      teardownGeneralChatFeed();
      boardGamesDisposed = true;
      boardGamesSubscribers.clear();
      teardownBoardGamesFeed();
      if (onSitePresenceVisibleRef.current === scheduleSitePresencePush) {
        onSitePresenceVisibleRef.current = null;
      }
      if (onBoardGamesVisibleRef.current === handleBoardGamesVisible) {
        onBoardGamesVisibleRef.current = null;
      }
      for (const target of activeAiImageStatusTargets.values()) {
        if (target.completionFallbackTimer) {
          window.clearTimeout(target.completionFallbackTimer);
        }
      }
      activeAiImageStatusTargets.clear();
      leaveAllWorldSessions();
      rtcTransport.destroy();
      for (const active of activeBuildLiveSafetyGrants.values()) {
        if (active.expiryTimer !== null) {
          window.clearTimeout(active.expiryTimer);
        }
        settleRetiredBuildLiveSafetyGrant(active);
      }
      activeBuildLiveSafetyGrants.clear();
      for (const sessionId of activeBuildLiveHostSessions.keys()) {
        settleRetiredBuildLiveHostSession(sessionId);
      }
      activeBuildLiveHostSessions.clear();
      terminalBuildLiveHostSessions.clear();
      onBuildLiveSafetyHostSessionsChange([]);
      requestBuildLiveSafetyStopRef.current = null;
      if (resetWorldSessionsRef.current) {
        resetWorldSessionsRef.current = null;
      }
      if (onPreviewFrameRetiredRef.current === handlePreviewFrameRetired) {
        onPreviewFrameRetiredRef.current = null;
      }
      if (usedBuildChessEngine) {
        activeChessBridgeUsers = Math.max(0, activeChessBridgeUsers - 1);
        if (activeChessBridgeUsers === 0) {
          disposeBuildChessEngine();
        }
      }
    };
  }, [
    appMcpSessionId,
    appHelperBridgeRef,
    appHelperEventsRef,
    authHostRef,
    guestLeaderboardsReadOnly,
    guestPrivateDbRef,
    appHelperRelayStateRef,
    buildId,
    capabilitySnapshotRef,
    imageGenerationController,
    musicGenerationController,
    messageTargetFrameRef,
    navigateHostContentRef,
    navigatePreviewFrameRef,
    onAppTextEntryRef,
    onBuildLiveSafetyHostSessionsChange,
    previewAuth,
    previewCodeSignatureRef,
    previewFrameMetaRef,
    previewFrameSourcesRef,
    previewTransitioningRef,
    onPreviewFrameRetiredRef,
    onPreviewFrameBridgeConfirmedRef,
    primaryIframeRef,
    requestRefs,
    runtimeUploadsSyncRef,
    onAiUsagePolicyUpdateRef,
    requestBuildImageGenerationConfirmationRef,
    requestBuildMusicGenerationConfirmationRef,
    requestBuildMediaActionConfirmationRef,
    requestBuildCoinConfirmationRef,
    requestBuildAppLinkRef,
    requestAppChatReportRef,
    appReportHostRef,
    requestBuildLiveSafetyStopRef,
    requestCardCraftSelectionRef,
    aiCardSummonHostRef,
    openLandTradeRef,
    openWorldInboxRef,
    requestWorldTradeRef,
    enterInstanceHostRef,
    onExitInstanceRef,
    onEscapeInstanceRef,
    runtimeExplorationPlanRef,
    runtimeOnly,
    secondaryIframeRef,
    setRuntimeObservationState,
    userId
  ]);
}
