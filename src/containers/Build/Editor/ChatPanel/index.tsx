import LatestReplyShow from './LatestReplyShow';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import SegmentedToggle from '~/components/Buttons/SegmentedToggle';
import { useAppContext, useKeyContext, useViewContext } from '~/contexts';
import { workshopThemeClass } from './workshopTheme';
import BranchMainUpdateNotice from '../BranchMainUpdateNotice';
import MainProjectButton from '../MainProjectButton';
import ThreeVendorUpgradeNotice from '../ThreeVendorUpgradeNotice';
import Composer from './Composer';
import SecretPromptBubble from './SecretPromptBubble';
import { BUILT_IN_AI_PROMPT } from './SecretNotice';
import { latestSecretRequest, resolveSecretCard } from './helpers/appSecretRequest';
import useAppReferences from './hooks/useAppReferences';
import { MovableNode, MovableSlot, useMovableHost } from './MovableNode';
import useChatPanelSpace from './hooks/useChatPanelSpace';
import Header from './Header';
import RuntimeUploadsModal from './RuntimeUploadsModal';
import SheetTabs from './SheetTabs';
import Transcript from './Transcript';
import { useRoadmapSurfaces } from './Roadmap';
import RoadmapWorkspace from './Roadmap/RoadmapWorkspace';
import {
  resolveProposalAnswered,
  resolveRoadmapCheckActivity,
  roadmapHidesFollowUp
} from '../helpers/roadmap';
import {
  BUILD_WORKSPACE_COMPACT_LANDSCAPE_MEDIA_QUERY,
  BUILD_WORKSPACE_COMPACT_MEDIA_QUERY
} from '../constants';
import { resolveChatStickToBottom } from '~/helpers/chatStickToBottom';
import { ideaCardReplacesFollowUp } from '../helpers/ideaCard';
import { LUMINE_MODE_LABELS } from '../helpers/lumineModelSelection';
import { resolveLumineEnergyPreflight } from '../helpers/lumineEnergySteps';
import { type ChatPanelCommunicationMode, type ChatPanelProps } from './types';
import BranchSendToOwnerStrip from './BranchSendToOwnerStrip';
import { buildLumineRuntimeDebugSnapshot } from './helpers/runtimeDebug';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';

const panelClass = css`
  display: flex;
  flex-direction: column;
  flex: 1 1 0;
  height: 100%;
  width: 100%;
  min-height: 0;
  overflow: hidden;
  border-right: 1px solid var(--ui-border);
  background: #fff;
  ${workshopThemeClass};
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    border-right: none;
    border-bottom: 1px solid var(--ui-border);
  }
`;

const communicationTabsClass = css`
  display: flex;
  justify-content: center;
  padding: 0.75rem 0.9rem;
  border-bottom: 1px solid var(--ui-border);
  background: #fff;
  flex-shrink: 0;
`;

const communicationHeaderClass = css`
  display: grid;
  grid-template-columns: minmax(max-content, 1fr) minmax(0, auto) minmax(
      0,
      1fr
    );
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 0.9rem;
  border-bottom: 1px solid var(--ui-border);
  background: #fff;
  flex-shrink: 0;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    display: flex;
    justify-content: center;
  }
`;

const returnToTeamChannelBannerClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  padding: 0.65rem 1.1rem;
  background-color: #eff6ff;
  border-bottom: 1px solid #dbeafe;
  flex-shrink: 0;
`;

const returnToTeamChannelBtnClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  border: 1px solid #93c5fd;
  background: #ffffff;
  color: #1d4ed8;
  border-radius: 999px;
  padding: 0.35rem 0.95rem;
  font-size: 1.25rem;
  font-weight: 700;
  cursor: pointer;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #eff6ff;
    }
  }
`;

const communicationHeaderTabsSlotClass = css`
  justify-self: center;
  min-width: 0;
  max-width: 100%;
  overflow-x: auto;
`;

const communicationHeaderSpacerClass = css`
  min-width: 0;
`;

/* In compact layouts the whole communication header is hidden. */
const desktopOnlyMainButtonClass = css`
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    display: none;
  }
`;

// The transcript takes the remaining conversation space. Compact settings
// and the plan summary leave room for reading without shrinking the composer.
const scrollAreaClass = css`
  flex: 1;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 1.2rem;
  background: #fff;
  min-height: min(8rem, 20%);
  @media (max-height: 560px) {
    min-height: min(4rem, 10%);
  }
`;

const peoplePaneClass = css`
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: #fff;
`;

const lumineSurfaceClass = css`
  position: relative;
  display: flex;
  flex: 1;
  min-height: 0;
  min-width: 0;
`;

const lumineConversationClass = css`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  min-width: 0;
`;

const mainUpdateNoticePlacementClass = css`
  margin: 0.85rem 1.2rem 0;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    margin: 0.75rem 1rem 0;
  }
  @media ${BUILD_WORKSPACE_COMPACT_LANDSCAPE_MEDIA_QUERY} {
    margin: 0.45rem 0.7rem 0;
  }
`;

type CommunicationMode = ChatPanelCommunicationMode;
// Three names and the way back to the app fit the smallest phones in words.
function withoutIcons<T extends { icon?: unknown }>(options: T[]) {
  return options.map((option) => ({ ...option, icon: undefined }));
}

const LUMINE_BOTTOM_SCROLL_THRESHOLD = 120;
const IDEA_CARD_TOP_GAP = 12;
// Persisted in place of a px scrollTop when the user was at the bottom, so a
// later restore can target the *current* bottom; saved px positions go stale
// whenever layout reflows (font loads, message clamping, resized panel).
const LUMINE_SCROLL_BOTTOM_SENTINEL = Number.MAX_SAFE_INTEGER;

