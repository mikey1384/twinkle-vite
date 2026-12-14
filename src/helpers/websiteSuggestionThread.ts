export const dialogueLabels = {
  question: 'Question for you',
  plan: 'Proposed plan',
  update: 'Progress update',
  started: 'Task started',
  completed: 'Task complete',
  failed: 'Task failed',
  answer: 'Your answer'
} as const;

export interface ThreadHint {
  sequence: number;
  kind: keyof typeof dialogueLabels;
}
export interface ThreadEntry extends ThreadHint {
  text: string;
  createdAt: number;
}
export interface Thread {
  messageId: number;
  sourceHash: string;
  sourceFingerprint: string;
  sequence: number;
  entries: ThreadEntry[];
}

export interface PrivateAnswer {
  operationId: string;
  sourceFingerprint: string;
  expectedSequence: number;
  kind: 'answer';
  text: string;
}

export function validHint(hint?: ThreadHint): hint is ThreadHint {
  return (
    !!hint &&
    Number.isSafeInteger(hint.sequence) &&
    hint.sequence > 0 &&
    typeof hint.kind === 'string' &&
    Object.hasOwn(dialogueLabels, hint.kind)
  );
}

// The batch already checked this hash against the mounted message. The
// fingerprint also binds the parent context and must accompany each answer.
export function validThread(
  thread: Thread,
  messageId: number,
  sourceHash: string,
  sequence: number
) {
  return (
    !!thread &&
    thread.messageId === messageId &&
    thread.sourceHash === sourceHash &&
    typeof thread.sourceFingerprint === 'string' &&
    /^[a-f0-9]{64}$/.test(thread.sourceFingerprint) &&
    Array.isArray(thread.entries) &&
    thread.sequence === thread.entries.length &&
    thread.sequence >= sequence &&
    thread.entries.every(
      (entry, i) =>
        validHint(entry) &&
        entry.sequence === i + 1 &&
        typeof entry.text === 'string' &&
        !!entry.text.trim() &&
        Number.isSafeInteger(entry.createdAt) &&
        entry.createdAt > 0 &&
        entry.createdAt <= 8640000000000
    )
  );
}

// The server assigns immutable, contiguous slots. A matching answer in the
// requested slot already delivered the text, even if the POST response was lost.
export function confirmsAnswer(thread: Thread, draft: PrivateAnswer) {
  const slot = thread.entries[draft.expectedSequence];
  return (
    thread.sourceFingerprint === draft.sourceFingerprint &&
    slot?.sequence === draft.expectedSequence + 1 &&
    slot.kind === 'answer' &&
    slot.text === draft.text.trim()
  );
}
