import {
  validHint,
  type ThreadHint
} from '../../../../helpers/websiteSuggestionThread';

export const stages = {
  picked: ['Picked by mikey', 'lightbulb', '#854d0e', '#fff7db'],
  in_progress: ['In progress', 'wand-magic-sparkles', '#6041a4', '#f3efff'],
  preview: ['Testing a preview', 'eye', '#18589a', '#e9f4ff'],
  live: ['Live', 'circle-check', '#096450', '#e1f7ee'],
  paused: ['Paused', 'clock', '#475569', '#edf1f6']
} as const;

export interface Milestone {
  status: keyof typeof stages;
  createdAt: number;
  sample?: boolean;
}
interface Suggestion {
  messageId: number;
  sourceHash: string;
  history: Milestone[];
  thread?: ThreadHint;
}
interface Subscription {
  viewerId: number;
  messageId: number;
  authorId: number;
  text: string;
  load: (viewerId: number, ids: number[]) => Promise<Suggestion[]>;
  isOpen?: () => boolean;
  hasDialogue?: () => boolean;
  update: (
    history: Milestone[],
    thread?: ThreadHint & { sourceHash: string }
  ) => void;
}

const active = new Set<Subscription>();
const pending = new Set<Subscription>();
let timer: ReturnType<typeof setTimeout> | undefined;
let refresh: ReturnType<typeof setInterval> | undefined;
let tick = 0;

// Only visible chat rows register. Keep no data after a row leaves. A remount
// or edit creates a new subscription, so a late response cannot reach it.
export function watchSuggestion(row: Subscription) {
  if (
    !Number.isSafeInteger(row.viewerId) ||
    row.viewerId <= 0 ||
    !Number.isSafeInteger(row.messageId) ||
    row.messageId <= 0
  )
    return () => {};
  active.add(row);
  if (active.size === 1) {
    tick = 0;
    refresh = setInterval(() => {
      // Poll just expanded cards between ordinary full batch refreshes.
      tick = (tick + 1) % 6;
      if (!document.hidden) {
        for (const item of active) if (!tick || item.isOpen?.()) enqueue(item);
      }
    }, 15000);
    document.addEventListener('visibilitychange', refreshAll);
    window.addEventListener('online', refreshAll);
  }
  enqueue(row);
  return () => {
    active.delete(row);
    pending.delete(row);
    if (!active.size) {
      clearTimeout(timer);
      timer = undefined;
      clearInterval(refresh);
      document.removeEventListener('visibilitychange', refreshAll);
      window.removeEventListener('online', refreshAll);
    }
  };
}

function refreshAll() {
  if (!document.hidden) active.forEach(enqueue);
}

export function refreshSuggestion(viewerId: number, messageId: number) {
  for (const row of active) {
    if (row.viewerId === viewerId && row.messageId === messageId) {
      latest.delete(row);
      enqueue(row);
    }
  }
}

function enqueue(row: Subscription) {
  pending.add(row);
  timer ??= setTimeout(flush, 40);
}

const latest = new WeakMap<Subscription, symbol>();

function flush() {
  timer = undefined;
  if (document.hidden) return;
  const groups = new Map<number, Subscription[]>();
  for (const row of pending) {
    if (!groups.has(row.viewerId)) groups.set(row.viewerId, []);
    groups.get(row.viewerId)!.push(row);
  }
  pending.clear();
  for (const rows of groups.values()) {
    for (let i = 0; i < rows.length; i += 100)
      void send(rows.slice(i, i + 100));
  }
}

function transientFailure(error: unknown) {
  const e = error as {
    code?: string;
    message?: string;
    response?: { status: number };
  };
  if (e?.response) {
    const status = e.response.status;
    return status === 408 || (status >= 500 && status < 600);
  }
  return (
    ['ERR_NETWORK', 'ETIMEDOUT', 'ECONNABORTED'].includes(e?.code || '') ||
    (e?.code === 'ERR_CANCELED' &&
      ['timeout', 'total-timeout'].includes(e.message || ''))
  );
}

async function send(rows: Subscription[], retry = true) {
  const token = Symbol();
  for (const row of rows) latest.set(row, token);
  const ids = [...new Set(rows.map((row) => row.messageId))];
  const response = new Map<number, Suggestion>();
  try {
    for (const item of await rows[0].load(rows[0].viewerId, ids)) {
      response.set(item.messageId, item);
    }
  } catch (error) {
    // This POST is read-only. Preserve an expanded panel through one short
    // retry, but never revive a superseded read or retry an access denial.
    if (retry && transientFailure(error)) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      const remaining = rows.filter(
        (row) =>
          active.has(row) && latest.get(row) === token && !pending.has(row)
      );
      if (remaining.length && !document.hidden) await send(remaining, false);
      return;
    }
    // A temporary outage must not destroy a private draft. An authoritative
    // disappearance, changed source or access denial still clears the panel.
    if (transientFailure(error)) {
      for (const row of rows) {
        if (
          active.has(row) &&
          latest.get(row) === token &&
          !row.hasDialogue?.()
        )
          row.update([]);
      }
      return;
    }
    response.clear();
  }
  for (const row of rows) {
    const item = response.get(row.messageId);
    let history: Milestone[] = [];
    let thread;
    if (
      item &&
      Array.isArray(item.history) &&
      item.history.every(
        (event) =>
          typeof event?.status === 'string' &&
          Object.hasOwn(stages, event.status) &&
          Number.isSafeInteger(event.createdAt) &&
          event.createdAt > 0 &&
          event.createdAt <= 8640000000000
      ) &&
      (await matchesSource(row, item.sourceHash))
    ) {
      history = item.history;
      if (validHint(item.thread))
        thread = { ...item.thread, sourceHash: item.sourceHash };
    }
    if (active.has(row) && latest.get(row) === token)
      row.update(history, thread);
  }
}

// Never attach a decision to the wrong version of a message, even if the
// local chat has not received its edit yet. No message text leaves the client.
async function matchesSource(row: Subscription, hash: string) {
  try {
    const source = JSON.stringify([row.messageId, row.authorId, row.text]);
    const bytes = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(source)
    );
    return (
      Array.from(new Uint8Array(bytes), (byte) =>
        byte.toString(16).padStart(2, '0')
      ).join('') === hash
    );
  } catch {
    return false;
  }
}
