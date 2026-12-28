import { useCallback, useSyncExternalStore } from 'react';
import axios from 'axios';
import URL from '~/constants/URL';
import { CIEL_TWINKLE_ID, ZERO_TWINKLE_ID } from '~/constants/defaultValues';
import { readFrame, type AiFrameKey, type FrameKey } from './frames';

// Every member's avatar picture and XP frame, for the profile pictures on
// screen. Pictures that appear together ask together: one request for up to 100
// members, never one per picture.
// 'stay': the avatar until the mouse leaves. 'peek': the avatar for a moment.
export type HoverEffect = 'off' | 'stay' | 'peek';

// How the picture changes into the avatar, and back
export type HoverTransition = 'fade' | 'flip' | 'pixels';

export interface Look {
  // null: no avatar made yet, so the default one stands in
  picture: string | null;
  // null: no frame earned, or the member turned theirs off
  frame: FrameKey | AiFrameKey | null;
  // The owner's choice of picture. Missing (an older API): the photo.
  shows?: 'photo' | 'avatar';
  // What a mouse resting on the photo does. Missing or unknown: nothing.
  hover?: HoverEffect;
  // Missing or unknown: a fade
  hoverTransition?: HoverTransition;
  // How the owner wants the frame drawn. Missing or unknown: to match.
  frameStyle?: 'match' | 'painted' | 'pixel';
}

// The AI members with an account. Lumine has none: see useLumineFrame.
const AI_FRAMES = new Map<number, AiFrameKey>(
  (
    [
      [ZERO_TWINKLE_ID, 'zero'],
      [CIEL_TWINKLE_ID, 'ciel']
    ] as const
  ).filter(([id]) => id > 0)
);

// A frame matches the picture on show, unless its owner chose one style.
export function frameArtFor(style: Look['frameStyle'], avatarShown: boolean) {
  if (style === 'painted' || style === 'pixel') return style;
  return avatarShown ? 'pixel' : 'painted';
}

const GATHER_MS = 30;
const FRESH_MS = 5 * 60 * 1000;
const RETRY_MS = 60 * 1000;
const MAX_IDS = 100;
const MAX_KEPT = 2000;

const looks = new Map<number, Look>();
const askAgainAt = new Map<number, number>();
const listeners = new Map<number, Set<() => void>>();
const waiting = new Set<number>();
// Members saved while an older answer was still on its way.
const savedSince = new Set<number>();
let timer: ReturnType<typeof setTimeout> | undefined;

let fetchLooks = async (ids: number[]): Promise<Record<string, Look>> => {
  const { data } = await axios.get(`${URL}/user/looks?ids=${ids.join(',')}`);
  return data?.looks || {};
};

export function useLook(userId?: number): Look | undefined {
  const id = Number(userId) || 0;
  return useSyncExternalStore(
    useCallback((listener: () => void) => subscribeToLook(id, listener), [id]),
    () => looks.get(id),
    () => undefined
  );
}

// Lumine wears hers whenever Zero wears his.
export function useLumineFrame(): AiFrameKey | null {
  return useLook(ZERO_TWINKLE_ID)?.frame ? 'lumine' : null;
}

// The member's own save, as the server confirmed it. Their other tabs hear it.
// Only what that save changed is passed, so two saves never undo each other.
export function setLook(userId: number, change: Partial<Look>) {
  const look = { picture: null, frame: null, ...looks.get(userId), ...change };
  keepLook(userId, look);
  otherTabs?.postMessage({ userId, look });
}

function keepLook(userId: number, sent: Look) {
  const ai = AI_FRAMES.get(userId);
  const look: Look = ai
    ? { ...sent, frame: sent.frame ? ai : null, frameStyle: 'painted' }
    : { ...sent, frame: readFrame(sent.frame) };
  looks.set(userId, look);
  savedSince.add(userId);
  waiting.delete(userId);
  askAgainAt.set(userId, Date.now() + FRESH_MS);
  listeners.get(userId)?.forEach((listener) => listener());
}

const otherTabs =
  typeof window !== 'undefined' && 'BroadcastChannel' in window
    ? new BroadcastChannel('twinkle-looks')
    : null;
