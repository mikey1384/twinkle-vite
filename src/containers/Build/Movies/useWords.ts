import { useCallback, useRef, useState } from 'react';
import type { Shot } from './api';

// Words being written, kept on this device until the server has them. `base`
// is what the member started from, so a change made elsewhere is never
// silently replaced.
interface Words {
  title: string;
  prompt: string;
}
export type Draft = Words & { base: Words };
type Drafts = Record<number, Draft>;

const pick = (s: Words): Words => ({ title: s.title, prompt: s.prompt });
export const sameWords = (a: Words, b: Words) =>
  a.title === b.title && a.prompt === b.prompt;

export default function useWords(userId: number, buildId: number) {
  const key = `movie-words:${userId}:${buildId}`;
  const [drafts, setDrafts] = useState<Drafts>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || '{}');
    } catch {
      return {};
    }
  });
  const latest = useRef(drafts);
  const update = useCallback(
    (change: (drafts: Drafts) => Drafts) => {
      const next = change(latest.current);
      latest.current = next;
      try {
        if (Object.keys(next).length)
          localStorage.setItem(key, JSON.stringify(next));
        else localStorage.removeItem(key);
      } catch {
        // Storage unavailable: the words still live in this page.
      }
      setDrafts(next);
    },
    [key]
  );
  return {
    drafts,
    latest,
    write(shot: Shot, words: Partial<Words>) {
      update((all) => {
        const base = all[shot.id]?.base || pick(shot);
        const next = { ...pick(all[shot.id] || shot), ...words, base };
        const { [shot.id]: _, ...rest } = all;
        return sameWords(next, base) && shot.id
          ? rest
          : { ...rest, [shot.id]: next };
      });
    },
    drop(id: number) {
      update(({ [id]: _, ...rest }) => rest);
    },
    // Start again from the newest saved words, keeping what was typed here.
    rebase(id: number, saved: Words) {
      update((all) =>
        all[id] ? { ...all, [id]: { ...all[id], base: pick(saved) } } : all
      );
    },
    // The server has `sent`. Anything typed since stays a draft.
    settle(id: number, sent: Draft, saved: Shot) {
      update(({ [id]: now, ...rest }) =>
        !now || sameWords(now, sent)
          ? rest
          : { ...rest, [saved.id]: { ...pick(now), base: pick(saved) } }
      );
    }
  };
}
