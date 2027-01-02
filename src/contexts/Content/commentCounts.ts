// A post's comment count comes from the server when the post loads. Adding or
// deleting a comment here moves it too, so a card never says 1 under a post whose
// only comment was just deleted (Mikey, 2027-01-02).
type Entries = Record<string, any>;
interface Ids {
  id: number;
  rootType?: string;
  rootId?: number;
  subjectId?: number;
  commentId?: number;
  replyId?: number;
  isDeleted?: boolean;
}

/** Any copy of the comment this store has: its own entry or one in a thread. */
function findComment(state: Entries, id: number): Ids | null {
  const own = state[`comment${id}`];
  if (own?.rootType || own?.subjectId) return { ...own, id };
  for (const entry of Object.values(state)) {
    const threads = [
      entry?.comments,
      ...(entry?.subjects || []).map((subject: any) => subject.comments)
    ];
    for (const comments of threads) {
      for (const comment of comments || []) {
        if (comment.id === id) return comment;
        const reply = comment.replies?.find((one: any) => one.id === id);
        if (reply) return reply;
      }
    }
  }
  return null;
}

// the same posts the server counts it under (helpers/content/commentCounts.ts)
function move(state: Entries, comment: Ids, by: 1 | -1, seenOn?: string) {
  const keys = new Set<string>();
  if (comment.rootType && comment.rootId) {
    keys.add(comment.rootType + comment.rootId);
  } else if (seenOn && !seenOn.startsWith('comment')) keys.add(seenOn);
  if (comment.subjectId) keys.add(`subject${comment.subjectId}`);
  if (comment.commentId) keys.add(`comment${comment.commentId}`);
  if (comment.replyId) keys.add(`comment${comment.replyId}`);
  const next = { ...state };
  for (const key of keys) {
    const entry = next[key];
    if (!entry) continue;
    const counts: Record<string, number> = {};
    for (const field of ['numComments', 'numReplies']) {
      // a count the server never sent stays unknown
      if (entry[field] === undefined || entry[field] === null) continue;
      counts[field] = Math.max(0, Number(entry[field]) + by);
    }
    next[key] = { ...entry, ...counts };
  }
  return next;
}

export function countAddedComment(state: Entries, comment: Ids, seenOn: string) {
  // the same comment can be reported twice
  if (!comment?.id || findComment(state, comment.id)) return state;
  return move(state, comment, 1, seenOn);
}

export function countDeletedComment(state: Entries, id: number) {
  const comment = findComment(state, id);
  if (!comment || comment.isDeleted) return state;
  return move(state, comment, -1);
}
