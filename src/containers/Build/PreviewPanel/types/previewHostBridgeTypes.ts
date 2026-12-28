import type { AppReportHost } from '../hooks/useHostConfirmations';
import type { AppChatReportRequest } from '../helpers/appChatReport';
import type { CoinConfirmRequest } from '~/components/Build/Coins/coinConfirmText';
import type {
  Dispatch,
  MutableRefObject,
  RefObject,
  SetStateAction
} from 'react';
import type { BuildCapabilitySnapshot } from '../../types/capabilityTypes';
import type { PreviewCaptureScratch } from '../helpers/previewCaptureScratch';
import type {
  BuildRuntimeExplorationPlan,
  BuildRuntimeObservationState
} from '../../types/runtimeObservationTypes';
import type {
  PreviewFrameMeta,
  PreviewFrameRetiredHandler,
  PreviewLaunchTarget,
  PreviewMountContext,
  PreviewRuntimeUploadsSyncPayload
} from './index';
import type { PreviewHostBridgeAuth } from '../helpers/previewBridgeAuth';
import type {
  AppHelperBridge,
  AppHelperEvents,
  AppHelperRelayState
} from './appHelperTypes';
import type { PreviewHostBridgeRequestRefs } from '../helpers/previewBridgeRequestRefs';
import type { AiCardSummonHost } from '../helpers/aiCardSummonBridge';
import type { EnterInstanceHost } from '../helpers/buildInstanceBridge';
import type {
  AppLinkBridgeHandlerRequest,
  AppLinkBridgeResult
} from '../helpers/appLinkBridge';
import type {
  BuildRuntimeImageGenerationConfirmationRequest,
  BuildRuntimeMusicGenerationConfirmationRequest
} from '../helpers/buildRuntimeImageGeneration';
import type {
  WorldTradeModalRequest,
  WorldTradeModalResult
} from '../WorldTradeModalHost';

export interface BuildMediaActionConfirmationRequest {
  kind:
    | 'photo'
    | 'clip'
    | 'clip-upload'
    | 'live'
    | 'live-watch'
    | 'replay-watch'
    | 'replay-delete';
  audio: boolean;
  saveReplay?: boolean;
}

// Twinkle.cardCraft.craft: the host asks the player to pick/confirm a card.
// Resolves with the confirmed card id, or null when the player cancels.
export interface BuildCardCraftSelectionRequest {
  mode: 'live' | 'preview';
  buildId: number;
  appTitle: string;
  cardId: number | null;
  acceptedLevels: number[];
  energyCostPercent?: number;
  energyRemainingPercent?: number;
}

export interface BuildLiveSafetyHostSession {
  sessionId: string;
  status: string;
  statusConfirmed: boolean;
  hardEndsAt: number | null;
  updatedAt: number;
}

export interface BuildLiveSafetyStopRequest {
  sessionId: string;
}