export default function ChatPanel({
  className,
  workshopScale = 1,
  preferredCommunicationMode,
  onCommunicationModeChange,
  communicationScrollTops,
  onCommunicationScrollChange,
  showMainProjectNavigation,
  onOpenMainProject,
  peoplePanel,
  unifiedProjectChannelPanel,
  unifiedProjectChannelActive = false,
  onReturnToTeamChannel,
  versionsPanel,
  luminePanelOverride,
  lumineTabLabel = 'Lumine',
  lumineTabIcon = 'sparkles',
  lumineChatVisibilityControl,
  lumineModelSelectionControl,
  mainUpdateNoticeControl,
  threeUpgradeNoticeControl,
  branchSendToOwnerBuild,
  messages,
  executionPlan,
  scopedPlanQuestion,
  followUpPrompt,
  pendingToolApproval,
  thumbnailNudgePrompt,
  toolApprovalBusy,
  runMode,
  generating,
  generatingStatus,
  assistantStatusSteps,
  runQueue = null,
  runMessages,
  requestId,
  agentContext,
  lifecycle,
  copilotPolicy,
  aiUsagePolicy,
  pageFeedbackEvents,
  runEvents,
  runError,
  activeStreamMessageIds,
  isOwner,
  buildId,
  chatScrollRef,
  chatEndRef,
  onChatScroll,
  secretNoticeShown,
  onDismissSecretNotice,
  onSecretDetected,
  onOpenAppSecrets,
  draftMessage,
  draftAppReferences,
  onDraftAppReferencesChange,
  draftCommentFeedback,
  onDraftCommentFeedbackChange,
  onDraftMessageChange,
  entryNotice = '',
  onDismissEntryNotice,
  onSendMessage,
  onContinueScopedPlan,
  onCancelScopedPlan,
  onRoadmapAction,
  onPlayPreview,
  roadmapPublishControl,
  updateNoteCard,
  onAcceptFollowUpPrompt,
  onAcceptFollowUpPromptOnce,
  onDismissFollowUpPrompt,
  onApproveToolRequest,
  onDeclineToolRequest,
  onThumbnailNudgeSelect,
  onOpenBuildChatUpload,
  uploadInFlight,
  runtimeUploadsModalShown,
  runtimeUploadGroups,
  runtimeUploadsNextCursor,
  runtimeUploadsLoading,
  runtimeUploadsLoadingMore,
  runtimeUploadsLoadingBuildId,
  runtimeUploadsError,
  runtimeUploadDeletingId,
  onOpenRuntimeUploadsManager,
  onCloseRuntimeUploadsManager,
  onLoadMoreRuntimeUploads,
  onLoadMoreRuntimeUploadsForBuild,
  onDeleteRuntimeUpload,
  onCreateGeneratedRuntimeAsset,
  twinkleCoins,
  purchasingGenerationReset,
  generationResetError,
  onPurchaseGenerationReset,
  onStopGeneration,
  onFixRuntimeObservationMessage,
  onDeleteMessage,
  onSeeApp,
  sheetSize = 'tall'
}: ChatPanelProps) {
  const { panelRef, compact, short, tight, tightest, wide, typing } =
    useChatPanelSpace();
  const isSheet = Boolean(onSeeApp);
  // On a phone, settings and the like give their room to the words while
  // someone types or keeps the app in view. At full height they always show.
  const stepAside = isSheet && tight && (typing || sheetSize === 'half');
  const headerHost = useMovableHost();
  const headerInRow = isSheet && !stepAside && tightest && wide;
  const normalizedWorkshopScale = Number.isFinite(workshopScale)
    ? Math.max(0.96, Math.min(1.25, workshopScale))
    : 1;
  const AI_FEATURES_DISABLED = useViewContext(
    (v) => v.state.aiFeaturesDisabled
  );
  const AI_DISABLED_NOTICE = useViewContext((v) => v.state.aiDisabledNotice);
  const setLumineHeaderMinimized = useAppContext(
    (v) => v.requestHelpers.setLumineHeaderMinimized
  );
  const onSetLumineHeaderMinimized = useAppContext(
    (v) => v.user.actions.onSetLumineHeaderMinimized
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const lumineHeaderMinimized = !!useAppContext(
    (v) => v.user.state.myState.lumineHeaderMinimized
  );
  const [minimizedPending, setMinimizedPending] = useState(false);
  const [limitsExpanded, setLimitsExpanded] = useState(false);
  const [communicationMode, setCommunicationMode] = useState<CommunicationMode>(
    () => normalizeCommunicationMode(preferredCommunicationMode)
  );
  const [studioChannelView, setStudioChannelView] = useState<
    'channel' | 'branches'
  >('channel');
  const studioChannelNavOptions = useMemo(() => {
    const opts: Array<{ value: 'channel' | 'branches'; label: string; icon: string }> = [
      { value: 'channel', label: 'Studio Channel', icon: 'comments' }
    ];
    if (versionsPanel) {
      opts.push({ value: 'branches', label: 'Branches', icon: 'code-branch' });
    }
    return opts;
  }, [versionsPanel]);
  const activeStudioChannelView =
    studioChannelView === 'branches' && versionsPanel ? 'branches' : 'channel';
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const communicationScrollTopsRef = useRef(communicationScrollTops);
  const onCommunicationScrollChangeRef = useRef(onCommunicationScrollChange);
  const lumineScrollSaveTimeoutRef = useRef<number | null>(null);
  const pendingLumineScrollTopRef = useRef<number | null>(null);
  const lastSavedLumineScrollTopRef = useRef<number | null>(null);
  const lumineScrollSnapshotRef = useRef<{
    scrollTop: number;
    stickToBottom: boolean;
  } | null>(null);
  const lumineStickToBottomRef = useRef(true);
  const lastLumineScrollTopRef = useRef<number | null>(null);
  // Set while the view is held at the top of an idea card that arrived with
  // the member at the bottom; scrollTop is where the hold last put them.
  const ideaCardHoldRef = useRef<{
    card: HTMLElement;
    scrollTop: number | null;
  } | null>(null);
  const [ideaCardMessageId, setIdeaCardMessageId] = useState(0);
  communicationScrollTopsRef.current = communicationScrollTops;
  onCommunicationScrollChangeRef.current = onCommunicationScrollChange;
  const hasPeoplePanel = Boolean(peoplePanel);
  const mainProjectNavigationShown =
    Boolean(showMainProjectNavigation) && Boolean(onOpenMainProject);
  const communicationOptions = useMemo(() => {
    const options: Array<{
      value: CommunicationMode;
      label: string;
      icon: string;
    }> = [];
    if (luminePanelOverride) {
      options.push({
        value: 'versions',
        label: lumineTabLabel,
        icon: lumineTabIcon
      });
    } else {
      options.push({
        value: 'lumine',
        label: lumineTabLabel,
        icon: lumineTabIcon
      });
      if (versionsPanel) {
        options.push({
          value: 'versions',
          label: 'Branches',
          icon: 'code-branch'
        });
      }
    }
    if (hasPeoplePanel) {
      options.push({ value: 'people', label: 'Team', icon: 'comments' });
    }
    return options;
  }, [
    hasPeoplePanel,
    luminePanelOverride,
    lumineTabIcon,
    lumineTabLabel,
    versionsPanel
  ]);
  const activeCommunicationMode = communicationOptions.some(
    (option) => option.value === communicationMode
  )
    ? communicationMode
    : communicationOptions[0]?.value || 'lumine';
  const energyPolicy = aiUsagePolicy;
  const energyDepleted =
    !!energyPolicy &&
    typeof energyPolicy.energyRemaining === 'number' &&
    energyPolicy.energyRemaining <= 0;
  // Steps each model can afford before a run starts: with not even one on
  // any model the composer is disabled, and a model that cannot read and
  // then edit is offered a lighter one (helpers/lumineEnergySteps.ts).
  const energyPreflight = resolveLumineEnergyPreflight({
    modelOptions:
      lumineModelSelectionControl?.modelOptions ||
      copilotPolicy?.lumineModelOptions ||
      [],
    selection: lumineModelSelectionControl?.value || null,
    energyRemaining: energyPolicy?.energyRemaining
  });
  // First-exchange eligibility is global across every build, so only the
  // server policy may keep an empty-battery composer enabled. The current
  // thread is not authoritative for messages sent in another workspace.
  const energyUnavailable =
    (energyDepleted || energyPreflight.noStepAffordable) &&
    copilotPolicy?.requestLimits?.firstLumineExchangeAvailable !== true;
  const aiInputDisabled = AI_FEATURES_DISABLED || energyUnavailable;
  const appReferences = useAppReferences({
    buildId,
    draftMessage,
    disabled: uploadInFlight || aiInputDisabled || !isOwner,
    apps: draftAppReferences,
    setApps: onDraftAppReferencesChange,
    feedback: draftCommentFeedback,
    setFeedback: onDraftCommentFeedbackChange,
    onDraftMessageChange,
    onSendMessage
  });
  const aiInputDisabledNotice = AI_FEATURES_DISABLED
    ? AI_DISABLED_NOTICE
    : energyUnavailable
      ? energyDepleted
        ? 'Recharge AI Energy to use Lumine.'
        : 'There’s not enough AI Energy left for Lumine to take even one step. Recharge, or come back tomorrow.'
      : '';
  const tightSelection = energyPreflight.tightSelection;
  const energyModelSwitch =
    tightSelection && lumineModelSelectionControl && !aiInputDisabled
      ? {
          message: `${LUMINE_MODE_LABELS[tightSelection.current.mode]} mode can do about ${tightSelection.currentSteps} step${tightSelection.currentSteps === 1 ? '' : 's'} with the AI Energy you have left. That usually isn’t enough to change your project. ${LUMINE_MODE_LABELS[tightSelection.lighter.mode]} mode (${tightSelection.lighter.label}) can do about ${tightSelection.lighterSteps}.`,
          buttonLabel: `Switch to ${LUMINE_MODE_LABELS[tightSelection.lighter.mode]}`,
          busy: Boolean(lumineModelSelectionControl.loading),
          onSwitch: () =>
            lumineModelSelectionControl.onSave({
              model: tightSelection.lighter.model,
              mode: tightSelection.lighter.mode,
              reasoningEffort: tightSelection.lighter.defaultReasoningEffort
            })
        }
      : null;
  const currentActivity = useMemo(() => {
    // The roadmap checker grading a milestone shows in this same line.
    const roadmapCheck = resolveRoadmapCheckActivity({
      runEvents,
      generatingStatus
    });
    if (roadmapCheck) return { message: roadmapCheck };
    for (let index = runEvents.length - 1; index >= 0; index -= 1) {
      const event = runEvents[index];
      if (!event) continue;
      const message = String(event.message || '').trim();
      if (!message) continue;
      if (String(event.details?.thoughtContent || '').trim()) {
        continue;
      }
      if (
        event.kind === 'action' ||
        event.kind === 'status' ||
        event.kind === 'phase'
      ) {
        return {
          message
        };
      }
    }
    const fallbackStatus =
      assistantStatusSteps.length > 0
        ? String(
            assistantStatusSteps[assistantStatusSteps.length - 1] || ''
          ).trim()
        : '';
    return fallbackStatus ? { message: fallbackStatus } : null;
  }, [assistantStatusSteps, generatingStatus, runEvents]);
  const statusStepEntries = useMemo(() => {
    const entries = assistantStatusSteps
      .map((status) => String(status || '').trim())
      .filter(Boolean)
      .map((status) => ({
        status,
        thoughtContent: '',
        thoughtIsComplete: false,
        thoughtIsThinkingHard: false
      }));
    if (entries.length === 0) return entries;
    let currentStepIndex = -1;
    let nextStepIndex = 0;
    for (const event of runEvents) {
      const message = String(event?.message || '').trim();
      if (!message) continue;
      if (
        nextStepIndex < entries.length &&
        message === entries[nextStepIndex].status
      ) {
        currentStepIndex = nextStepIndex;
        nextStepIndex += 1;
      }
      const thoughtContent = String(
        event?.details?.thoughtContent || ''
      ).trim();
      if (!thoughtContent) continue;
      const targetIndex =
        currentStepIndex >= 0 ? currentStepIndex : entries.length - 1;
      if (targetIndex < 0) continue;
      entries[targetIndex] = {
        ...entries[targetIndex],
        thoughtContent,
        thoughtIsComplete: Boolean(event?.details?.isComplete),
        thoughtIsThinkingHard: Boolean(event?.details?.isThinkingHard)
      };
    }
    return entries;
  }, [assistantStatusSteps, runEvents]);
  const runtimeDebugSnapshot = useMemo(() => {
    if (!import.meta.env.DEV) return null;
    return buildLumineRuntimeDebugSnapshot({
      requestId,
      agentContext,
      lifecycle,
      runEvents
    });
  }, [agentContext, lifecycle, requestId, runEvents]);
  const generationResetUi = useMemo(() => {
    if (!aiUsagePolicy) return null;
    const resetCost = Math.max(
      0,
      Math.floor(
        Number(aiUsagePolicy.resetCost ?? aiUsagePolicy.generationResetCost) ||
          0
      )
    );
    const resetPurchasesToday = Math.max(
      0,
      Math.floor(
        Number(
          aiUsagePolicy.resetPurchasesToday ??
            aiUsagePolicy.generationResetPurchasesToday
        ) || 0
      )
    );
    // Recharge opens under 5% (Mikey 11-28): the "not enough Energy for one
    // step" notice says Recharge, so the button must be there below empty too.
    const quotaMaxed =
      typeof aiUsagePolicy.canRecharge === 'boolean'
        ? aiUsagePolicy.canRecharge
        : typeof aiUsagePolicy.energyRemaining === 'number'
          ? aiUsagePolicy.energyRemaining <= 0
          : Number(aiUsagePolicy.generationRequestsPerDay || 0) > 0 &&
            Number(aiUsagePolicy.generationRequestsRemaining || 0) <= 0;
    if (!quotaMaxed || generating || resetCost < 1) {
      return null;
    }
    return {
      resetCost,
      resetPurchasesToday
    };
  }, [aiUsagePolicy, generating]);
  // A roadmap shows its own cards and panel (Roadmap/); the generic
  // scoped-plan Yes/No bubble stays out of its way.
  const latestUserMessageAt = useMemo(() => {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      if (messages[index]?.role === 'user') {
        return Number(messages[index].createdAt) || 0;
      }
    }
    return 0;
  }, [messages]);
  const proposalAnswered = useMemo(
    () =>
      executionPlan?.status === 'awaiting_confirmation'
        ? resolveProposalAnswered(messages, executionPlan)
        : false,
    [executionPlan, messages]
  );
  const roadmap = useRoadmapSurfaces({
    executionPlan,
    generating,
    latestUserMessageAt,
    proposalAnswered,
    messages,
    slim: isSheet,
    isOwner,
    disabled: aiInputDisabled,
    onSendRoadmapAction: onRoadmapAction,
    onPlayPreview,
    publishControl: roadmapPublishControl
  });
  const showScopedPlanQuickReplies =
    isOwner &&
    !roadmap.isRoadmap &&
    executionPlan?.status === 'awaiting_confirmation' &&
    !generating &&
    !draftMessage.trim();
  const normalizedScopedPlanQuestion = String(scopedPlanQuestion || '').trim();
  const normalizedFollowUpQuestion = String(
    followUpPrompt?.question || ''
  ).trim();
  const normalizedFollowUpSuggestedMessage = String(
    followUpPrompt?.suggestedMessage || ''
  ).trim();
  // The label comes from this user's own model options, so the button never
  // offers a mode they cannot pick.
  const followUpModelSwitchOption =
    !showScopedPlanQuickReplies && followUpPrompt?.modelSwitch
      ? lumineModelSelectionControl?.modelOptions.find(
          (option) =>
            option.model === followUpPrompt.modelSwitch?.model &&
            option.mode === followUpPrompt.modelSwitch?.mode
        )
      : null;
  // Named the way the mode picker names it; the question above the buttons
  // already says which model that is.
  const followUpModelSwitchLabel = followUpModelSwitchOption
    ? LUMINE_MODE_LABELS[followUpModelSwitchOption.mode]
    : '';
  // Unfinished work names its button by what the press does.
  const followUpContinuesUnfinishedWork =
    !showScopedPlanQuickReplies &&
    !followUpModelSwitchLabel &&
    followUpPrompt?.mode === 'continue_unfinished_work';
  // A running or proposed roadmap's own buttons replace the generic
  // follow-up bubble; the two never show together.
  const showGenericFollowUpQuickReplies =
    isOwner &&
    !roadmapHidesFollowUp(executionPlan, followUpPrompt) &&
    !ideaCardReplacesFollowUp(ideaCardMessageId, followUpPrompt) &&
    runMode === 'user' &&
    !showScopedPlanQuickReplies &&
    !generating &&
    !draftMessage.trim() &&
    Boolean(normalizedFollowUpQuestion) &&
    Boolean(normalizedFollowUpSuggestedMessage);
  const replyShow =
    isOwner && buildId && runMode === 'user' && !generating ? (
      <LatestReplyShow
        buildId={buildId}
        latestUserMessageId={messages.reduce(
          (latest, { id, role }) => (role === 'user' && id > latest ? id : latest),
          0
        )}
        onSend={onSendMessage}
        onShownChange={handleIdeaCardShownChange}
      />
    ) : null;
  const [manualSecretBuild, setManualSecretBuild] = useState<number | null>(null);
  const [dismissedSecretRequest, setDismissedSecretRequest] = useState('');
  const secretRequest = useMemo(
    () => latestSecretRequest(messages, generating),
    [messages, generating]
  );
  const canAddSecret = isOwner && Boolean(onOpenAppSecrets);
  const secretCard = canAddSecret && !roadmap.planOpened
    ? resolveSecretCard({
        buildId,
        explicit: secretNoticeShown || manualSecretBuild === buildId,
        request: secretRequest,
        dismissed: dismissedSecretRequest
      })
    : null;
  useEffect(() => {
    setManualSecretBuild(null);
    setDismissedSecretRequest('');
  }, [buildId]);
  useEffect(() => {
    if (!secretCard?.key || activeCommunicationMode !== 'lumine') return;
    const area = chatScrollRef.current;
    if (area) area.scrollTop = area.scrollHeight;
  }, [secretCard?.key, secretNoticeShown, activeCommunicationMode, chatScrollRef]);

  const showPendingToolApproval =
    isOwner &&
    Boolean(pendingToolApproval?.question) &&
    (toolApprovalBusy || !generating);
  const showThumbnailNudge =
    isOwner &&
    Boolean(thumbnailNudgePrompt) &&
    !showPendingToolApproval &&
    (Boolean(thumbnailNudgePrompt?.busyLabel) || !generating);

  // What the Lumine chat shows right now (run status, its steps, and any
  // question or approval waiting on the user), for Zero and Ciel; only
  // prompts this user is shown, never another workspace's.
  useAgentScreenState(
    'lumineChat',
    activeCommunicationMode === 'lumine'
      ? {
          buildId,
          isOwner,
          runMode,
          generating,
          generatingStatus: generatingStatus
            ? String(generatingStatus).slice(0, 500)
            : null,
          currentActivity: currentActivity?.message
            ? currentActivity.message.slice(0, 500)
            : null,
          steps: assistantStatusSteps
            .map((status) => String(status || '').trim())
            .filter(Boolean)
            .slice(-30)
            .map((status) => status.slice(0, 500)),
          runError: runError ? String(runError).slice(0, 500) : null,
          executionPlanStatus: executionPlan?.status || null,
          roadmap: roadmap.view
            ? {
                title: roadmap.view.title,
                phase: roadmap.view.phase,
                milestonesDone: roadmap.view.doneCount,
                milestones: roadmap.view.total,
                current: roadmap.view.current?.title || null,
                energyDaysLeft: roadmap.view.daysLeft
              }
            : null,
          energyUnavailable,
          pendingQuestion: showScopedPlanQuickReplies
            ? {
                kind: 'scoped_plan',
                question: normalizedScopedPlanQuestion.slice(0, 500)
              }
            : showGenericFollowUpQuickReplies
              ? {
                  kind: followUpPrompt?.mode || 'follow_up',
                  question: normalizedFollowUpQuestion.slice(0, 500),
                  suggestedMessage: normalizedFollowUpSuggestedMessage.slice(
                    0,
                    500
                  ),
                  modelSwitch: followUpModelSwitchLabel || null
                }
              : null,
          pendingToolApproval:
            showPendingToolApproval && pendingToolApproval
              ? {
                  kind: pendingToolApproval.kind,
                  question: String(pendingToolApproval.question).slice(0, 500),
                  imagePrompt: String(
                    pendingToolApproval.imagePrompt || ''
                  ).slice(0, 500),
                  options: (pendingToolApproval.modelOptions || [])
                    .slice(0, 30)
                    .map((option) => ({
                      label: option.label,
                      quality: option.qualityLabel,
                      speed: option.speedLabel,
                      batteryCost: option.estimatedBatteryCost
                    })),
                  busy: !!toolApprovalBusy
                }
              : null,
          thumbnailPrompt:
            showThumbnailNudge && thumbnailNudgePrompt
              ? {
                  question: String(thumbnailNudgePrompt.question).slice(0, 500),
                  options: (thumbnailNudgePrompt.options || [])
                    .slice(0, 30)
                    .map((option) => ({
                      label: option.label,
                      detail: option.detail || null,
                      disabled: !!option.disabled
                    }))
                }
              : null
        }
      : null,
    { background: true }
  );

  useEffect(() => {
    if (activeCommunicationMode !== 'lumine') return;
    const snapshot = lumineScrollSnapshotRef.current;
    lumineScrollSnapshotRef.current = null;
    const savedScrollTop = Number(
      communicationScrollTopsRef.current?.lumine || 0
    );
    const restoreToBottom = snapshot
      ? snapshot.stickToBottom
      : savedScrollTop <= 0 || savedScrollTop >= LUMINE_SCROLL_BOTTOM_SENTINEL;
    const frame = window.requestAnimationFrame(() => {
      lumineStickToBottomRef.current = restoreToBottom;
      const container = chatScrollRef.current;
      if (container) {
        container.scrollTo({
          top: restoreToBottom
            ? container.scrollHeight
            : snapshot
              ? snapshot.scrollTop
              : savedScrollTop,
          behavior: 'auto'
        });
        return;
      }
      chatEndRef.current?.scrollIntoView({
        behavior: 'auto',
        block: 'nearest',
        inline: 'nearest'
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeCommunicationMode, chatEndRef, chatScrollRef]);

  // A single scrollTo lands short whenever content keeps growing after the
  // frame it was issued in (markdown layout, message clamping, font loads,
  // streaming). While the user is at the bottom, keep them pinned through
  // any content growth.
  useEffect(() => {
    if (activeCommunicationMode !== 'lumine') return;
    const container = chatScrollRef.current;
    const content = container?.firstElementChild;
    if (!container || !content || typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => {
      if (holdIdeaCardInView(container)) return;
      if (!lumineStickToBottomRef.current) return;
      container.scrollTop = container.scrollHeight;
    });
    observer.observe(content);
    // The keyboard and the phone sheet change the room, not the words.
    observer.observe(container);
    return () => observer.disconnect();
  }, [activeCommunicationMode, chatScrollRef]);

  useEffect(() => {
    return () => {
      if (lumineScrollSaveTimeoutRef.current !== null) {
        window.clearTimeout(lumineScrollSaveTimeoutRef.current);
        lumineScrollSaveTimeoutRef.current = null;
      }
      pendingLumineScrollTopRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!preferredCommunicationMode) return;
    setCommunicationMode(preferredCommunicationMode);
  }, [preferredCommunicationMode]);

  function dismissSecretCard() {
    if (secretRequest) {
      setDismissedSecretRequest(
        buildId + ':' + secretRequest.id + ':' + secretRequest.provider
      );
    }
    setManualSecretBuild(null);
    onDismissSecretNotice();
  }

  function handleToggleLimitsExpanded() {
    setLimitsExpanded((prev) => !prev);
  }

  async function handleToggleMinimized() {
    if (minimizedPending) return;
    const next = !lumineHeaderMinimized;
    if (!userId) {
      onSetLumineHeaderMinimized(next);
      return;
    }
    setMinimizedPending(true);
    try {
      const data = await setLumineHeaderMinimized(next);
      onSetLumineHeaderMinimized(!!data?.lumineHeaderMinimized);
    } catch {
      // Fail silently to avoid showing unsaved state
    } finally {
      setMinimizedPending(false);
    }
  }

  function handleCommunicationModeChange(nextMode: CommunicationMode) {
    if (activeCommunicationMode === 'lumine' && nextMode !== 'lumine') {
      const container = chatScrollRef.current;
      if (container) {
        const distanceFromBottom =
          container.scrollHeight - container.scrollTop - container.clientHeight;
        const stickToBottom =
          distanceFromBottom <= LUMINE_BOTTOM_SCROLL_THRESHOLD;
        commitLumineScrollTop(
          stickToBottom ? LUMINE_SCROLL_BOTTOM_SENTINEL : container.scrollTop
        );
        lumineScrollSnapshotRef.current = {
          scrollTop: container.scrollTop,
          stickToBottom
        };
      }
    }
    setCommunicationMode(nextMode);
    onCommunicationModeChange?.(nextMode);
  }

  // Never moves a member who scrolled up or has started typing.
  function handleIdeaCardShownChange(
    card: HTMLElement | null,
    messageId: number
  ) {
    setIdeaCardMessageId(card ? messageId : 0);
    ideaCardHoldRef.current = null;
    const container = chatScrollRef.current;
    if (container) container.style.overflowAnchor = '';
    if (!card || !lumineStickToBottomRef.current) return;
    if (draftMessage.trim()) {
      lumineStickToBottomRef.current = false;
      // Typing hid the follow-up question. With room again below, Chrome
      // would scroll back to where the text was before that.
      if (container) container.style.overflowAnchor = 'none';
      return;
    }
    ideaCardHoldRef.current = { card, scrollTop: null };
  }

  // The card grows as its pages load, so its top is held in view until the
  // member scrolls or something else moves the chat further down.
  function holdIdeaCardInView(container: HTMLElement) {
    const hold = ideaCardHoldRef.current;
    if (!hold) return false;
    if (hold.scrollTop !== null && container.scrollTop > hold.scrollTop + 1) {
      ideaCardHoldRef.current = null;
      return false;
    }
    container.scrollTop +=
      hold.card.getBoundingClientRect().top -
      container.getBoundingClientRect().top -
      IDEA_CARD_TOP_GAP;
    hold.scrollTop = container.scrollTop;
    return true;
  }

  function handleLumineScroll() {
    onChatScroll();
    const container = chatScrollRef.current;
    if (!container) return;
    const hold = ideaCardHoldRef.current;
    if (
      hold &&
      hold.scrollTop !== null &&
      Math.abs(container.scrollTop - hold.scrollTop) > 1
    ) {
      ideaCardHoldRef.current = null;
    }
    const stickToBottom = resolveChatStickToBottom({
      scrollTop: container.scrollTop,
      scrollHeight: container.scrollHeight,
      clientHeight: container.clientHeight,
      previousScrollTop: lastLumineScrollTopRef.current,
      threshold: LUMINE_BOTTOM_SCROLL_THRESHOLD
    });
    lastLumineScrollTopRef.current = container.scrollTop;
    lumineStickToBottomRef.current = stickToBottom;
    scheduleLumineScrollTopSave(
      stickToBottom ? LUMINE_SCROLL_BOTTOM_SENTINEL : container.scrollTop
    );
  }

  function scheduleLumineScrollTopSave(scrollTop: number) {
    pendingLumineScrollTopRef.current = scrollTop;
    if (lumineScrollSaveTimeoutRef.current !== null) {
      window.clearTimeout(lumineScrollSaveTimeoutRef.current);
    }
    lumineScrollSaveTimeoutRef.current = window.setTimeout(() => {
      lumineScrollSaveTimeoutRef.current = null;
      const pendingScrollTop = pendingLumineScrollTopRef.current;
      pendingLumineScrollTopRef.current = null;
      if (pendingScrollTop !== null) {
        commitLumineScrollTop(pendingScrollTop);
      }
    }, 160);
  }

  function commitLumineScrollTop(scrollTop: number) {
    const normalizedScrollTop = Math.max(0, Math.floor(Number(scrollTop) || 0));
    if (lastSavedLumineScrollTopRef.current === normalizedScrollTop) return;
    lastSavedLumineScrollTopRef.current = normalizedScrollTop;
    onCommunicationScrollChangeRef.current?.('lumine', normalizedScrollTop);
  }

  function handlePrefillRedirect() {
    onDraftMessageChange('No. Instead, ');
    window.requestAnimationFrame(() => {
      const input = inputRef.current;
      if (!input) return;
      input.focus();
      const value = input.value || '';
      input.setSelectionRange(value.length, value.length);
    });
  }

  // Out of sight, not gone: its open dialog survives the keyboard.
  const headerNode = (
    <MovableNode host={headerHost}>
      <div style={{ display: stepAside ? 'none' : 'contents' }}>
        <Header
          compact={compact}
          short={short || isSheet}
          copilotPolicy={copilotPolicy}
          aiUsagePolicy={aiUsagePolicy}
          lumineChatVisibilityControl={lumineChatVisibilityControl}
          lumineModelSelectionControl={lumineModelSelectionControl}
          pageFeedbackEvents={pageFeedbackEvents}
          twinkleCoins={twinkleCoins}
          purchasingGenerationReset={purchasingGenerationReset}
          generationResetError={generationResetError}
          generationResetUi={generationResetUi}
          limitsExpanded={limitsExpanded}
          minimized={lumineHeaderMinimized}
          onPurchaseGenerationReset={onPurchaseGenerationReset}
          onOpenRuntimeUploadsManager={onOpenRuntimeUploadsManager}
          onToggleLimitsExpanded={handleToggleLimitsExpanded}
          onToggleMinimized={handleToggleMinimized}
        />
      </div>
    </MovableNode>
  );
  const headerSlot = <MovableSlot host={headerHost} />;

  return (
    <div
      ref={panelRef}
      className={className ? `${panelClass} ${className}` : panelClass}
      style={
        {
          '--build-workshop-font-scale': String(normalizedWorkshopScale)
        } as React.CSSProperties
      }
    >
      {unifiedProjectChannelActive && unifiedProjectChannelPanel ? (
        <div
          className={peoplePaneClass}
          data-testid="studio-unified-project-channel-pane"
          style={{
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            height: '100%',
            overflow: 'hidden'
          }}
        >
          {onSeeApp ? (
            <SheetTabs
              onSeeApp={onSeeApp}
              toolbar={
                headerInRow && isOwner && activeStudioChannelView !== 'branches'
                  ? headerSlot
                  : null
              }
            >
              {studioChannelNavOptions.length > 1 ? (
                <SegmentedToggle
                  value={activeStudioChannelView}
                  options={withoutIcons(studioChannelNavOptions)}
                  onChange={setStudioChannelView}
                  ariaLabel="Switch studio channel or branches"
                  size="sm"
                />
              ) : null}
            </SheetTabs>
          ) : mainProjectNavigationShown ? (
            <div className={communicationHeaderClass}>
              <MainProjectButton
                className={desktopOnlyMainButtonClass}
                onClick={onOpenMainProject}
              />
              {studioChannelNavOptions.length > 1 ? (
                <div className={communicationHeaderTabsSlotClass}>
                  <SegmentedToggle
                    value={activeStudioChannelView}
                    options={studioChannelNavOptions}
                    onChange={setStudioChannelView}
                    ariaLabel="Switch studio channel or branches"
                    size="sm"
                  />
                </div>
              ) : null}
              <span
                className={communicationHeaderSpacerClass}
                aria-hidden="true"
              />
            </div>
          ) : studioChannelNavOptions.length > 1 ? (
            <div
              className={communicationTabsClass}
              data-testid="studio-channel-nav-toggle"
            >
              <SegmentedToggle
                value={activeStudioChannelView}
                options={studioChannelNavOptions}
                onChange={setStudioChannelView}
                ariaLabel="Switch studio channel or branches"
                size="sm"
              />
            </div>
          ) : null}
          {activeStudioChannelView === 'branches' && versionsPanel ? (
            <div className={peoplePaneClass}>{versionsPanel}</div>
          ) : (
            <>
              {isOwner && !headerInRow ? headerSlot : null}
              {generating ? (
                <div
                  style={{
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.8rem',
                    padding: '0.65rem 1.1rem',
                    backgroundColor: '#eff6ff',
                    borderBottom: '1px solid #dbeafe',
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    color: '#1d4ed8'
                  }}
                >
                  <span>
                    {generatingStatus || 'Lumine is working on your app...'}
                  </span>
                  <button
                    type="button"
                    onClick={onStopGeneration}
                    style={{
                      border: '1px solid #fca5a5',
                      background: '#fef2f2',
                      color: '#b91c1c',
                      borderRadius: '8px',
                      padding: '0.3rem 0.8rem',
                      fontSize: '1.15rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Stop
                  </button>
                </div>
              ) : null}
              <div style={{ flex: '1 1 0', minHeight: 0, overflow: 'hidden' }}>
                {unifiedProjectChannelPanel}
              </div>
            </>
          )}
        </div>
      ) : (
        <>
          {onReturnToTeamChannel ? (
            <div className={returnToTeamChannelBannerClass}>
              <span
                style={{
                  fontSize: '1.25rem',
                  fontWeight: 700,
                  color: '#334155'
                }}
              >
                Viewing solo Lumine history
              </span>
              <button
                type="button"
                className={returnToTeamChannelBtnClass}
                onClick={onReturnToTeamChannel}
              >
                &larr; Back to Team Channel
              </button>
            </div>
          ) : null}
          {onSeeApp ? (
            <SheetTabs
              onSeeApp={onSeeApp}
              toolbar={
                headerInRow && activeCommunicationMode === 'lumine'
                  ? headerSlot
                  : null
              }
            >
              {communicationOptions.length > 1 ? (
                <SegmentedToggle
                  value={activeCommunicationMode}
                  options={withoutIcons(communicationOptions)}
                  onChange={handleCommunicationModeChange}
                  ariaLabel="Switch communication mode"
                  size="sm"
                />
              ) : null}
            </SheetTabs>
          ) : mainProjectNavigationShown ? (
            <div className={communicationHeaderClass}>
              <MainProjectButton
                className={desktopOnlyMainButtonClass}
                onClick={onOpenMainProject}
              />
              {communicationOptions.length > 1 ? (
                <div className={communicationHeaderTabsSlotClass}>
                  <SegmentedToggle
                    value={activeCommunicationMode}
                    options={communicationOptions}
                    onChange={handleCommunicationModeChange}
                    ariaLabel="Switch communication mode"
                    size="sm"
                  />
                </div>
              ) : null}
              <span
                className={communicationHeaderSpacerClass}
                aria-hidden="true"
              />
            </div>
          ) : communicationOptions.length > 1 ? (
            <div className={communicationTabsClass}>
              <SegmentedToggle
                value={activeCommunicationMode}
                options={communicationOptions}
                onChange={handleCommunicationModeChange}
                ariaLabel="Switch communication mode"
                size="sm"
              />
            </div>
          ) : null}
          {activeCommunicationMode === 'people' ? (
            <div className={peoplePaneClass}>{peoplePanel}</div>
          ) : activeCommunicationMode === 'versions' ? (
            <div className={peoplePaneClass}>
              {versionsPanel || luminePanelOverride}
            </div>
          ) : luminePanelOverride ? (
            <div className={peoplePaneClass}>{luminePanelOverride}</div>
          ) : (
        <div className={lumineSurfaceClass}>
          <div
            className={lumineConversationClass}
            inert={roadmap.planOpened}
            aria-hidden={roadmap.planOpened || undefined}
            style={roadmap.planOpened ? { visibility: 'hidden' } : undefined}
          >
            {mainUpdateNoticeControl?.shown ? (
              <BranchMainUpdateNotice
                className={mainUpdateNoticePlacementClass}
                canUpdate={mainUpdateNoticeControl.canUpdate}
                loading={mainUpdateNoticeControl.loading}
                error={mainUpdateNoticeControl.error}
                lumineFixBlocksBranchSync={
                  mainUpdateNoticeControl.lumineFixBlocksBranchSync
                }
                lumineFixTargetsCurrentBranch={
                  mainUpdateNoticeControl.lumineFixTargetsCurrentBranch
                }
                lumineFixControl={mainUpdateNoticeControl.lumineFixControl}
                branchLumineFixControl={
                  mainUpdateNoticeControl.branchLumineFixControl
                }
                lumineRunActive={mainUpdateNoticeControl.lumineRunActive}
                onUpdate={mainUpdateNoticeControl.onUpdate}
              />
            ) : null}
            {threeUpgradeNoticeControl?.shown ? (
              <ThreeVendorUpgradeNotice
                className={mainUpdateNoticePlacementClass}
                loading={generating}
                disabled={aiInputDisabled}
                onUpgrade={threeUpgradeNoticeControl.onUpgrade}
                onDismiss={threeUpgradeNoticeControl.onDismiss}
              />
            ) : null}
            {headerInRow ? null : headerSlot}
            {isSheet && (tightest || (stepAside && !roadmap.needsAttention))
              ? null
              : roadmap.panelNode}
            <div
              ref={chatScrollRef}
              onScroll={handleLumineScroll}
              className={scrollAreaClass}
            >
              <Transcript
                messages={messages}
                inSheet={isSheet}
                tight={stepAside}
                runMode={runMode}
                generating={generating}
                generatingStatus={generatingStatus}
                assistantStatusSteps={assistantStatusSteps}
                runQueue={generating ? runQueue : null}
                runMessages={runMessages}
                onStopGeneration={onStopGeneration}
                currentActivity={currentActivity}
                statusStepEntries={statusStepEntries}
                runtimeDebugSnapshot={runtimeDebugSnapshot}
                runError={runError}
                activeStreamMessageIds={activeStreamMessageIds}
                isOwner={isOwner}
                chatEndRef={chatEndRef}
                secretCard={secretCard ? (
                  <SecretPromptBubble
                    key={secretCard.key}
                    buildId={buildId}
                    provider={secretCard.provider}
                    intercepted={secretNoticeShown}
                    blocked={generating || aiInputDisabled || uploadInFlight || Boolean(pendingToolApproval) || appReferences.submitting}
                    onDismiss={dismissSecretCard}
                    onUseAI={() => {
                      dismissSecretCard();
                      onDraftMessageChange(BUILT_IN_AI_PROMPT);
                      inputRef.current?.focus();
                    }}
                    onSendMessage={onSendMessage}
                  />
                ) : null}
                quickReplyShown={
                  showScopedPlanQuickReplies || showGenericFollowUpQuickReplies
                }
                quickReplyQuestion={
                  showScopedPlanQuickReplies
                    ? normalizedScopedPlanQuestion
                    : normalizedFollowUpQuestion
                }
                quickReplyYesLabel={
                  followUpModelSwitchLabel
                    ? `Yes, switch to ${followUpModelSwitchLabel}!`
                    : followUpContinuesUnfinishedWork
                      ? 'Continue'
                      : undefined
                }
                quickReplyOnceLabel={
                  followUpModelSwitchLabel ? 'Just this once' : undefined
                }
                onQuickReplyOnce={
                  followUpModelSwitchLabel
                    ? onAcceptFollowUpPromptOnce
                    : undefined
                }
                quickReplyNoLabel={
                  followUpModelSwitchLabel
                    ? 'No thanks'
                    : followUpContinuesUnfinishedWork
                      ? 'Not now'
                      : undefined
                }
                quickReplyBusy={
                  Boolean(followUpModelSwitchLabel) &&
                  Boolean(lumineModelSelectionControl?.loading)
                }
                onQuickReplyYes={
                  showScopedPlanQuickReplies
                    ? onContinueScopedPlan
                    : onAcceptFollowUpPrompt
                }
                onQuickReplyNo={
                  showScopedPlanQuickReplies
                    ? onCancelScopedPlan
                    : onDismissFollowUpPrompt
                }
                onQuickReplyRedirect={handlePrefillRedirect}
                pendingToolApproval={
                  showPendingToolApproval ? pendingToolApproval : null
                }
                toolApprovalBusy={toolApprovalBusy}
                onApproveToolRequest={onApproveToolRequest}
                onDeclineToolRequest={onDeclineToolRequest}
                thumbnailNudgePrompt={
                  showThumbnailNudge ? thumbnailNudgePrompt : null
                }
                onThumbnailNudgeSelect={onThumbnailNudgeSelect}
                roadmapCard={
                  updateNoteCard ? (
                    <>
                      {roadmap.transcriptNode}
                      {updateNoteCard}
                    </>
                  ) : (
                    roadmap.transcriptNode
                  )
                }
                ideaCard={replyShow}
                onFixRuntimeObservationMessage={onFixRuntimeObservationMessage}
                onDeleteMessage={onDeleteMessage}
              />
            </div>
            <BranchSendToOwnerStrip
              build={branchSendToOwnerBuild}
              prepare={mainUpdateNoticeControl}
            />
            <Composer
              secretNoticeShown={secretNoticeShown && !secretCard}
              onAddSecret={canAddSecret ? () => {
                setManualSecretBuild(buildId);
                const area = chatScrollRef.current;
                if (area) area.scrollTop = area.scrollHeight;
              } : undefined}
              onSecretDetected={onSecretDetected}
              onOpenAppSecrets={onOpenAppSecrets}
              compact={short || isSheet}
              AI_FEATURES_DISABLED={AI_FEATURES_DISABLED}
              aiInputDisabled={aiInputDisabled}
              aiInputDisabledNotice={aiInputDisabledNotice}
              energyModelSwitch={energyModelSwitch}
              buildId={buildId}
              draftMessage={draftMessage}
              generating={generating}
              inputRef={inputRef}
              isOwner={isOwner}
              limitsExpanded={!compact && limitsExpanded}
              onDraftMessageChange={onDraftMessageChange}
              onOpenBuildChatUpload={onOpenBuildChatUpload}
              onStopGeneration={onStopGeneration}
              onSubmitMessage={appReferences.submitMessage}
              referenceApps={appReferences.apps}
              onAddReferenceApp={appReferences.addApp}
              onRemoveReferenceApp={appReferences.removeApp}
              commentFeedback={draftCommentFeedback}
              onRemoveCommentFeedback={appReferences.removeFeedback}
              submitting={appReferences.submitting}
              submitError={appReferences.error}
              entryNotice={entryNotice}
              onDismissEntryNotice={onDismissEntryNotice}
              uploadInFlight={uploadInFlight}
            />
          </div>
          {roadmap.planOpened ? (
            <RoadmapWorkspace
              onClose={roadmap.closePlan}
              returnFocusRef={roadmap.planOpenerRef}
            >
              {roadmap.planNode}
            </RoadmapWorkspace>
          ) : null}
        </div>
      )}
        </>
      )}
      <RuntimeUploadsModal
        buildId={buildId}
        canManageReferenceDocuments={isOwner}
        copilotPolicy={copilotPolicy}
        runtimeUploadsModalShown={runtimeUploadsModalShown}
        runtimeUploadGroups={runtimeUploadGroups}
        runtimeUploadsNextCursor={runtimeUploadsNextCursor}
        runtimeUploadsLoading={runtimeUploadsLoading}
        runtimeUploadsLoadingMore={runtimeUploadsLoadingMore}
        runtimeUploadsLoadingBuildId={runtimeUploadsLoadingBuildId}
        runtimeUploadsError={runtimeUploadsError}
        runtimeUploadDeletingId={runtimeUploadDeletingId}
        onCloseRuntimeUploadsManager={onCloseRuntimeUploadsManager}
        onDeleteRuntimeUpload={onDeleteRuntimeUpload}
        onCreateGeneratedRuntimeAsset={onCreateGeneratedRuntimeAsset}
        onLoadMoreRuntimeUploads={onLoadMoreRuntimeUploads}
        onLoadMoreRuntimeUploadsForBuild={onLoadMoreRuntimeUploadsForBuild}
      />
      {(
        unifiedProjectChannelActive && unifiedProjectChannelPanel
          ? isOwner && activeStudioChannelView !== 'branches'
          : activeCommunicationMode === 'lumine'
      )
        ? headerNode
        : null}
    </div>
  );
}

function normalizeCommunicationMode(
  value?: ChatPanelCommunicationMode | null
): CommunicationMode {
  return value === 'people' || value === 'versions' ? value : 'lumine';
}
