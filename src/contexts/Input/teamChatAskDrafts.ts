import type { SetStateAction } from 'react';
import type { TeamChatLumineRoomAccess } from '~/components/Build/ProjectChannel/teamChatLumineAccess';
import type { TeamChatAskIntentReceipt } from '~/components/Build/ProjectChannel/types';
import {
  applyAskSendPostFailure,
  applyAskSendServerAck,
  createInitialTeamChatAskSendState,
  type SelectedAskSendRunner,
  type TeamChatAskSendState
} from '~/containers/Chat/Body/MessagesContainer/MessageInput/teamChatAskSendState';

// An unsent Ask lives as long as an unsent chat draft. The switch and who
// answers are remembered on this device, per account and room, until turned off.
export const emptyAskDraft = createInitialTeamChatAskSendState();
export type AskDrafts = Record<string, TeamChatAskSendState>;

export function askDraftKey(
  viewerId: number,
  access: TeamChatLumineRoomAccess | null
): string {
  if (!access || access.ownerUserId !== viewerId ||
      !(viewerId > 0 && access.channelId > 0 && access.buildId > 0)) return '';
  return [viewerId, access.channelId, access.subchannelId, access.buildId].join('/');
}

type AskDraftAction =
  | { type: 'edit'; key: string; update: SetStateAction<TeamChatAskSendState> }
  | { type: 'saved'; clientNonce: string; messageId: number; receipt: TeamChatAskIntentReceipt | null }
  | { type: 'failed'; clientNonce: string; errorMessage?: string };

const STORAGE_KEY = 'teamChatAskSwitches';

function readSwitches(): Record<string, SelectedAskSendRunner | true> {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
}

// Only rooms whose switch is on are stored: who answers, or true for the
// project's default.
export function loadAskSwitches(): AskDrafts {
  const drafts: AskDrafts = {};
  for (const [key, runner] of Object.entries(readSwitches())) {
    drafts[key] = {
      ...emptyAskDraft,
      armed: true,
      selectedRunner:
        runner !== true && ['builtin', 'cli'].includes(runner?.runnerKind)
          ? { runnerKind: runner.runnerKind, targetAgentId: Number(runner.targetAgentId) || null }
          : null
    };
  }
  return drafts;
}

// Writes just the rooms that changed here, so another tab's rooms are kept.
export function saveAskSwitches(previous: AskDrafts, next: AskDrafts) {
  const changed = [...new Set([...Object.keys(previous), ...Object.keys(next)])].filter(
    (key) =>
      Boolean(previous[key]?.armed) !== Boolean(next[key]?.armed) ||
      (next[key]?.armed && previous[key]?.selectedRunner !== next[key].selectedRunner)
  );
  if (!changed.length) return;
  const saved = readSwitches();
  for (const key of changed) {
    if (next[key]?.armed) saved[key] = next[key].selectedRunner || true;
    else delete saved[key];
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // the switch still works for this visit
  }
}

// A server response can arrive after the composer unmounts or another room
// opens. Route it to the original submission, never to the visible composer.
export function reduceAskDrafts(drafts: AskDrafts, action: AskDraftAction): AskDrafts {
  const key = action.type === 'edit'
    ? action.key
    : action.clientNonce && Object.keys(drafts).find(
        (k) => drafts[k].pendingSubmit?.clientNonce === action.clientNonce
      );
  if (!key) return drafts;
  const state = drafts[key] || emptyAskDraft;
  let next: TeamChatAskSendState;
  switch (action.type) {
    case 'edit':
      next = typeof action.update === 'function' ? action.update(state) : action.update;
      break;
    case 'saved':
      next = applyAskSendServerAck({ state, ...action }).nextState;
      break;
    case 'failed':
      next = applyAskSendPostFailure({ state, ...action });
      break;
  }
  if (next === state) return drafts;
  const result = { ...drafts };
  if (!next.armed && !next.pendingSubmit && !next.failedDispatch && !next.selectedRunner) {
    delete result[key];
  } else {
    result[key] = next;
  }
  return result;
}
