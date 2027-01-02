import { useRef } from 'react';
import { scanBuildSecret } from '~/helpers/buildSecretScan';
import { socket } from '~/constants/sockets/api';
import { runsRootApp } from '../helpers/branches';
import { parseBuildAppReferenceMessage } from '../helpers/appReferences';
import { LUMINE_MESSAGE_MAX_CHARS } from '../helpers/chatUploads';
import {
  CURRENT_THREE_VENDOR_PREFIX,
  LEGACY_THREE_VENDOR_PREFIX
} from '../helpers/threeVendorUpgrade';
import {
  buildFollowUpAcceptPromptBinding,
  buildScopedPlanContinuePromptBinding,
  buildToolApprovalDecisionPromptBinding,
  resolveBuildFollowUpPromptKey
} from '../helpers/promptBindings';
import {
  formatTrailingRuntimeObservationMessageContext,
  mergeHiddenBuildMessageContext
} from '../helpers/chatMessages';
import type {
  Build,
  BuildPlanAction,
  BuildPromptBinding,
  ChatMessage,
  CurrentBuildRunView,
  MobilePanelTab
} from '../types';
import type {
  BuildLumineModelPreference,
  LumineModelSelectionControl
} from '../ChatPanel/types';
import type { SharedBuildRunIdentityState } from './useRunIdentity';

interface ChatCommandRuntimeFollowUp {
  removeRuntimeObservationChatNote(messageId: number): void;
}

interface ChatCommandRunOrchestration {
  isDedupedProcessingInFlight(requestId?: string | null): boolean;
  setUserRequestedStop(requested: boolean): void;
  markReplacementStop(requestId?: string | null): void;
}

interface UseChatCommandActionsOptions {
  build: Build;
  onSecretDetected: () => void;
  buildChatUploadInFlight: boolean;
  currentBuildIsContributionFork: boolean;
  currentBuildRunView: CurrentBuildRunView;
  deleteBuildChatMessage: (options: Record<string, any>) => Promise<any>;
  enqueueLatestBuildRequest: (
    messageText: string,
    options?: {
      planAction?: BuildPlanAction | null;
      promptBinding?: BuildPromptBinding | null;
      messageContext?: string | null;
      existingUserMessageId?: number | null;
    }
  ) => void;
  getBuildRunIdentity: (buildId: number) => SharedBuildRunIdentityState | null;
  getCurrentPageRunActivityRequestId: (
    sharedRunState?: SharedBuildRunIdentityState | null
  ) => string;
  getLatestBuild: () => Build;
  isOwner: boolean;
  isRunActivityInFlight: (options?: {
    includeBootstrap?: boolean;
    sharedRunState?: SharedBuildRunIdentityState | null;
  }) => boolean;
  mergedChatMessages: ChatMessage[];
  navigate: (path: string, options?: Record<string, any>) => void;
  onUpdateBuildRunStatus: (options: {
    requestId: string;
    status: string;
  }) => void;
  removeDeletedBuildRunMessage: (message: ChatMessage) => void;
  requestStopForRecoveredBuildRun: (
    requestId: string,
    stopReason?: 'user' | 'replacement'
  ) => void;
  runOrchestration: ChatCommandRunOrchestration;
  runtimeFollowUp: ChatCommandRuntimeFollowUp;
  scheduleDedupedProcessingReconcile: (requestId: string) => void;
  scrollChatToBottom: (behavior?: ScrollBehavior) => void;
  // Gives a message to the run that is working (useRunMessages.ts).
  sendToRun: (message: {
    requestId: string;
    text: string;
    messageContext?: string | null;
  }) => Promise<'sent' | 'not_sent' | 'ordinary'>;
  setDismissedFollowUpPromptKey: (key: string) => void;
  setMobilePanelTab: (tab: MobilePanelTab) => void;
  lumineModelSelectionControl: LumineModelSelectionControl | null;
  startGeneration: (
    messageText: string,
    options?: {
      planAction?: BuildPlanAction | null;
      promptBinding?: BuildPromptBinding | null;
      messageContext?: string | null;
      existingUserMessageId?: number | null;
      lumineModelSelection?: BuildLumineModelPreference | null;
      lumineModelOnce?: boolean;
    }
  ) => Promise<boolean>;
  syncChatMessagesFromServer: (
    serverMessages?: any[],
    fromWriter?: boolean,
    options?: {
      preserveLocalMessages?: boolean;
      preserveActiveAssistantState?: boolean;
    }
  ) => Promise<void>;
  userId: number;
}

