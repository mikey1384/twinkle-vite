import type {
  ShareholderAskChannelState,
  ShareholderAskRequest
} from './types';

export interface ShareholderAskOutcomeMeta {
  title: string;
  description: string;
  badgeLabel: string;
  tone: 'active' | 'positive' | 'neutral' | 'warning';
  ranLumine: boolean;
  showDeadlineTimer: boolean;
}

export function formatShareholderCountdown(
  deadlineAt: number,
  nowSeconds = Math.floor(Date.now() / 1000)
): string {
  const remaining = Math.max(0, Math.floor(deadlineAt - nowSeconds));
  if (remaining <= 0) return '48h ended';
  if (remaining >= 3600) {
    const hours = Math.ceil(remaining / 3600);
    return `${hours}h left`;
  }
  const mins = Math.max(1, Math.ceil(remaining / 60));
  return `${mins}m left`;
}

export function formatShareholderDeadlineDate(deadlineAt: number): string {
  if (!deadlineAt || deadlineAt <= 0) return '';
  try {
    return new Date(deadlineAt * 1000).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
}

export function findShareholderRequestForMessage(
  shareholderAsk: ShareholderAskChannelState | null | undefined,
  messageId: number
): ShareholderAskRequest | null {
  if (!shareholderAsk?.requests?.length || !messageId) return null;
  const matching = shareholderAsk.requests.filter(
    (r) => Number(r.sourceMessageId) === Number(messageId)
  );
  if (!matching.length) return null;
  const openReq = matching.find((r) => r.status === 'open');
  return openReq || matching[0];
}

export function canViewerRequestShareholderAsk({
  shareholderAsk,
  existingRequest,
  isFounder,
  activeSubchannelId = 0,
  hasMessageContent = true
}: {
  shareholderAsk?: ShareholderAskChannelState | null;
  existingRequest?: ShareholderAskRequest | null;
  isFounder: boolean;
  activeSubchannelId?: number;
  hasMessageContent?: boolean;
}): boolean {
  if (isFounder || activeSubchannelId > 0 || !hasMessageContent) return false;
  if (!shareholderAsk?.allowShareholderAsk || !shareholderAsk.viewerCanRequest) {
    return false;
  }
  if (!existingRequest) return true;
  if (
    existingRequest.status === 'open' ||
    existingRequest.status === 'founder_approved' ||
    existingRequest.status === 'vote_passed'
  ) {
    return false;
  }
  return true;
}

export function canViewerVoteShareholderAsk({
  request,
  shareholderAsk,
  viewerUserId,
  isFounder,
  nowSeconds = Math.floor(Date.now() / 1000)
}: {
  request: ShareholderAskRequest;
  shareholderAsk?: ShareholderAskChannelState | null;
  viewerUserId: number;
  isFounder: boolean;
  nowSeconds?: number;
}): boolean {
  if (request.status !== 'open') return false;
  if (nowSeconds >= request.deadlineAt) return false;
  if (isFounder) return false;
  if (Number(viewerUserId) === Number(request.requesterUserId)) return false;
  return Boolean(shareholderAsk?.viewerIsShareholderTeammate);
}

export function getShareholderOutcomeMeta(
  request: ShareholderAskRequest,
  viewerUserId: number,
  ownerUsername: string
): ShareholderAskOutcomeMeta {
  const isRequester = Number(viewerUserId) === Number(request.requesterUserId);
  const founderName = request.founderUsername || ownerUsername || 'The founder';
  const requesterName = request.requesterUsername || 'A shareholder';
  const payer = isRequester ? 'your' : `${requesterName}’s`;

  switch (request.status) {
    case 'open':
      return {
        title: isRequester
          ? 'You requested Lumine'
          : `${requesterName} requested Lumine`,
        description: `Only ${payer} Energy is used if Lumine runs.`,
        badgeLabel: 'Open vote',
        tone: 'active',
        ranLumine: false,
        showDeadlineTimer: true
      };
    case 'founder_approved':
      return {
        title: `${founderName} asked Lumine`,
        description: `Lumine answered using ${payer} Energy.`,
        badgeLabel: 'Approved',
        tone: 'positive',
        ranLumine: true,
        showDeadlineTimer: false
      };
    case 'founder_dismissed':
      return {
        title: `${founderName} dismissed this request`,
        description: 'No Energy was used.',
        badgeLabel: 'Dismissed',
        tone: 'neutral',
        ranLumine: false,
        showDeadlineTimer: false
      };
    case 'vote_passed':
      return {
        title: 'Vote passed · Lumine asked',
        description: `${founderName} didn’t decide in 48 hours. Lumine answered using ${payer} Energy.`,
        badgeLabel: 'Vote passed',
        tone: 'positive',
        ranLumine: true,
        showDeadlineTimer: true
      };
    case 'vote_rejected':
      return {
        title: 'Vote dismissed the request',
        description: `${founderName} didn’t decide in 48 hours. No Energy was used.`,
        badgeLabel: 'Vote rejected',
        tone: 'neutral',
        ranLumine: false,
        showDeadlineTimer: true
      };
    case 'vote_tied':
      return {
        title: 'Tied vote · Request dismissed',
        description: `${founderName} didn’t decide in 48 hours. A tie dismisses the request, and no Energy was used.`,
        badgeLabel: 'Tied · Dismissed',
        tone: 'neutral',
        ranLumine: false,
        showDeadlineTimer: true
      };
    case 'failed_energy':
      return {
        title: 'Not enough Energy to run',
        description: `${isRequester ? 'Your' : `${requesterName}’s`} AI Energy was too low when it was time to run. No founder or teammate Energy was charged.`,
        badgeLabel: 'Low Energy',
        tone: 'warning',
        ranLumine: false,
        showDeadlineTimer: false
      };
    case 'cancelled_source_changed':
      return {
        title: 'Cancelled · Source message edited',
        description:
          'The message was edited during the 48-hour window, so this vote was cancelled and no Energy was used.',
        badgeLabel: 'Message edited',
        tone: 'warning',
        ranLumine: false,
        showDeadlineTimer: false
      };
    case 'cancelled_source_deleted':
      return {
        title: 'Cancelled · Source message deleted',
        description:
          'The original message was removed before execution, so no Energy was used.',
        badgeLabel: 'Message deleted',
        tone: 'warning',
        ranLumine: false,
        showDeadlineTimer: false
      };
    case 'cancelled_ineligible': {
      const reasonText =
        request.outcomeReason === 'founder_changed'
          ? 'Project ownership changed during the voting window.'
          : request.outcomeReason === 'channel_unlinked'
            ? 'The Team Chat link ended before the deadline.'
            : `${requesterName} is no longer an active shareholder teammate on this project.`;
      return {
        title: 'Cancelled · No longer eligible',
        description: `${reasonText} No Energy was used.`,
        badgeLabel: 'Ineligible',
        tone: 'warning',
        ranLumine: false,
        showDeadlineTimer: false
      };
    }
    case 'failed_dispatch':
    default:
      return {
        title: 'Could not start Lumine',
        description:
          'Lumine was busy or temporarily unavailable at execution time. No Energy was used.',
        badgeLabel: 'Not started',
        tone: 'warning',
        ranLumine: false,
        showDeadlineTimer: false
      };
  }
}

export function getAuctionHouseShareholderNotice(allowShareholderAsk?: boolean): {
  enabled: boolean;
  label: string;
  detail: string;
} {
  const enabled = Boolean(allowShareholderAsk);
  return {
    enabled,
    label: enabled ? 'Shareholder requests · On' : 'Shareholder requests · Off',
    detail: enabled
      ? 'Teammates with shares can request a built-in Lumine reply using their own Energy. The founder has 48 hours to decide, then the vote counts. The founder can change this setting.'
      : 'Only the founder can ask Lumine. Buying shares doesn’t unlock requests. The founder can change this setting.'
  };
}
