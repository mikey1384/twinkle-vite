export type BuildTeamChatRequestStatus =
  | 'open'
  | 'activated'
  | 'declined'
  | 'gone';

export interface BuildTeamChatRequestPayload {
  rootBuildId?: number;
  ownerUserId?: number;
  requesterUserId?: number;
  title?: string;
  status?: BuildTeamChatRequestStatus;
  createdAt?: number;
  eventTimeMs?: number;
  teamChannelId?: number | null;
  teamChannelPathId?: number | null;
  activatedAt?: number | null;
  declinedAt?: number | null;
}

export interface PendingTeamChatRequestSummary {
  messageId: number;
  channelId: number;
  pathId: number;
  requesterUserId: number;
  createdAt: number;
}

export interface BuildTeamChatRequestView {
  rootBuildId: number;
  title: string;
  status: BuildTeamChatRequestStatus;
  isOwner: boolean;
  isRequester: boolean;
  teamChannelPathId: number;
  canOwnerRespond: boolean;
  canOpenTeamChat: boolean;
  canOpenProject: boolean;
  bannerText: string;
  settledChipLabel: 'Active' | 'Declined' | null;
  statusMessage: string | null;
}

export function getTeamChatRequestErrorInfo(err: any): {
  status: number;
  code: string;
  message: string;
  channelId: number | null;
  pathId: number | null;
  request: BuildTeamChatRequestPayload | null;
} {
  const status = Number(err?.status || err?.response?.status || 0);
  const code = String(err?.code || err?.response?.data?.code || '');
  const message = String(err?.response?.data?.error || err?.message || '');
  const rawChannelId = Number(
    err?.channelId ?? err?.response?.data?.channelId ?? 0
  );
  const rawPathId = Number(err?.pathId ?? err?.response?.data?.pathId ?? 0);
  const rawRequest = err?.request || err?.response?.data?.request || null;
  return {
    status,
    code,
    message,
    channelId: rawChannelId > 0 ? rawChannelId : null,
    pathId: rawPathId > 0 ? rawPathId : null,
    request:
      rawRequest && typeof rawRequest === 'object'
        ? (rawRequest as BuildTeamChatRequestPayload)
        : null
  };
}

export function isAlreadyActiveTeamChatError(err: any): boolean {
  const { status, code } = getTeamChatRequestErrorInfo(err);
  return status === 409 && code === 'already_active';
}

export function isAlreadyActivatedTeamChatError(err: any): boolean {
  const { status, code } = getTeamChatRequestErrorInfo(err);
  return status === 409 && (code === 'already_activated' || code === 'already_active');
}

export function reconcileAlreadyActivatedPayload({
  error,
  currentPayload,
  rootBuildId
}: {
  error: any;
  currentPayload?: BuildTeamChatRequestPayload | null;
  rootBuildId: number;
}): BuildTeamChatRequestPayload | null {
  if (!isAlreadyActivatedTeamChatError(error)) return null;
  const info = getTeamChatRequestErrorInfo(error);
  if (info.request && info.request.status === 'activated') {
    return {
      ...info.request,
      eventTimeMs: Math.max(Number(info.request.eventTimeMs || 0), Date.now())
    };
  }
  return {
    ...(currentPayload || {}),
    rootBuildId: Math.floor(
      Number(currentPayload?.rootBuildId || rootBuildId || 0)
    ),
    status: 'activated',
    teamChannelId: info.channelId ?? currentPayload?.teamChannelId ?? null,
    teamChannelPathId: info.pathId ?? currentPayload?.teamChannelPathId ?? null,
    activatedAt:
      currentPayload?.activatedAt ?? Math.floor(Date.now() / 1000),
    declinedAt: null,
    eventTimeMs: Date.now()
  };
}

export function pickFresherTeamChatRequestPayload(
  incoming?: BuildTeamChatRequestPayload | null,
  local?: BuildTeamChatRequestPayload | null
): BuildTeamChatRequestPayload | null {
  if (!incoming && !local) return null;
  if (!local) return incoming || null;
  if (!incoming) return local;
  const incomingTime = Number(incoming.eventTimeMs || 0);
  const localTime = Number(local.eventTimeMs || 0);
  return localTime > incomingTime ? local : incoming;
}

export function resolveBuildTeamChatRequestView({
  payload,
  myId
}: {
  payload?: BuildTeamChatRequestPayload | null;
  myId: number;
}): BuildTeamChatRequestView {
  const rootBuildId = Math.floor(Number(payload?.rootBuildId || 0));
  const ownerUserId = Math.floor(Number(payload?.ownerUserId || 0));
  const requesterUserId = Math.floor(Number(payload?.requesterUserId || 0));
  const viewerId = Math.floor(Number(myId || 0));
  const isOwner = ownerUserId > 0 && ownerUserId === viewerId;
  const isRequester = requesterUserId > 0 && requesterUserId === viewerId;
  const status: BuildTeamChatRequestStatus =
    payload?.status === 'activated' ||
    payload?.status === 'declined' ||
    payload?.status === 'gone'
      ? payload.status
      : 'open';
  const teamChannelPathId = Math.floor(
    Number(payload?.teamChannelPathId || 0)
  );
  const title = String(payload?.title || 'Untitled Build');
  const canOwnerRespond = isOwner && status === 'open';
  const canOpenTeamChat = status === 'activated' && teamChannelPathId > 0;
  const canOpenProject = rootBuildId > 0 && status !== 'gone';
  const bannerText = isOwner
    ? 'Asked to turn on Team Chat for your project'
    : 'Asked to turn on Team Chat';
  const settledChipLabel =
    status === 'activated'
      ? 'Active'
      : status === 'declined'
        ? 'Declined'
        : null;
  let statusMessage: string | null = null;
  if (status === 'activated') {
    statusMessage = isOwner
      ? 'Team Chat is now active for your project.'
      : 'Team Chat is now active for this project.';
  } else if (status === 'declined') {
    statusMessage = isOwner
      ? 'You declined this Team Chat request.'
      : 'The founder declined this Team Chat request.';
  } else if (status === 'gone') {
    statusMessage = 'This Team Chat request is no longer available.';
  }

  return {
    rootBuildId,
    title,
    status,
    isOwner,
    isRequester,
    teamChannelPathId,
    canOwnerRespond,
    canOpenTeamChat,
    canOpenProject,
    bannerText,
    settledChipLabel,
    statusMessage
  };
}

export type EmptyTeamChannelCardMode =
  | 'founder'
  | 'collaborator_pending'
  | 'collaborator_can_request'
  | 'viewer_waiting';

export function resolveEmptyTeamChannelCardMode({
  isFounder,
  isCollaborator,
  canRequestTeamChat,
  projectKind,
  pendingTeamChatRequest
}: {
  isFounder: boolean;
  isCollaborator: boolean;
  canRequestTeamChat?: boolean;
  projectKind?: string | null;
  pendingTeamChatRequest?: PendingTeamChatRequestSummary | null;
}): EmptyTeamChannelCardMode {
  if (isFounder) return 'founder';
  if (String(projectKind || '').trim().toLowerCase() === 'movie') {
    return 'viewer_waiting';
  }
  if (canRequestTeamChat === false) {
    return 'viewer_waiting';
  }
  if (isCollaborator) {
    return pendingTeamChatRequest?.messageId
      ? 'collaborator_pending'
      : 'collaborator_can_request';
  }
  return 'viewer_waiting';
}
