import type { Card } from '~/types';

export const savedAICardsPath = '/ai-cards?saved=1';

export function isSavedAICardsView(search: string) {
  return new URLSearchParams(search).get('saved') === '1';
}

export type SavedAICard =
  (Card & { isListed?: boolean | number }) | { id: number; unavailable: true };

interface SavedPage {
  userId: number;
  cards: SavedAICard[];
  nextCursor: string | null;
}

type LoadPage = (userId: number, before?: string) => Promise<SavedPage>;
type RequestSave = (
  userId: number,
  cardId: number,
  saved?: boolean
) => Promise<{ userId: number; cardId: number; saved: boolean }>;

interface SaveStatus {
  pending: boolean;
  saved?: boolean;
  error?: boolean;
}

interface SavedState {
  cards: SavedAICard[] | null;
  nextCursor: string | null;
  loading: 'first' | 'more' | null;
  loadError: 'first' | 'more' | null;
  status: Record<number, SaveStatus>;
}

// One in-memory instance per signed-in session. A modal can disappear while
// its write is in flight. Keep the lock and the result with the list, outside
// the lifetime of any one modal and outside the shared, public card records.
export function createSavedAICards(userId: number) {
  let state: SavedState = {
    cards: null,
    nextCursor: null,
    loading: null,
    loadError: null,
    status: {}
  };
  const listeners = new Set<() => void>();
  let revision = 0;

  function update(patch: Partial<SavedState>) {
    state = { ...state, ...patch };
    listeners.forEach((notify) => notify());
  }

  async function checkOrChange(
    request: RequestSave,
    card: SavedAICard,
    saved?: boolean
  ) {
    const id = card.id;
    const current = state.status[id];
    if (!userId || current?.pending) return;
    update({
      status: {
        ...state.status,
        [id]: { pending: true, saved: current?.saved }
      }
    });
    try {
      const result = await request(userId, id, saved);
      if (
        result.userId !== userId ||
        result.cardId !== id ||
        typeof result.saved !== 'boolean'
      ) {
        throw new Error('Unexpected card save response');
      }
      let cards = state.cards;
      if (saved !== undefined) revision++;
      if (cards && !result.saved) {
        cards = cards.filter((entry) => entry.id !== id);
      } else if (
        cards &&
        saved !== undefined &&
        !cards.some((entry) => entry.id === id)
      ) {
        cards = [card, ...cards];
      }
      update({
        cards,
        status: {
          ...state.status,
          [id]: { pending: false, saved: result.saved }
        }
      });
    } catch {
      update({
        status: {
          ...state.status,
          [id]: {
            pending: false,
            saved: saved === undefined ? undefined : current?.saved,
            error: true
          }
        }
      });
    }
  }

  async function load(
    request: LoadPage,
    hydrate: (cards: Card[]) => void,
    more = false
  ) {
    if (!userId || state.loading || (more && !state.nextCursor)) return;
    update({ loading: more ? 'more' : 'first', loadError: null });
    try {
      // Re-entering Saved refreshes listings while retaining the loaded depth
      // for Back. A confirmed write racing an older read wins.
      let startRevision: number;
      let cards: Map<number, SavedAICard>;
      let nextCursor: string | null;
      do {
        startRevision = revision;
        cards = new Map();
        nextCursor = more ? state.nextCursor : null;
        do {
          const page = await request(userId, nextCursor || undefined);
          if (
            page.userId !== userId ||
            !Array.isArray(page.cards) ||
            (page.nextCursor !== null &&
              (!page.nextCursor || page.nextCursor === nextCursor))
          ) {
            throw new Error('Unexpected saved cards page');
          }
          for (const card of page.cards) cards.set(card.id, card);
          nextCursor = page.nextCursor;
        } while (
          !more &&
          nextCursor &&
          cards.size < (state.cards?.length || 0)
        );
      } while (startRevision !== revision);

      const entries = Array.from(cards.values());
      hydrate(entries.filter((card): card is Card => !('unavailable' in card)));
      update({
        cards: more
          ? [...(state.cards || []).filter((c) => !cards.has(c.id)), ...entries]
          : entries,
        nextCursor,
        loading: null
      });
    } catch {
      update({ loadError: more ? 'more' : 'first', loading: null });
    }
  }

  return {
    userId,
    load,
    checkOrChange,
    getSnapshot: () => state,
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => listeners.delete(notify);
    }
  };
}

export type SavedAICards = ReturnType<typeof createSavedAICards>;
