// What Lumine says on the phone's chat bar while the chat is closed. The most
// pressing thing wins. `attention` adds the red dot.
export function getChatTriggerLine({
  isOwner,
  hasApp,
  generating,
  waitingForAnswer,
  planToApprove,
  runFailed,
  unseenReply,
  branchWaitingToSend,
  hasDraft
}: {
  isOwner: boolean;
  hasApp: boolean;
  generating: boolean;
  waitingForAnswer: boolean;
  planToApprove: boolean;
  runFailed: boolean;
  unseenReply: boolean;
  branchWaitingToSend: boolean;
  hasDraft: boolean;
}): { line: string; working?: boolean; attention?: boolean } {
  if (isOwner && waitingForAnswer) {
    return { line: 'I have a question', attention: true };
  }
  if (generating) return { line: 'Working on it', working: true };
  if (!isOwner) return { line: 'See our chat' };
  if (runFailed) return { line: 'Something went wrong', attention: true };
  if (planToApprove) return { line: 'I have a question', attention: true };
  if (unseenReply) return { line: 'I wrote you back', attention: true };
  if (branchWaitingToSend) {
    return { line: 'Branch ready to send', attention: true };
  }
  if (hasDraft) return { line: 'Finish your message' };
  return { line: hasApp ? 'What should we change?' : 'What should we make?' };
}

export interface RunWatch {
  buildId: number;
  generating: boolean;
  unseenReply: boolean;
}

// Lumine "wrote back" when a run ends while the chat is closed. Opening the
// chat, a new run or another project clears it.
export function getNextRunWatch({
  watch,
  buildId,
  generating,
  chatOpen
}: {
  watch: RunWatch;
  buildId: number;
  generating: boolean;
  chatOpen: boolean;
}): RunWatch {
  const sameBuild = watch.buildId === buildId;
  const unseenReply =
    sameBuild &&
    !chatOpen &&
    !generating &&
    (watch.generating || watch.unseenReply);
  return sameBuild &&
    watch.generating === generating &&
    watch.unseenReply === unseenReply
    ? watch
    : { buildId, generating, unseenReply };
}
