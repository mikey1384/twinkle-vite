import type { SetStateAction } from 'react';
import type { TeamChatLumineRoomAccess } from '~/components/Build/ProjectChannel/teamChatLumineAccess';
import type { TeamChatAskIntentReceipt } from '~/components/Build/ProjectChannel/types';
import {
  applyAskSendPostFailure,
  applyAskSendServerAck,
  createInitialTeamChatAskSendState,
  type TeamChatAskSendState
} from '~/containers/Chat/Body/MessagesContainer/MessageInput/teamChatAskSendState';

// The same lifetime as an unsent chat draft. Never persist an authorization to
// spend Energy in browser storage or share it across accounts, tabs or builds.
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
