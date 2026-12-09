// Shared, server-owned picks state for the Pick popover, the Karma panel and
// the username mission. Values only ever come from canonical server
// responses (GET /content/picks/status, POST /content/recommend); nothing
// here predicts a count locally.
import { useEffect, useSyncExternalStore } from 'react';
import { useKeyContext } from '~/contexts';

export interface PicksStatus {
  role: 'curator' | 'bot' | 'veteran' | 'regular' | 'member';
  weight: number;
  dailyPicks: number | null;
  picksUsed: number;
  picksLeft: number | null;
  resetAt: number;
}

interface PicksState {
  // The account these values belong to. A different signed-in account (a
  // shared academy computer) never sees them; see usePicksState.
  ownerId: number;
  loaded: boolean;
  picksV2: boolean;
  picks: PicksStatus | null;
  pendingPicks: number;
  fetchedAt: number;
}

const STALE_MS = 60_000;
const EMPTY_STATE: PicksState = {
  ownerId: 0,
  loaded: false,
  picksV2: false,
  picks: null,
  pendingPicks: 0,
  fetchedAt: 0
};
let currentOwnerId = 0;
let state: PicksState = {
  ownerId: 0,
  loaded: false,
  picksV2: false,
  picks: null,
  pendingPicks: 0,
  fetchedAt: 0
};
let inflight: Promise<void> | null = null;
let inflightOwnerId = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function getPicksState(ownerId?: number): PicksState {
  const targetOwnerId = ownerId ?? currentOwnerId;
  return state.ownerId === targetOwnerId ? state : EMPTY_STATE;
}

export function setPicksState(next: Partial<PicksState>) {
  state = {
    ...state,
    ...next,
    ownerId: next.ownerId ?? currentOwnerId,
    loaded: true,
    fetchedAt: Date.now()
  };
  emit();
}

export function applyPickResponse(response: {
  picksV2?: boolean;
  picks?: PicksStatus;
}) {
  if (!response?.picksV2) return;
  setPicksState({
    picksV2: true,
    ...(response.picks ? { picks: response.picks } : {})
  });
}

export function resetPicksState() {
  state = {
    ownerId: currentOwnerId,
    loaded: false,
    picksV2: false,
    picks: null,
    pendingPicks: 0,
    fetchedAt: 0
  };
  emit();
}

export async function refreshPicksStatus(
  load: () => Promise<any>,
  { force = false } = {}
) {
  const ownerId = currentOwnerId;
  if (
    !force &&
    state.ownerId === ownerId &&
    state.loaded &&
    (!state.picks?.resetAt || Date.now() < state.picks.resetAt * 1000) &&
    Date.now() - state.fetchedAt < STALE_MS
  ) {
    return;
  }
  if (inflight && inflightOwnerId === ownerId) return inflight;
  inflightOwnerId = ownerId;
  let request: Promise<void> | null = null;
  request = (async () => {
    try {
      const data = await load();
      // The account changed while this was in flight: drop the answer.
      if (currentOwnerId !== ownerId) return;
      setPicksState({
        ownerId,
        picksV2: Boolean(data?.picksV2),
        picks: data?.picks || null,
        pendingPicks: Number(data?.pendingPicks || 0)
      });
    } catch {
      // Leave the last canonical state; the popover falls back to legacy copy
      // only when the server never said picks are on.
      if (currentOwnerId === ownerId && !state.loaded) {
        setPicksState({ ownerId, picksV2: false });
      }
    } finally {
      if (inflight === request) inflight = null;
    }
  })();
  inflight = request;
  return request;
}

export function usePicksState(
  load: (() => Promise<any>) | undefined,
  { enabled = true }: { enabled?: boolean } = {}
) {
  const userId = Number(useKeyContext((v) => v.myState.userId) || 0);
  const snapshot = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state
  );
  useEffect(() => {
    if (currentOwnerId !== userId) {
      currentOwnerId = userId;
      resetPicksState();
    }
    if (enabled && load && userId) void refreshPicksStatus(load);
  }, [enabled, load, userId]);
  return snapshot.ownerId === userId ? snapshot : EMPTY_STATE;
}

// Human members get 2 free picks a day (API 2.7.65); the server's
// picks.dailyPicks always wins, this only words copy before it loads.
export const DEFAULT_DAILY_FREE_PICKS = 2;
export const PAID_PICK_COIN_COST = 1000;

export function dailyFreePicks(picks?: Pick<PicksStatus, 'dailyPicks'> | null) {
  const daily = Number(picks?.dailyPicks);
  return Number.isSafeInteger(daily) && daily > 0 ? daily : DEFAULT_DAILY_FREE_PICKS;
}

function freePicksNoun(count: number) {
  return count === 1 ? 'free pick' : 'free picks';
}

// "2 free picks/day, then 1,000 Coins each"
export function formatDailyPicksRule(
  picks?: Pick<PicksStatus, 'dailyPicks'> | null,
  coinCost = PAID_PICK_COIN_COST
) {
  const daily = dailyFreePicks(picks);
  return `${daily} ${freePicksNoun(daily)}/day, then ${Number(coinCost).toLocaleString('en-US')} Coins each`;
}

// The lead of the paid-pick quote: "Today's 2 free picks are used."
export function formatFreePicksUsed(picks?: Pick<PicksStatus, 'dailyPicks'> | null) {
  const daily = dailyFreePicks(picks);
  return daily === 1
    ? "Today's free pick is used."
    : `Today's ${daily} free picks are used.`;
}

export function formatPicksLeft(picks: PicksStatus | null) {
  if (!picks) return '';
  if (picks.picksLeft === null) return 'Unlimited recommendations';
  if (picks.picksLeft === 0) {
    const daily = dailyFreePicks(picks);
    return `${daily === 1 ? 'Free pick' : `All ${daily} free picks`} used · Extra picks cost 1,000 Coins`;
  }
  return `${picks.picksLeft} of ${dailyFreePicks(picks)} ${freePicksNoun(dailyFreePicks(picks))} left today`;
}

export function formatPicksReset(resetAt: number, nowMs = Date.now()) {
  const minutes = Math.max(1, Math.round((resetAt * 1000 - nowMs) / 60_000));
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return `in ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
}