export default function useChatCommandActions({
  build,
  onSecretDetected,
  buildChatUploadInFlight,
  currentBuildIsContributionFork,
  currentBuildRunView,
  deleteBuildChatMessage,
  enqueueLatestBuildRequest,
  getBuildRunIdentity,
  getCurrentPageRunActivityRequestId,
  getLatestBuild,
  isOwner,
  isRunActivityInFlight,
  lumineModelSelectionControl,
  mergedChatMessages,
  navigate,
  onUpdateBuildRunStatus,
  removeDeletedBuildRunMessage,
  requestStopForRecoveredBuildRun,
  runOrchestration,
  runtimeFollowUp,
  scheduleDedupedProcessingReconcile,
  scrollChatToBottom,
  sendToRun,
  setDismissedFollowUpPromptKey,
  setMobilePanelTab,
  startGeneration,
  syncChatMessagesFromServer,
  userId
}: UseChatCommandActionsOptions) {
  function openLumineChatShortcutTarget() {
    setMobilePanelTab('lumine');
    window.requestAnimationFrame(() => {
      scrollChatToBottom('smooth');
    });
  }

  const stopPressesRef = useRef(0);

  async function handleSendMessage(messageText: string) {
    // A typed reply while an approval ask is pending counts as declining it
    // with an explanation, so the paused tool call resolves instead of
    // leaving a stale approval note behind.
    const pendingApproval = currentBuildRunView.pendingToolApproval;
    if (pendingApproval) {
      const promptBinding = buildToolApprovalDecisionPromptBinding({
        approval: pendingApproval,
        decision: {
          approved: false,
          reply: String(messageText || '').trim() || null
        }
      });
      if (promptBinding) {
        return await sendBuildMessageText(messageText, { promptBinding });
      }
    }
    return await sendBuildMessageText(messageText);
  }

  async function handleApproveToolRequest(modelId: string) {
    if (!isOwner) return;
    const approval = currentBuildRunView.pendingToolApproval;
    const promptBinding = buildToolApprovalDecisionPromptBinding({
      approval,
      decision: { approved: true, modelId }
    });
    if (!promptBinding) return;
    const modelLabel =
      approval?.modelOptions?.find((option) => option.id === modelId)?.label ||
      modelId;
    await sendBuildMessageText(`Approve: generate with ${modelLabel}.`, {
      promptBinding
    });
  }

  async function handleDeclineToolRequest() {
    if (!isOwner) return;
    const promptBinding = buildToolApprovalDecisionPromptBinding({
      approval: currentBuildRunView.pendingToolApproval,
      decision: { approved: false, reply: null }
    });
    if (!promptBinding) return;
    await sendBuildMessageText(`No, don't generate the image.`, {
      promptBinding
    });
  }

  async function handleAskLumineToResolveMergeConflicts(paths: string[] = []) {
    const rootBuildId = Number(build.contributionRootBuildId || 0);
    const requesterOwnsRootBuild =
      currentBuildIsContributionFork &&
      rootBuildId > 0 &&
      runsRootApp(build, userId);
    const normalizedPaths = Array.from(
      new Set(
        (Array.isArray(paths) ? paths : [])
          .map((path) => String(path || '').trim())
          .filter(Boolean)
      )
    );
    const canResolveFromMainProject =
      requesterOwnsRootBuild &&
      (normalizedPaths.length > 0 ||
        String(build.contributionStatus || '').trim() === 'merging');
    if (!isOwner && !canResolveFromMainProject) return false;
    const prompt = canResolveFromMainProject
      ? 'Fix the overlapping changes in Main and save the app.'
      : 'Fix the overlapping changes in this app and save it.';
    const knownPathsContext =
      normalizedPaths.length > 0
        ? `Known marker paths: ${normalizedPaths.join(', ')}.`
        : 'Known marker paths were not provided.';
    const mergeConflictContext = [
      'MERGE_CONFLICT_CONTEXT:',
      knownPathsContext,
      'Marker labels: <<<<<<< Current Build / ======= / >>>>>>> Contribution.',
      canResolveFromMainProject
        ? 'These markers are in Main after a branch merge.'
        : 'These markers are in the current branch workspace.',
      'This is a normal workspace repair request. Use workspace tools as needed; there may be additional marker paths beyond the known list.',
      'Do not rely on chat excerpts.',
      'Resolve all markers that have a coherent safe resolution, preserve intended behavior from both sides where the code context supports it, and keep the app runnable.',
      'Before saving, make sure every project file that contains markers has been considered and all markers are removed.',
      'Ask only if the actual marked files and nearby code still leave no coherent safe resolution.'
    ].join('\n');
    if (!isOwner) {
      navigate(`/build/${rootBuildId}`, {
        state: {
          initialPrompt: prompt,
          initialPromptContext: mergeConflictContext,
          forceInitialPrompt: true
        }
      });
      return true;
    }
    openLumineChatShortcutTarget();
    return await sendBuildMessageText(prompt, {
      messageContext: mergeConflictContext
    });
  }

  async function handleAskLumineToUpgradeThreeVendor(paths: string[] = []) {
    if (!isOwner) return false;
    const normalizedPaths = Array.from(
      new Set(
        (Array.isArray(paths) ? paths : [])
          .map((path) => String(path || '').trim())
          .filter(Boolean)
      )
    );
    const prompt =
      'Upgrade this project to the current Three.js vendor version.';
    const upgradeContext = [
      'THREE_VENDOR_UPGRADE_CONTEXT:',
      `Replace every reference to ${LEGACY_THREE_VENDOR_PREFIX} with ${CURRENT_THREE_VENDOR_PREFIX} across all project files.`,
      normalizedPaths.length > 0
        ? `Known files using the old path: ${normalizedPaths.join(', ')}. There may be more; verify with workspace tools.`
        : 'Scan the project files for the old vendor path.',
      `Three.js addons are available under ${CURRENT_THREE_VENDOR_PREFIX}addons/ (for example controls/OrbitControls.js or loaders/GLTFLoader.js). Do not refactor working code to use them as part of this upgrade.`,
      'After switching the imports, check the project for Three.js APIs whose behavior changed between r160 and r184 (renamed or removed APIs, color management and lighting defaults) and adjust only what the project actually uses.',
      'Keep behavior identical, confirm the preview renders without errors, then save the project.'
    ].join('\n');
    openLumineChatShortcutTarget();
    return await sendBuildMessageText(prompt, {
      messageContext: upgradeContext
    });
  }

  async function handleContinueScopedPlan() {
    if (!isOwner) return;
    const promptBinding = buildScopedPlanContinuePromptBinding(
      currentBuildRunView.executionPlan
    );
    if (!promptBinding) return;
    await sendBuildMessageText('Continue current plan.', {
      planAction: 'continue',
      promptBinding
    });
  }

  async function handleCancelScopedPlan() {
    if (!isOwner) return;
    await sendBuildMessageText('Stop current plan.', {
      planAction: 'cancel'
    });
  }

  // Roadmap buttons: the visible chat line plus the plan action
  // (helpers/roadmap.ts resolveRoadmapActionRequest picks both).
  async function handleRoadmapAction({
    message,
    planAction
  }: {
    message: string;
    planAction: BuildPlanAction;
  }) {
    if (!isOwner) return;
    const promptBinding =
      planAction === 'start' || planAction === 'continue'
        ? buildScopedPlanContinuePromptBinding(
            currentBuildRunView.executionPlan
          )
        : null;
    await sendBuildMessageText(message, {
      planAction,
      promptBinding
    });
  }

  async function handleAcceptFollowUpPrompt(options?: {
    keepSavedModel?: boolean;
  }) {
    if (!isOwner) return;
    const promptBinding = buildFollowUpAcceptPromptBinding(
      currentBuildRunView.followUpPrompt
    );
    if (!promptBinding) return;
    const modelSwitch = currentBuildRunView.followUpPrompt?.modelSwitch;
    if (!modelSwitch) {
      await sendBuildMessageText(promptBinding.suggestedMessage, {
        promptBinding
      });
      return;
    }
    // One press. "Switch" saves the lighter mode on the server and retries
    // on it; "Just this once" retries on it and leaves the saved mode alone.
    // Either way the run is told the model explicitly: a saved selection
    // reaches React state only after this handler returns.
    const option = lumineModelSelectionControl?.modelOptions.find(
      (candidate) =>
        candidate.model === modelSwitch.model &&
        candidate.mode === modelSwitch.mode
    );
    if (!option || !lumineModelSelectionControl) {
      // That mode is not one this user can pick: send as a plain Yes. The run
      // costs nothing if the current model still cannot afford a round.
      await sendBuildMessageText(promptBinding.suggestedMessage, {
        promptBinding
      });
      return;
    }
    const lumineModelSelection: BuildLumineModelPreference = {
      model: option.model,
      mode: option.mode,
      reasoningEffort: option.defaultReasoningEffort
    };
    if (options?.keepSavedModel) {
      await sendBuildMessageText(promptBinding.suggestedMessage, {
        promptBinding,
        lumineModelSelection,
        lumineModelOnce: true
      });
      return;
    }
    const saved =
      await lumineModelSelectionControl.onSave(lumineModelSelection);
    if (saved === false) return;
    await sendBuildMessageText(promptBinding.suggestedMessage, {
      promptBinding,
      lumineModelSelection
    });
  }

  function handleDismissFollowUpPrompt() {
    const nextKey = resolveBuildFollowUpPromptKey(
      currentBuildRunView.followUpPrompt
    );
    if (!nextKey) return;
    setDismissedFollowUpPromptKey(nextKey);
  }

  async function sendBuildMessageText(
    messageText: string,
    options?: {
      planAction?: BuildPlanAction | null;
      promptBinding?: BuildPromptBinding | null;
      messageContext?: string | null;
      existingUserMessageId?: number | null;
      ignoreUploadInFlight?: boolean;
      lumineModelSelection?: BuildLumineModelPreference | null;
      lumineModelOnce?: boolean;
    }
  ) {
    const trimmedMessage = String(messageText || '').trim();
    // Run the shared preflight before queueing or consuming an upload reply,
    // so an oversized draft is never cleared merely because a run is active.
    if (trimmedMessage.length > LUMINE_MESSAGE_MAX_CHARS) {
      return startGeneration(trimmedMessage, options);
    }
    if (
      !trimmedMessage ||
      !isOwner ||
      (buildChatUploadInFlight && options?.ignoreUploadInFlight !== true)
    ) {
      return false;
    }
    const trailingRuntimeObservationMessageContext =
      formatTrailingRuntimeObservationMessageContext(mergedChatMessages);
    const enrichedMessageContext = mergeHiddenBuildMessageContext(
      options?.messageContext,
      trailingRuntimeObservationMessageContext
    );
    if (
      scanBuildSecret(trimmedMessage) ||
      scanBuildSecret(enrichedMessageContext || '')
    ) {
      onSecretDetected();
      return false;
    }
    const requestOptions =
      enrichedMessageContext || options
        ? {
            ...options,
            messageContext: enrichedMessageContext || null
          }
        : undefined;
    if (isRunActivityInFlight()) {
      // Plain words only: an attachment, an app, a button or a plan step
      // needs a run of its own, so it replaces this one as before.
      const plainWords =
        !options?.planAction &&
        !options?.promptBinding &&
        !options?.messageContext &&
        !options?.existingUserMessageId &&
        !options?.lumineModelSelection &&
        !parseBuildAppReferenceMessage(trimmedMessage).apps.length;
      const stopsBefore = stopPressesRef.current;
      const handed = plainWords
        ? await sendToRun({
            requestId: getCurrentPageRunActivityRequestId(
              getBuildRunIdentity(Number(getLatestBuild()?.id || build.id))
            ),
            text: trimmedMessage,
            messageContext: enrichedMessageContext || null
          })
        : 'ordinary';
      // Stop was pressed while this was on its way: it must not start a run.
      if (
        handed === 'ordinary' &&
        plainWords &&
        stopPressesRef.current !== stopsBefore
      )
        throw new Error('You pressed Stop, so this was not sent. Send it again if you still want it.');
      if (handed === 'sent') scrollChatToBottom();
      if (handed !== 'ordinary') return handed === 'sent';
    }
    if (isRunActivityInFlight()) {
      enqueueLatestBuildRequest(trimmedMessage, requestOptions);
      return true;
    }

    const started = await startGeneration(trimmedMessage, requestOptions);
    if (!started) {
      if (
        isRunActivityInFlight({
          sharedRunState: getBuildRunIdentity(
            Number(getLatestBuild()?.id || build.id)
          )
        })
      ) {
        enqueueLatestBuildRequest(trimmedMessage, requestOptions);
        return true;
      }
      return false;
    }
    return true;
  }

  function handleStopGeneration(options?: {
    stopReason?: 'user' | 'replacement';
  }) {
    const requestId = getCurrentPageRunActivityRequestId(
      getBuildRunIdentity(Number(getLatestBuild()?.id || build.id))
    );
    if (!requestId || !isOwner) {
      return;
    }
    const stopReason =
      options?.stopReason === 'replacement' ? 'replacement' : 'user';
    if (stopReason === 'user') stopPressesRef.current += 1;
    if (runOrchestration.isDedupedProcessingInFlight()) {
      runOrchestration.setUserRequestedStop(stopReason !== 'replacement');
      if (stopReason === 'replacement') {
        runOrchestration.markReplacementStop(requestId);
      }
      onUpdateBuildRunStatus({
        requestId,
        status:
          stopReason === 'replacement'
            ? 'Switching to your latest request...'
            : 'Stopping...'
      });
      setMobilePanelTab('lumine');
      scrollChatToBottom();
      requestStopForRecoveredBuildRun(requestId, stopReason);
      scheduleDedupedProcessingReconcile(requestId);
      return;
    }
    runOrchestration.setUserRequestedStop(stopReason !== 'replacement');
    if (stopReason === 'replacement') {
      runOrchestration.markReplacementStop(requestId);
    }
    onUpdateBuildRunStatus({
      requestId,
      status:
        stopReason === 'replacement'
          ? 'Switching to your latest request...'
          : 'Stopping...'
    });
    socket.emit('build_stop', {
      buildId: build.id,
      requestId,
      stopReason
    });
  }

  async function handleDeleteMessage(message: ChatMessage) {
    if (!isOwner) return;
    if (message.source === 'runtime_observation') {
      runtimeFollowUp.removeRuntimeObservationChatNote(message.id);
      return;
    }
    if (isMessageLockedForActiveRequest(message)) return;

    try {
      if (message.persisted === false) {
        removeDeletedBuildRunMessage(message);
        await syncChatMessagesFromServer(undefined, true);
        return;
      }

      const result = await deleteBuildChatMessage({
        buildId: build.id,
        messageId: message.id
      });

      if (result?.success !== true) {
        await syncChatMessagesFromServer(undefined, true);
        return;
      }

      removeDeletedBuildRunMessage(message);
      if (result?.deleted !== true) {
        await syncChatMessagesFromServer(undefined, true);
      }
    } catch (error) {
      console.error('Failed to delete build chat message:', error);
      await syncChatMessagesFromServer(undefined, true);
    }
  }

  async function handleFixRuntimeObservationMessage(message: ChatMessage) {
    if (!isOwner || message.source !== 'runtime_observation') {
      return false;
    }
    const accepted = await sendBuildMessageText('Fix this preview issue.', {
      messageContext: String(message.content || '').trim() || null
    });
    if (accepted) {
      runtimeFollowUp.removeRuntimeObservationChatNote(message.id);
    }
    return accepted;
  }

  function isMessageLockedForActiveRequest(message: ChatMessage) {
    if (!currentBuildRunView.generating) return false;
    return currentBuildRunView.activeStreamMessageIds.includes(message.id);
  }

  return {
    handleAcceptFollowUpPrompt,
    handleApproveToolRequest,
    handleAskLumineToResolveMergeConflicts,
    handleAskLumineToUpgradeThreeVendor,
    handleCancelScopedPlan,
    handleContinueScopedPlan,
    handleRoadmapAction,
    handleDeclineToolRequest,
    handleDeleteMessage,
    handleDismissFollowUpPrompt,
    handleFixRuntimeObservationMessage,
    handleSendMessage,
    handleStopGeneration,
    sendBuildMessageText
  };
}
