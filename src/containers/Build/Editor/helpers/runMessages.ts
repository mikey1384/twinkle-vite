import type {
  BuildRunMessage,
  BuildRunMessageStatus,
  ChatMessage
} from '../types';

const STATUSES: BuildRunMessageStatus[] = [
  'waiting',
  'read',
  'deferred',
  'held',
  'next',
  'not_read',
  'refused'
];

// Messages sent while Lumine works, as the API tells them
// (twinkle-api socket/build/runMessages.ts).
export function normalizeBuildRunMessages(value: unknown): BuildRunMessage[] {
  return (Array.isArray(value) ? value : []).flatMap((entry) => {
    const messageId = Number(entry?.messageId);
    const status = entry?.status as BuildRunMessageStatus;
    if (!(messageId > 0) || !STATUSES.includes(status)) return [];
    return [
      {
        messageId,
        clientMessageId: String(entry.clientMessageId || ''),
        content: String(entry.content || ''),
        createdAt: Number(entry.createdAt) || 0,
        status,
        requestId: String(entry.requestId || ''),
        nextRequestId: entry.nextRequestId ? String(entry.nextRequestId) : null
      }
    ];
  });
}

// The chat with those messages in it, each once; null when nothing changes.
export function addBuildRunMessagesToChat(
  chat: ChatMessage[],
  incoming: BuildRunMessage[]
): ChatMessage[] | null {
  const missing = incoming.filter(
    (message) =>
      message.content &&
      !chat.some(
        (entry) =>
          entry.id === message.messageId ||
          (message.clientMessageId &&
            entry.clientMessageId === message.clientMessageId)
      )
  );
  if (!missing.length) return null;
  return [
    ...chat,
    ...missing.map((message) => ({
      id: message.messageId,
      role: 'user' as const,
      content: message.content,
      codeGenerated: null,
      billingState: null,
      streamCodePreview: null,
      clientMessageId: message.clientMessageId || null,
      createdAt: message.createdAt,
      persisted: true
    }))
  ].sort((a, b) => a.createdAt - b.createdAt || a.id - b.id);
}

// It starts by itself, and has not yet: Stop must still be able to reach it.
export const buildRunMessageStartsLater = ({
  status,
  nextRequestId
}: Pick<BuildRunMessage, 'status' | 'nextRequestId'>) =>
  status === 'held' || (status === 'next' && !nextRequestId);

export function describeBuildRunMessage({
  status,
  nextRequestId,
  inLine
}: {
  status: BuildRunMessageStatus;
  nextRequestId: string | null;
  // The run itself still waits for its turn.
  inLine: boolean;
}) {
  if (status === 'waiting')
    return inLine
      ? 'Lumine will read this when your turn comes'
      : 'Lumine will read this next';
  if (status === 'read') return 'Lumine read this';
  if (status === 'not_read')
    return "Lumine didn't get to this. Send it again if you still want it";
  if (status === 'refused')
    return "Lumine couldn't start, so this wasn't read. You can send it again";
  if (status === 'held') return 'Lumine will read this after you answer';
  // Started: it is the request Lumine is answering now.
  return nextRequestId ? '' : 'Lumine will do this next';
}