if (otherTabs)
  otherTabs.onmessage = ({ data }) => {
    // A tab from before the picture settings doesn't send them, or sends them
    // empty (JSON drops those): keep what we know.
    if (data?.userId > 0 && data.look)
      keepLook(data.userId, { ...looks.get(data.userId), ...JSON.parse(JSON.stringify(data.look)) });
  };
// Coming back to a page left open: ask again for the members still on it.
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) askAgainForShown();
  });

export function askAgainForShown() {
  for (const id of listeners.keys()) askIfDue(id);
}

function askIfDue(id: number) {
  if ((askAgainAt.get(id) || 0) > Date.now()) return;
  waiting.add(id);
  timer ??= setTimeout(ask, GATHER_MS);
}

export function subscribeToLook(id: number, listener: () => void) {
  if (id <= 0) return () => {};
  const own = listeners.get(id) || new Set<() => void>();
  own.add(listener);
  listeners.set(id, own);
  askIfDue(id);
  return () => {
    own.delete(listener);
    if (!own.size) listeners.delete(id);
  };
}

function ask() {
  timer = undefined;
  // The site's switch for frames (avatar_frames) shows only in the answers: with
  // it off, nobody has one. Zero has more than the first frame’s XP, so his
  // answer tells for all the AI members, and he is asked about along with them.
  // First in line, they always share one request.
  const ids = [...AI_FRAMES.keys()].some((id) => waiting.has(id))
    ? [...new Set([...AI_FRAMES.keys(), ...waiting])]
    : [...waiting];
  waiting.clear();
  for (let at = 0; at < ids.length; at += MAX_IDS)
    void load(ids.slice(at, at + MAX_IDS));
}

// A long scroll meets thousands of members: forget those no longer on screen.
function forgetOffScreen() {
  if (askAgainAt.size <= MAX_KEPT) return;
  for (const id of askAgainAt.keys())
    if (!listeners.has(id)) {
      askAgainAt.delete(id);
      looks.delete(id);
      savedSince.delete(id);
    }
}

async function load(ids: number[]) {
  forgetOffScreen();
  for (const id of ids) {
    savedSince.delete(id);
    askAgainAt.set(id, Date.now() + FRESH_MS);
  }
  try {
    const loaded = await fetchLooks(ids);
    for (const id of ids) {
      // A save made while this was loading is newer than this answer.
      if (savedSince.has(id)) continue;
      const next = loaded[id];
      const known = looks.get(id);
      const ai = AI_FRAMES.get(id);
      const aiFramesOn = !!loaded[ZERO_TWINKLE_ID]?.frame;
      const frame = ai ? (aiFramesOn ? ai : null) : readFrame(next?.frame);
      // The AI members' frame is only painted.
      const frameStyle = ai ? 'painted' : next?.frameStyle;
      // Left out of the answer: nothing to show, and nothing kept from before
      // (a closed account, or avatars switched off for the site).
      if (!next) {
        if (looks.delete(id)) listeners.get(id)?.forEach((listener) => listener());
        continue;
      }
      if (
        known?.picture === next.picture &&
        known?.frame === frame &&
        known?.shows === next.shows &&
        known?.hover === next.hover &&
        known?.hoverTransition === next.hoverTransition &&
        known?.frameStyle === frameStyle
      )
        continue;
      looks.set(id, {
        picture: next.picture,
        frame,
        shows: next.shows,
        hover: next.hover,
        hoverTransition: next.hoverTransition,
        frameStyle
      });
      listeners.get(id)?.forEach((listener) => listener());
    }
  } catch {
    // Pictures simply stay as they are; ask again later, not in a loop.
    for (const id of ids) askAgainAt.set(id, Date.now() + RETRY_MS);
  }
}

export function resetLooksForTest(fetcher: typeof fetchLooks) {
  looks.clear();
  askAgainAt.clear();
  listeners.clear();
  waiting.clear();
  savedSince.clear();
  clearTimeout(timer);
  timer = undefined;
  fetchLooks = fetcher;
}

export function getLook(id: number) {
  return looks.get(id);
}
