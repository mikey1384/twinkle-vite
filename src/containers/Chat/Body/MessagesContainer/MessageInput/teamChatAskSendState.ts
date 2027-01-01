import type { AskQueue } from '~/components/Build/ProjectChannel/askQueue';
import type {
  ProjectChannelCliDutySummary,
  ProjectChannelMessage,
  TeamChatAskIntentEnvelope,
  TeamChatAskIntentReceipt
} from '~/components/Build/ProjectChannel/types';

export interface SelectedAskSendRunner {
  runnerKind: 'builtin' | 'cli';
  targetAgentId: number | null;
}

export interface ResolvedAskSendRunner {
  runnerKind: 'builtin' | 'cli';
  targetAgentId: number | null;
  queueDraft: boolean;
  label: string;
  // Spoken and tooltip text; replyNote is its short form in the input bar.
  statusHint: string;
  replyNote: string;
  canChooseRunner: boolean;
  unavailable?: boolean;
}

export interface PendingArmedSubmit {
  clientNonce: string;
  text: string;
  envelope: TeamChatAskIntentEnvelope;
  channelId: number;
  subchannelId: number;
  saveFailed?: boolean;
}

export interface FailedAskDispatchState {
  intentId: number;
  sourceMessageId: number;
  buildId: number;
  runnerKind: 'builtin' | 'cli';
  targetAgentId: number | null;
  failureCode: string | null;
  failureMessage: string;
}

export interface TeamChatAskSendState {
  armed: boolean;
  selectedRunner: SelectedAskSendRunner | null;
  pendingSubmit: PendingArmedSubmit | null;
  postFailureNotice: string;
  failedDispatch: FailedAskDispatchState | null;
}

export function createInitialTeamChatAskSendState(): TeamChatAskSendState {
  return {
    armed: false,
    selectedRunner: null,
    pendingSubmit: null,
    postFailureNotice: '',
    failedDispatch: null
  };
}

export function isReplyTargetLumineMessage(
  replyTarget: any,
  messagesById?: ReadonlyMap<number, ProjectChannelMessage> | null
): boolean {
  if (!replyTarget) return false;
  const replyId = Number(replyTarget.id || 0);
  if (replyId > 0 && messagesById?.has(replyId)) {
    const hydrated = messagesById.get(replyId);
    const kind = hydrated?.meta?.kind;
    const origin = hydrated?.meta?.origin;
    if (
      kind === 'lumine_reply' ||
      kind === 'lumine_proposal' ||
      kind === 'cli_reply' ||
      origin === 'lumine_agent' ||
      origin === 'lumine_cli'
    ) {
      return true;
    }
  }
  const meta = replyTarget?.meta;
  if (meta) {
    if (
      meta.kind === 'lumine_reply' ||
      meta.kind === 'lumine_proposal' ||
      meta.kind === 'cli_reply' ||
      meta.origin === 'lumine_agent' ||
      meta.origin === 'lumine_cli'
    ) {
      return true;
    }
  }
  return Boolean(replyTarget?.isLumineSender);
}

function describeAskRunner(
  name: string,
  mode: 'now' | 'wait' | 'queue',
  roomLabel: string
) {
  if (mode === 'queue') {
    return {
      label: name,
      statusHint: `${name} gets each message you send, one after another · Replies visible in ${roomLabel}`,
      replyNote: `Queued · replies in ${roomLabel}`
    };
  }
  if (mode === 'wait') {
    return {
      label: name,
      statusHint: `${name} answers each message you send once it’s back · Replies visible in ${roomLabel}`,
      replyNote: `Waits · replies in ${roomLabel}`
    };
  }
  return {
    label: name,
    statusHint: `${name} answers each message you send · Replies visible in ${roomLabel}`,
    replyNote: `Replies in ${roomLabel}`
  };
}

