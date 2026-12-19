import {
  clearConceptLabHtmlCache,
  type ActiveLabContext
} from '~/helpers/conceptLab';
import { resetConceptLabStore } from '~/helpers/conceptLabStore';
import { CHAT_ID_BASE_NUMBER } from '~/constants/defaultValues';

// Narrow viewport threshold aligned with `mobileMaxWidth` (767px in constants/css.ts).
export const ASSISTANT_DOCK_NARROW_MAX_WIDTH = 767;

export interface DockRectLike {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface DockViewportLike {
  width: number;
  height: number;
  left?: number;
  top?: number;
}

// Whether Zero or Ciel's floating chat window is up. Their acting on the
// page (taking the user somewhere, opening something, pointing) brings it up,
// so the user can keep talking to them on that screen; the user's close puts
// it away until they act again.
let dockAssistant: 'Zero' | 'Ciel' | null = null;
let dockTopicId = 0;
let accountEpoch = 0;
let dockMinimized = false;
let autoMinimizedByTour = false;
let dockDragging = false;
let dockLayoutRevision = 0;
const positionListeners = new Set<(next: { x: number; y: number }) => void>();
const layoutListeners = new Set<() => void>();

export interface AssistantDockWandSession {
  kind: 'request' | 'card';
  requestId?: number;
  cardId?: number;
  channelId?: number;
  initialRequest?: any;
  initialCard?: any;
  nonce: number;
}
let wandSession: AssistantDockWandSession | null = null;

export function getAssistantDockWand() {
  return wandSession;
}
export function clearAssistantDockWand() {
  if (!wandSession) return;
  wandSession = null;
  listeners.forEach((listener) => listener());
}
export function updateAssistantDockWandChannel(channelId: number) {
  const next = Number(channelId || 0);
  if (!wandSession || !(next > 0) || wandSession.channelId === next) return;
  wandSession = { ...wandSession, channelId: next };
  listeners.forEach((listener) => listener());
}
export function getAssistantDockMinimized() {
  return dockMinimized;
}
export function getAssistantDockAutoMinimizedByTour() {
  return autoMinimizedByTour;
}
export function setAssistantDockMinimized(next: boolean) {
  autoMinimizedByTour = false;
  if (dockMinimized === next) return;
  dockMinimized = next;
  listeners.forEach((listener) => listener());
}
export function getAssistantDockDragging() {
  return dockDragging;
}
export function setAssistantDockDragging(next: boolean) {
  dockDragging = next;
}
// Narrow viewports auto-minimize the dock to its 1-tap Peek Pill during a
// tour/spotlight, tracked separately so ending the tour restores it without
// ever overriding a manual user minimize.
export function minimizeAssistantDockForTour() {
  if (!dockAssistant || dockMinimized) return false;
  autoMinimizedByTour = true;
  dockMinimized = true;
  listeners.forEach((listener) => listener());
  return true;
}
export function restoreAssistantDockAfterTour() {
  if (!autoMinimizedByTour) return false;
  autoMinimizedByTour = false;
  if (!dockMinimized) return false;
  dockMinimized = false;
  listeners.forEach((listener) => listener());
  return true;
}
export function subscribeAssistantDockPosition(
  listener: (next: { x: number; y: number }) => void
) {
  positionListeners.add(listener);
  return () => {
    positionListeners.delete(listener);
  };
}
export function subscribeAssistantDockLayout(listener: () => void) {
  layoutListeners.add(listener);
  return () => {
    layoutListeners.delete(listener);
  };
}
export function getAssistantDockLayoutRevision() {
  return dockLayoutRevision;
}
export function notifyAssistantDockLayoutChanged() {
  dockLayoutRevision += 1;
  layoutListeners.forEach((listener) => listener());
}

const DOCK_NUDGE_MARGIN = 12;
const DOCK_TARGET_CLEARANCE = 6;

function rectsOverlap(a: DockRectLike, b: DockRectLike, pad = 0) {
  return (
    a.left < b.right + pad &&
    a.right > b.left - pad &&
    a.top < b.bottom + pad &&
    a.bottom > b.top - pad
  );
}

function rectIntersectionArea(a: DockRectLike, b: DockRectLike) {
  const overlapX = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const overlapY = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return overlapX * overlapY;
}

export function computeNudgedDockPosition({
  targetRect,
  dockRect,
  viewport,
  margin = DOCK_NUDGE_MARGIN
}: {
  targetRect: DockRectLike;
  dockRect: DockRectLike;
  viewport: DockViewportLike;
  margin?: number;
}): { x: number; y: number } | null {
  if (!rectsOverlap(dockRect, targetRect, DOCK_TARGET_CLEARANCE)) return null;
  const vLeft = viewport.left || 0;
  const vTop = viewport.top || 0;
  const maxX = vLeft + Math.max(0, viewport.width - dockRect.width);
  const maxY = vTop + Math.max(0, viewport.height - dockRect.height);
  const minX = Math.min(vLeft + margin, maxX);
  const clampedMaxX = Math.max(minX, maxX - margin);
  const minY = Math.min(vTop + margin, maxY);
  const clampedMaxY = Math.max(minY, maxY - margin);
  const clampX = (x: number) => Math.min(Math.max(minX, x), clampedMaxX);
  const clampY = (y: number) => Math.min(Math.max(minY, y), clampedMaxY);

  const leftEdgeX = clampX(vLeft + margin);
  const rightEdgeX = clampX(vLeft + viewport.width - dockRect.width - margin);
  const currentX = clampX(dockRect.left);
  const currentY = clampY(dockRect.top);
  const targetCenterX = targetRect.left + targetRect.width / 2;
  const viewportCenterX = vLeft + viewport.width / 2;
  const [preferredX, otherX] =
    targetCenterX >= viewportCenterX
      ? [leftEdgeX, rightEdgeX]
      : [rightEdgeX, leftEdgeX];

  const belowY = clampY(targetRect.bottom + margin);
  const aboveY = clampY(targetRect.top - dockRect.height - margin);
  const candidates: Array<{ x: number; y: number }> = [
    { x: preferredX, y: currentY },
    { x: otherX, y: currentY },
    { x: currentX, y: belowY },
    { x: currentX, y: aboveY },
    { x: preferredX, y: belowY },
    { x: preferredX, y: aboveY }
  ];

  const toBox = (pos: { x: number; y: number }): DockRectLike => ({
    left: pos.x,
    top: pos.y,
    right: pos.x + dockRect.width,
    bottom: pos.y + dockRect.height,
    width: dockRect.width,
    height: dockRect.height
  });

  for (const pad of [DOCK_TARGET_CLEARANCE, 0]) {
    for (const candidate of candidates) {
      if (!rectsOverlap(toBox(candidate), targetRect, pad)) {
        return candidate;
      }
    }
  }

  let best = candidates[0];
  let bestArea = Infinity;
  for (const candidate of candidates) {
    const area = rectIntersectionArea(toBox(candidate), targetRect);
    if (area < bestArea) {
      bestArea = area;
      best = candidate;
    }
  }
  return best;
}

// On desktop viewports (> 767px), slide the open floating dock to a clear
// edge when a tour or spotlight target overlaps it, keeping Zero/Ciel visible
// side-by-side instead of minimizing the window.
export function nudgeAssistantDockAwayFrom(targetRect: DockRectLike): boolean {
  if (
    dockDragging ||
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    window.innerWidth <= ASSISTANT_DOCK_NARROW_MAX_WIDTH
  ) {
    return false;
  }
  const dock = document.querySelector('[data-assistant-dock="true"]');
  if (!dock) return false;
  if (typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(dock);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
  }
  const dockRect = dock.getBoundingClientRect();
  if (!(dockRect.width > 0 && dockRect.height > 0)) return false;
  const visible = window.visualViewport;
  const viewport: DockViewportLike = {
    width: visible?.width || window.innerWidth,
    height: visible?.height || window.innerHeight,
    left: visible?.offsetLeft || 0,
    top: visible?.offsetTop || 0
  };
  const next = computeNudgedDockPosition({ targetRect, dockRect, viewport });
  if (!next) return false;
  if (
    Math.abs(next.x - dockRect.left) < 1 &&
    Math.abs(next.y - dockRect.top) < 1
  ) {
    return false;
  }
  view = { ...view, position: next };
  positionListeners.forEach((listener) => listener(next));
  return true;
}
export function getAssistantAccountEpoch() {
  return accountEpoch;
}
const drafts = new Map<string, string>();
const lastTopics = new Map<string, number>();
const contexts = new Map<string, AssistantAskContext | null>();
const scrollPositions = new Map<string, { top: number; pinned: boolean }>();
let view: {
  position?: { x: number; y: number };
  expanded?: boolean;
  scrollTop?: number;
} = {};
const key = (assistant: string | null, topicId = dockTopicId) =>
  `${assistant}:${topicId}`;
const listeners = new Set<() => void>();

function set(next: 'Zero' | 'Ciel' | null) {
  if (dockAssistant === next) return;
  dockAssistant = next;
  listeners.forEach((listener) => listener());
}

// What the member is asking about: set when they press an "Ask Zero/Ciel"
// button on something (a comment, a post, a page). The dock shows it as a
// small chip above the message box and sends it with the next message, so the
// agent knows what "this" means, the way Grok attaches the post on X.
export interface AssistantAskContext {
  // what it is: 'comment', 'subject', 'achievement', 'bridgeBuilder', 'page'...
  kind: string;
  // the thing's id when it has one
  id?: number;
  // a pass's kind ('mission' or 'achievement'), as the feed knows it
  rootType?: string;
  // an app asked about for its rewards (the Earn page), not to play
  // 'replies': the post's latest replies come along ("Summarize the replies")
  // 'check': Arena Today's Challenge / Shared Challenge understanding check
  focus?: 'rewards' | 'replies' | 'check';
  // Client-only UI hints for Today's Challenge starter chips (never trusted by server)
  arenaTodayState?: {
    firstCorrect?: boolean | null;
    completed?: boolean;
  };
  // an Arena battle question's number, a drill question's version (the
  // server re-reads the question as the member)
  no?: number;
  version?: number;
  practiceId?: number;
  // the step of an Arena question's step-by-step explanation the member is
  // on (StepExplanation); the server re-reads the step itself
  step?: number;
  reviewLang?: 'ko';
  // a short name for the chip ("this comment", "the Bridge Builder meetup quest")
  label: string;
  // where it lives, for the agent to open or link
  path?: string;
  // a short excerpt of its text (the server re-reads the real thing; this is
  // only a fallback for things with no page of their own)
  excerpt?: string;
  // a 'page' asked about from a welcome tour stop: the stop's key (the
  // server pays for the first tour's questions, twinkle-api
  // helpers/welcomeTour/freeAllowance.ts)
  tourStop?: string;
  // Active Concept Lab live board state attached from chat or Math Lab
  activeLabContext?: ActiveLabContext;
}
let askContext: AssistantAskContext | null = null;
export function getAssistantAskContext() {
  return askContext;
}
export function clearAssistantAskContext() {
  if (!askContext) return;
  askContext = null;
  if (dockAssistant) contexts.set(key(dockAssistant), null);
  listeners.forEach((listener) => listener());
}

// Pressing Ask on something keeps the window up until the member closes it,
// even on the chat page that shows the same conversation: the reply belongs
// where they are looking.
let askedFromItem = false;
export function getAssistantDockAskedFromItem() {
  return askedFromItem;
}

export function openAssistantDock(
  assistant: 'Zero' | 'Ciel',
  context?: AssistantAskContext | null,
  requestedTopicId?: number
) {
  const topicId =
    requestedTopicId ??
    (dockAssistant === assistant
      ? dockTopicId
      : lastTopics.get(assistant) || 0);
  const topicChanged = dockTopicId !== topicId;
  if (dockAssistant) contexts.set(key(dockAssistant), askContext);
  if (dockAssistant !== assistant || topicChanged) askedFromItem = false;
  if (dockAssistant !== assistant || topicChanged)
    askContext = contexts.get(key(assistant, topicId)) || null;
  dockTopicId = topicId;
  lastTopics.set(assistant, topicId);
  if (context !== undefined) askContext = context;
  if (context) askedFromItem = true;
  const changed = dockAssistant !== assistant;
  const wasMinimized = dockMinimized;
  const hadStaleWand = !!wandSession && (changed || context !== undefined);
  if (hadStaleWand) wandSession = null;
  dockMinimized = false;
  autoMinimizedByTour = false;
  dockAssistant = assistant;
  // a new context must reach an already-open dock too
  if (changed || topicChanged || context !== undefined || wasMinimized || hadStaleWand)
    listeners.forEach((l) => l());
}

// Pressing a Wand Card opens the floating Zero/Ciel companion right over the
// current page instead of pulling the member away to full-page /chat.
export function openAssistantDockForWand({
  assistant,
  kind,
  requestId,
  cardId,
  assistantPathId,
  initialRequest,
  initialCard
}: {
  assistant: 'Zero' | 'Ciel';
  kind: 'request' | 'card';
  requestId?: number;
  cardId?: number;
  assistantPathId?: number;
  initialRequest?: any;
  initialCard?: any;
}) {
  const pathNum = Number(assistantPathId || 0);
  const channelId =
    pathNum > Number(CHAT_ID_BASE_NUMBER)
      ? pathNum - Number(CHAT_ID_BASE_NUMBER)
      : 0;
  if (dockAssistant) contexts.set(key(dockAssistant), askContext);
  dockTopicId = 0;
  lastTopics.set(assistant, 0);
  askContext = null;
  askedFromItem = true;
  dockMinimized = false;
  autoMinimizedByTour = false;
  dockAssistant = assistant;
  wandSession = {
    kind,
    ...(requestId ? { requestId: Number(requestId) } : {}),
    ...(cardId ? { cardId: Number(cardId) } : {}),
    ...(channelId > 0 ? { channelId } : {}),
    ...(initialRequest ? { initialRequest } : {}),
    ...(initialCard ? { initialCard } : {}),
    nonce: Date.now() + Math.random()
  };
  listeners.forEach((listener) => listener());
}

export function closeAssistantDock() {
  if (dockAssistant) contexts.set(key(dockAssistant), askContext);
  askContext = null;
  askedFromItem = false;
  wandSession = null;
  dockMinimized = false;
  autoMinimizedByTour = false;
  dockDragging = false;
  set(null);
}

export function subscribeAssistantDock(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAssistantDock() {
  return dockAssistant;
}

// Which assistant the Home ask box is showing, so the Post box knows it can
// leave a question there. (The box shows no conversation itself: its replies
// open in this window like every other Ask.)
let homeAskAssistant: 'Zero' | 'Ciel' | null = null;
export function setHomeAskAssistant(assistant: 'Zero' | 'Ciel' | null) {
  if (homeAskAssistant === assistant) return;
  homeAskAssistant = assistant;
  listeners.forEach((listener) => listener());
}
export function getHomeAskAssistant() {
  return homeAskAssistant;
}

// Text for Home's ask box, typed there but not sent (a subject in the Post
// field that is really a question: the user can ask it right away).
let homeAskPrefill: { text: string; nonce: number } | null = null;
const prefillListeners = new Set<() => void>();
export function prefillHomeAsk(text: string) {
  homeAskPrefill = { text, nonce: Date.now() };
  prefillListeners.forEach((listener) => listener());
}
export function subscribeHomeAskPrefill(listener: () => void) {
  prefillListeners.add(listener);
  return () => {
    prefillListeners.delete(listener);
  };
}
export function getHomeAskPrefill() {
  return homeAskPrefill;
}

export function getAssistantDockTopic() {
  return dockTopicId;
}
export function getAssistantDraft(assistant: string, topicId: number) {
  return drafts.get(key(assistant, topicId)) || '';
}
export function setAssistantDraft(
  assistant: string,
  topicId: number,
  text: string
) {
  drafts.set(key(assistant, topicId), text);
  listeners.forEach((fn) => fn());
}
export function getAssistantWindowView() {
  return view;
}
export function setAssistantWindowView(patch: Partial<typeof view>) {
  view = { ...view, ...patch };
}
export function resetAssistantDock() {
  accountEpoch++;
  clearConceptLabHtmlCache();
  resetConceptLabStore();
  homeAskAssistant = null;
  homeAskPrefill = null;
  lastTopics.clear();
  drafts.clear();
  contexts.clear();
  scrollPositions.clear();
  askContext = null;
  askedFromItem = false;
  wandSession = null;
  dockMinimized = false;
  autoMinimizedByTour = false;
  dockDragging = false;
  view = {};
  dockTopicId = 0;
  dockAssistant = null;
  listeners.forEach((fn) => fn());
}

export function getAssistantScroll(assistant: string, topicId: number) {
  return scrollPositions.get(key(assistant, topicId));
}
export function setAssistantScroll(
  assistant: string,
  topicId: number,
  scroll: { top: number; pinned: boolean }
) {
  scrollPositions.set(key(assistant, topicId), scroll);
}

export function consumeAssistantAskContext(
  assistant: string,
  topicId: number,
  expected: AssistantAskContext | null
) {
  if (contexts.get(key(assistant, topicId)) === expected)
    contexts.set(key(assistant, topicId), null);
  if (
    dockAssistant === assistant &&
    dockTopicId === topicId &&
    askContext === expected
  )
    clearAssistantAskContext();
}
