export const MAX_PROJECT_CHANNEL_REPLY_CHARS = 3200;

export function isProjectChannelRunFailed({
  terminalState,
  error
}: {
  terminalState?: string | null;
  error?: string | null;
}): boolean {
  return (
    terminalState === 'error' ||
    terminalState === 'stopped' ||
    Boolean(error && String(error).trim())
  );
}

export function selectCompletedAssistantReply({
  messages,
  baselineAssistantMessageIds,
  activeRunRequestId,
  maxLength = MAX_PROJECT_CHANNEL_REPLY_CHARS
}: {
  messages: Array<{
    id?: number | string;
    role?: string;
    content?: string;
    requestId?: string | null;
  }>;
  baselineAssistantMessageIds: ReadonlySet<number>;
  activeRunRequestId?: string | null;
  maxLength?: number;
}): string | undefined {
  const candidates = (messages || []).filter((msg) => {
    if (msg?.role !== 'assistant') return false;
    const numericId = Number(msg?.id || 0);
    if (numericId > 0 && baselineAssistantMessageIds.has(numericId)) {
      return false;
    }
    return String(msg?.content || '').trim().length > 0;
  });
  if (candidates.length === 0) return undefined;

  let chosen = candidates[candidates.length - 1];
  if (activeRunRequestId) {
    const matchingRequest = candidates.filter(
      (msg) => msg?.requestId && msg.requestId === activeRunRequestId
    );
    if (matchingRequest.length > 0) {
      chosen = matchingRequest[matchingRequest.length - 1];
    } else if (candidates.some((msg) => Boolean(msg?.requestId))) {
      // Every new assistant message carries a different requestId (e.g. an earlier queued run)
      return undefined;
    }
  }

  const trimmed = String(chosen?.content || '').trim();
  if (!trimmed) return undefined;
  return trimmed.length > maxLength
    ? trimmed.slice(0, maxLength).trimEnd()
    : trimmed;
}

export async function finalizeProjectChannelRunWithFallback(
  completeFn: (payload: {
    buildId: number;
    messageId: number;
    artifactVersionId?: number;
    diffSummary?: unknown;
    replyContent?: string;
    status: 'preview_ready' | 'failed';
  }) => Promise<unknown>,
  payload: {
    buildId: number;
    messageId: number;
    artifactVersionId?: number;
    diffSummary?: unknown;
    replyContent?: string;
    status: 'preview_ready' | 'failed';
  }
) {
  try {
    await completeFn(payload);
  } catch (primaryErr) {
    console.error(
      '[ProjectChannel] Primary run completion failed, falling back to failed status:',
      primaryErr
    );
    try {
      await completeFn({
        buildId: payload.buildId,
        messageId: payload.messageId,
        status: 'failed'
      });
    } catch (fallbackErr) {
      console.error(
        '[ProjectChannel] Fallback run failure transition failed:',
        fallbackErr
      );
    }
  }
}