export interface UsePreviewHostBridgeArgs {
  runtimeOnly: boolean;
  previewHostVisible?: boolean;
  instanceOverlayActive?: boolean;
  appLifecycleSource?: string | null;
  // a Lumine capture's throwaway SDK store (helpers/previewCaptureScratch.ts)
  captureScratch?: PreviewCaptureScratch | null;
  // a thumbnail/view_preview capture's frame source (not the app's own run)
  previewSrcOverride?: string | null;
  appMcpSessionId: string | null;
  buildId: number;
  buildIsPublic: boolean | number | null | undefined;
  isOwner: boolean;
  userId: number | null;
  username: string | null;
  ageTier: 'kid' | 'teen' | 'adult';
  profilePicUrl: string | null;
  resolvedCapabilitySnapshot: BuildCapabilitySnapshot | null;
  resolvedRuntimeExplorationPlan: BuildRuntimeExplorationPlan | null;
  audioMuted: boolean;
  mountContext: PreviewMountContext | null;
  launchTarget: PreviewLaunchTarget | null;
  capabilitySnapshotRef: RefObject<BuildCapabilitySnapshot | null>;
  runtimeExplorationPlanRef: RefObject<BuildRuntimeExplorationPlan | null>;
  messageTargetFrameRef: RefObject<'primary' | 'secondary'>;
  navigateHostContentRef: RefObject<(url: string) => void>;
  navigatePreviewFrameRef: RefObject<((src: string) => string | null) | null>;
  previewCodeSignatureRef: RefObject<string | null>;
  previewFrameMetaRef: RefObject<{
    primary: PreviewFrameMeta;
    secondary: PreviewFrameMeta;
  }>;
  previewFrameSourcesRef: RefObject<{
    primary: string | null;
    secondary: string | null;
  }>;
  previewFrameSources: {
    primary: string | null;
    secondary: string | null;
  };
  previewFrameReady: {
    primary: boolean;
    secondary: boolean;
  };
  previewTransitioningRef: RefObject<boolean>;
  onPreviewFrameRetiredRef: RefObject<PreviewFrameRetiredHandler | null>;
  onPreviewFrameBridgeConfirmedRef?: RefObject<
    ((frame: 'primary' | 'secondary') => void) | null
  >;
  primaryIframeRef: RefObject<HTMLIFrameElement | null>;
  secondaryIframeRef: RefObject<HTMLIFrameElement | null>;
  setRuntimeObservationState: Dispatch<
    SetStateAction<BuildRuntimeObservationState>
  >;
  previewAuth: PreviewHostBridgeAuth;
  requestRefs: PreviewHostBridgeRequestRefs;
  runtimeUploadsSyncRef: RefObject<
    ((payload: PreviewRuntimeUploadsSyncPayload | null) => void) | null
  >;
  onAiUsagePolicyUpdateRef: RefObject<
    ((aiUsagePolicy: Record<string, any>) => void) | null
  >;
  requestBuildImageGenerationConfirmationRef: RefObject<
    | ((
        request: BuildRuntimeImageGenerationConfirmationRequest
      ) => Promise<boolean>)
    | null
  >;
  requestBuildMusicGenerationConfirmationRef: RefObject<
    | ((
        request: BuildRuntimeMusicGenerationConfirmationRequest
      ) => Promise<boolean>)
    | null
  >;
  requestBuildMediaActionConfirmationRef: RefObject<
    ((request: BuildMediaActionConfirmationRequest) => Promise<boolean>) | null
  >;
  // Twinkle.app.openLink: the website's own "Open example.com?" sheet.
  requestBuildAppLinkRef?: RefObject<
    ((request: AppLinkBridgeHandlerRequest) => Promise<AppLinkBridgeResult>) | null
  >;
  // Twinkle.chat.reportMessage, Twinkle.minecraft.reportChat and
  // Twinkle.sharedDb.reportEntry: the website's own report window. False when one is already open.
  requestAppChatReportRef?: RefObject<
    ((request: AppChatReportRequest) => boolean) | null
  >;
  // Twinkle's own Report button: what it lists, and how it sends a pick.
  appReportHostRef?: RefObject<AppReportHost | null>;
  // Twinkle.coins: the website's own purchase / offer confirmation.
  requestBuildCoinConfirmationRef: RefObject<
    ((request: CoinConfirmRequest) => Promise<boolean>) | null
  >;
  requestCardCraftSelectionRef: RefObject<
    | ((request: BuildCardCraftSelectionRequest) => Promise<number | null>)
    | null
  >;
  // Twinkle.aiCards.summon: the website's own "Summon an AI Card?" box and
  // the member-session summon request (useHostConfirmations). twin-kle.com
  // only; unset on an app's own address (lite host), where the bridge
  // answers { ok: false, reason: 'open_on_twinkle' }.
  aiCardSummonHostRef?: RefObject<AiCardSummonHost | null>;
  // Twinkle.app.enterInstance / exitInstance / isInstance:
  // isInstance=true when this bridge serves a child inside an enterInstance
  // overlay (enforces max nesting depth = 1 and routes exitInstance back).
  isInstance?: boolean;
  enterInstanceHostRef?: RefObject<EnterInstanceHost | null>;
  onExitInstanceRef?: RefObject<
    ((payload?: Record<string, unknown>) => void) | null
  >;
  onEscapeInstanceRef?: RefObject<(() => void) | null>;
  onBuildLiveSafetyHostSessionsChange: (
    sessions: BuildLiveSafetyHostSession[]
  ) => void;
  requestBuildLiveSafetyStopRef: RefObject<
    ((request: BuildLiveSafetyStopRequest) => Promise<void>) | null
  >;
  appHelperRelayStateRef: MutableRefObject<AppHelperRelayState>;
  appHelperBridgeRef: MutableRefObject<AppHelperBridge | null>;
  appHelperEventsRef: RefObject<AppHelperEvents | null>;
  // The app's SDK says a text field inside the frame gained or lost focus
  // (keyboard:focus), handled by useAppFrameKeyboard.
  onAppTextEntryRef: RefObject<
    ((editing: boolean, sourceWindow: Window) => void) | null
  >;
  // An app's own address only (src/liteHost): a signed-out visitor's
  // Twinkle.privateDb answers from this device (liteHost/guestStore.ts)
  // instead of asking them to sign in. Unset on twin-kle.com.
  guestPrivateDbRef?: RefObject<GuestPrivateDb | null>;
  // An app's own address only: signed-out visitors read leaderboards but
  // don't post to them (a score posts once they sign in).
  guestLeaderboardsReadOnly?: boolean;
  // Official Twinkle World 1:1 trade modal host (PreviewPanel on twin-kle.com).
  // Unset on LiteHost, where world:start-trade refuses cleanly.
  openLandTradeRef?: RefObject<((request: LandTradeRequest) => void) | null>;
  openWorldInboxRef?: RefObject<((request: WorldInboxRequest) => void) | null>;
  requestWorldTradeRef?: RefObject<
    ((request: WorldTradeModalRequest) => Promise<WorldTradeModalResult>) | null
  >;
  // An app's own address only: Twinkle.auth's sign-in, sign-up and sign-out
  // open the lite host's own flows, and Twinkle.ai.getCoverage asks the API.
  // Unset on twin-kle.com (sign-in opens the website's box; an app never signs
  // a member out of the website).
  authHostRef?: RefObject<LiteAuthHost | null>;
}

export interface LiteAuthHost {
  surface: 'address' | 'domain';
  signIn(): Promise<void>;
  signUp(): Promise<void>;
  signOut(): Promise<void>;
  aiCoverage(): Promise<unknown>;
  // the app subscribed to Twinkle.auth.onChange (no reload on sign-in/out)
  markWatched?(): void;
  // true while the lite host is reloading the frame for an identity change
  isReloadingForIdentity?(): boolean;
}

export interface GuestPrivateDb {
  get(key: unknown): unknown;
  list(options: { prefix?: unknown; limit?: unknown; cursor?: any }): unknown;
  set(key: unknown, value: unknown): unknown;
  remove(key: unknown): unknown;
  compareAndSet(options: {
    key: unknown;
    expectedValue: unknown;
    value: unknown;
    operationId?: unknown;
  }): unknown;
}

export interface WorldInboxRequest {
  viewerId: number;
  send: (recipientId: number, content: string) => Promise<{channelId: number; messageId: number}>;
}

export interface LandTradeRequest {
  viewerId:number;
  keys:string[];
  release:(confirmed:boolean)=>void;
}