export function resolveTeamChatArmedRunner({
  cliDuty,
  askQueue,
  selectedRunner,
  roomLabel = 'Main',
  isLoadingHelpers = false
}: {
  cliDuty?: ProjectChannelCliDutySummary | null;
  askQueue?: AskQueue | null;
  selectedRunner?: SelectedAskSendRunner | null;
  roomLabel?: string;
  // The switch can be on before this room's helpers have loaded.
  isLoadingHelpers?: boolean;
}): ResolvedAskSendRunner {
  const enabledAgents = (cliDuty?.agents || []).filter((a) => a.isEnabled);
  const queueAgent = askQueue?.agent || null;

  // When the same CLI agent is actively working, follow existing queue rules.
  if (queueAgent) {
    return {
      runnerKind: 'cli',
      targetAgentId: queueAgent.id,
      queueDraft: true,
      ...describeAskRunner(queueAgent.agentName, 'queue', roomLabel),
      canChooseRunner: false
    };
  }

  // Respect explicit user choice while armed if still valid
  if (selectedRunner?.runnerKind === 'builtin') {
    return {
      runnerKind: 'builtin',
      targetAgentId: null,
      queueDraft: false,
      ...describeAskRunner('Built-in Lumine', 'now', roomLabel),
      canChooseRunner: enabledAgents.length > 0
    };
  }
  if (selectedRunner?.runnerKind === 'cli' && selectedRunner.targetAgentId) {
    const picked = enabledAgents.find((a) => a.id === selectedRunner.targetAgentId);
    if (picked) {
      return {
        runnerKind: 'cli',
        targetAgentId: picked.id,
        queueDraft: false,
        ...describeAskRunner(
          picked.agentName,
          picked.isOnline ? 'now' : 'wait',
          roomLabel
        ),
        canChooseRunner: enabledAgents.length > 0
      };
    }
    // A restored CLI selection must never silently turn into a paid built-in
    // request while the branch roster loads or after the helper was removed.
    return {
      runnerKind: 'cli',
      targetAgentId: selectedRunner.targetAgentId,
      queueDraft: false,
      label: cliDuty ? 'Choose an AI' : 'Checking CLI…',
      replyNote: 'Choose before sending',
      statusHint: 'Your CLI is unavailable. Choose who should answer or turn off Ask Lumine.',
      canChooseRunner: true,
      unavailable: true
    };
  }

  // Not known yet, so don't spend the owner's battery on a guess.
  if (isLoadingHelpers) {
    return {
      runnerKind: 'builtin',
      targetAgentId: null,
      queueDraft: false,
      label: 'Checking CLI…',
      replyNote: 'One moment',
      statusHint: 'Checking who can answer in this room.',
      canChooseRunner: false,
      unavailable: true
    };
  }

  // Default to project's enabled default CLI agent, else Built-in Lumine
  const defaultAgentId = cliDuty?.defaultCliAgentId ?? null;
  const defaultAgent = defaultAgentId
    ? enabledAgents.find((a) => a.id === defaultAgentId) || null
    : null;
  if (defaultAgent) {
    return {
      runnerKind: 'cli',
      targetAgentId: defaultAgent.id,
      queueDraft: false,
      ...describeAskRunner(
        defaultAgent.agentName,
        defaultAgent.isOnline ? 'now' : 'wait',
        roomLabel
      ),
      canChooseRunner: enabledAgents.length > 0
    };
  }

  return {
    runnerKind: 'builtin',
    targetAgentId: null,
    queueDraft: false,
    ...describeAskRunner('Built-in Lumine', 'now', roomLabel),
    canChooseRunner: enabledAgents.length > 0
  };
}

export function toggleArmedState(
  state: TeamChatAskSendState,
  canToggle: boolean
): TeamChatAskSendState {
  if (!canToggle) {
    return { ...state, armed: false };
  }
  return {
    ...state,
    armed: !state.armed,
    postFailureNotice: ''
  };
}

// Another runner makes a new client nonce, so changing it while a send is on
// its way, or before retrying the same draft, could post the message twice.
export function isAskRunnerLocked(
  state: TeamChatAskSendState,
  draft: string
): boolean {
  if (state.postFailureNotice || state.failedDispatch) return true;
  const pending = state.pendingSubmit;
  if (!pending) return false;
  return !pending.saveFailed || pending.text === draft.trim();
}

export function beginArmedSendSubmit({
  state,
  text,
  channelId,
  subchannelId,
  runner,
  makeNonce
}: {
  state: TeamChatAskSendState;
  text: string;
  channelId: number;
  subchannelId: number;
  runner: ResolvedAskSendRunner;
  makeNonce: () => string;
}): {
  nextState: TeamChatAskSendState;
  envelope: TeamChatAskIntentEnvelope;
} {
  const trimmed = String(text || '').trim();
  // Reuse the same clientNonce if retrying the exact same unsent/unconfirmed post!
  const canReusePendingNonce =
    state.pendingSubmit &&
    state.pendingSubmit.channelId === channelId &&
    state.pendingSubmit.subchannelId === subchannelId &&
    state.pendingSubmit.text === trimmed &&
    state.pendingSubmit.envelope.targetRunner === runner.runnerKind &&
    (state.pendingSubmit.envelope.targetAgentId ?? null) ===
      (runner.targetAgentId ?? null) &&
    Boolean(state.pendingSubmit.envelope.queueDraft) === Boolean(runner.queueDraft);

  const clientNonce = canReusePendingNonce
    ? state.pendingSubmit!.clientNonce
    : makeNonce();

  const envelope: TeamChatAskIntentEnvelope = {
    clientNonce,
    armed: true,
    targetRunner: runner.runnerKind,
    targetAgentId: runner.targetAgentId,
    queueDraft: runner.queueDraft
  };

  return {
    nextState: {
      ...state,
      pendingSubmit: {
        clientNonce,
        text: trimmed,
        envelope,
        channelId,
        subchannelId
      },
      postFailureNotice: ''
    },
    envelope
  };
}

export function applyAskSendServerAck({
  state,
  clientNonce,
  messageId,
  receipt
}: {
  state: TeamChatAskSendState;
  clientNonce: string;
  messageId: number;
  receipt?: TeamChatAskIntentReceipt | null;
}): {
  nextState: TeamChatAskSendState;
  matched: boolean;
} {
  const matchesPending =
    Boolean(clientNonce) &&
    state.pendingSubmit?.clientNonce === clientNonce;

  const failedDispatch: FailedAskDispatchState | null =
    receipt?.status === 'failed_dispatch' && receipt.intentId > 0
      ? {
          intentId: receipt.intentId,
          sourceMessageId: receipt.sourceMessageId || messageId,
          buildId: receipt.buildId,
          runnerKind: receipt.runnerKind,
          targetAgentId: receipt.targetAgentId,
          failureCode: receipt.failureCode,
          failureMessage:
            receipt.failureMessage ||
            'Your message was posted. Lumine couldn’t reply.'
        }
      : null;

  if (!matchesPending) {
    return {
      nextState: failedDispatch
        ? { ...state, failedDispatch }
        : state,
      matched: false
    };
  }

  return {
    nextState: {
      // The switch stays as the owner left it: on until they turn it off.
      ...state,
      pendingSubmit: null,
      postFailureNotice: '',
      failedDispatch
    },
    matched: true
  };
}

export function applyAskSendPostFailure({
  state,
  clientNonce,
  errorMessage
}: {
  state: TeamChatAskSendState;
  clientNonce: string;
  errorMessage?: string | null;
}): TeamChatAskSendState {
  if (!clientNonce || state.pendingSubmit?.clientNonce !== clientNonce) {
    return state;
  }
  return {
    ...state,
    pendingSubmit: { ...state.pendingSubmit, saveFailed: true },
    // Preserve the switch as it is now, including an explicit off while
    // waiting. Keep the nonce so a retry can reconcile a lost response.
    postFailureNotice:
      errorMessage ||
      'Message not sent. Your draft is kept. Tap Send to retry or Check delivery.'
  };
}

export function applyAskSendRetryResult({
  state,
  receipt
}: {
  state: TeamChatAskSendState;
  receipt: TeamChatAskIntentReceipt;
}): TeamChatAskSendState {
  if (receipt.status === 'dispatched' || receipt.status === 'completed') {
    return {
      ...state,
      failedDispatch: null
    };
  }
  if (receipt.status === 'failed_dispatch') {
    return {
      ...state,
      failedDispatch: {
        intentId: receipt.intentId,
        sourceMessageId:
          receipt.sourceMessageId || state.failedDispatch?.sourceMessageId || 0,
        buildId: receipt.buildId || state.failedDispatch?.buildId || 0,
        runnerKind: receipt.runnerKind,
        targetAgentId: receipt.targetAgentId,
        failureCode: receipt.failureCode,
        failureMessage:
          receipt.failureMessage ||
          'Lumine still couldn’t reply. Try again or choose another runner.'
      }
    };
  }
  return state;
}
